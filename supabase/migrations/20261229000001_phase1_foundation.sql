-- SulitNgani Phase 1 Foundation Migration
-- Safe, idempotent PostgreSQL schema with Row Level Security (RLS),
-- secure onboarding RPC, anti-tamper triggers, and storage policies.

create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. Helper: Updated Timestamp Trigger
-- =============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =============================================================================
-- 2. Core Tables
-- =============================================================================

-- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2 and char_length(full_name) <= 120),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- user_roles
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('super_admin', 'business_owner', 'staff', 'customer')),
  created_at timestamptz not null default now(),
  constraint uq_user_roles_user_role unique (user_id, role)
);

create index if not exists idx_user_roles_user_id on public.user_roles (user_id);

-- businesses
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete restrict,
  business_name text not null check (char_length(trim(business_name)) >= 2 and char_length(business_name) <= 120),
  business_slug text not null unique check (business_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  category text not null check (char_length(trim(category)) >= 2),
  municipality text not null check (char_length(trim(municipality)) >= 2),
  province text not null default 'Marinduque',
  country text not null default 'Philippines',
  logo_url text,
  description text check (description is null or char_length(description) <= 400),
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_businesses_owner_phase1 unique (owner_id)
);

create index if not exists idx_businesses_municipality on public.businesses (municipality);
create index if not exists idx_businesses_category on public.businesses (category);
create index if not exists idx_businesses_status on public.businesses (status);

drop trigger if exists trg_businesses_updated_at on public.businesses;
create trigger trg_businesses_updated_at
  before update on public.businesses
  for each row execute function public.set_updated_at();

-- business_members
create table if not exists public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  membership_role text not null check (membership_role in ('owner', 'staff')),
  created_at timestamptz not null default now(),
  constraint uq_business_members_business_user unique (business_id, user_id)
);

create index if not exists idx_business_members_user_id on public.business_members (user_id);
create index if not exists idx_business_members_business_id on public.business_members (business_id);

-- user_preferences
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  language text not null default 'en' check (language in ('en', 'fil')),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- audit_logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  business_id uuid references public.businesses (id) on delete set null,
  action text not null check (char_length(trim(action)) >= 2 and char_length(action) <= 100),
  entity_type text not null check (char_length(trim(entity_type)) >= 2 and char_length(entity_type) <= 60),
  entity_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_actor_id on public.audit_logs (actor_id);
create index if not exists idx_audit_logs_business_id on public.audit_logs (business_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);

-- =============================================================================
-- 3. Security Helper Functions
-- =============================================================================
create or replace function public.has_role(check_user_id uuid, check_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = check_user_id
      and role = check_role
  );
$$;

create or replace function public.is_business_member(check_business_id uuid, check_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.business_members
    where business_id = check_business_id
      and user_id = check_user_id
  );
$$;

create or replace function public.generate_unique_business_slug(raw_name text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  base_slug text;
  candidate text;
  counter integer := 0;
begin
  base_slug := lower(trim(regexp_replace(raw_name, '[^a-zA-Z0-9\s-]', '', 'g')));
  base_slug := regexp_replace(base_slug, '\s+', '-', 'g');
  base_slug := regexp_replace(base_slug, '-+', '-', 'g');
  base_slug := trim(both '-' from left(base_slug, 56));
  if base_slug = '' then
    base_slug := 'business';
  end if;

  candidate := base_slug;
  while exists (select 1 from public.businesses where business_slug = candidate) loop
    counter := counter + 1;
    candidate := base_slug || '-' || counter::text;
  end loop;

  return candidate;
end;
$$;

-- Prevent business owners from changing their own verification status or ownership
create or replace function public.prevent_business_status_tamper()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'super_admin') then
    if new.status is distinct from old.status then
      raise exception 'Only platform administrators may change business verification status.';
    end if;
    if new.owner_id is distinct from old.owner_id then
      raise exception 'Business ownership transfer is not allowed.';
    end if;
    if new.business_slug is distinct from old.business_slug then
      raise exception 'Business slug cannot be modified directly.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_businesses_protect_status on public.businesses;
create trigger trg_businesses_protect_status
  before update on public.businesses
  for each row execute function public.prevent_business_status_tamper();

