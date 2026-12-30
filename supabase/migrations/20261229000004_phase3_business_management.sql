-- =============================================================================
-- SulitNgani Phase 3: Business Management, Multi-Branch & Staff System
-- Incremental migration preserving all Phase 1, Turn 2, and Phase 2 records.
-- Run AFTER 20261229000001_phase1_foundation.sql,
--           20261229000002_full_platform.sql, and
--           20261229000003_phase2_super_admin.sql
-- =============================================================================

-- 1. Helper: Check if user owns a given business
create or replace function public.is_business_owner(check_business_id uuid, check_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.businesses
    where id = check_business_id
      and owner_id = check_user_id
  );
$$;

-- 2. Extend public.business_branches with Phase 3 metadata columns
alter table public.business_branches
  add column if not exists branch_code text,
  add column if not exists branch_type text not null default 'regular'
    check (branch_type in ('main', 'regular', 'satellite', 'kiosk', 'other')),
  add column if not exists province text not null default 'Marinduque',
  add column if not exists barangay text not null default '',
  add column if not exists landmark text,
  add column if not exists logo_url text,
  add column if not exists description text,
  add column if not exists latitude numeric(9, 6),
  add column if not exists longitude numeric(9, 6),
  add column if not exists is_main_branch boolean not null default false,
  add column if not exists status text not null default 'active'
    check (status in ('active', 'inactive')),
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists trg_business_branches_updated_at on public.business_branches;
create trigger trg_business_branches_updated_at
  before update on public.business_branches
  for each row execute function public.set_updated_at();

-- Backfill unique branch_code only for rows lacking one
update public.business_branches
set branch_code = upper('BR-' || left(replace(id::text, '-', ''), 8))
where branch_code is null or trim(branch_code) = '';

create unique index if not exists uq_business_branches_code
  on public.business_branches (business_id, lower(branch_code))
  where branch_code is not null;

-- Enforce at most ONE main branch per business
create unique index if not exists uq_business_branches_single_main
  on public.business_branches (business_id)
  where is_main_branch = true;

