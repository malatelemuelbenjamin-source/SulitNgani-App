-- =============================================================================
-- SulitNgani Phase 8: Digital Coupons, Promotions, Discount Campaigns & Referral System
-- Incremental migration preserving all Phase 1–7 records and migrations.
-- Run AFTER 20261230000008_phase7_reward_redemption.sql
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. Seed Phase 8 business permissions & default role matrix
insert into public.business_permissions (key, label, category, is_active_phase, phase_label)
values
  ('promotions.view', 'View Promotions & Metrics', 'Promotions & Coupons', true, 'Phase 8'),
  ('promotions.create', 'Create Promotional Campaigns', 'Promotions & Coupons', true, 'Phase 8'),
  ('promotions.edit', 'Edit Promotional Campaigns', 'Promotions & Coupons', true, 'Phase 8'),
  ('promotions.publish', 'Publish Promotional Campaigns', 'Promotions & Coupons', true, 'Phase 8'),
  ('promotions.pause', 'Pause & Archive Promotions', 'Promotions & Coupons', true, 'Phase 8'),
  ('coupons.view', 'View Issued Digital Coupons', 'Promotions & Coupons', true, 'Phase 8'),
  ('coupons.redeem', 'Verify & Redeem Digital Coupons', 'Promotions & Coupons', true, 'Phase 8'),
  ('coupons.reverse', 'Reverse Coupon Redemptions', 'Promotions & Coupons', true, 'Phase 8'),
  ('coupons.history', 'View Coupon Redemption Ledger', 'Promotions & Coupons', true, 'Phase 8'),
  ('referrals.view', 'View Referral Campaigns & Tracking', 'Referrals', true, 'Phase 8'),
  ('referrals.manage', 'Manage & Qualify Referrals', 'Referrals', true, 'Phase 8'),
  ('referrals.history', 'View Referral History', 'Referrals', true, 'Phase 8')
on conflict (key) do nothing;

update public.business_permissions
set is_active_phase = true, phase_label = 'Phase 8'
where key = 'manage_promotions';

insert into public.business_role_permissions (role, permission_key)
values
  ('business_owner', 'promotions.view'),
  ('business_owner', 'promotions.create'),
  ('business_owner', 'promotions.edit'),
  ('business_owner', 'promotions.publish'),
  ('business_owner', 'promotions.pause'),
  ('business_owner', 'coupons.view'),
  ('business_owner', 'coupons.redeem'),
  ('business_owner', 'coupons.reverse'),
  ('business_owner', 'coupons.history'),
  ('business_owner', 'referrals.view'),
  ('business_owner', 'referrals.manage'),
  ('business_owner', 'referrals.history'),
  ('branch_manager', 'coupons.view'),
  ('branch_manager', 'coupons.redeem'),
  ('branch_manager', 'coupons.reverse'),
  ('branch_manager', 'coupons.history'),
  ('branch_manager', 'referrals.view'),
  ('branch_manager', 'referrals.history'),
  ('cashier', 'coupons.view'),
  ('cashier', 'coupons.redeem'),
  ('cashier', 'coupons.history'),
  ('staff', 'coupons.view'),
  ('staff', 'coupons.redeem'),
  ('viewer', 'coupons.view'),
  ('viewer', 'coupons.history')
on conflict (role, permission_key) do nothing;

-- 2. Extend customer_notifications allowed types for Phase 8 events
alter table public.customer_notifications
  drop constraint if exists customer_notifications_notification_type_check;

alter table public.customer_notifications
  add constraint customer_notifications_notification_type_check
  check (
    notification_type in (
      'card_added',
      'campaign_updated',
      'campaign_paused',
      'campaign_expired',
      'campaign_archived',
      'profile_updated',
      'account_deletion_requested',
      'stamp_added',
      'stamp_reversed',
      'card_completed',
      'reward_unlocked',
      'reward_redeemed',
      'reward_reversed',
      'reward_expired',
      'coupon_claimed',
      'coupon_redeemed',
      'coupon_expiring',
      'coupon_expired',
      'coupon_reversed',
      'referral_recorded',
      'referral_qualified',
      'referral_rewarded',
      'referral_expired'
    )
  );

