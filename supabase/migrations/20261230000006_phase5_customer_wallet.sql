-- =============================================================================
-- SulitNgani Phase 5: Customer Accounts & Digital Loyalty Wallet
-- Incremental migration preserving all Phase 1, Turn 2, Phase 2, Phase 3,
-- and Phase 4 records.
-- Run AFTER 20261229000001_phase1_foundation.sql,
--           20261229000002_full_platform.sql,
--           20261229000003_phase2_super_admin.sql,
--           20261229000004_phase3_business_management.sql, and
--           20261230000005_phase4_loyalty_cards.sql
-- =============================================================================

-- 1. Dedicated Customer Permissions Catalog (keeps business role matrix isolated)
create table if not exists public.customer_permissions (
  key text primary key,
  label text not null,
  description text not null default '',
  is_active_phase boolean not null default true,
  phase_label text not null default 'Phase 5',
  created_at timestamptz not null default now()
);

insert into public.customer_permissions (key, label, description, is_active_phase, phase_label)
values
  ('customer.dashboard.view', 'View Customer Dashboard', 'Access personal loyalty overview and summary metrics.', true, 'Phase 5'),
  ('customer.profile.view', 'View Customer Profile', 'Read own customer profile and location details.', true, 'Phase 5'),
  ('customer.profile.edit', 'Edit Customer Profile', 'Update permitted personal profile details and avatar.', true, 'Phase 5'),
  ('customer.wallet.view', 'View Loyalty Wallet', 'Access own enrolled digital loyalty cards.', true, 'Phase 5'),
  ('customer.wallet.enroll', 'Enroll in Loyalty Cards', 'Add eligible published loyalty campaigns to own wallet.', true, 'Phase 5'),
  ('customer.campaigns.view', 'Explore Published Campaigns', 'Discover verified participating businesses and active campaigns.', true, 'Phase 5'),
  ('customer.notifications.view', 'View Customer Notifications', 'Read own wallet and account notifications.', true, 'Phase 5'),
  ('customer.notifications.manage', 'Manage Customer Notifications', 'Mark own notifications as read and update preferences.', true, 'Phase 5')
on conflict (key) do nothing;

alter table public.customer_permissions enable row level security;

drop policy if exists "Authenticated users read customer permissions" on public.customer_permissions;
create policy "Authenticated users read customer permissions"
  on public.customer_permissions for select
  to authenticated
  using (true);

-- 2. Customer Profiles (minimal personal info; no GPS, no government IDs)
create table if not exists public.customer_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2 and char_length(full_name) <= 100),
  avatar_url text,
  municipality_id uuid references public.municipalities (id) on delete set null,
  municipality_name text not null default 'Boac' check (char_length(trim(municipality_name)) >= 1 and char_length(municipality_name) <= 100),
  province_name text not null default 'Marinduque' check (char_length(trim(province_name)) >= 1 and char_length(province_name) <= 100),
  barangay text check (barangay is null or char_length(barangay) <= 100),
  phone text check (phone is null or phone ~ '^[0-9+\-\s()]{7,25}$'),
  onboarding_completed boolean not null default false,
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customer_profiles_municipality
  on public.customer_profiles (municipality_name);

drop trigger if exists trg_customer_profiles_updated_at on public.customer_profiles;
create trigger trg_customer_profiles_updated_at
  before update on public.customer_profiles
  for each row execute function public.set_updated_at();