-- =============================================================================
-- 4. Automatic Account Provisioning Trigger (auth.users -> public tables)
-- =============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_full_name text;
  v_role text;
  v_business_name text;
  v_category text;
  v_municipality text;
  v_province text;
  v_country text;
  v_business_id uuid;
  v_slug text;
begin
  v_full_name := coalesce(
    nullif(trim(meta->>'full_name'), ''),
    nullif(trim(meta->>'name'), ''),
    nullif(split_part(coalesce(new.email, 'user'), '@', 1), ''),
    'SulitNgani Member'
  );
  v_full_name := left(v_full_name, 120);
  if char_length(v_full_name) < 2 then
    v_full_name := 'Member';
  end if;

  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    v_full_name,
    nullif(trim(meta->>'avatar_url'), '')
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id, theme, language)
  values (new.id, 'system', 'en')
  on conflict (user_id) do nothing;

  -- Strictly restrict self-assigned role during registration.
  -- super_admin and staff can NEVER be assigned via public registration.
  v_role := lower(trim(coalesce(meta->>'requested_role', '')));

  if v_role = 'customer' then
    insert into public.user_roles (user_id, role)
    values (new.id, 'customer')
    on conflict (user_id, role) do nothing;

    insert into public.audit_logs (actor_id, action, entity_type, entity_id)
    values (new.id, 'customer_registered', 'profile', new.id);

  elsif v_role = 'business_owner' then
    insert into public.user_roles (user_id, role)
    values (new.id, 'business_owner')
    on conflict (user_id, role) do nothing;

    v_business_name := nullif(trim(meta->>'business_name'), '');
    v_category := nullif(trim(meta->>'category'), '');
    v_municipality := nullif(trim(meta->>'municipality'), '');
    v_province := coalesce(nullif(trim(meta->>'province'), ''), 'Marinduque');
    v_country := coalesce(nullif(trim(meta->>'country'), ''), 'Philippines');

    if v_business_name is not null and v_category is not null and v_municipality is not null then
      v_slug := public.generate_unique_business_slug(v_business_name);

      insert into public.businesses (
        owner_id,
        business_name,
        business_slug,
        category,
        municipality,
        province,
        country,
        status
      )
      values (
        new.id,
        left(v_business_name, 120),
        v_slug,
        v_category,
        v_municipality,
        v_province,
        v_country,
        'pending'
      )
      on conflict (owner_id) do nothing
      returning id into v_business_id;

      if v_business_id is not null then
        insert into public.business_members (business_id, user_id, membership_role)
        values (v_business_id, new.id, 'owner')
        on conflict (business_id, user_id) do nothing;

        insert into public.audit_logs (actor_id, business_id, action, entity_type, entity_id)
        values (new.id, v_business_id, 'business_registered_pending', 'business', v_business_id);
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- 5. Secure RPC for Deferred Onboarding (Google OAuth / Missing Role/Business)
-- =============================================================================
create or replace function public.complete_onboarding(
  p_role text,
  p_full_name text default null,
  p_business_name text default null,
  p_category text default null,
  p_municipality text default null,
  p_province text default 'Marinduque',
  p_country text default 'Philippines'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text := lower(trim(coalesce(p_role, '')));
  v_existing_role text;
  v_business_id uuid;
  v_slug text;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  if v_role not in ('customer', 'business_owner') then
    raise exception 'Invalid account role selected.';
  end if;

  -- Prevent users who already have a privileged role or different role from changing it
  select role into v_existing_role
  from public.user_roles
  where user_id = v_uid
  limit 1;

  if v_existing_role is not null and v_existing_role <> v_role then
    raise exception 'Account role is already assigned.';
  end if;

  if p_full_name is not null and char_length(trim(p_full_name)) >= 2 then
    update public.profiles
    set full_name = left(trim(p_full_name), 120)
    where id = v_uid;
  end if;

  insert into public.user_roles (user_id, role)
  values (v_uid, v_role)
  on conflict (user_id, role) do nothing;

  insert into public.user_preferences (user_id, theme, language)
  values (v_uid, 'system', 'en')
  on conflict (user_id) do nothing;

  if v_role = 'business_owner' then
    if nullif(trim(p_business_name), '') is null
       or nullif(trim(p_category), '') is null
       or nullif(trim(p_municipality), '') is null then
      raise exception 'Business name, category, and municipality are required.';
    end if;

    select id into v_business_id
    from public.businesses
    where owner_id = v_uid;

    if v_business_id is null then
      v_slug := public.generate_unique_business_slug(p_business_name);
      insert into public.businesses (
        owner_id,
        business_name,
        business_slug,
        category,
        municipality,
        province,
        country,
        status
      )
      values (
        v_uid,
        left(trim(p_business_name), 120),
        v_slug,
        trim(p_category),
        trim(p_municipality),
        coalesce(nullif(trim(p_province), ''), 'Marinduque'),
        coalesce(nullif(trim(p_country), ''), 'Philippines'),
        'pending'
      )
      returning id into v_business_id;

      insert into public.business_members (business_id, user_id, membership_role)
      values (v_business_id, v_uid, 'owner')
      on conflict (business_id, user_id) do nothing;

      insert into public.audit_logs (actor_id, business_id, action, entity_type, entity_id)
      values (v_uid, v_business_id, 'business_onboarding_completed', 'business', v_business_id);
    end if;
  else
    insert into public.audit_logs (actor_id, action, entity_type, entity_id)
    values (v_uid, 'customer_onboarding_completed', 'profile', v_uid);
  end if;

  return jsonb_build_object(
    'role', v_role,
    'business_id', v_business_id
  );
end;
$$;

revoke all on function public.complete_onboarding(text, text, text, text, text, text, text) from public;
grant execute on function public.complete_onboarding(text, text, text, text, text, text, text) to authenticated;

-- =============================================================================
-- 6. Row Level Security (RLS)
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.user_preferences enable row level security;
alter table public.audit_logs enable row level security;

-- profiles policies
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.has_role(auth.uid(), 'super_admin'));

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- user_roles policies (NO client INSERT/UPDATE/DELETE to block privilege escalation)
create policy "Users can view own roles"
  on public.user_roles for select
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'super_admin'));