-- 3. Promotional Campaigns
create table if not exists public.promotional_campaigns (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  created_by uuid not null references auth.users (id) on delete restrict,
  title text not null check (char_length(trim(title)) between 1 and 140),
  description text not null default '',
  promotion_type text not null check (
    promotion_type in (
      'percentage_discount',
      'fixed_discount',
      'free_item',
      'buy_one_take_one',
      'minimum_purchase',
      'special_member',
      'limited_time',
      'referral_promotion'
    )
  ),
  image_url text,
  terms_and_conditions text not null default '',
  discount_config jsonb not null default '{}'::jsonb,
  usage_limits jsonb not null default '{"total_quantity":null,"per_customer_limit":1,"per_day_limit":null,"claim_limit":null,"redemption_limit":null}'::jsonb,
  stacking_config jsonb not null default '{"mode":"exclusive","max_coupons_per_transaction":1}'::jsonb,
  customer_eligibility text not null default 'all_customers' check (
    customer_eligibility in (
      'all_customers',
      'existing_customers',
      'new_customers',
      'loyalty_card_holders',
      'referral_participants'
    )
  ),
  eligible_branch_ids jsonb not null default '[]'::jsonb,
  eligible_campaign_ids jsonb not null default '[]'::jsonb,
  starts_at timestamptz,
  ends_at timestamptz,
  start_time text,
  end_time text,
  status text not null default 'DRAFT' check (
    status in ('DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'EXPIRED', 'SOLD_OUT', 'ARCHIVED')
  ),
  paused_coupon_policy text not null default 'honor_claimed' check (
    paused_coupon_policy in ('honor_claimed', 'hold_until_resumed')
  ),
  current_version_number integer not null default 1 check (current_version_number >= 1),
  claimed_count integer not null default 0 check (claimed_count >= 0),
  redeemed_count integer not null default 0 check (redeemed_count >= 0),
  published_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_promotional_campaigns_business_status
  on public.promotional_campaigns (business_id, status, updated_at desc);

create index if not exists idx_promotional_campaigns_active_dates
  on public.promotional_campaigns (status, ends_at)
  where status in ('ACTIVE', 'SCHEDULED');

drop trigger if exists trg_promotional_campaigns_updated_at on public.promotional_campaigns;
create trigger trg_promotional_campaigns_updated_at
  before update on public.promotional_campaigns
  for each row execute function public.set_updated_at();

alter table public.promotional_campaigns enable row level security;

drop policy if exists "Public reads published active promotions" on public.promotional_campaigns;
create policy "Public reads published active promotions"
  on public.promotional_campaigns for select
  to authenticated
  using (status in ('SCHEDULED', 'ACTIVE', 'PAUSED', 'SOLD_OUT', 'EXPIRED'));

drop policy if exists "Business owners and authorized staff read promotions" on public.promotional_campaigns;
create policy "Business owners and authorized staff read promotions"
  on public.promotional_campaigns for select
  to authenticated
  using (
    public.has_role(auth.uid(), 'super_admin')
    or public.actor_has_stamp_permission(business_id, 'promotions.view', null)
    or public.actor_has_stamp_permission(business_id, 'manage_promotions', null)
  );

-- 4. Immutable Promotional Campaign Versions (published snapshots)
create table if not exists public.promotional_campaign_versions (
  id uuid primary key default gen_random_uuid(),
  promotion_id uuid not null references public.promotional_campaigns (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete restrict,
  version_number integer not null check (version_number >= 1),
  snapshot jsonb not null,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (promotion_id, version_number)
);

alter table public.promotional_campaign_versions enable row level security;

drop policy if exists "Business owners and authorized staff read promo versions" on public.promotional_campaign_versions;
create policy "Business owners and authorized staff read promo versions"
  on public.promotional_campaign_versions for select
  to authenticated
  using (
    public.has_role(auth.uid(), 'super_admin')
    or public.actor_has_stamp_permission(business_id, 'promotions.view', null)
    or public.actor_has_stamp_permission(business_id, 'manage_promotions', null)
  );

-- 5. Customer Digital Coupons (with immutable snapshot copied at claim time)
create table if not exists public.customer_coupons (
  id uuid primary key default gen_random_uuid(),
  coupon_code text not null unique,
  promotion_id uuid not null references public.promotional_campaigns (id) on delete restrict,
  promotion_version_id uuid references public.promotional_campaign_versions (id) on delete restrict,
  business_id uuid not null references public.businesses (id) on delete restrict,
  customer_id uuid not null references auth.users (id) on delete restrict,
  status text not null default 'CLAIMED' check (
    status in ('AVAILABLE', 'CLAIMED', 'REDEEMED', 'EXPIRED', 'CANCELLED')
  ),
  promotion_snapshot jsonb not null,
  source text not null default 'claim' check (source in ('claim', 'referral', 'business_issue')),
  claimed_at timestamptz not null default now(),
  expires_at timestamptz,
  redeemed_at timestamptz,
  redeemed_branch_id uuid references public.business_branches (id) on delete set null,
  latest_redemption_ref text,
  cancelled_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customer_coupons_customer_status
  on public.customer_coupons (customer_id, status, created_at desc);

create index if not exists idx_customer_coupons_business_status
  on public.customer_coupons (business_id, status, created_at desc);

drop trigger if exists trg_customer_coupons_updated_at on public.customer_coupons;
create trigger trg_customer_coupons_updated_at
  before update on public.customer_coupons
  for each row execute function public.set_updated_at();

alter table public.customer_coupons enable row level security;

drop policy if exists "Customers read own coupons" on public.customer_coupons;
create policy "Customers read own coupons"
  on public.customer_coupons for select
  to authenticated
  using (customer_id = auth.uid());

drop policy if exists "Business staff read business coupons" on public.customer_coupons;
create policy "Business staff read business coupons"
  on public.customer_coupons for select
  to authenticated
  using (
    public.has_role(auth.uid(), 'super_admin')
    or public.actor_has_stamp_permission(business_id, 'coupons.view', null)
    or public.actor_has_stamp_permission(business_id, 'promotions.view', null)
  );

-- 6. Single-Use Coupon Claim Sessions (SHA-256 hashes ONLY — never raw tokens)
create table if not exists public.coupon_claim_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  manual_code_hash text not null unique,
  coupon_id uuid not null references public.customer_coupons (id) on delete cascade,
  promotion_id uuid not null references public.promotional_campaigns (id) on delete restrict,
  customer_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete restrict,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_coupon_claim_sessions_active
  on public.coupon_claim_sessions (coupon_id, created_at desc)
  where consumed_at is null and revoked_at is null;

alter table public.coupon_claim_sessions enable row level security;

drop policy if exists "Customers read own coupon claim sessions" on public.coupon_claim_sessions;
create policy "Customers read own coupon claim sessions"
  on public.coupon_claim_sessions for select
  to authenticated
  using (customer_id = auth.uid());

-- 7. Immutable Append-Only Coupon Redemption Transaction Ledger
create table if not exists public.coupon_redemption_transactions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  branch_id uuid not null references public.business_branches (id) on delete restrict,
  branch_name text not null,
  customer_id uuid not null references auth.users (id) on delete restrict,
  customer_display_name text not null,
  coupon_id uuid not null references public.customer_coupons (id) on delete restrict,
  coupon_code text not null,
  promotion_id uuid not null references public.promotional_campaigns (id) on delete restrict,
  promotion_snapshot jsonb not null,
  purchase_amount numeric(12,2),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  final_amount numeric(12,2),
  operator_id uuid not null references auth.users (id) on delete restrict,
  operator_name text not null,
  claim_session_id uuid references public.coupon_claim_sessions (id) on delete restrict,
  transaction_reference text not null unique,
  receipt_reference text,
  transaction_type text not null check (transaction_type in ('COUPON_REDEEMED', 'COUPON_REVERSED')),
  original_transaction_id uuid references public.coupon_redemption_transactions (id) on delete restrict,
  reversal_reason text,
  transaction_note text,
  idempotency_key text not null check (char_length(trim(idempotency_key)) >= 4),
  created_at timestamptz not null default now(),
  constraint uq_coupon_tx_idempotency unique (business_id, idempotency_key)
);

create unique index if not exists uq_coupon_single_reversal
  on public.coupon_redemption_transactions (original_transaction_id)
  where transaction_type = 'COUPON_REVERSED' and original_transaction_id is not null;

create index if not exists idx_coupon_tx_business_created
  on public.coupon_redemption_transactions (business_id, created_at desc);

create index if not exists idx_coupon_tx_customer_created
  on public.coupon_redemption_transactions (customer_id, created_at desc);

create or replace function public.prevent_coupon_tx_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'coupon_redemption_transactions is append-only and cannot be modified or deleted.';
end;
$$;

drop trigger if exists trg_prevent_coupon_tx_mutation on public.coupon_redemption_transactions;
create trigger trg_prevent_coupon_tx_mutation
  before update or delete on public.coupon_redemption_transactions
  for each row execute function public.prevent_coupon_tx_mutation();

alter table public.coupon_redemption_transactions enable row level security;

drop policy if exists "Customers read own coupon redemptions" on public.coupon_redemption_transactions;
create policy "Customers read own coupon redemptions"
  on public.coupon_redemption_transactions for select
  to authenticated
  using (customer_id = auth.uid());

drop policy if exists "Business staff read coupon redemptions" on public.coupon_redemption_transactions;
create policy "Business staff read coupon redemptions"
  on public.coupon_redemption_transactions for select
  to authenticated
  using (
    public.has_role(auth.uid(), 'super_admin')
    or public.actor_has_stamp_permission(business_id, 'coupons.history', branch_id)
    or public.actor_has_stamp_permission(business_id, 'coupons.view', branch_id)
  );

-- 8. Referral Campaigns, Customer Referral Codes, and Referral Transactions
create table if not exists public.referral_campaigns (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  name text not null check (char_length(trim(name)) between 1 and 140),
  description text not null default '',
  starts_at timestamptz,
  ends_at timestamptz,
  eligible_branch_ids jsonb not null default '[]'::jsonb,
  reward_kind text not null check (reward_kind in ('digital_coupon', 'loyalty_reward', 'promotional_discount')),
  reward_promotion_id uuid references public.promotional_campaigns (id) on delete set null,
  reward_label text not null,
  reward_description text not null default '',
  qualification_rule text not null default 'first_stamp' check (
    qualification_rule in ('new_registration', 'first_purchase', 'first_stamp')
  ),
  max_referrals integer check (max_referrals is null or max_referrals >= 1),
  per_customer_limit integer not null default 5 check (per_customer_limit >= 1),
  is_active boolean not null default true,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_referral_campaigns_updated_at on public.referral_campaigns;
create trigger trg_referral_campaigns_updated_at
  before update on public.referral_campaigns
  for each row execute function public.set_updated_at();

alter table public.referral_campaigns enable row level security;

drop policy if exists "Authenticated read active referral campaigns" on public.referral_campaigns;
create policy "Authenticated read active referral campaigns"
  on public.referral_campaigns for select
  to authenticated
  using (
    is_active = true
    or public.has_role(auth.uid(), 'super_admin')
    or public.actor_has_stamp_permission(business_id, 'referrals.view', null)
  );

create table if not exists public.customer_referral_codes (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references auth.users (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);

alter table public.customer_referral_codes enable row level security;

drop policy if exists "Customers read own referral code" on public.customer_referral_codes;
create policy "Customers read own referral code"
  on public.customer_referral_codes for select
  to authenticated
  using (customer_id = auth.uid());

create table if not exists public.referral_transactions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses (id) on delete set null,
  campaign_id uuid references public.referral_campaigns (id) on delete set null,
  referrer_customer_id uuid not null references auth.users (id) on delete restrict,
  referrer_display_name text not null,
  referred_customer_id uuid not null unique references auth.users (id) on delete restrict,
  referred_display_name text not null,
  referral_code text not null,
  status text not null default 'PENDING' check (
    status in ('PENDING', 'QUALIFIED', 'REWARDED', 'EXPIRED', 'REJECTED')
  ),
  qualification_rule text not null default 'first_stamp',
  qualified_by_reference text,
  qualified_at timestamptz,
  reward_kind text,
  reward_label text,
  reward_coupon_id uuid references public.customer_coupons (id) on delete set null,
  reward_id uuid,
  rewarded_at timestamptz,
  rejection_reason text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_no_self_referral check (referrer_customer_id <> referred_customer_id)
);

drop trigger if exists trg_referral_transactions_updated_at on public.referral_transactions;
create trigger trg_referral_transactions_updated_at
  before update on public.referral_transactions
  for each row execute function public.set_updated_at();

alter table public.referral_transactions enable row level security;

drop policy if exists "Customers read own referral transactions" on public.referral_transactions;
create policy "Customers read own referral transactions"
  on public.referral_transactions for select
  to authenticated
  using (referrer_customer_id = auth.uid() or referred_customer_id = auth.uid());

drop policy if exists "Business staff read referral transactions" on public.referral_transactions;
create policy "Business staff read referral transactions"
  on public.referral_transactions for select
  to authenticated
  using (
    public.has_role(auth.uid(), 'super_admin')
    or (business_id is not null and public.actor_has_stamp_permission(business_id, 'referrals.view', null))
    or (business_id is not null and public.actor_has_stamp_permission(business_id, 'referrals.history', null))
  );

-- 9. Security-Definer RPCs

-- 9a. create_promotional_campaign_draft
create or replace function public.create_promotional_campaign_draft(
  p_business_id uuid,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.promotional_campaigns%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if not (
    public.actor_has_stamp_permission(p_business_id, 'promotions.create', null)
    or public.actor_has_stamp_permission(p_business_id, 'manage_promotions', null)
  ) then
    raise exception 'Permission denied: promotions.create required.';
  end if;

  insert into public.promotional_campaigns (
    business_id, created_by, title, description, promotion_type, image_url,
    terms_and_conditions, discount_config, usage_limits, stacking_config,
    customer_eligibility, eligible_branch_ids, eligible_campaign_ids,
    starts_at, ends_at, start_time, end_time, paused_coupon_policy, status
  ) values (
    p_business_id,
    auth.uid(),
    trim(p_payload->>'title'),
    coalesce(trim(p_payload->>'description'), ''),
    p_payload->>'promotion_type',
    nullif(trim(p_payload->>'image_url'), ''),
    coalesce(trim(p_payload->>'terms_and_conditions'), ''),
    coalesce(p_payload->'discount_config', '{}'::jsonb),
    coalesce(p_payload->'usage_limits', '{"total_quantity":null,"per_customer_limit":1}'::jsonb),
    coalesce(p_payload->'stacking_config', '{"mode":"exclusive","max_coupons_per_transaction":1}'::jsonb),
    coalesce(p_payload->>'customer_eligibility', 'all_customers'),
    coalesce(p_payload->'eligible_branch_ids', '[]'::jsonb),
    coalesce(p_payload->'eligible_campaign_ids', '[]'::jsonb),
    nullif(p_payload->>'starts_at', '')::timestamptz,
    nullif(p_payload->>'ends_at', '')::timestamptz,
    nullif(p_payload->>'start_time', ''),
    nullif(p_payload->>'end_time', ''),
    coalesce(nullif(p_payload->>'paused_coupon_policy', ''), 'honor_claimed'),
    'DRAFT'
  ) returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

-- 9b. update_promotional_campaign_draft
create or replace function public.update_promotional_campaign_draft(
  p_promotion_id uuid,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.promotional_campaigns%rowtype;
  v_ver_id uuid;
begin
  select * into v_row from public.promotional_campaigns where id = p_promotion_id for update;
  if not found then raise exception 'Promotion not found.'; end if;
  if not (
    public.actor_has_stamp_permission(v_row.business_id, 'promotions.edit', null)
    or public.actor_has_stamp_permission(v_row.business_id, 'manage_promotions', null)
  ) then
    raise exception 'Permission denied: promotions.edit required.';
  end if;
  if v_row.status = 'ARCHIVED' then raise exception 'Archived promotions cannot be edited.'; end if;

  update public.promotional_campaigns set
    title = trim(coalesce(p_payload->>'title', title)),
    description = coalesce(trim(p_payload->>'description'), description),
    promotion_type = coalesce(p_payload->>'promotion_type', promotion_type),
    image_url = nullif(trim(p_payload->>'image_url'), ''),
    terms_and_conditions = coalesce(trim(p_payload->>'terms_and_conditions'), terms_and_conditions),
    discount_config = coalesce(p_payload->'discount_config', discount_config),
    usage_limits = coalesce(p_payload->'usage_limits', usage_limits),
    stacking_config = coalesce(p_payload->'stacking_config', stacking_config),
    customer_eligibility = coalesce(p_payload->>'customer_eligibility', customer_eligibility),
    eligible_branch_ids = coalesce(p_payload->'eligible_branch_ids', eligible_branch_ids),
    eligible_campaign_ids = coalesce(p_payload->'eligible_campaign_ids', eligible_campaign_ids),
    starts_at = nullif(p_payload->>'starts_at', '')::timestamptz,
    ends_at = nullif(p_payload->>'ends_at', '')::timestamptz,
    start_time = nullif(p_payload->>'start_time', ''),
    end_time = nullif(p_payload->>'end_time', ''),
    paused_coupon_policy = coalesce(nullif(p_payload->>'paused_coupon_policy', ''), paused_coupon_policy),
    current_version_number = case when published_at is not null then current_version_number + 1 else current_version_number end
  where id = p_promotion_id
  returning * into v_row;

  if v_row.published_at is not null then
    insert into public.promotional_campaign_versions (promotion_id, business_id, version_number, snapshot, created_by)
    values (v_row.id, v_row.business_id, v_row.current_version_number, to_jsonb(v_row), auth.uid())
    returning id into v_ver_id;
  end if;

  return to_jsonb(v_row);
end;
$$;

-- 9c. publish_promotional_campaign
create or replace function public.publish_promotional_campaign(p_promotion_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.promotional_campaigns%rowtype;
  v_next_status text;
  v_next_ver integer;
begin
  select * into v_row from public.promotional_campaigns where id = p_promotion_id for update;
  if not found then raise exception 'Promotion not found.'; end if;
  if not (
    public.actor_has_stamp_permission(v_row.business_id, 'promotions.publish', null)
    or public.actor_has_stamp_permission(v_row.business_id, 'manage_promotions', null)
  ) then
    raise exception 'Permission denied: promotions.publish required.';
  end if;
  if v_row.ends_at is not null and v_row.ends_at <= now() then
    raise exception 'Cannot publish a promotion whose end date has already passed.';
  end if;

  v_next_status := case when v_row.starts_at is not null and v_row.starts_at > now() then 'SCHEDULED' else 'ACTIVE' end;
  select coalesce(max(version_number), 0) + 1 into v_next_ver
    from public.promotional_campaign_versions where promotion_id = v_row.id;

  update public.promotional_campaigns set
    status = v_next_status,
    published_at = coalesce(published_at, now()),
    current_version_number = v_next_ver
  where id = v_row.id
  returning * into v_row;

  insert into public.promotional_campaign_versions (promotion_id, business_id, version_number, snapshot, created_by)
  values (v_row.id, v_row.business_id, v_next_ver, to_jsonb(v_row), auth.uid());

  return to_jsonb(v_row);
end;
$$;

-- 9d. transition_promotional_campaign_status
create or replace function public.transition_promotional_campaign_status(
  p_promotion_id uuid,
  p_next_status text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.promotional_campaigns%rowtype;
begin
  select * into v_row from public.promotional_campaigns where id = p_promotion_id for update;
  if not found then raise exception 'Promotion not found.'; end if;
  if not (
    public.actor_has_stamp_permission(v_row.business_id, 'promotions.pause', null)
    or public.actor_has_stamp_permission(v_row.business_id, 'manage_promotions', null)
  ) then
    raise exception 'Permission denied: promotions.pause required.';
  end if;
  if p_next_status not in ('PAUSED', 'ACTIVE', 'ARCHIVED') then
    raise exception 'Invalid target status.';
  end if;

  update public.promotional_campaigns set
    status = p_next_status,
    archived_at = case when p_next_status = 'ARCHIVED' then now() else archived_at end
  where id = p_promotion_id
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

-- 9e. get_business_promotion_metrics
create or replace function public.get_business_promotion_metrics(
  p_business_id uuid,
  p_branch_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res jsonb;
begin
  if not (
    public.actor_has_stamp_permission(p_business_id, 'promotions.view', p_branch_id)
    or public.actor_has_stamp_permission(p_business_id, 'coupons.view', p_branch_id)
    or public.actor_has_stamp_permission(p_business_id, 'manage_promotions', p_branch_id)
  ) then
    raise exception 'Permission denied.';
  end if;

  select jsonb_build_object(
    'active_promotions', (select count(*) from public.promotional_campaigns where business_id = p_business_id and status = 'ACTIVE'),
    'scheduled_promotions', (select count(*) from public.promotional_campaigns where business_id = p_business_id and status = 'SCHEDULED'),
    'expired_promotions', (select count(*) from public.promotional_campaigns where business_id = p_business_id and status = 'EXPIRED'),
    'paused_promotions', (select count(*) from public.promotional_campaigns where business_id = p_business_id and status = 'PAUSED'),
    'total_coupons_claimed', (select count(*) from public.customer_coupons where business_id = p_business_id),
    'total_coupons_redeemed', (select count(*) from public.coupon_redemption_transactions where business_id = p_business_id and transaction_type = 'COUPON_REDEEMED' and (p_branch_id is null or branch_id = p_branch_id)),
    'total_coupons_reversed', (select count(*) from public.coupon_redemption_transactions where business_id = p_business_id and transaction_type = 'COUPON_REVERSED' and (p_branch_id is null or branch_id = p_branch_id)),
    'remaining_inventory', (select coalesce(sum(greatest(0, coalesce((usage_limits->>'total_quantity')::integer, 0) - claimed_count)), 0) from public.promotional_campaigns where business_id = p_business_id and status in ('ACTIVE','SCHEDULED') and usage_limits->>'total_quantity' is not null),
    'total_discounts_recorded', (select coalesce(sum(discount_amount), 0) from public.coupon_redemption_transactions tx where tx.business_id = p_business_id and tx.transaction_type = 'COUPON_REDEEMED' and (p_branch_id is null or tx.branch_id = p_branch_id) and not exists (select 1 from public.coupon_redemption_transactions r where r.original_transaction_id = tx.id and r.transaction_type = 'COUPON_REVERSED')),
    'successful_referrals', (select count(*) from public.referral_transactions where business_id = p_business_id and status in ('QUALIFIED','REWARDED')),
    'pending_referrals', (select count(*) from public.referral_transactions where business_id = p_business_id and status = 'PENDING'),
    'referral_rewards_issued', (select count(*) from public.referral_transactions where business_id = p_business_id and status = 'REWARDED')
  ) into v_res;

  return v_res;
end;
$$;

-- 9f. claim_digital_coupon (atomic inventory allocation + snapshot copy)
create or replace function public.claim_digital_coupon(p_promotion_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_promo public.promotional_campaigns%rowtype;
  v_ver public.promotional_campaign_versions%rowtype;
  v_coupon public.customer_coupons%rowtype;
  v_existing_count integer;
  v_limit integer;
  v_total_qty integer;
  v_code text;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select * into v_promo from public.promotional_campaigns where id = p_promotion_id for update;
  if not found then raise exception 'Promotion not found.'; end if;
  if v_promo.status <> 'ACTIVE' then raise exception 'Promotion is not currently active.'; end if;
  if v_promo.ends_at is not null and v_promo.ends_at <= now() then
    update public.promotional_campaigns set status = 'EXPIRED' where id = v_promo.id;
    raise exception 'This promotion has expired.';
  end if;

  v_limit := coalesce((v_promo.usage_limits->>'per_customer_limit')::integer, 1);
  select count(*) into v_existing_count
    from public.customer_coupons
   where promotion_id = v_promo.id and customer_id = auth.uid() and status <> 'CANCELLED';
  if v_existing_count >= v_limit then
    raise exception 'You have already reached the claim limit for this promotion.';
  end if;

  v_total_qty := (v_promo.usage_limits->>'total_quantity')::integer;
  if v_total_qty is not null and v_promo.claimed_count >= v_total_qty then
    update public.promotional_campaigns set status = 'SOLD_OUT' where id = v_promo.id;
    raise exception 'All coupons for this promotion have already been claimed.';
  end if;

  select * into v_ver
    from public.promotional_campaign_versions
   where promotion_id = v_promo.id
   order by version_number desc limit 1;

  v_code := 'CPN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  insert into public.customer_coupons (
    coupon_code, promotion_id, promotion_version_id, business_id, customer_id,
    status, promotion_snapshot, source, expires_at
  ) values (
    v_code, v_promo.id, v_ver.id, v_promo.business_id, auth.uid(),
    'CLAIMED', coalesce(v_ver.snapshot, to_jsonb(v_promo)), 'claim', v_promo.ends_at
  ) returning * into v_coupon;

  update public.promotional_campaigns set
    claimed_count = claimed_count + 1,
    status = case when v_total_qty is not null and claimed_count + 1 >= v_total_qty then 'SOLD_OUT' else status end
  where id = v_promo.id;

  return to_jsonb(v_coupon);
end;
$$;

-- 9g. get_my_coupons & get_customer_coupon_history
create or replace function public.get_my_coupons()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'coupon', to_jsonb(c),
        'effective_status', case when c.status in ('CLAIMED','AVAILABLE') and c.expires_at is not null and c.expires_at <= now() then 'EXPIRED' else c.status end,
        'business_name', b.business_name,
        'business_logo_url', b.logo_url,
        'business_municipality', b.municipality,
        'business_province', coalesce(b.province, 'Marinduque'),
        'discount_label', coalesce(c.promotion_snapshot->>'title', 'Digital Coupon'),
        'eligible_branches', '[]'::jsonb,
        'is_redeemable', (c.status in ('CLAIMED','AVAILABLE') and (c.expires_at is null or c.expires_at > now())),
        'ineligibility_reason', null
      ) order by c.created_at desc
    )
    from public.customer_coupons c
    join public.businesses b on b.id = c.business_id
    where c.customer_id = auth.uid()
  ), '[]'::jsonb);
end;
$$;

create or replace function public.get_customer_coupon_history(p_coupon_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(t) order by t.created_at desc)
    from public.coupon_redemption_transactions t
    where t.customer_id = auth.uid()
      and (p_coupon_id is null or t.coupon_id = p_coupon_id)
  ), '[]'::jsonb);
end;
$$;

-- 9h. create_coupon_claim_session & cancel_coupon_claim_session (hash-only storage)
create or replace function public.create_coupon_claim_session(p_coupon_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_coupon public.customer_coupons%rowtype;
  v_biz public.businesses%rowtype;
  v_raw_token text;
  v_manual_code text;
  v_expires timestamptz := now() + interval '60 seconds';
  v_session_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select * into v_coupon from public.customer_coupons where id = p_coupon_id and customer_id = auth.uid() for update;
  if not found then raise exception 'Coupon not found.'; end if;
  if v_coupon.status not in ('CLAIMED', 'AVAILABLE') then
    raise exception 'Coupon is not eligible for claim QR generation.';
  end if;
  if v_coupon.expires_at is not null and v_coupon.expires_at <= now() then
    raise exception 'This coupon has expired.';
  end if;

  update public.coupon_claim_sessions
     set revoked_at = now()
   where coupon_id = v_coupon.id and consumed_at is null and revoked_at is null;

  v_raw_token := 'snc_' || encode(gen_random_bytes(24), 'hex');
  v_manual_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4)) || '-' ||
                   upper(substr(replace(gen_random_uuid()::text, '-', ''), 5, 4));

  insert into public.coupon_claim_sessions (
    token_hash, manual_code_hash, coupon_id, promotion_id, customer_id, business_id, expires_at
  ) values (
    encode(digest(v_raw_token, 'sha256'), 'hex'),
    encode(digest(replace(v_manual_code, '-', ''), 'sha256'), 'hex'),
    v_coupon.id, v_coupon.promotion_id, auth.uid(), v_coupon.business_id, v_expires
  ) returning id into v_session_id;

  select * into v_biz from public.businesses where id = v_coupon.business_id;

  return jsonb_build_object(
    'session_id', v_session_id,
    'qr_token', v_raw_token,
    'manual_code', v_manual_code,
    'expires_at', v_expires,
    'validity_seconds', 60,
    'coupon_id', v_coupon.id,
    'coupon_code', v_coupon.coupon_code,
    'promotion_title', v_coupon.promotion_snapshot->>'title',
    'business_name', v_biz.business_name,
    'discount_label', coalesce(v_coupon.promotion_snapshot->>'title', 'Digital Coupon')
  );
end;
$$;

create or replace function public.cancel_coupon_claim_session(
  p_coupon_id uuid,
  p_session_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  update public.coupon_claim_sessions
     set revoked_at = now()
   where coupon_id = p_coupon_id
     and customer_id = auth.uid()
     and (p_session_id is null or id = p_session_id)
     and consumed_at is null
     and revoked_at is null;
end;
$$;

-- 9i. redeem_digital_coupon (idempotent + atomic + append-only ledger)
create or replace function public.redeem_digital_coupon(
  p_token_or_code text,
  p_input_type text,
  p_branch_id uuid,
  p_idempotency_key text,
  p_purchase_amount numeric default null,
  p_receipt_reference text default null,
  p_transaction_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_session public.coupon_claim_sessions%rowtype;
  v_coupon public.customer_coupons%rowtype;
  v_branch public.business_branches%rowtype;
  v_existing public.coupon_redemption_transactions%rowtype;
  v_tx public.coupon_redemption_transactions%rowtype;
  v_discount numeric := 0;
  v_final numeric := p_purchase_amount;
  v_cfg jsonb;
  v_min numeric;
  v_cap numeric;
  v_tx_ref text;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if lower(trim(p_token_or_code)) like 'snq_%' then
    raise exception 'This is a Digital Stamp QR code, not a Coupon QR code.';
  end if;
  if lower(trim(p_token_or_code)) like 'snr_%' then
    raise exception 'This is a Reward Claim QR code, not a Coupon QR code.';
  end if;

  select * into v_branch from public.business_branches where id = p_branch_id;
  if not found or not v_branch.is_active then raise exception 'Branch not active.'; end if;
  if not public.actor_has_stamp_permission(v_branch.business_id, 'coupons.redeem', p_branch_id) then
    raise exception 'Permission denied: coupons.redeem required for this branch.';
  end if;

  select * into v_existing from public.coupon_redemption_transactions
   where business_id = v_branch.business_id and idempotency_key = trim(p_idempotency_key)
     and transaction_type = 'COUPON_REDEEMED';
  if found then
    select * into v_coupon from public.customer_coupons where id = v_existing.coupon_id;
    return jsonb_build_object('transaction', to_jsonb(v_existing), 'coupon', to_jsonb(v_coupon), 'idempotent_replay', true);
  end if;

  v_hash := encode(digest(
    case when p_input_type = 'manual' then regexp_replace(upper(trim(p_token_or_code)), '[^A-Z0-9]', '', 'g')
         else trim(p_token_or_code) end,
    'sha256'
  ), 'hex');

  select * into v_session from public.coupon_claim_sessions
   where (case when p_input_type = 'manual' then manual_code_hash = v_hash else token_hash = v_hash end)
   for update;
  if not found then raise exception 'Invalid coupon QR code or manual code.'; end if;
  if v_session.revoked_at is not null then raise exception 'Coupon claim session was cancelled or refreshed.'; end if;
  if v_session.consumed_at is not null then raise exception 'Coupon claim session has already been used.'; end if;
  if v_session.expires_at <= now() then raise exception 'Coupon claim QR session has expired.'; end if;
  if v_session.business_id <> v_branch.business_id then raise exception 'Coupon belongs to another business.'; end if;

  select * into v_coupon from public.customer_coupons where id = v_session.coupon_id for update;
  if v_coupon.status <> 'CLAIMED' and v_coupon.status <> 'AVAILABLE' then
    raise exception 'Coupon cannot be redeemed in status %.', v_coupon.status;
  end if;
  if v_coupon.expires_at is not null and v_coupon.expires_at <= now() then
    raise exception 'This coupon has expired.';
  end if;

  v_cfg := coalesce(v_coupon.promotion_snapshot->'discount_config', '{}'::jsonb);
  v_min := coalesce((v_cfg->>'minimum_purchase_amount')::numeric, 0);
  if v_min > 0 and (p_purchase_amount is null or p_purchase_amount < v_min) then
    raise exception 'Minimum purchase amount of PHP % is required.', v_min;
  end if;

  if (v_cfg->>'discount_percentage') is not null and p_purchase_amount is not null then
    v_discount := round((p_purchase_amount * ((v_cfg->>'discount_percentage')::numeric / 100.0))::numeric, 2);
  elsif (v_cfg->>'fixed_discount_amount') is not null then
    v_discount := (v_cfg->>'fixed_discount_amount')::numeric;
  end if;
  v_cap := (v_cfg->>'maximum_discount_amount')::numeric;
  if v_cap is not null and v_discount > v_cap then v_discount := v_cap; end if;
  if p_purchase_amount is not null then
    v_discount := least(v_discount, p_purchase_amount);
    v_final := greatest(0, round((p_purchase_amount - v_discount)::numeric, 2));
  end if;

  v_tx_ref := 'SNC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  update public.coupon_claim_sessions set consumed_at = now() where id = v_session.id;
  update public.customer_coupons set
    status = 'REDEEMED', redeemed_at = now(), redeemed_branch_id = p_branch_id, latest_redemption_ref = v_tx_ref
  where id = v_coupon.id returning * into v_coupon;
  update public.promotional_campaigns set redeemed_count = redeemed_count + 1 where id = v_coupon.promotion_id;

  insert into public.coupon_redemption_transactions (
    business_id, branch_id, branch_name, customer_id, customer_display_name,
    coupon_id, coupon_code, promotion_id, promotion_snapshot,
    purchase_amount, discount_amount, final_amount,
    operator_id, operator_name, claim_session_id,
    transaction_reference, receipt_reference, transaction_type, transaction_note, idempotency_key
  ) values (
    v_branch.business_id, p_branch_id, v_branch.branch_name, v_coupon.customer_id, 'Customer',
    v_coupon.id, v_coupon.coupon_code, v_coupon.promotion_id, v_coupon.promotion_snapshot,
    p_purchase_amount, v_discount, v_final,
    auth.uid(), 'Staff', v_session.id,
    v_tx_ref, nullif(trim(p_receipt_reference), ''), 'COUPON_REDEEMED', nullif(trim(p_transaction_note), ''), trim(p_idempotency_key)
  ) returning * into v_tx;

  return jsonb_build_object('transaction', to_jsonb(v_tx), 'coupon', to_jsonb(v_coupon), 'idempotent_replay', false);
end;
$$;

-- 9j. reverse_coupon_redemption
create or replace function public.reverse_coupon_redemption(
  p_transaction_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_orig public.coupon_redemption_transactions%rowtype;
  v_rev public.coupon_redemption_transactions%rowtype;
  v_coupon public.customer_coupons%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Reversal reason must be at least 5 characters.';
  end if;

  select * into v_orig from public.coupon_redemption_transactions where id = p_transaction_id;
  if not found or v_orig.transaction_type <> 'COUPON_REDEEMED' then
    raise exception 'Original redemption transaction not found.';
  end if;
  if not public.actor_has_stamp_permission(v_orig.business_id, 'coupons.reverse', v_orig.branch_id) then
    raise exception 'Permission denied: coupons.reverse required.';
  end if;
  if exists (select 1 from public.coupon_redemption_transactions where original_transaction_id = v_orig.id and transaction_type = 'COUPON_REVERSED') then
    raise exception 'This coupon redemption has already been reversed.';
  end if;

  insert into public.coupon_redemption_transactions (
    business_id, branch_id, branch_name, customer_id, customer_display_name,
    coupon_id, coupon_code, promotion_id, promotion_snapshot,
    purchase_amount, discount_amount, final_amount,
    operator_id, operator_name, transaction_reference, receipt_reference,
    transaction_type, original_transaction_id, reversal_reason, idempotency_key
  ) values (
    v_orig.business_id, v_orig.branch_id, v_orig.branch_name, v_orig.customer_id, v_orig.customer_display_name,
    v_orig.coupon_id, v_orig.coupon_code, v_orig.promotion_id, v_orig.promotion_snapshot,
    v_orig.purchase_amount, v_orig.discount_amount, v_orig.final_amount,
    auth.uid(), 'Manager', 'SNC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)), v_orig.receipt_reference,
    'COUPON_REVERSED', v_orig.id, trim(p_reason), 'rev:' || v_orig.id::text
  ) returning * into v_rev;

  select * into v_coupon from public.customer_coupons where id = v_orig.coupon_id for update;
  if v_coupon.status = 'REDEEMED' then
    update public.customer_coupons set
      status = case when expires_at is not null and expires_at <= now() then 'EXPIRED' else 'CLAIMED' end,
      redeemed_at = null,
      redeemed_branch_id = null
    where id = v_coupon.id;
  end if;
  update public.promotional_campaigns set redeemed_count = greatest(0, redeemed_count - 1) where id = v_orig.promotion_id;

  return to_jsonb(v_rev);
end;
$$;

-- 9k. Referral RPCs
create or replace function public.get_or_create_my_referral_code()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.customer_referral_codes%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select * into v_row from public.customer_referral_codes where customer_id = auth.uid();
  if found then return to_jsonb(v_row); end if;

  insert into public.customer_referral_codes (customer_id, code)
  values (auth.uid(), 'SULIT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)))
  returning * into v_row;
  return to_jsonb(v_row);
end;
$$;

create or replace function public.apply_referral_code(
  p_referral_code text,
  p_campaign_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code public.customer_referral_codes%rowtype;
  v_tx public.referral_transactions%rowtype;
  v_camp public.referral_campaigns%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select * into v_code from public.customer_referral_codes where upper(code) = upper(trim(p_referral_code));
  if not found then raise exception 'Referral code not found.'; end if;
  if v_code.customer_id = auth.uid() then raise exception 'Self-referral is not allowed.'; end if;
  if exists (select 1 from public.referral_transactions where referred_customer_id = auth.uid() and status <> 'REJECTED') then
    raise exception 'Your account has already been attributed to a referral.';
  end if;
  if exists (select 1 from public.referral_transactions where referrer_customer_id = auth.uid() and referred_customer_id = v_code.customer_id) then
    raise exception 'Circular referrals are not permitted.';
  end if;

  if p_campaign_id is not null then
    select * into v_camp from public.referral_campaigns where id = p_campaign_id and is_active = true;
  end if;

  insert into public.referral_transactions (
    business_id, campaign_id, referrer_customer_id, referrer_display_name,
    referred_customer_id, referred_display_name, referral_code, status,
    qualification_rule, reward_kind, reward_label, expires_at
  ) values (
    v_camp.business_id, v_camp.id, v_code.customer_id, 'Referrer',
    auth.uid(), 'Customer', v_code.code, 'PENDING',
    coalesce(v_camp.qualification_rule, 'first_stamp'), v_camp.reward_kind, v_camp.reward_label, v_camp.ends_at
  ) returning * into v_tx;

  return to_jsonb(v_tx);
end;
$$;

create or replace function public.get_my_referrals()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(r) order by r.created_at desc)
    from public.referral_transactions r
    where r.referrer_customer_id = auth.uid() or r.referred_customer_id = auth.uid()
  ), '[]'::jsonb);
end;
$$;

-- Grant execute permissions to authenticated users
grant execute on function public.create_promotional_campaign_draft(uuid, jsonb) to authenticated;
grant execute on function public.update_promotional_campaign_draft(uuid, jsonb) to authenticated;
grant execute on function public.publish_promotional_campaign(uuid) to authenticated;
grant execute on function public.transition_promotional_campaign_status(uuid, text) to authenticated;
grant execute on function public.get_business_promotion_metrics(uuid, uuid) to authenticated;
grant execute on function public.claim_digital_coupon(uuid) to authenticated;
grant execute on function public.get_my_coupons() to authenticated;
grant execute on function public.get_customer_coupon_history(uuid) to authenticated;
grant execute on function public.create_coupon_claim_session(uuid) to authenticated;
grant execute on function public.cancel_coupon_claim_session(uuid, uuid) to authenticated;
grant execute on function public.redeem_digital_coupon(text, text, uuid, text, numeric, text, text) to authenticated;
grant execute on function public.reverse_coupon_redemption(uuid, text) to authenticated;
grant execute on function public.get_or_create_my_referral_code() to authenticated;
grant execute on function public.apply_referral_code(text, uuid) to authenticated;
grant execute on function public.get_my_referrals() to authenticated;

-- 9l. get_public_promotions
create or replace function public.get_public_promotions(
  p_municipality text default null,
  p_category text default null,
  p_promotion_type text default null,
  p_available_only boolean default false,
  p_expiring_soon boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'promotion', to_jsonb(p),
        'effective_status', case
          when p.status in ('ARCHIVED','DRAFT','PAUSED') then p.status
          when p.ends_at is not null and p.ends_at <= now() then 'EXPIRED'
          when (p.usage_limits->>'total_quantity') is not null and p.claimed_count >= (p.usage_limits->>'total_quantity')::integer then 'SOLD_OUT'
          when p.starts_at is not null and p.starts_at > now() then 'SCHEDULED'
          else 'ACTIVE'
        end,
        'business_name', b.business_name,
        'business_logo_url', b.logo_url,
        'business_category', b.category,
        'business_municipality', b.municipality,
        'business_province', coalesce(b.province, 'Marinduque'),
        'eligible_branches', '[]'::jsonb,
        'remaining_quantity', case when (p.usage_limits->>'total_quantity') is not null then greatest(0, (p.usage_limits->>'total_quantity')::integer - p.claimed_count) else null end,
        'discount_label', p.title,
        'customer_claimed_count', case when auth.uid() is not null then (select count(*) from public.customer_coupons c where c.promotion_id = p.id and c.customer_id = auth.uid() and c.status <> 'CANCELLED') else 0 end,
        'is_claimable', (p.status = 'ACTIVE' and (p.ends_at is null or p.ends_at > now())),
        'claim_block_reason', null
      ) order by p.created_at desc
    )
    from public.promotional_campaigns p
    join public.businesses b on b.id = p.business_id
    where p.status not in ('DRAFT','ARCHIVED')
      and b.status = 'active'
      and (p_municipality is null or b.municipality = p_municipality)
      and (p_category is null or b.category = p_category)
      and (p_promotion_type is null or p.promotion_type = p_promotion_type)
      and (not p_available_only or (p.status = 'ACTIVE' and (p.ends_at is null or p.ends_at > now())))
      and (not p_expiring_soon or (p.ends_at is not null and p.ends_at > now() and p.ends_at <= now() + interval '7 days'))
  ), '[]'::jsonb);
end;
$$;

-- 9m. validate_coupon_claim_session (read-only verification without consuming)
create or replace function public.validate_coupon_claim_session(
  p_token_or_code text,
  p_input_type text,
  p_branch_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_session public.coupon_claim_sessions%rowtype;
  v_coupon public.customer_coupons%rowtype;
  v_branch public.business_branches%rowtype;
  v_biz public.businesses%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if lower(trim(p_token_or_code)) like 'snq_%' then
    raise exception 'This is a Digital Stamp QR code, not a Coupon QR code.';
  end if;
  if lower(trim(p_token_or_code)) like 'snr_%' then
    raise exception 'This is a Reward Claim QR code, not a Coupon QR code.';
  end if;

  select * into v_branch from public.business_branches where id = p_branch_id;
  if not found or not v_branch.is_active then raise exception 'Branch not active.'; end if;
  if not public.actor_has_stamp_permission(v_branch.business_id, 'coupons.redeem', p_branch_id) then
    raise exception 'Permission denied: coupons.redeem required for this branch.';
  end if;

  v_hash := encode(digest(
    case when p_input_type = 'manual' then regexp_replace(upper(trim(p_token_or_code)), '[^A-Z0-9]', '', 'g')
         else trim(p_token_or_code) end,
    'sha256'
  ), 'hex');

  select * into v_session from public.coupon_claim_sessions
   where (case when p_input_type = 'manual' then manual_code_hash = v_hash else token_hash = v_hash end);
  if not found then raise exception 'Invalid coupon QR code or manual code.'; end if;
  if v_session.revoked_at is not null then raise exception 'Coupon claim session has been refreshed or cancelled.'; end if;
  if v_session.consumed_at is not null then raise exception 'Coupon claim session has already been used.'; end if;
  if v_session.expires_at <= now() then raise exception 'Coupon claim QR code has expired.'; end if;
  if v_session.business_id <> v_branch.business_id then raise exception 'Coupon belongs to another business.'; end if;

  select * into v_coupon from public.customer_coupons where id = v_session.coupon_id;
  if not found then raise exception 'Coupon record not found.'; end if;
  if v_coupon.status not in ('CLAIMED', 'AVAILABLE') then
    raise exception 'Coupon cannot be redeemed in status %.', v_coupon.status;
  end if;
  if v_coupon.expires_at is not null and v_coupon.expires_at <= now() then
    raise exception 'This coupon has expired.';
  end if;

  select * into v_biz from public.businesses where id = v_coupon.business_id;

  return jsonb_build_object(
    'session_id', v_session.id,
    'coupon_id', v_coupon.id,
    'coupon_code', v_coupon.coupon_code,
    'promotion_id', v_coupon.promotion_id,
    'customer_id', v_coupon.customer_id,
    'customer_display_name', 'Customer',
    'business_id', v_coupon.business_id,
    'business_name', v_biz.business_name,
    'branch_id', v_branch.id,
    'branch_name', v_branch.branch_name,
    'promotion_snapshot', v_coupon.promotion_snapshot,
    'discount_label', coalesce(v_coupon.promotion_snapshot->>'title', 'Digital Coupon'),
    'expires_at', coalesce(v_coupon.expires_at::text, ''),
    'session_expires_at', v_session.expires_at
  );
end;
$$;

-- 9n. create_referral_campaign, qualify_and_reward_referral, reject_referral
create or replace function public.create_referral_campaign(
  p_business_id uuid,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.referral_campaigns%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if not public.actor_has_stamp_permission(p_business_id, 'referrals.manage', null) then
    raise exception 'Permission denied: referrals.manage required.';
  end if;

  insert into public.referral_campaigns (
    business_id, name, description, starts_at, ends_at, eligible_branch_ids,
    reward_kind, reward_promotion_id, reward_label, reward_description,
    qualification_rule, max_referrals, per_customer_limit, is_active, created_by
  ) values (
    p_business_id,
    trim(p_payload->>'name'),
    coalesce(trim(p_payload->>'description'), ''),
    nullif(p_payload->>'starts_at', '')::timestamptz,
    nullif(p_payload->>'ends_at', '')::timestamptz,
    coalesce(p_payload->'eligible_branch_ids', '[]'::jsonb),
    p_payload->>'reward_kind',
    nullif(p_payload->>'reward_promotion_id', '')::uuid,
    trim(p_payload->>'reward_label'),
    coalesce(trim(p_payload->>'reward_description'), ''),
    coalesce(nullif(p_payload->>'qualification_rule', ''), 'first_stamp'),
    nullif(p_payload->>'max_referrals', '')::integer,
    greatest(1, coalesce((p_payload->>'per_customer_limit')::integer, 5)),
    true,
    auth.uid()
  ) returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

create or replace function public.qualify_and_reward_referral(
  p_referral_id uuid,
  p_qualification_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx public.referral_transactions%rowtype;
  v_camp public.referral_campaigns%rowtype;
  v_promo public.promotional_campaigns%rowtype;
  v_coupon public.customer_coupons%rowtype;
  v_code text;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if trim(coalesce(p_qualification_reference, '')) = '' then
    raise exception 'Qualification reference is required.';
  end if;

  select * into v_tx from public.referral_transactions where id = p_referral_id for update;
  if not found then raise exception 'Referral transaction not found.'; end if;
  if v_tx.business_id is not null and not public.actor_has_stamp_permission(v_tx.business_id, 'referrals.manage', null) then
    raise exception 'Permission denied: referrals.manage required.';
  end if;
  if v_tx.status = 'REWARDED' then raise exception 'This referral has already been rewarded.'; end if;
  if v_tx.status in ('REJECTED', 'EXPIRED') then raise exception 'Cannot qualify a referral in status %.', v_tx.status; end if;

  if v_tx.campaign_id is not null then
    select * into v_camp from public.referral_campaigns where id = v_tx.campaign_id;
  end if;

  if v_camp.id is not null and v_camp.reward_kind in ('digital_coupon', 'promotional_discount') and v_camp.reward_promotion_id is not null then
    select * into v_promo from public.promotional_campaigns where id = v_camp.reward_promotion_id for update;
    if found then
      v_code := 'CPN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
      insert into public.customer_coupons (
        coupon_code, promotion_id, business_id, customer_id, status,
        promotion_snapshot, source, expires_at
      ) values (
        v_code, v_promo.id, v_promo.business_id, v_tx.referrer_customer_id, 'CLAIMED',
        to_jsonb(v_promo), 'referral', v_promo.ends_at
      ) returning * into v_coupon;
      update public.promotional_campaigns set claimed_count = claimed_count + 1 where id = v_promo.id;
    end if;
  end if;

  update public.referral_transactions set
    status = 'REWARDED',
    qualified_by_reference = trim(p_qualification_reference),
    qualified_at = coalesce(qualified_at, now()),
    reward_coupon_id = coalesce(v_coupon.id, reward_coupon_id),
    reward_kind = coalesce(v_camp.reward_kind, reward_kind),
    reward_label = coalesce(v_camp.reward_label, reward_label),
    rewarded_at = now()
  where id = v_tx.id
  returning * into v_tx;

  return jsonb_build_object(
    'referral', to_jsonb(v_tx),
    'issued_coupon', case when v_coupon.id is not null then to_jsonb(v_coupon) else null end
  );
end;
$$;

create or replace function public.reject_referral(
  p_referral_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx public.referral_transactions%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A documented rejection reason is required.';
  end if;

  select * into v_tx from public.referral_transactions where id = p_referral_id for update;
  if not found then raise exception 'Referral transaction not found.'; end if;
  if v_tx.business_id is not null and not public.actor_has_stamp_permission(v_tx.business_id, 'referrals.manage', null) then
    raise exception 'Permission denied: referrals.manage required.';
  end if;
  if v_tx.status <> 'PENDING' then raise exception 'Only pending referrals can be rejected.'; end if;

  update public.referral_transactions set
    status = 'REJECTED',
    rejection_reason = trim(p_reason)
  where id = v_tx.id
  returning * into v_tx;

  return to_jsonb(v_tx);
end;
$$;

grant execute on function public.get_public_promotions(text, text, text, boolean, boolean) to authenticated;
grant execute on function public.validate_coupon_claim_session(text, text, uuid) to authenticated;
grant execute on function public.create_referral_campaign(uuid, jsonb) to authenticated;
grant execute on function public.qualify_and_reward_referral(uuid, text) to authenticated;
grant execute on function public.reject_referral(uuid, text) to authenticated;