-- 3. Customer Preferences
create table if not exists public.customer_preferences (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references auth.users (id) on delete cascade,
  notification_preferences jsonb not null default '{"card_updates": true, "campaign_status": true, "account_security": true}'::jsonb,
  preferred_municipality_id uuid references public.municipalities (id) on delete set null,
  preferred_municipality_name text check (preferred_municipality_name is null or char_length(preferred_municipality_name) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_customer_preferences_updated_at on public.customer_preferences;
create trigger trg_customer_preferences_updated_at
  before update on public.customer_preferences
  for each row execute function public.set_updated_at();

-- 4. Customer Wallet Cards (strictly unique per customer + campaign; no client stamp counters)
create table if not exists public.customer_wallet_cards (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users (id) on delete cascade,
  campaign_id uuid not null references public.loyalty_campaigns (id) on delete restrict,
  business_id uuid not null references public.businesses (id) on delete restrict,
  campaign_version_id uuid references public.loyalty_campaign_versions (id) on delete restrict,
  campaign_version_number integer check (campaign_version_number is null or campaign_version_number >= 1),
  enrollment_status text not null default 'enrolled' check (enrollment_status in ('enrolled', 'archived')),
  enrolled_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_customer_wallet_enrollment unique (customer_id, campaign_id)
);

create index if not exists idx_cwc_customer_enrolled
  on public.customer_wallet_cards (customer_id, enrolled_at desc);

create index if not exists idx_cwc_campaign
  on public.customer_wallet_cards (campaign_id);

create index if not exists idx_cwc_business
  on public.customer_wallet_cards (business_id);

drop trigger if exists trg_customer_wallet_cards_updated_at on public.customer_wallet_cards;
create trigger trg_customer_wallet_cards_updated_at
  before update on public.customer_wallet_cards
  for each row execute function public.set_updated_at();

-- Prevent customers from mutating wallet identity/version/business columns directly
create or replace function public.protect_customer_wallet_card_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'super_admin') then
    if new.customer_id <> old.customer_id
       or new.campaign_id <> old.campaign_id
       or new.business_id <> old.business_id
       or new.campaign_version_id is distinct from old.campaign_version_id
       or new.campaign_version_number is distinct from old.campaign_version_number
       or new.enrolled_at <> old.enrolled_at then
      raise exception 'Core wallet card enrollment fields cannot be modified.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_cwc_protect_columns on public.customer_wallet_cards;
create trigger trg_cwc_protect_columns
  before update on public.customer_wallet_cards
  for each row execute function public.protect_customer_wallet_card_columns();

-- 5. Customer Notifications
create table if not exists public.customer_notifications (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users (id) on delete cascade,
  notification_type text not null check (
    notification_type in (
      'card_added',
      'campaign_updated',
      'campaign_paused',
      'campaign_expired',
      'campaign_archived',
      'profile_updated',
      'account_deletion_requested'
    )
  ),
  title text not null check (char_length(trim(title)) >= 1 and char_length(title) <= 140),
  message text not null check (char_length(message) <= 600),
  related_entity_id text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_customer_notifications_user_created
  on public.customer_notifications (customer_id, created_at desc);

create index if not exists idx_customer_notifications_unread
  on public.customer_notifications (customer_id)
  where read_at is null;

-- 6. Honest Account Deletion Requests (logged for review; never auto-deletes)
create table if not exists public.customer_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  reason text not null check (char_length(trim(reason)) >= 5 and char_length(reason) <= 400),
  status text not null default 'requested' check (status in ('requested', 'under_review', 'cancelled')),
  requested_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_customer_deletion_active_request
  on public.customer_deletion_requests (user_id)
  where status = 'requested';

drop trigger if exists trg_customer_deletion_requests_updated_at on public.customer_deletion_requests;
create trigger trg_customer_deletion_requests_updated_at
  before update on public.customer_deletion_requests
  for each row execute function public.set_updated_at();

-- 7. Strict Row-Level Security on all Phase 5 customer tables
alter table public.customer_profiles enable row level security;
alter table public.customer_preferences enable row level security;
alter table public.customer_wallet_cards enable row level security;
alter table public.customer_notifications enable row level security;
alter table public.customer_deletion_requests enable row level security;

-- customer_profiles: strictly self-owned (plus super_admin read)
drop policy if exists "Customers read own profile" on public.customer_profiles;
create policy "Customers read own profile"
  on public.customer_profiles for select
  to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'super_admin'));

drop policy if exists "Customers insert own profile" on public.customer_profiles;
create policy "Customers insert own profile"
  on public.customer_profiles for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Customers update own profile" on public.customer_profiles;
create policy "Customers update own profile"
  on public.customer_profiles for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- customer_preferences: strictly self-owned
drop policy if exists "Customers read own preferences" on public.customer_preferences;
create policy "Customers read own preferences"
  on public.customer_preferences for select
  to authenticated
  using (customer_id = auth.uid());

drop policy if exists "Customers insert own preferences" on public.customer_preferences;
create policy "Customers insert own preferences"
  on public.customer_preferences for insert
  to authenticated
  with check (customer_id = auth.uid());

drop policy if exists "Customers update own preferences" on public.customer_preferences;
create policy "Customers update own preferences"
  on public.customer_preferences for update
  to authenticated
  using (customer_id = auth.uid())
  with check (customer_id = auth.uid());