-- 3. Branch operating hours
create table if not exists public.branch_operating_hours (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.business_branches (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  day_of_week text not null check (
    day_of_week in ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')
  ),
  opening_time time not null default '08:00',
  closing_time time not null default '18:00',
  is_closed boolean not null default false,
  is_24_hours boolean not null default false,
  unique (branch_id, day_of_week)
);

create index if not exists idx_branch_hours_business on public.branch_operating_hours (business_id);

-- 4. Business extended settings & branding preferences
create table if not exists public.business_settings (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  email text not null default '',
  contact_number text not null default '',
  facebook_url text not null default '',
  website_url text not null default '',
  barangay text not null default '',
  street_address text not null default '',
  landmark text not null default '',
  default_branch_id uuid references public.business_branches (id) on delete set null,
  primary_color text not null default '#087F5B',
  secondary_color text not null default '#F5B942',
  timezone text not null default 'Asia/Manila',
  currency text not null default 'PHP',
  notify_approvals boolean not null default true,
  notify_staff boolean not null default true,
  notify_subscriptions boolean not null default true,
  operating_hours jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_business_settings_updated_at on public.business_settings;
create trigger trg_business_settings_updated_at
  before update on public.business_settings
  for each row execute function public.set_updated_at();

-- 5. Business onboarding drafts (6-step wizard persistence)
create table if not exists public.business_onboarding_drafts (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  current_step integer not null default 1 check (current_step >= 1 and current_step <= 6),
  completed boolean not null default false,
  submitted_at timestamptz,
  draft_payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_business_onboarding_updated_at on public.business_onboarding_drafts;
create trigger trg_business_onboarding_updated_at
  before update on public.business_onboarding_drafts
  for each row execute function public.set_updated_at();

-- 6. Business staff records & branch assignments (separate from platform roles)
create table if not exists public.business_staff_records (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  full_name text not null,
  email text not null,
  role text not null check (role in ('business_owner', 'branch_manager', 'cashier', 'staff', 'viewer')),
  status text not null default 'active' check (status in ('invited', 'active', 'inactive', 'suspended')),
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, lower(email))
);

create index if not exists idx_biz_staff_business on public.business_staff_records (business_id);
create index if not exists idx_biz_staff_user on public.business_staff_records (user_id);

drop trigger if exists trg_business_staff_updated_at on public.business_staff_records;
create trigger trg_business_staff_updated_at
  before update on public.business_staff_records
  for each row execute function public.set_updated_at();

create table if not exists public.business_staff_branches (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.business_staff_records (id) on delete cascade,
  branch_id uuid not null references public.business_branches (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  assigned_at timestamptz not null default now(),
  unique (staff_id, branch_id)
);

create index if not exists idx_staff_branches_business on public.business_staff_branches (business_id);
create index if not exists idx_staff_branches_branch on public.business_staff_branches (branch_id);

-- 7. Single-use expiring staff invitations (stores SHA-256 hash ONLY)
create table if not exists public.business_staff_invitations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  full_name text not null,
  email text not null,
  invited_by uuid not null references auth.users (id) on delete restrict,
  role text not null check (role in ('branch_manager', 'cashier', 'staff', 'viewer')),
  branch_id uuid references public.business_branches (id) on delete set null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'expired', 'revoked')),
  accepted_by_user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_staff_invites_business on public.business_staff_invitations (business_id);
create index if not exists idx_staff_invites_email on public.business_staff_invitations (lower(email));
create index if not exists idx_staff_invites_status on public.business_staff_invitations (status);

drop trigger if exists trg_staff_invitations_updated_at on public.business_staff_invitations;
create trigger trg_staff_invitations_updated_at
  before update on public.business_staff_invitations
  for each row execute function public.set_updated_at();

-- 8. Business permissions catalog & role-permission mapping
create table if not exists public.business_permissions (
  key text primary key,
  label text not null,
  category text not null,
  is_active_phase boolean not null default true,
  phase_label text not null default 'Phase 3'
);

insert into public.business_permissions (key, label, category, is_active_phase, phase_label)
values
  ('view_business_profile', 'View Business Profile', 'Business', true, 'Phase 3'),
  ('edit_business_profile', 'Edit Business Profile', 'Business', true, 'Phase 3'),
  ('view_branches', 'View Branches', 'Branches', true, 'Phase 3'),
  ('create_branches', 'Create Branches', 'Branches', true, 'Phase 3'),
  ('edit_branches', 'Edit Branches', 'Branches', true, 'Phase 3'),
  ('manage_staff', 'Manage Staff Members', 'Staff', true, 'Phase 3'),
  ('invite_staff', 'Create & Revoke Staff Invitations', 'Staff', true, 'Phase 3'),
  ('assign_staff_branches', 'Assign Staff to Branches', 'Staff', true, 'Phase 3'),
  ('view_activity_logs', 'View Business Activity Logs', 'System', true, 'Phase 3'),
  ('view_subscription', 'View Subscription & Plan Usage', 'System', true, 'Phase 3'),
  ('manage_settings', 'Manage Business Settings', 'System', true, 'Phase 3'),
  ('create_loyalty_cards', 'Create Loyalty Cards', 'Loyalty (Future)', false, 'Phase 4'),
  ('edit_loyalty_cards', 'Edit Loyalty Cards', 'Loyalty (Future)', false, 'Phase 4'),
  ('issue_stamps', 'Issue Customer Stamps', 'Loyalty (Future)', false, 'Phase 5'),
  ('redeem_rewards', 'Redeem Customer Rewards', 'Loyalty (Future)', false, 'Phase 6'),
  ('manage_promotions', 'Manage Promotions', 'Loyalty (Future)', false, 'Phase 7'),
  ('view_customer_records', 'View Customer Records', 'Loyalty (Future)', false, 'Phase 8'),
  ('view_analytics', 'View Business Analytics', 'Loyalty (Future)', false, 'Phase 9')
on conflict (key) do nothing;

create table if not exists public.business_role_permissions (
  role text not null check (role in ('business_owner', 'branch_manager', 'cashier', 'staff', 'viewer')),
  permission_key text not null references public.business_permissions (key) on delete cascade,
  primary key (role, permission_key)
);

-- Seed baseline matrix aligned with src/services/businessStore.ts
insert into public.business_role_permissions (role, permission_key)
values
  ('business_owner', 'view_business_profile'),
  ('business_owner', 'edit_business_profile'),
  ('business_owner', 'view_branches'),
  ('business_owner', 'create_branches'),
  ('business_owner', 'edit_branches'),
  ('business_owner', 'manage_staff'),
  ('business_owner', 'invite_staff'),
  ('business_owner', 'assign_staff_branches'),
  ('business_owner', 'view_activity_logs'),
  ('business_owner', 'view_subscription'),
  ('business_owner', 'manage_settings'),
  ('branch_manager', 'view_business_profile'),
  ('branch_manager', 'view_branches'),
  ('branch_manager', 'edit_branches'),
  ('branch_manager', 'manage_staff'),
  ('branch_manager', 'assign_staff_branches'),
  ('branch_manager', 'view_activity_logs'),
  ('branch_manager', 'view_subscription'),
  ('cashier', 'view_business_profile'),
  ('cashier', 'view_branches'),
  ('staff', 'view_business_profile'),
  ('staff', 'view_branches'),
  ('viewer', 'view_business_profile'),
  ('viewer', 'view_branches'),
  ('viewer', 'view_activity_logs')
on conflict (role, permission_key) do nothing;

-- 9. Read-only business activity logs
create table if not exists public.business_activity_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  actor_name text not null,
  branch_id uuid references public.business_branches (id) on delete set null,
  branch_name text,
  action text not null,
  target_type text not null,
  target_id text,
  description text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_biz_activity_business_created
  on public.business_activity_logs (business_id, created_at desc);

-- 10. Plan-limit enforcement helper (dynamic read from subscriptions + subscription_plans)
create or replace function public.check_business_branch_limit(target_business_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_max_branches integer := 1;
  v_active_count integer := 0;
begin
  select coalesce(sp.max_branches, 1)
    into v_max_branches
  from public.subscriptions s
  join public.subscription_plans sp on sp.id = s.plan_id
  where s.business_id = target_business_id
    and s.status in ('active', 'trial')
  limit 1;

  select count(*)
    into v_active_count
  from public.business_branches
  where business_id = target_business_id
    and status = 'active'
    and is_active = true;

  return v_active_count < v_max_branches;
end;
$$;

-- 11. Row-Level Security Policies (strict multi-tenant isolation)
alter table public.branch_operating_hours enable row level security;
alter table public.business_settings enable row level security;
alter table public.business_onboarding_drafts enable row level security;
alter table public.business_staff_records enable row level security;
alter table public.business_staff_branches enable row level security;
alter table public.business_staff_invitations enable row level security;
alter table public.business_permissions enable row level security;
alter table public.business_role_permissions enable row level security;
alter table public.business_activity_logs enable row level security;

-- business_branches (Phase 3 CRUD policies)
drop policy if exists "Business members view own branches" on public.business_branches;
create policy "Business members view own branches"
  on public.business_branches for select
  using (
    public.is_business_owner(business_id, auth.uid())
    or public.is_business_member(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

drop policy if exists "Business owners manage own branches" on public.business_branches;
create policy "Business owners manage own branches"
  on public.business_branches for all
  using (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  )
  with check (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

-- branch_operating_hours
drop policy if exists "Members read branch hours" on public.branch_operating_hours;
create policy "Members read branch hours"
  on public.branch_operating_hours for select
  using (
    public.is_business_owner(business_id, auth.uid())
    or public.is_business_member(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

drop policy if exists "Owners manage branch hours" on public.branch_operating_hours;
create policy "Owners manage branch hours"
  on public.branch_operating_hours for all
  using (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  )
  with check (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

-- business_settings
drop policy if exists "Owners and members read business settings" on public.business_settings;
create policy "Owners and members read business settings"
  on public.business_settings for select
  using (
    public.is_business_owner(business_id, auth.uid())
    or public.is_business_member(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

drop policy if exists "Owners manage business settings" on public.business_settings;
create policy "Owners manage business settings"
  on public.business_settings for all
  using (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  )
  with check (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

-- business_onboarding_drafts
drop policy if exists "Owners manage own onboarding draft" on public.business_onboarding_drafts;
create policy "Owners manage own onboarding draft"
  on public.business_onboarding_drafts for all
  using (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  )
  with check (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

-- business_staff_records & branch assignments
drop policy if exists "Business members view staff roster" on public.business_staff_records;
create policy "Business members view staff roster"
  on public.business_staff_records for select
  using (
    public.is_business_owner(business_id, auth.uid())
    or public.is_business_member(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

drop policy if exists "Owners manage staff roster" on public.business_staff_records;
create policy "Owners manage staff roster"
  on public.business_staff_records for all
  using (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  )
  with check (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

drop policy if exists "Members read staff branches" on public.business_staff_branches;
create policy "Members read staff branches"
  on public.business_staff_branches for select
  using (
    public.is_business_owner(business_id, auth.uid())
    or public.is_business_member(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

drop policy if exists "Owners manage staff branches" on public.business_staff_branches;
create policy "Owners manage staff branches"
  on public.business_staff_branches for all
  using (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  )
  with check (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

-- business_staff_invitations (owners manage; recipients cannot enumerate other businesses)
drop policy if exists "Owners manage staff invitations" on public.business_staff_invitations;
create policy "Owners manage staff invitations"
  on public.business_staff_invitations for all
  using (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  )
  with check (
    public.is_business_owner(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

-- permissions catalog (read-only for authenticated users)
drop policy if exists "Authenticated read permissions catalog" on public.business_permissions;
create policy "Authenticated read permissions catalog"
  on public.business_permissions for select
  to authenticated
  using (true);

drop policy if exists "Authenticated read role permissions" on public.business_role_permissions;
create policy "Authenticated read role permissions"
  on public.business_role_permissions for select
  to authenticated
  using (true);

-- business_activity_logs (append-only for business members; no update/delete)
drop policy if exists "Business members read own activity logs" on public.business_activity_logs;
create policy "Business members read own activity logs"
  on public.business_activity_logs for select
  using (
    public.is_business_owner(business_id, auth.uid())
    or public.is_business_member(business_id, auth.uid())
    or public.has_role(auth.uid(), 'super_admin')
  );

drop policy if exists "Business members insert own activity logs" on public.business_activity_logs;
create policy "Business members insert own activity logs"
  on public.business_activity_logs for insert
  with check (
    (public.is_business_owner(business_id, auth.uid())
      or public.is_business_member(business_id, auth.uid())
      or public.has_role(auth.uid(), 'super_admin'))
    and actor_id = auth.uid()
  );