-- businesses policies
create policy "Owners and members can view own business"
  on public.businesses for select
  using (
    auth.uid() = owner_id
    or public.is_business_member(id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

create policy "Owners can update own business"
  on public.businesses for update
  using (auth.uid() = owner_id or public.has_role(auth.uid(), 'super_admin'))
  with check (auth.uid() = owner_id or public.has_role(auth.uid(), 'super_admin'));

-- business_members policies
create policy "Members can view own business memberships"
  on public.business_members for select
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_id = auth.uid()
    )
    or public.has_role(auth.uid(), 'super_admin')
  );

-- user_preferences policies
create policy "Users can view own preferences"
  on public.user_preferences for select
  using (auth.uid() = user_id);

create policy "Users can insert own preferences"
  on public.user_preferences for insert
  with check (auth.uid() = user_id);

create policy "Users can update own preferences"
  on public.user_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- audit_logs policies
create policy "Users can view own audit logs"
  on public.audit_logs for select
  using (auth.uid() = actor_id or public.has_role(auth.uid(), 'super_admin'));

create policy "Users can insert own audit logs"
  on public.audit_logs for insert
  with check (auth.uid() = actor_id);

-- =============================================================================
-- 7. Supabase Storage Bucket for Business Logos
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'business-logos',
  'business-logos',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

create policy "Public can view business logos"
  on storage.objects for select
  using (bucket_id = 'business-logos');

create policy "Business owners can upload own logo"
  on storage.objects for insert
  with check (
    bucket_id = 'business-logos'
    and exists (
      select 1 from public.businesses b
      where b.id::text = (storage.foldername(name))[1]
        and b.owner_id = auth.uid()
    )
  );

create policy "Business owners can update own logo"
  on storage.objects for update
  using (
    bucket_id = 'business-logos'
    and exists (
      select 1 from public.businesses b
      where b.id::text = (storage.foldername(name))[1]
        and b.owner_id = auth.uid()
    )
  );

create policy "Business owners can delete own logo"
  on storage.objects for delete
  using (
    bucket_id = 'business-logos'
    and exists (
      select 1 from public.businesses b
      where b.id::text = (storage.foldername(name))[1]
        and b.owner_id = auth.uid()
    )
  );