-- customer_wallet_cards: strictly self-owned reads; inserts forced through atomic RPC
drop policy if exists "Customers read own wallet cards" on public.customer_wallet_cards;
create policy "Customers read own wallet cards"
  on public.customer_wallet_cards for select
  to authenticated
  using (customer_id = auth.uid() or public.has_role(auth.uid(), 'super_admin'));

drop policy if exists "Customers archive own wallet cards" on public.customer_wallet_cards;
create policy "Customers archive own wallet cards"
  on public.customer_wallet_cards for update
  to authenticated
  using (customer_id = auth.uid())
  with check (customer_id = auth.uid() and enrollment_status in ('enrolled', 'archived'));

-- customer_notifications: strictly self-owned
drop policy if exists "Customers read own notifications" on public.customer_notifications;
create policy "Customers read own notifications"
  on public.customer_notifications for select
  to authenticated
  using (customer_id = auth.uid());

drop policy if exists "Customers insert own notifications" on public.customer_notifications;
create policy "Customers insert own notifications"
  on public.customer_notifications for insert
  to authenticated
  with check (customer_id = auth.uid());

drop policy if exists "Customers mark own notifications read" on public.customer_notifications;
create policy "Customers mark own notifications read"
  on public.customer_notifications for update
  to authenticated
  using (customer_id = auth.uid())
  with check (customer_id = auth.uid());

-- customer_deletion_requests: strictly self-owned inserts/reads (super_admin reads)
drop policy if exists "Customers read own deletion requests" on public.customer_deletion_requests;
create policy "Customers read own deletion requests"
  on public.customer_deletion_requests for select
  to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'super_admin'));

drop policy if exists "Customers submit own deletion requests" on public.customer_deletion_requests;
create policy "Customers submit own deletion requests"
  on public.customer_deletion_requests for insert
  to authenticated
  with check (user_id = auth.uid() and status = 'requested');

-- 8. Public-Safe Discovery Views (NEVER expose drafts, emails, owner_id, notes, staff, or subscriptions)
create or replace view public.public_business_branches as
select
  bb.id,
  bb.business_id,
  bb.branch_name,
  bb.municipality,
  b.province,
  bb.address,
  bb.phone,
  bb.is_active
from public.business_branches bb
join public.businesses b on b.id = bb.business_id
where bb.is_active = true
  and bb.status = 'active'
  and b.status = 'active'
  and not exists (
    select 1
    from (
      select bvr.status
      from public.business_verification_requests bvr
      where bvr.business_id = b.id
      order by bvr.submitted_at desc
      limit 1
    ) latest_ver
    where latest_ver.status in ('rejected', 'correction_requested')
  );

create or replace view public.public_eligible_businesses as
select
  b.id,
  b.business_name,
  b.business_slug,
  b.category,
  b.municipality,
  b.province,
  b.country,
  b.logo_url,
  b.description
from public.businesses b
where b.status = 'active'
  and not exists (
    select 1
    from (
      select bvr.status
      from public.business_verification_requests bvr
      where bvr.business_id = b.id
      order by bvr.submitted_at desc
      limit 1
    ) latest_ver
    where latest_ver.status in ('rejected', 'correction_requested')
  )
  and exists (
    select 1
    from public.loyalty_campaigns lc
    where lc.business_id = b.id
      and lc.status = 'published'
      and (lc.no_expiration = true or lc.ends_at is null or lc.ends_at >= now())
  );

create or replace view public.public_published_loyalty_campaigns as
select
  lc.id,
  lc.business_id,
  b.business_name,
  b.logo_url as business_logo_url,
  b.category as business_category,
  b.municipality as business_municipality,
  b.province as business_province,
  lc.name,
  lc.description,
  lc.status,
  lc.design_config,
  lc.stamp_config,
  lc.reward_config,
  lc.required_stamps,
  lc.no_expiration,
  lc.starts_at,
  lc.ends_at,
  lc.published_at,
  lc.updated_at,
  lv.id as latest_version_id,
  lv.version_number as latest_version_number,
  coalesce(
    (
      select array_agg(lcb.branch_id)
      from public.loyalty_campaign_branches lcb
      join public.business_branches bb on bb.id = lcb.branch_id
      where lcb.campaign_id = lc.id
        and lcb.business_id = lc.business_id
        and bb.is_active = true
        and bb.status = 'active'
    ),
    array[]::uuid[]
  ) as branch_ids
