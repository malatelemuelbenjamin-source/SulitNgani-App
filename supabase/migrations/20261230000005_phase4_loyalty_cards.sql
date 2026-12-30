-- =============================================================================
-- SulitNgani Phase 4: Digital Loyalty Card Designer & Campaign Lifecycle
-- Incremental migration preserving all Phase 1, Turn 2, Phase 2, and Phase 3 records.
-- Run AFTER 20261229000001_phase1_foundation.sql,
--           20261229000002_full_platform.sql,
--           20261229000003_phase2_super_admin.sql, and
--           20261229000004_phase3_business_management.sql
-- =============================================================================

-- 1. Permission helper (strictly scoped to one business; never cross-tenant)
create or replace function public.has_business_permission(
  check_business_id uuid,
  check_user_id uuid,
  check_permission text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (
    public.has_role(check_user_id, 'super_admin')
    or public.is_business_owner(check_business_id, check_user_id)
    or exists (
      select 1
      from public.business_staff_records sr
      join public.business_role_permissions rp on rp.role = sr.role
      where sr.business_id = check_business_id
        and sr.user_id = check_user_id
        and sr.status = 'active'
        and rp.permission_key = check_permission
    )
  );
$$;

-- 2. Core Loyalty Campaigns table
create table if not exists public.loyalty_campaigns (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  name text not null check (char_length(trim(name)) >= 3 and char_length(name) <= 80),
  description text not null default '' check (char_length(description) <= 400),
  internal_ref text check (internal_ref is null or (char_length(trim(internal_ref)) <= 40 and internal_ref ~ '^[A-Za-z0-9_-]+$')),
  program_type text not null default 'digital_stamp_card' check (program_type in ('digital_stamp_card')),
  status text not null default 'draft' check (status in ('draft', 'published', 'paused', 'archived', 'expired')),
  design_config jsonb not null default '{}'::jsonb,
  stamp_config jsonb not null default '{}'::jsonb,
  reward_config jsonb not null default '{}'::jsonb,
  required_stamps integer not null default 10 check (required_stamps between 3 and 30),
  branch_assignment_mode text not null default 'all_active' check (branch_assignment_mode in ('all_active', 'selected', 'single')),
  no_expiration boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  updated_by uuid not null references auth.users (id) on delete restrict,
  published_at timestamptz,
  paused_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_loyalty_campaigns_dates check (
    no_expiration = true
    or ends_at is null
    or starts_at is null
    or ends_at >= starts_at
  )
);

create unique index if not exists uq_loyalty_campaigns_internal_ref
  on public.loyalty_campaigns (business_id, upper(internal_ref))
  where internal_ref is not null;

create index if not exists idx_loyalty_campaigns_business_status
  on public.loyalty_campaigns (business_id, status, updated_at desc);

create index if not exists idx_loyalty_campaigns_business_created
  on public.loyalty_campaigns (business_id, created_at desc);

drop trigger if exists trg_loyalty_campaigns_updated_at on public.loyalty_campaigns;
create trigger trg_loyalty_campaigns_updated_at
  before update on public.loyalty_campaigns
  for each row execute function public.set_updated_at();

-- 3. Campaign Branch Assignments
create table if not exists public.loyalty_campaign_branches (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.loyalty_campaigns (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  branch_id uuid not null references public.business_branches (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint uq_loyalty_campaign_branch unique (campaign_id, branch_id)
);

create index if not exists idx_lcb_business on public.loyalty_campaign_branches (business_id);
create index if not exists idx_lcb_campaign on public.loyalty_campaign_branches (campaign_id);
create index if not exists idx_lcb_branch on public.loyalty_campaign_branches (branch_id);

-- Enforce strict cross-tenant integrity on branch assignment rows
create or replace function public.enforce_campaign_branch_tenant()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_camp_biz uuid;
  v_branch_biz uuid;
begin
  select business_id into v_camp_biz
  from public.loyalty_campaigns
  where id = new.campaign_id;

  select business_id into v_branch_biz
  from public.business_branches
  where id = new.branch_id;

  if v_camp_biz is null or v_branch_biz is null then
    raise exception 'Campaign or branch does not exist.';
  end if;

  if v_camp_biz <> new.business_id or v_branch_biz <> new.business_id then
    raise exception 'Cross-business branch assignment is not permitted.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_lcb_tenant_check on public.loyalty_campaign_branches;
create trigger trg_lcb_tenant_check
  before insert or update on public.loyalty_campaign_branches
  for each row execute function public.enforce_campaign_branch_tenant();

-- 4. Immutable Campaign Versions (snapshots created on publish and paused rule edits)
create table if not exists public.loyalty_campaign_versions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.loyalty_campaigns (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  version_number integer not null check (version_number >= 1),
  configuration_snapshot jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint uq_loyalty_campaign_version unique (campaign_id, version_number)
);

create index if not exists idx_lcv_business_campaign
  on public.loyalty_campaign_versions (business_id, campaign_id, version_number desc);

-- 5. Append-Only Campaign Lifecycle Events
create table if not exists public.loyalty_campaign_events (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.loyalty_campaigns (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  event_type text not null check (
    event_type in (
      'campaign_created',
      'draft_updated',
      'campaign_published',
      'campaign_paused',
      'campaign_resumed',
      'campaign_archived',
      'campaign_duplicated',
      'branches_updated',
      'campaign_updated'
    )
  ),
  previous_status text,
  new_status text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_lce_business_campaign_created
  on public.loyalty_campaign_events (business_id, campaign_id, created_at desc);

-- 6. Anti-tamper lifecycle guard (forces publish via transactional RPC & locks published rules)
create or replace function public.protect_loyalty_campaign_lifecycle()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow security-definer RPCs running with explicit session guard flag
  if current_setting('app.sulitngani_publish_rpc', true) = 'true' then
    return new;
  end if;

  if auth.uid() is not null and not public.has_role(auth.uid(), 'super_admin') then
    if old.business_id <> new.business_id then
      raise exception 'Campaign business ownership cannot be changed.';
    end if;

    if old.status = 'archived' then
      raise exception 'Archived campaigns cannot be modified. Duplicate into a new draft instead.';
    end if;

    if old.status = 'draft' and new.status = 'published' then
      raise exception 'Draft campaigns must be published via the publish_loyalty_campaign RPC.';
    end if;

    if old.status = 'published' and (
      new.required_stamps is distinct from old.required_stamps
      or (new.reward_config->>'reward_type') is distinct from (old.reward_config->>'reward_type')
      or (new.reward_config->>'discount_amount_php') is distinct from (old.reward_config->>'discount_amount_php')
      or (new.reward_config->>'discount_percentage') is distinct from (old.reward_config->>'discount_percentage')
      or (new.reward_config->>'max_discount_amount_php') is distinct from (old.reward_config->>'max_discount_amount_php')
      or (new.reward_config->>'minimum_purchase_php') is distinct from (old.reward_config->>'minimum_purchase_php')
      or (new.reward_config->>'validity_days') is distinct from (old.reward_config->>'validity_days')
    ) then
      raise exception 'Material stamp or reward rules cannot be altered on a published campaign.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_loyalty_campaigns_protect_lifecycle on public.loyalty_campaigns;
create trigger trg_loyalty_campaigns_protect_lifecycle
  before update on public.loyalty_campaigns
  for each row execute function public.protect_loyalty_campaign_lifecycle();

-- 7. Seed Phase 4 Loyalty Permissions (idempotent; preserves existing custom overrides)
insert into public.business_permissions (key, label, category, is_active_phase, phase_label)
values
  ('loyalty.view', 'View Loyalty Campaigns', 'Loyalty', true, 'Phase 4'),
  ('loyalty.create', 'Create Loyalty Card Drafts', 'Loyalty', true, 'Phase 4'),
  ('loyalty.edit', 'Edit Loyalty Campaigns', 'Loyalty', true, 'Phase 4'),
  ('loyalty.publish', 'Publish Loyalty Campaigns', 'Loyalty', true, 'Phase 4'),
  ('loyalty.pause', 'Pause & Resume Campaigns', 'Loyalty', true, 'Phase 4'),
  ('loyalty.archive', 'Archive Loyalty Campaigns', 'Loyalty', true, 'Phase 4'),
  ('loyalty.duplicate', 'Duplicate Loyalty Campaigns', 'Loyalty', true, 'Phase 4'),
  ('loyalty.assign_branches', 'Assign Campaign Branches', 'Loyalty', true, 'Phase 4')
on conflict (key) do nothing;

insert into public.business_role_permissions (role, permission_key)
values
  ('business_owner', 'loyalty.view'),
  ('business_owner', 'loyalty.create'),
  ('business_owner', 'loyalty.edit'),
  ('business_owner', 'loyalty.publish'),
  ('business_owner', 'loyalty.pause'),
  ('business_owner', 'loyalty.archive'),
  ('business_owner', 'loyalty.duplicate'),
  ('business_owner', 'loyalty.assign_branches'),
  ('branch_manager', 'loyalty.view'),
  ('branch_manager', 'loyalty.assign_branches'),
  ('viewer', 'loyalty.view')
on conflict (role, permission_key) do nothing;

-- 8. Atomic Publish RPC (enforces RBAC, verification, plan limits, dates & active branches)
create or replace function public.publish_loyalty_campaign(p_campaign_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_camp public.loyalty_campaigns%rowtype;
  v_biz_status text;
  v_ver_status text;
  v_plan_code text := 'STARTER';
  v_max_campaigns integer := 2;
  v_sub_status text := 'none';
  v_active_count integer := 0;
  v_branch_count integer := 0;
  v_inactive_branch_count integer := 0;
  v_branch_ids jsonb := '[]'::jsonb;
  v_next_version integer := 1;
  v_theme_id text;
  v_actor_name text := 'Authorized User';
  v_now timestamptz := now();
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_camp
  from public.loyalty_campaigns
  where id = p_campaign_id
  for update;

  if not found then
    raise exception 'Campaign not found.';
  end if;

  if not public.has_business_permission(v_camp.business_id, v_uid, 'loyalty.publish') then
    raise exception 'You do not have permission to publish loyalty campaigns for this business.';
  end if;

  if v_camp.status = 'published' then
    raise exception 'This campaign is already published.';
  end if;

  if v_camp.status <> 'draft' then
    raise exception 'Only draft campaigns can be published.';
  end if;

  select status into v_biz_status
  from public.businesses
  where id = v_camp.business_id;

  if v_biz_status is distinct from 'active' then
    raise exception 'Your business must be verified and active before publishing loyalty campaigns.';
  end if;

  select status into v_ver_status
  from public.business_verification_requests
  where business_id = v_camp.business_id
  order by submitted_at desc
  limit 1;

  if v_ver_status in ('rejected', 'correction_requested') then
    raise exception 'Resolve pending verification requests with Super Admin before publishing.';
  end if;

  select s.status, upper(sp.code), sp.max_campaigns
    into v_sub_status, v_plan_code, v_max_campaigns
  from public.subscriptions s
  join public.subscription_plans sp on sp.id = s.plan_id
  where s.business_id = v_camp.business_id
  limit 1;

  if v_sub_status not in ('active', 'trial') then
    raise exception 'Your subscription status (%) is not eligible to publish campaigns.', v_sub_status;
  end if;

  select count(*) into v_active_count
  from public.loyalty_campaigns
  where business_id = v_camp.business_id
    and status in ('published', 'paused')
    and (no_expiration = true or ends_at is null or ends_at >= v_now);

  if v_active_count >= v_max_campaigns then
    raise exception 'Campaign limit reached for your plan (%/%). Archive a campaign or request a plan upgrade.', v_active_count, v_max_campaigns;
  end if;

  v_theme_id := coalesce(v_camp.design_config->>'theme_id', '');
  if v_plan_code = 'STARTER' and v_theme_id in ('premium_gold', 'modern_lavender', 'elegant_black', 'custom') then
    raise exception 'The selected theme requires a Business or Premium plan.';
  end if;

  if char_length(trim(v_camp.name)) < 3 then
    raise exception 'Campaign name must be at least 3 characters.';
  end if;

  if v_camp.required_stamps < 3 or v_camp.required_stamps > 30 then
    raise exception 'Required stamps must be between 3 and 30.';
  end if;

  if not v_camp.no_expiration then
    if v_camp.ends_at is null then
      raise exception 'Select an end date or enable no expiration.';
    end if;
    if v_camp.starts_at is not null and v_camp.ends_at < v_camp.starts_at then
      raise exception 'End date cannot be earlier than start date.';
    end if;
  end if;

  if char_length(trim(coalesce(v_camp.reward_config->>'reward_name', ''))) < 2 then
    raise exception 'Reward name is required before publishing.';
  end if;

  select count(*) into v_branch_count
  from public.loyalty_campaign_branches lcb
  join public.business_branches bb on bb.id = lcb.branch_id
  where lcb.campaign_id = v_camp.id
    and lcb.business_id = v_camp.business_id
    and bb.business_id = v_camp.business_id
    and bb.is_active = true
    and bb.status = 'active';

  if v_branch_count = 0 then
    raise exception 'Assign at least one active branch before publishing.';
  end if;

  select count(*) into v_inactive_branch_count
  from public.loyalty_campaign_branches lcb
  join public.business_branches bb on bb.id = lcb.branch_id
  where lcb.campaign_id = v_camp.id
    and (bb.business_id <> v_camp.business_id or bb.is_active = false or bb.status <> 'active');

  if v_inactive_branch_count > 0 then
    raise exception 'Remove inactive or invalid branches before publishing.';
  end if;

  select coalesce(jsonb_agg(lcb.branch_id), '[]'::jsonb) into v_branch_ids
  from public.loyalty_campaign_branches lcb
  where lcb.campaign_id = v_camp.id
    and lcb.business_id = v_camp.business_id;

  select coalesce(max(version_number), 0) + 1 into v_next_version
  from public.loyalty_campaign_versions
  where campaign_id = v_camp.id;

  select coalesce(full_name, 'Authorized User') into v_actor_name
  from public.profiles
  where id = v_uid;

  perform set_config('app.sulitngani_publish_rpc', 'true', true);

  update public.loyalty_campaigns
  set status = 'published',
      published_at = v_now,
      updated_by = v_uid,
      updated_at = v_now
  where id = v_camp.id;

  insert into public.loyalty_campaign_versions (
    campaign_id, business_id, version_number, configuration_snapshot, created_by, created_at
  )
  values (
    v_camp.id,
    v_camp.business_id,
    v_next_version,
    jsonb_build_object(
      'name', v_camp.name,
      'description', v_camp.description,
      'design_config', v_camp.design_config,
      'stamp_config', v_camp.stamp_config,
      'reward_config', v_camp.reward_config,
      'required_stamps', v_camp.required_stamps,
      'starts_at', v_camp.starts_at,
      'ends_at', v_camp.ends_at,
      'branch_ids', v_branch_ids
    ),
    v_uid,
    v_now
  );

  insert into public.loyalty_campaign_events (
    campaign_id, business_id, actor_id, event_type, previous_status, new_status, metadata, created_at
  )
  values (
    v_camp.id,
    v_camp.business_id,
    v_uid,
    'campaign_published',
    'draft',
    'published',
    jsonb_build_object('version', v_next_version, 'branch_count', v_branch_count),
    v_now
  );

  insert into public.business_activity_logs (
    business_id, actor_id, actor_name, action, target_type, target_id, description, created_at
  )
  values (
    v_camp.business_id,
    v_uid,
    v_actor_name,
    'loyalty_campaign_published',
    'loyalty_campaign',
    v_camp.id::text,
    format('Published loyalty campaign "%s" across %s active branch(es).', v_camp.name, v_branch_count),
    v_now
  );

  return jsonb_build_object(
    'campaign_id', v_camp.id,
    'status', 'published',
    'version', v_next_version,
    'published_at', v_now
  );
end;
$$;

revoke all on function public.publish_loyalty_campaign(uuid) from public;
grant execute on function public.publish_loyalty_campaign(uuid) to authenticated;

-- 9. Strict Row-Level Security (zero anon/customer access to private campaigns/drafts)
alter table public.loyalty_campaigns enable row level security;
alter table public.loyalty_campaign_branches enable row level security;
alter table public.loyalty_campaign_versions enable row level security;
alter table public.loyalty_campaign_events enable row level security;

-- loyalty_campaigns
drop policy if exists "Authorized business members read campaigns" on public.loyalty_campaigns;
create policy "Authorized business members read campaigns"
  on public.loyalty_campaigns for select
  to authenticated
  using (public.has_business_permission(business_id, auth.uid(), 'loyalty.view'));

drop policy if exists "Authorized members create draft campaigns" on public.loyalty_campaigns;
create policy "Authorized members create draft campaigns"
  on public.loyalty_campaigns for insert
  to authenticated
  with check (
    public.has_business_permission(business_id, auth.uid(), 'loyalty.create')
    and status = 'draft'
    and created_by = auth.uid()
    and updated_by = auth.uid()
  );

drop policy if exists "Authorized members update campaigns" on public.loyalty_campaigns;
create policy "Authorized members update campaigns"
  on public.loyalty_campaigns for update
  to authenticated
  using (
    public.has_business_permission(business_id, auth.uid(), 'loyalty.edit')
    or public.has_business_permission(business_id, auth.uid(), 'loyalty.pause')
    or public.has_business_permission(business_id, auth.uid(), 'loyalty.archive')
  )
  with check (
    updated_by = auth.uid()
    and (
      public.has_business_permission(business_id, auth.uid(), 'loyalty.edit')
      or public.has_business_permission(business_id, auth.uid(), 'loyalty.pause')
      or public.has_business_permission(business_id, auth.uid(), 'loyalty.archive')
    )
  );

-- loyalty_campaign_branches
drop policy if exists "Authorized members read campaign branches" on public.loyalty_campaign_branches;
create policy "Authorized members read campaign branches"
  on public.loyalty_campaign_branches for select
  to authenticated
  using (public.has_business_permission(business_id, auth.uid(), 'loyalty.view'));

drop policy if exists "Authorized members manage campaign branches" on public.loyalty_campaign_branches;
create policy "Authorized members manage campaign branches"
  on public.loyalty_campaign_branches for all
  to authenticated
  using (
    public.has_business_permission(business_id, auth.uid(), 'loyalty.assign_branches')
    or public.has_business_permission(business_id, auth.uid(), 'loyalty.create')
    or public.has_business_permission(business_id, auth.uid(), 'loyalty.edit')
  )
  with check (
    public.has_business_permission(business_id, auth.uid(), 'loyalty.assign_branches')
    or public.has_business_permission(business_id, auth.uid(), 'loyalty.create')
    or public.has_business_permission(business_id, auth.uid(), 'loyalty.edit')
  );

-- loyalty_campaign_versions (append-only via authorized server RPC or owner/editor; no update/delete)
drop policy if exists "Authorized members read campaign versions" on public.loyalty_campaign_versions;
create policy "Authorized members read campaign versions"
  on public.loyalty_campaign_versions for select
  to authenticated
  using (public.has_business_permission(business_id, auth.uid(), 'loyalty.view'));

drop policy if exists "Authorized members insert campaign versions" on public.loyalty_campaign_versions;
create policy "Authorized members insert campaign versions"
  on public.loyalty_campaign_versions for insert
  to authenticated
  with check (
    public.has_business_permission(business_id, auth.uid(), 'loyalty.edit')
    and created_by = auth.uid()
  );

-- loyalty_campaign_events (append-only; no update/delete)
drop policy if exists "Authorized members read campaign events" on public.loyalty_campaign_events;
create policy "Authorized members read campaign events"
  on public.loyalty_campaign_events for select
  to authenticated
  using (public.has_business_permission(business_id, auth.uid(), 'loyalty.view'));

drop policy if exists "Authorized members insert campaign events" on public.loyalty_campaign_events;
create policy "Authorized members insert campaign events"
  on public.loyalty_campaign_events for insert
  to authenticated
  with check (
    actor_id = auth.uid()
    and (
      public.has_business_permission(business_id, auth.uid(), 'loyalty.view')
      or public.has_business_permission(business_id, auth.uid(), 'loyalty.create')
      or public.has_business_permission(business_id, auth.uid(), 'loyalty.edit')
      or public.has_business_permission(business_id, auth.uid(), 'loyalty.publish')
      or public.has_business_permission(business_id, auth.uid(), 'loyalty.pause')
      or public.has_business_permission(business_id, auth.uid(), 'loyalty.archive')
    )
  );