from public.loyalty_campaigns lc
join public.businesses b on b.id = lc.business_id
left join lateral (
  select id, version_number
  from public.loyalty_campaign_versions lcv
  where lcv.campaign_id = lc.id
    and lcv.business_id = lc.business_id
  order by lcv.version_number desc
  limit 1
) lv on true
where lc.status in ('published', 'paused', 'expired', 'archived')
  and b.status = 'active'
  and not exists (
    select 1
    from (
      select bvr.status
      from public.business_verification_requests bvr
      where bvr.business_id = b.id
      order by bvr.submitted_at desc
      limit 1
    ) latest_ver
    where latest_ver.status in ('rejected', 'correction_requested')
  );

grant select on public.public_business_branches to anon, authenticated;
grant select on public.public_eligible_businesses to anon, authenticated;
grant select on public.public_published_loyalty_campaigns to anon, authenticated;

-- 9. Atomic Customer Enrollment RPC (never trusts client customer_id; zero stamps issued)
create or replace function public.enroll_customer_in_loyalty_campaign(p_campaign_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_acct_status text;
  v_camp public.loyalty_campaigns%rowtype;
  v_biz public.businesses%rowtype;
  v_ver_status text;
  v_branch_count integer := 0;
  v_latest_ver_id uuid;
  v_latest_ver_num integer;
  v_existing public.customer_wallet_cards%rowtype;
  v_created public.customer_wallet_cards%rowtype;
  v_now timestamptz := now();
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  if not public.has_role(v_uid, 'customer') then
    raise exception 'Customer authorization is required to enroll in loyalty cards.';
  end if;

  select account_status into v_acct_status
  from public.profiles
  where id = v_uid;

  if v_acct_status = 'suspended' then
    raise exception 'Your account is currently suspended and cannot enroll in campaigns.';
  end if;

  select * into v_camp
  from public.loyalty_campaigns
  where id = p_campaign_id;

  if not found then
    raise exception 'This loyalty campaign does not exist.';
  end if;

  -- Check existing enrollment first (idempotent response)
  select * into v_existing
  from public.customer_wallet_cards
  where customer_id = v_uid
    and campaign_id = v_camp.id;

  if found then
    return jsonb_build_object(
      'wallet_card', to_jsonb(v_existing),
      'already_enrolled', true
    );
  end if;

  if v_camp.status = 'draft' then
    raise exception 'Draft loyalty campaigns are not open for customer enrollment.';
  end if;
  if v_camp.status = 'paused' then
    raise exception 'This loyalty campaign is currently paused.';
  end if;
  if v_camp.status = 'archived' then
    raise exception 'This loyalty campaign has been archived and is unavailable.';
  end if;
  if v_camp.status <> 'published' then
    raise exception 'This loyalty campaign is not eligible for enrollment.';
  end if;
  if v_camp.no_expiration = false and v_camp.ends_at is not null and v_camp.ends_at < v_now then
    raise exception 'This loyalty campaign has expired.';
  end if;

  select * into v_biz
  from public.businesses
  where id = v_camp.business_id;

  if not found or v_biz.status <> 'active' then
    raise exception 'This business is not currently active or eligible.';
  end if;

  select bvr.status into v_ver_status
  from public.business_verification_requests bvr
  where bvr.business_id = v_biz.id
  order by bvr.submitted_at desc
  limit 1;

  if v_ver_status in ('rejected', 'correction_requested') then
    raise exception 'This business is currently pending verification review.';
  end if;

  select count(*) into v_branch_count
  from public.loyalty_campaign_branches lcb
  join public.business_branches bb on bb.id = lcb.branch_id
  where lcb.campaign_id = v_camp.id
    and lcb.business_id = v_biz.id
    and bb.business_id = v_biz.id
    and bb.is_active = true
    and bb.status = 'active';

  if v_branch_count = 0 then
    raise exception 'No active participating branches are assigned to this campaign.';
  end if;

  select id, version_number into v_latest_ver_id, v_latest_ver_num
  from public.loyalty_campaign_versions
  where campaign_id = v_camp.id
    and business_id = v_biz.id
  order by version_number desc
  limit 1;

  insert into public.customer_wallet_cards (
    customer_id,
    campaign_id,
    business_id,
    campaign_version_id,
    campaign_version_number,
    enrollment_status,
    enrolled_at,
    created_at,
    updated_at
  )
  values (
    v_uid,
    v_camp.id,
    v_biz.id,
    v_latest_ver_id,
    v_latest_ver_num,
    'enrolled',
    v_now,
    v_now,
    v_now
  )
  returning * into v_created;

  insert into public.customer_notifications (
    customer_id,
    notification_type,
    title,
    message,
    related_entity_id,
    created_at
  )
  values (
    v_uid,
    'card_added',
    format('Added %s', v_biz.business_name),
    format('"%s" is now in your loyalty wallet (0/%s stamps).', v_camp.name, v_camp.required_stamps),
    v_created.id::text,
    v_now
  );

  return jsonb_build_object(
    'wallet_card', to_jsonb(v_created),
    'already_enrolled', false
  );
end;
$$;

revoke all on function public.enroll_customer_in_loyalty_campaign(uuid) from public;
grant execute on function public.enroll_customer_in_loyalty_campaign(uuid) to authenticated;

-- 10. Wallet Query RPC (resolves immutable version snapshots; strictly auth.uid())
create or replace function public.get_my_wallet_cards()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'wallet_card', to_jsonb(cwc),
        'enrollment_status', cwc.enrollment_status,
        'campaign_status', lc.status,
        'business_status', b.status,
        'business_name', b.business_name,
        'business_logo_url', b.logo_url,
        'business_municipality', b.municipality,
        'business_category', b.category,
        'campaign_name', coalesce(lcv.configuration_snapshot->>'name', lc.name),
        'campaign_description', coalesce(lcv.configuration_snapshot->>'description', lc.description),
        'design_config', coalesce(lcv.configuration_snapshot->'design_config', lc.design_config),
        'stamp_config', coalesce(lcv.configuration_snapshot->'stamp_config', lc.stamp_config),
        'reward_config', coalesce(lcv.configuration_snapshot->'reward_config', lc.reward_config),
        'required_stamps', coalesce((lcv.configuration_snapshot->>'required_stamps')::integer, lc.required_stamps),
        'no_expiration', lc.no_expiration,
        'starts_at', coalesce(lcv.configuration_snapshot->>'starts_at', lc.starts_at::text),
        'ends_at', coalesce(lcv.configuration_snapshot->>'ends_at', lc.ends_at::text),
        'version_number', coalesce(lcv.version_number, cwc.campaign_version_number),
        'eligible_branches', coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', bb.id,
                'business_id', bb.business_id,
                'branch_name', bb.branch_name,
                'municipality', bb.municipality,
                'province', b.province,
                'address', bb.address,
                'phone', bb.phone,
                'is_active', bb.is_active
              )
            )
            from public.loyalty_campaign_branches lcb
            join public.business_branches bb on bb.id = lcb.branch_id
            where lcb.campaign_id = cwc.campaign_id
              and lcb.business_id = cwc.business_id
              and bb.is_active = true
              and bb.status = 'active'
          ),
          '[]'::jsonb
        )
      )
      order by cwc.enrolled_at desc
    ),
    '[]'::jsonb
  )
  from public.customer_wallet_cards cwc
  join public.loyalty_campaigns lc on lc.id = cwc.campaign_id
  join public.businesses b on b.id = cwc.business_id
  left join public.loyalty_campaign_versions lcv
    on lcv.id = cwc.campaign_version_id
   and lcv.campaign_id = cwc.campaign_id
  where cwc.customer_id = auth.uid();
$$;

revoke all on function public.get_my_wallet_cards() from public;
grant execute on function public.get_my_wallet_cards() to authenticated;

-- 11. Storage Bucket for Customer Avatars (2 MB max, owner-folder-scoped RLS)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'customer-avatars',
  'customer-avatars',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "Public reads customer avatars" on storage.objects;
create policy "Public reads customer avatars"
  on storage.objects for select
  using (bucket_id = 'customer-avatars');

drop policy if exists "Customers upload own avatar" on storage.objects;
create policy "Customers upload own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'customer-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Customers update own avatar" on storage.objects;
create policy "Customers update own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'customer-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'customer-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Customers delete own avatar" on storage.objects;
create policy "Customers delete own avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'customer-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
