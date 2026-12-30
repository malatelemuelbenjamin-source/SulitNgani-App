-- =============================================================================
-- SulitNgani Phase 7: Reward Redemption & Card Completion Engine
-- Incremental migration preserving all Phase 1–6 records and migrations.
-- Run AFTER 20261230000007_phase6_stamp_engine.sql
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. Seed Phase 7 business permissions & default role matrix
insert into public.business_permissions (key, label, category, is_active_phase, phase_label)
values
  ('rewards.view', 'View Customer Rewards & Metrics', 'Rewards & Redemption', true, 'Phase 7'),
  ('rewards.verify', 'Verify Reward Claim QR Codes', 'Rewards & Redemption', true, 'Phase 7'),
  ('rewards.redeem', 'Redeem Customer Rewards', 'Rewards & Redemption', true, 'Phase 7'),
  ('rewards.history', 'View Reward Redemption History', 'Rewards & Redemption', true, 'Phase 7'),
  ('rewards.reverse', 'Reverse Reward Redemptions', 'Rewards & Redemption', true, 'Phase 7')
on conflict (key) do nothing;

update public.business_permissions
set is_active_phase = true, phase_label = 'Phase 7'
where key = 'redeem_rewards';

insert into public.business_role_permissions (role, permission_key)
values
  ('business_owner', 'rewards.view'),
  ('business_owner', 'rewards.verify'),
  ('business_owner', 'rewards.redeem'),
  ('business_owner', 'rewards.history'),
  ('business_owner', 'rewards.reverse'),
  ('branch_manager', 'rewards.view'),
  ('branch_manager', 'rewards.verify'),
  ('branch_manager', 'rewards.redeem'),
  ('branch_manager', 'rewards.history'),
  ('branch_manager', 'rewards.reverse'),
  ('cashier', 'rewards.view'),
  ('cashier', 'rewards.verify'),
  ('cashier', 'rewards.redeem'),
  ('cashier', 'rewards.history'),
  ('staff', 'rewards.view'),
  ('staff', 'rewards.verify'),
  ('staff', 'rewards.redeem'),
  ('viewer', 'rewards.view'),
  ('viewer', 'rewards.history')
on conflict (role, permission_key) do nothing;

-- 2. Extend customer_notifications allowed types for Phase 7 reward events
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
      'reward_expired'
    )
  );

-- 3. Incremental repeat-cycle columns on customer_wallet_cards
alter table public.customer_wallet_cards
  add column if not exists cycle_number integer not null default 1 check (cycle_number >= 1),
  add column if not exists previous_wallet_card_id uuid references public.customer_wallet_cards (id) on delete set null;

alter table public.customer_wallet_cards
  drop constraint if exists uq_customer_wallet_enrollment;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'uq_customer_wallet_enrollment_cycle'
  ) then
    alter table public.customer_wallet_cards
      add constraint uq_customer_wallet_enrollment_cycle
      unique (customer_id, campaign_id, cycle_number);
  end if;
end $$;

-- 4. Loyalty Rewards table (one immutable snapshot reward per wallet card cycle)
create table if not exists public.loyalty_rewards (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  customer_id uuid not null references auth.users (id) on delete restrict,
  wallet_card_id uuid not null unique references public.customer_wallet_cards (id) on delete restrict,
  campaign_id uuid not null references public.loyalty_campaigns (id) on delete restrict,
  campaign_version_id uuid references public.loyalty_campaign_versions (id) on delete restrict,
  cycle_number integer not null default 1 check (cycle_number >= 1),
  status text not null default 'LOCKED' check (
    status in ('LOCKED', 'AVAILABLE', 'CLAIM_IN_PROGRESS', 'REDEEMED', 'EXPIRED', 'CANCELLED')
  ),
  required_stamps integer not null check (required_stamps >= 1),
  reward_type text not null,
  reward_snapshot jsonb not null,
  unlocked_at timestamptz,
  expires_at timestamptz,
  redeemed_at timestamptz,
  redeemed_branch_id uuid references public.business_branches (id) on delete set null,
  cancelled_at timestamptz,
  cancellation_reason text check (cancellation_reason is null or char_length(cancellation_reason) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_loyalty_rewards_customer_status
  on public.loyalty_rewards (customer_id, status, updated_at desc);

create index if not exists idx_loyalty_rewards_business_status
  on public.loyalty_rewards (business_id, status, updated_at desc);

create index if not exists idx_loyalty_rewards_expires
  on public.loyalty_rewards (expires_at)
  where status in ('AVAILABLE', 'CLAIM_IN_PROGRESS');

drop trigger if exists trg_loyalty_rewards_updated_at on public.loyalty_rewards;
create trigger trg_loyalty_rewards_updated_at
  before update on public.loyalty_rewards
  for each row execute function public.set_updated_at();

alter table public.loyalty_rewards enable row level security;

drop policy if exists "Customers read own rewards" on public.loyalty_rewards;
create policy "Customers read own rewards"
  on public.loyalty_rewards for select
  to authenticated
  using (customer_id = auth.uid());

drop policy if exists "Business owners and authorized staff read rewards" on public.loyalty_rewards;
create policy "Business owners and authorized staff read rewards"
  on public.loyalty_rewards for select
  to authenticated
  using (
    public.has_role(auth.uid(), 'super_admin')
    or public.actor_has_stamp_permission(business_id, 'rewards.view', null)
    or public.actor_has_stamp_permission(business_id, 'rewards.history', null)
  );

-- 5. Short-Lived Single-Use Reward Claim Sessions (SHA-256 hashes ONLY — never raw tokens)
create table if not exists public.loyalty_reward_claim_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  manual_code_hash text not null unique,
  reward_id uuid not null references public.loyalty_rewards (id) on delete cascade,
  wallet_card_id uuid not null references public.customer_wallet_cards (id) on delete cascade,
  customer_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete restrict,
  campaign_id uuid not null references public.loyalty_campaigns (id) on delete restrict,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_reward_claim_sessions_reward_active
  on public.loyalty_reward_claim_sessions (reward_id, created_at desc)
  where consumed_at is null and revoked_at is null;

create index if not exists idx_reward_claim_sessions_expires
  on public.loyalty_reward_claim_sessions (expires_at);

alter table public.loyalty_reward_claim_sessions enable row level security;

drop policy if exists "Customers read own reward claim sessions" on public.loyalty_reward_claim_sessions;
create policy "Customers read own reward claim sessions"
  on public.loyalty_reward_claim_sessions for select
  to authenticated
  using (customer_id = auth.uid());

-- 6. Immutable Append-Only Reward Redemption Ledger
create table if not exists public.loyalty_reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  transaction_reference text not null unique,
  business_id uuid not null references public.businesses (id) on delete restrict,
  business_name text not null,
  branch_id uuid not null references public.business_branches (id) on delete restrict,
  branch_name text not null,
  customer_id uuid not null references auth.users (id) on delete restrict,
  customer_display_name text not null,
  enrollment_id uuid not null references public.customer_wallet_cards (id) on delete restrict,
  reward_id uuid not null references public.loyalty_rewards (id) on delete restrict,
  campaign_id uuid not null references public.loyalty_campaigns (id) on delete restrict,
  campaign_name text not null,
  campaign_version_id uuid references public.loyalty_campaign_versions (id) on delete restrict,
  operator_id uuid not null references auth.users (id) on delete restrict,
  operator_name text not null,
  claim_session_id uuid references public.loyalty_reward_claim_sessions (id) on delete restrict,
  receipt_reference text check (receipt_reference is null or char_length(receipt_reference) <= 64),
  reward_snapshot jsonb not null,
  redemption_status text not null check (redemption_status in ('COMPLETED', 'REVERSED')),
  transaction_type text not null check (transaction_type in ('REWARD_REDEEMED', 'REWARD_REVERSED')),
  original_redemption_id uuid references public.loyalty_reward_redemptions (id) on delete restrict,
  transaction_note text check (transaction_note is null or char_length(transaction_note) <= 240),
  reversal_reason text check (reversal_reason is null or char_length(reversal_reason) <= 300),
  idempotency_key text not null check (char_length(trim(idempotency_key)) >= 8),
  created_at timestamptz not null default now(),
  constraint uq_reward_redemption_idempotency unique (business_id, idempotency_key)
);

-- Enforce at most ONE compensating reversal per original redemption
create unique index if not exists uq_reward_single_reversal
  on public.loyalty_reward_redemptions (original_redemption_id)
  where transaction_type = 'REWARD_REVERSED' and original_redemption_id is not null;

create index if not exists idx_reward_redemptions_business_created
  on public.loyalty_reward_redemptions (business_id, created_at desc);

create index if not exists idx_reward_redemptions_branch_created
  on public.loyalty_reward_redemptions (branch_id, created_at desc);

create index if not exists idx_reward_redemptions_customer_created
  on public.loyalty_reward_redemptions (customer_id, created_at desc);

create index if not exists idx_reward_redemptions_reward_created
  on public.loyalty_reward_redemptions (reward_id, created_at desc);

-- Strictly block UPDATE and DELETE on immutable redemption ledger
create or replace function public.prevent_reward_redemption_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'loyalty_reward_redemptions is append-only and cannot be modified or deleted.';
end;
$$;

drop trigger if exists trg_prevent_reward_redemption_mutation on public.loyalty_reward_redemptions;
create trigger trg_prevent_reward_redemption_mutation
  before update or delete on public.loyalty_reward_redemptions
  for each row execute function public.prevent_reward_redemption_mutation();

alter table public.loyalty_reward_redemptions enable row level security;

drop policy if exists "Customers read own reward redemptions" on public.loyalty_reward_redemptions;
create policy "Customers read own reward redemptions"
  on public.loyalty_reward_redemptions for select
  to authenticated
  using (customer_id = auth.uid());

drop policy if exists "Business owners and authorized staff read redemptions" on public.loyalty_reward_redemptions;
create policy "Business owners and authorized staff read redemptions"
  on public.loyalty_reward_redemptions for select
  to authenticated
  using (
    public.has_role(auth.uid(), 'super_admin')
    or public.actor_has_stamp_permission(business_id, 'rewards.history', branch_id)
  );

-- 7. Trigger: Automatically create/unlock loyalty_rewards when a stamp completes a card
create or replace function public.sync_reward_on_stamp_tx()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.customer_wallet_cards%rowtype;
  v_campaign public.loyalty_campaigns%rowtype;
  v_version public.loyalty_campaign_versions%rowtype;
  v_snap jsonb;
  v_req_stamps integer;
  v_reward_cfg jsonb;
  v_collected integer;
  v_reward_id uuid;
  v_validity_days integer;
  v_expires_at timestamptz;
  v_reward_name text;
  v_biz_name text;
  v_existing_reward public.loyalty_rewards%rowtype;
begin
  if new.transaction_type <> 'STAMP_ISSUED' then
    return new;
  end if;

  select * into v_wallet from public.customer_wallet_cards where id = new.wallet_card_id;
  if not found then
    return new;
  end if;

  select * into v_campaign from public.loyalty_campaigns where id = v_wallet.campaign_id;
  if not found then
    return new;
  end if;

  if v_wallet.campaign_version_id is not null then
    select * into v_version from public.loyalty_campaign_versions where id = v_wallet.campaign_version_id;
    v_snap := v_version.configuration_snapshot;
  end if;

  v_req_stamps := coalesce((v_snap->>'required_stamps')::integer, v_campaign.required_stamps);
  v_reward_cfg := coalesce(v_snap->'reward_config', v_campaign.reward_config);
  v_reward_name := coalesce(nullif(trim(v_reward_cfg->>'reward_name'), ''), 'Loyalty Reward');
  v_validity_days := coalesce((v_reward_cfg->>'validity_days')::integer, 0);

  select coalesce(sum(stamp_delta), 0)::integer
    into v_collected
    from public.loyalty_stamp_transactions
   where wallet_card_id = v_wallet.id;

  select * into v_existing_reward
    from public.loyalty_rewards
   where wallet_card_id = v_wallet.id
   for update;

  if v_collected >= v_req_stamps then
    if v_validity_days > 0 then
      v_expires_at := now() + make_interval(days => v_validity_days);
    else
      v_expires_at := null;
    end if;

    if not found then
      insert into public.loyalty_rewards (
        business_id,
        customer_id,
        wallet_card_id,
        campaign_id,
        campaign_version_id,
        cycle_number,
        status,
        required_stamps,
        reward_type,
        reward_snapshot,
        unlocked_at,
        expires_at
      ) values (
        v_wallet.business_id,
        v_wallet.customer_id,
        v_wallet.id,
        v_wallet.campaign_id,
        v_wallet.campaign_version_id,
        coalesce(v_wallet.cycle_number, 1),
        'AVAILABLE',
        v_req_stamps,
        coalesce(v_reward_cfg->>'reward_type', 'free_item'),
        jsonb_build_object(
          'reward_type', coalesce(v_reward_cfg->>'reward_type', 'free_item'),
          'reward_name', v_reward_name,
          'reward_description', coalesce(v_reward_cfg->>'reward_description', ''),
          'product_or_service_details', v_reward_cfg->>'product_or_service_details',
          'minimum_purchase_php', coalesce((v_reward_cfg->>'minimum_purchase_php')::numeric, 0),
          'validity_days', v_validity_days,
          'terms_and_conditions', coalesce(v_reward_cfg->>'terms_and_conditions', ''),
          'required_stamps', v_req_stamps,
          'campaign_name', coalesce(v_snap->>'name', v_campaign.name),
          'campaign_version_id', v_wallet.campaign_version_id,
          'campaign_version_number', v_wallet.campaign_version_number,
          'eligible_branch_ids', coalesce(
            (select jsonb_agg(cb.branch_id) from public.loyalty_campaign_branches cb where cb.campaign_id = v_wallet.campaign_id),
            '[]'::jsonb
          ),
          'allow_repeat_cycles', coalesce((v_reward_cfg->>'allow_repeat_cycles')::boolean, true)
        ),
        now(),
        v_expires_at
      )
      returning id into v_reward_id;

      select business_name into v_biz_name from public.businesses where id = v_wallet.business_id;
      insert into public.customer_notifications (
        customer_id,
        notification_type,
        title,
        message,
        related_entity_id
      ) values (
        v_wallet.customer_id,
        'reward_unlocked',
        'Congratulations! Your reward is ready to claim.',
        format('You unlocked "%s" from %s. Open My Rewards to generate your claim QR code.', v_reward_name, coalesce(v_biz_name, 'Participating Business')),
        v_reward_id::text
      );
    elsif v_existing_reward.status = 'LOCKED' then
      update public.loyalty_rewards
         set status = 'AVAILABLE',
             unlocked_at = now(),
             expires_at = v_expires_at
       where id = v_existing_reward.id;

      select business_name into v_biz_name from public.businesses where id = v_wallet.business_id;
      insert into public.customer_notifications (
        customer_id,
        notification_type,
        title,
        message,
        related_entity_id
      ) values (
        v_wallet.customer_id,
        'reward_unlocked',
        'Congratulations! Your reward is ready to claim.',
        format('You unlocked "%s" from %s. Open My Rewards to generate your claim QR code.', v_existing_reward.reward_snapshot->>'reward_name', coalesce(v_biz_name, 'Participating Business')),
        v_existing_reward.id::text
      );
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_reward_on_stamp_tx on public.loyalty_stamp_transactions;
create trigger trg_sync_reward_on_stamp_tx
  after insert on public.loyalty_stamp_transactions
  for each row execute function public.sync_reward_on_stamp_tx();

-- 8. Security-Definer RPCs

-- 8a. get_my_rewards()
create or replace function public.get_my_rewards()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  -- Mark elapsed AVAILABLE rewards expired lazily
  update public.loyalty_rewards
     set status = 'EXPIRED'
   where customer_id = v_uid
     and status = 'AVAILABLE'
     and expires_at is not null
     and expires_at <= now();

  select coalesce(jsonb_agg(item order by rank_order asc, updated_at desc), '[]'::jsonb)
    into v_result
    from (
      select
        r.updated_at,
        case r.status
          when 'AVAILABLE' then 0
          when 'CLAIM_IN_PROGRESS' then 1
          when 'LOCKED' then 2
          when 'REDEEMED' then 3
          when 'EXPIRED' then 4
          else 5
        end as rank_order,
        jsonb_build_object(
          'id', r.id,
          'business_id', r.business_id,
          'customer_id', r.customer_id,
          'wallet_card_id', r.wallet_card_id,
          'campaign_id', r.campaign_id,
          'campaign_version_id', r.campaign_version_id,
          'cycle_number', r.cycle_number,
          'status', r.status,
          'required_stamps', r.required_stamps,
          'reward_type', r.reward_type,
          'reward_snapshot', r.reward_snapshot,
          'unlocked_at', r.unlocked_at,
          'expires_at', r.expires_at,
          'redeemed_at', r.redeemed_at,
          'redeemed_branch_id', r.redeemed_branch_id,
          'cancelled_at', r.cancelled_at,
          'cancellation_reason', r.cancellation_reason,
          'created_at', r.created_at,
          'updated_at', r.updated_at,
          'business_name', b.business_name,
          'business_logo_url', b.logo_url,
          'business_municipality', b.municipality,
          'campaign_name', coalesce(r.reward_snapshot->>'campaign_name', ''),
          'collected_stamps', coalesce((
            select sum(t.stamp_delta)::integer
              from public.loyalty_stamp_transactions t
             where t.wallet_card_id = r.wallet_card_id
          ), 0),
          'progress_percentage', least(100, round(coalesce((
            select sum(t.stamp_delta)::numeric
              from public.loyalty_stamp_transactions t
             where t.wallet_card_id = r.wallet_card_id
          ), 0) * 100.0 / greatest(1, r.required_stamps))),
          'eligible_branches', coalesce((
            select jsonb_agg(jsonb_build_object(
              'id', bb.id,
              'branch_name', bb.branch_name,
              'municipality', bb.municipality,
              'address', bb.address
            ))
            from public.business_branches bb
            where bb.business_id = r.business_id
              and bb.is_active = true
              and (
                jsonb_array_length(coalesce(r.reward_snapshot->'eligible_branch_ids', '[]'::jsonb)) = 0
                or r.reward_snapshot->'eligible_branch_ids' ? bb.id::text
              )
          ), '[]'::jsonb),
          'redeemed_branch_name', (
            select bb2.branch_name from public.business_branches bb2 where bb2.id = r.redeemed_branch_id
          ),
          'can_start_next_cycle', (
            r.status = 'REDEEMED'
            and coalesce((r.reward_snapshot->>'allow_repeat_cycles')::boolean, true)
            and b.status = 'active'
            and exists (
              select 1 from public.loyalty_campaigns lc
               where lc.id = r.campaign_id and lc.status = 'published'
            )
            and not exists (
              select 1 from public.customer_wallet_cards cwc2
               where cwc2.customer_id = v_uid
                 and cwc2.campaign_id = r.campaign_id
                 and cwc2.cycle_number > r.cycle_number
                 and cwc2.enrollment_status = 'enrolled'
            )
          ),
          'active_cycle_wallet_card_id', (
            select cwc2.id from public.customer_wallet_cards cwc2
             where cwc2.customer_id = v_uid
               and cwc2.campaign_id = r.campaign_id
               and cwc2.cycle_number > r.cycle_number
               and cwc2.enrollment_status = 'enrolled'
             order by cwc2.cycle_number desc
             limit 1
          ),
          'is_eligible_for_claim', (
            r.status in ('AVAILABLE', 'CLAIM_IN_PROGRESS')
            and b.status = 'active'
            and (r.expires_at is null or r.expires_at > now())
          ),
          'ineligibility_reason', case
            when r.status = 'REDEEMED' then 'This reward has already been redeemed.'
            when r.status = 'EXPIRED' or (r.expires_at is not null and r.expires_at <= now()) then 'This reward has expired.'
            when r.status = 'CANCELLED' then coalesce(r.cancellation_reason, 'This reward has been cancelled.')
            when r.status = 'LOCKED' then 'Collect all required stamps to unlock this reward.'
            when b.status <> 'active' then 'This business is currently inactive.'
            else null
          end,
          'latest_redemption_ref', (
            select lrr.transaction_reference
              from public.loyalty_reward_redemptions lrr
             where lrr.reward_id = r.id and lrr.transaction_type = 'REWARD_REDEEMED'
             order by lrr.created_at desc
             limit 1
          )
        ) as item
      from public.loyalty_rewards r
      join public.businesses b on b.id = r.business_id
      where r.customer_id = v_uid
    ) sub;

  return v_result;
end;
$$;

revoke all on function public.get_my_rewards() from public;
grant execute on function public.get_my_rewards() to authenticated;

-- 8b. create_reward_claim_session(p_reward_id)
create or replace function public.create_reward_claim_session(p_reward_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_reward public.loyalty_rewards%rowtype;
  v_biz public.businesses%rowtype;
  v_raw_token text;
  v_manual_code text;
  v_token_hash text;
  v_code_hash text;
  v_session_id uuid;
  v_expires_at timestamptz := now() + interval '60 seconds';
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i integer;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_reward
    from public.loyalty_rewards
   where id = p_reward_id and customer_id = v_uid
   for update;
  if not found then
    raise exception 'Reward not found or does not belong to your account.';
  end if;

  if v_reward.status not in ('AVAILABLE', 'CLAIM_IN_PROGRESS') then
    raise exception 'This reward is not currently available for claiming.';
  end if;
  if v_reward.expires_at is not null and v_reward.expires_at <= now() then
    update public.loyalty_rewards set status = 'EXPIRED' where id = v_reward.id;
    raise exception 'This reward has expired and can no longer be claimed.';
  end if;

  select * into v_biz from public.businesses where id = v_reward.business_id;
  if not found or v_biz.status <> 'active' then
    raise exception 'This business is currently inactive.';
  end if;

  -- Revoke previous active sessions
  update public.loyalty_reward_claim_sessions
     set revoked_at = now()
   where reward_id = v_reward.id and consumed_at is null and revoked_at is null;

  if v_reward.status = 'AVAILABLE' then
    update public.loyalty_rewards set status = 'CLAIM_IN_PROGRESS' where id = v_reward.id;
  end if;

  v_raw_token := 'snr_' || encode(gen_random_bytes(20), 'hex');
  v_manual_code := '';
  for i in 1..8 loop
    v_manual_code := v_manual_code || substr(v_chars, (get_byte(gen_random_bytes(1), 0) % length(v_chars)) + 1, 1);
  end loop;

  v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');
  v_code_hash := encode(digest(v_manual_code, 'sha256'), 'hex');

  insert into public.loyalty_reward_claim_sessions (
    token_hash,
    manual_code_hash,
    reward_id,
    wallet_card_id,
    customer_id,
    business_id,
    campaign_id,
    expires_at
  ) values (
    v_token_hash,
    v_code_hash,
    v_reward.id,
    v_reward.wallet_card_id,
    v_uid,
    v_reward.business_id,
    v_reward.campaign_id,
    v_expires_at
  )
  returning id into v_session_id;

  return jsonb_build_object(
    'session_id', v_session_id,
    'claim_token', v_raw_token,
    'manual_code', v_manual_code,
    'reward_id', v_reward.id,
    'wallet_card_id', v_reward.wallet_card_id,
    'business_id', v_reward.business_id,
    'business_name', v_biz.business_name,
    'business_logo_url', v_biz.logo_url,
    'reward_name', coalesce(v_reward.reward_snapshot->>'reward_name', 'Loyalty Reward'),
    'campaign_name', coalesce(v_reward.reward_snapshot->>'campaign_name', ''),
    'expires_at', v_expires_at,
    'validity_seconds', 60,
    'reward_status', 'CLAIM_IN_PROGRESS'
  );
end;
$$;

revoke all on function public.create_reward_claim_session(uuid) from public;
grant execute on function public.create_reward_claim_session(uuid) to authenticated;

-- 8c. cancel_reward_claim_session(p_reward_id, p_session_id)
create or replace function public.cancel_reward_claim_session(
  p_reward_id uuid,
  p_session_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_reward public.loyalty_rewards%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_reward
    from public.loyalty_rewards
   where id = p_reward_id and customer_id = v_uid
   for update;
  if not found then
    return;
  end if;

  update public.loyalty_reward_claim_sessions
     set revoked_at = now()
   where reward_id = v_reward.id
     and customer_id = v_uid
     and (p_session_id is null or id = p_session_id)
     and consumed_at is null
     and revoked_at is null;

  if v_reward.status = 'CLAIM_IN_PROGRESS' then
    if v_reward.expires_at is not null and v_reward.expires_at <= now() then
      update public.loyalty_rewards set status = 'EXPIRED' where id = v_reward.id;
    else
      update public.loyalty_rewards set status = 'AVAILABLE' where id = v_reward.id;
    end if;
  end if;
end;
$$;

revoke all on function public.cancel_reward_claim_session(uuid, uuid) from public;
grant execute on function public.cancel_reward_claim_session(uuid, uuid) to authenticated;

-- 8d. validate_reward_claim_session(p_token_or_code, p_input_type, p_branch_id)
create or replace function public.validate_reward_claim_session(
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
  v_raw text := trim(coalesce(p_token_or_code, ''));
  v_hash text;
  v_session public.loyalty_reward_claim_sessions%rowtype;
  v_reward public.loyalty_rewards%rowtype;
  v_branch public.business_branches%rowtype;
  v_biz public.businesses%rowtype;
  v_collected integer;
  v_cust_name text;
  v_cust_avatar text;
begin
  if v_raw = '' then
    raise exception 'Please provide a valid reward claim code.';
  end if;
  if lower(v_raw) like 'snq_%' then
    raise exception 'This is a Digital Stamp QR code, not a Reward Claim QR code. Switch scanner mode to "Issue Digital Stamp".';
  end if;

  if p_input_type = 'manual' then
    v_raw := upper(regexp_replace(v_raw, '[^A-Za-z0-9]', '', 'g'));
  end if;
  v_hash := encode(digest(v_raw, 'sha256'), 'hex');

  select * into v_session
    from public.loyalty_reward_claim_sessions
   where (p_input_type = 'manual' and manual_code_hash = v_hash)
      or (p_input_type <> 'manual' and token_hash = v_hash)
   limit 1;
  if not found then
    raise exception 'Invalid or unrecognized reward claim QR code.';
  end if;

  select * into v_branch from public.business_branches where id = p_branch_id and business_id = v_session.business_id and is_active = true;
  if not found then
    raise exception 'Selected branch is inactive or does not belong to this business.';
  end if;

  if not (
    public.actor_has_stamp_permission(v_session.business_id, 'rewards.verify', p_branch_id)
    or public.actor_has_stamp_permission(v_session.business_id, 'rewards.redeem', p_branch_id)
  ) then
    raise exception 'You do not have permission to verify customer rewards at this branch.';
  end if;

  if v_session.revoked_at is not null then
    raise exception 'This claim QR code was refreshed or cancelled. Ask the customer for the newest code.';
  end if;
  if v_session.consumed_at is not null then
    raise exception 'This reward has already been redeemed.';
  end if;
  if v_session.expires_at <= now() then
    raise exception 'This reward claim QR code has expired. Ask the customer to tap Refresh QR.';
  end if;

  select * into v_reward from public.loyalty_rewards where id = v_session.reward_id;
  if not found or v_reward.status not in ('AVAILABLE', 'CLAIM_IN_PROGRESS') then
    raise exception 'This reward is not eligible for redemption.';
  end if;
  if v_reward.expires_at is not null and v_reward.expires_at <= now() then
    raise exception 'This reward has expired.';
  end if;

  if jsonb_array_length(coalesce(v_reward.reward_snapshot->'eligible_branch_ids', '[]'::jsonb)) > 0
     and not (v_reward.reward_snapshot->'eligible_branch_ids' ? p_branch_id::text) then
    raise exception 'This reward cannot be redeemed at the selected branch.';
  end if;

  select * into v_biz from public.businesses where id = v_session.business_id;
  if not found or v_biz.status <> 'active' then
    raise exception 'This business must be active before redeeming rewards.';
  end if;

  select coalesce(sum(stamp_delta), 0)::integer
    into v_collected
    from public.loyalty_stamp_transactions
   where wallet_card_id = v_reward.wallet_card_id;

  select coalesce(cp.full_name, p.full_name, 'SulitNgani Member'),
         coalesce(cp.avatar_url, p.avatar_url)
    into v_cust_name, v_cust_avatar
    from auth.users u
    left join public.customer_profiles cp on cp.user_id = u.id
    left join public.profiles p on p.id = u.id
   where u.id = v_session.customer_id;

  return jsonb_build_object(
    'session_id', v_session.id,
    'reward_id', v_reward.id,
    'wallet_card_id', v_reward.wallet_card_id,
    'customer_id', v_session.customer_id,
    'customer_display_name', coalesce(v_cust_name, 'SulitNgani Member'),
    'customer_avatar_url', v_cust_avatar,
    'business_id', v_biz.id,
    'business_name', v_biz.business_name,
    'business_logo_url', v_biz.logo_url,
    'branch_id', v_branch.id,
    'branch_name', v_branch.branch_name,
    'campaign_id', v_reward.campaign_id,
    'campaign_name', coalesce(v_reward.reward_snapshot->>'campaign_name', ''),
    'reward_name', coalesce(v_reward.reward_snapshot->>'reward_name', 'Loyalty Reward'),
    'reward_description', coalesce(v_reward.reward_snapshot->>'reward_description', ''),
    'reward_type', v_reward.reward_type,
    'terms_and_conditions', coalesce(v_reward.reward_snapshot->>'terms_and_conditions', ''),
    'reward_status', v_reward.status,
    'reward_expires_at', v_reward.expires_at,
    'session_expires_at', v_session.expires_at,
    'collected_stamps', v_collected,
    'required_stamps', v_reward.required_stamps
  );
end;
$$;

revoke all on function public.validate_reward_claim_session(text, text, uuid) from public;
grant execute on function public.validate_reward_claim_session(text, text, uuid) to authenticated;

-- 8e. redeem_customer_reward(...) — atomic idempotent transaction with FOR UPDATE locking
create or replace function public.redeem_customer_reward(
  p_claim_token_or_code text,
  p_input_type text,
  p_branch_id uuid,
  p_idempotency_key text,
  p_receipt_reference text default null,
  p_transaction_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_raw text := trim(coalesce(p_claim_token_or_code, ''));
  v_hash text;
  v_session public.loyalty_reward_claim_sessions%rowtype;
  v_reward public.loyalty_rewards%rowtype;
  v_existing public.loyalty_reward_redemptions%rowtype;
  v_branch public.business_branches%rowtype;
  v_biz public.businesses%rowtype;
  v_tx public.loyalty_reward_redemptions%rowtype;
  v_actor_name text;
  v_cust_name text;
  v_tx_id uuid := gen_random_uuid();
  v_ref text;
  v_completed_cnt integer;
  v_reversed_cnt integer;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;
  if char_length(trim(coalesce(p_idempotency_key, ''))) < 8 then
    raise exception 'A valid idempotency key is required.';
  end if;
  if lower(v_raw) like 'snq_%' then
    raise exception 'This is a Digital Stamp QR code, not a Reward Claim QR code. Switch scanner mode to "Issue Digital Stamp".';
  end if;

  -- Check idempotency replay first
  select * into v_existing
    from public.loyalty_reward_redemptions
   where idempotency_key = trim(p_idempotency_key)
     and transaction_type = 'REWARD_REDEEMED'
     and public.actor_has_stamp_permission(business_id, 'rewards.redeem', branch_id)
   limit 1;
  if found then
    select * into v_reward from public.loyalty_rewards where id = v_existing.reward_id;
    return jsonb_build_object(
      'redemption', to_jsonb(v_existing),
      'reward', to_jsonb(v_reward),
      'idempotent_replay', true
    );
  end if;

  if p_input_type = 'manual' then
    v_raw := upper(regexp_replace(v_raw, '[^A-Za-z0-9]', '', 'g'));
  end if;
  v_hash := encode(digest(v_raw, 'sha256'), 'hex');

  -- Row-level lock on claim session
  select * into v_session
    from public.loyalty_reward_claim_sessions
   where (p_input_type = 'manual' and manual_code_hash = v_hash)
      or (p_input_type <> 'manual' and token_hash = v_hash)
   for update;
  if not found then
    raise exception 'Invalid or unrecognized reward claim token.';
  end if;

  if not public.actor_has_stamp_permission(v_session.business_id, 'rewards.redeem', p_branch_id) then
    raise exception 'You do not have permission to redeem rewards at this branch.';
  end if;

  select * into v_biz from public.businesses where id = v_session.business_id;
  if not found or v_biz.status <> 'active' then
    raise exception 'Your business must be active before redeeming rewards.';
  end if;

  select * into v_branch
    from public.business_branches
   where id = p_branch_id and business_id = v_session.business_id and is_active = true;
  if not found then
    raise exception 'Selected branch is inactive or does not belong to this business.';
  end if;

  if v_session.revoked_at is not null then
    raise exception 'This claim QR code was refreshed or cancelled.';
  end if;
  if v_session.consumed_at is not null then
    raise exception 'This reward has already been redeemed.';
  end if;
  if v_session.expires_at <= now() then
    raise exception 'This reward claim QR code has expired.';
  end if;

  -- Row-level lock on reward
  select * into v_reward
    from public.loyalty_rewards
   where id = v_session.reward_id
   for update;
  if not found or v_reward.status not in ('AVAILABLE', 'CLAIM_IN_PROGRESS') then
    raise exception 'This reward is no longer eligible for redemption.';
  end if;
  if v_reward.expires_at is not null and v_reward.expires_at <= now() then
    update public.loyalty_rewards set status = 'EXPIRED' where id = v_reward.id;
    raise exception 'This reward has expired.';
  end if;

  if jsonb_array_length(coalesce(v_reward.reward_snapshot->'eligible_branch_ids', '[]'::jsonb)) > 0
     and not (v_reward.reward_snapshot->'eligible_branch_ids' ? p_branch_id::text) then
    raise exception 'This reward cannot be redeemed at the selected branch.';
  end if;

  select count(*) into v_completed_cnt
    from public.loyalty_reward_redemptions
   where reward_id = v_reward.id and transaction_type = 'REWARD_REDEEMED';
  select count(*) into v_reversed_cnt
    from public.loyalty_reward_redemptions
   where reward_id = v_reward.id and transaction_type = 'REWARD_REVERSED';
  if v_completed_cnt > v_reversed_cnt then
    raise exception 'This reward has already been redeemed.';
  end if;

  select coalesce(full_name, 'Team Member') into v_actor_name from public.profiles where id = v_uid;
  select coalesce(cp.full_name, p.full_name, 'SulitNgani Member')
    into v_cust_name
    from auth.users u
    left join public.customer_profiles cp on cp.user_id = u.id
    left join public.profiles p on p.id = u.id
   where u.id = v_session.customer_id;

  v_ref := 'SNR-' || upper(substr(replace(v_tx_id::text, '-', ''), 1, 8));

  update public.loyalty_rewards
     set status = 'REDEEMED',
         redeemed_at = now(),
         redeemed_branch_id = v_branch.id
   where id = v_reward.id
  returning * into v_reward;

  update public.loyalty_reward_claim_sessions
     set consumed_at = now()
   where id = v_session.id;

  update public.loyalty_reward_claim_sessions
     set revoked_at = now()
   where reward_id = v_reward.id and id <> v_session.id and consumed_at is null and revoked_at is null;

  insert into public.loyalty_reward_redemptions (
    id,
    transaction_reference,
    business_id,
    business_name,
    branch_id,
    branch_name,
    customer_id,
    customer_display_name,
    enrollment_id,
    reward_id,
    campaign_id,
    campaign_name,
    campaign_version_id,
    operator_id,
    operator_name,
    claim_session_id,
    receipt_reference,
    reward_snapshot,
    redemption_status,
    transaction_type,
    original_redemption_id,
    transaction_note,
    reversal_reason,
    idempotency_key
  ) values (
    v_tx_id,
    v_ref,
    v_biz.id,
    v_biz.business_name,
    v_branch.id,
    v_branch.branch_name,
    v_session.customer_id,
    coalesce(v_cust_name, 'SulitNgani Member'),
    v_reward.wallet_card_id,
    v_reward.id,
    v_reward.campaign_id,
    coalesce(v_reward.reward_snapshot->>'campaign_name', ''),
    v_reward.campaign_version_id,
    v_uid,
    coalesce(v_actor_name, 'Team Member'),
    v_session.id,
    nullif(left(trim(coalesce(p_receipt_reference, '')), 64), ''),
    v_reward.reward_snapshot,
    'COMPLETED',
    'REWARD_REDEEMED',
    null,
    nullif(left(trim(coalesce(p_transaction_note, '')), 240), ''),
    null,
    trim(p_idempotency_key)
  )
  returning * into v_tx;

  insert into public.customer_notifications (
    customer_id,
    notification_type,
    title,
    message,
    related_entity_id
  ) values (
    v_session.customer_id,
    'reward_redeemed',
    'Your reward has been successfully redeemed.',
    format('"%s" at %s (%s) was redeemed. Ref: %s.', v_reward.reward_snapshot->>'reward_name', v_biz.business_name, v_branch.branch_name, v_ref),
    v_tx.id::text
  );

  return jsonb_build_object(
    'redemption', to_jsonb(v_tx),
    'reward', to_jsonb(v_reward),
    'idempotent_replay', false
  );
end;
$$;

revoke all on function public.redeem_customer_reward(text, text, uuid, text, text, text) from public;
grant execute on function public.redeem_customer_reward(text, text, uuid, text, text, text) to authenticated;

-- 8f. reverse_reward_redemption(p_original_redemption_id, p_reason)
create or replace function public.reverse_reward_redemption(
  p_original_redemption_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_reason text := left(trim(coalesce(p_reason, '')), 300);
  v_orig public.loyalty_reward_redemptions%rowtype;
  v_reward public.loyalty_rewards%rowtype;
  v_rev public.loyalty_reward_redemptions%rowtype;
  v_rev_id uuid := gen_random_uuid();
  v_ref text;
  v_actor_name text;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;
  if char_length(v_reason) < 5 then
    raise exception 'Please provide a clear reversal reason (at least 5 characters).';
  end if;

  select * into v_orig
    from public.loyalty_reward_redemptions
   where id = p_original_redemption_id
   for update;
  if not found or v_orig.transaction_type <> 'REWARD_REDEEMED' then
    raise exception 'Original completed redemption entry not found.';
  end if;

  if not public.actor_has_stamp_permission(v_orig.business_id, 'rewards.reverse', v_orig.branch_id) then
    raise exception 'You do not have permission to reverse reward redemptions.';
  end if;

  if exists (
    select 1 from public.loyalty_reward_redemptions
     where original_redemption_id = v_orig.id and transaction_type = 'REWARD_REVERSED'
  ) then
    raise exception 'This reward redemption has already been reversed.';
  end if;

  select * into v_reward from public.loyalty_rewards where id = v_orig.reward_id for update;
  if not found then
    raise exception 'Associated reward record not found.';
  end if;

  select coalesce(full_name, 'Team Member') into v_actor_name from public.profiles where id = v_uid;
  v_ref := 'SNR-' || upper(substr(replace(v_rev_id::text, '-', ''), 1, 8));

  insert into public.loyalty_reward_redemptions (
    id,
    transaction_reference,
    business_id,
    business_name,
    branch_id,
    branch_name,
    customer_id,
    customer_display_name,
    enrollment_id,
    reward_id,
    campaign_id,
    campaign_name,
    campaign_version_id,
    operator_id,
    operator_name,
    claim_session_id,
    receipt_reference,
    reward_snapshot,
    redemption_status,
    transaction_type,
    original_redemption_id,
    transaction_note,
    reversal_reason,
    idempotency_key
  ) values (
    v_rev_id,
    v_ref,
    v_orig.business_id,
    v_orig.business_name,
    v_orig.branch_id,
    v_orig.branch_name,
    v_orig.customer_id,
    v_orig.customer_display_name,
    v_orig.enrollment_id,
    v_orig.reward_id,
    v_orig.campaign_id,
    v_orig.campaign_name,
    v_orig.campaign_version_id,
    v_uid,
    coalesce(v_actor_name, 'Team Member'),
    null,
    v_orig.receipt_reference,
    v_orig.reward_snapshot,
    'REVERSED',
    'REWARD_REVERSED',
    v_orig.id,
    null,
    v_reason,
    'rrev:' || v_orig.id::text
  )
  returning * into v_rev;

  -- Never restore stamps; return reward to AVAILABLE only if not expired/cancelled
  if v_reward.status = 'REDEEMED'
     and v_reward.cancelled_at is null
     and (v_reward.expires_at is null or v_reward.expires_at > now()) then
    update public.loyalty_rewards
       set status = 'AVAILABLE',
           redeemed_at = null,
           redeemed_branch_id = null
     where id = v_reward.id
    returning * into v_reward;
  end if;

  insert into public.customer_notifications (
    customer_id,
    notification_type,
    title,
    message,
    related_entity_id
  ) values (
    v_orig.customer_id,
    'reward_reversed',
    'Reward redemption adjustment',
    format('Redemption %s for "%s" at %s was reversed. Reason: %s', v_orig.transaction_reference, v_orig.reward_snapshot->>'reward_name', v_orig.business_name, v_reason),
    v_orig.reward_id::text
  );

  return jsonb_build_object(
    'reversal', to_jsonb(v_rev),
    'original_redemption_id', v_orig.id,
    'reward', to_jsonb(v_reward)
  );
end;
$$;

revoke all on function public.reverse_reward_redemption(uuid, text) from public;
grant execute on function public.reverse_reward_redemption(uuid, text) to authenticated;

-- 8g. cancel_loyalty_reward(p_reward_id, p_reason)
create or replace function public.cancel_loyalty_reward(
  p_reward_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reason text := left(trim(coalesce(p_reason, '')), 300);
  v_reward public.loyalty_rewards%rowtype;
begin
  if char_length(v_reason) < 5 then
    raise exception 'Please provide a documented cancellation reason (at least 5 characters).';
  end if;

  select * into v_reward from public.loyalty_rewards where id = p_reward_id for update;
  if not found then
    raise exception 'Reward not found.';
  end if;
  if not public.actor_has_stamp_permission(v_reward.business_id, 'rewards.reverse', null) then
    raise exception 'You do not have permission to cancel customer rewards.';
  end if;
  if v_reward.status in ('REDEEMED', 'CANCELLED') then
    raise exception 'Redeemed or already cancelled rewards cannot be cancelled.';
  end if;

  update public.loyalty_rewards
     set status = 'CANCELLED',
         cancelled_at = now(),
         cancellation_reason = v_reason
   where id = v_reward.id
  returning * into v_reward;

  update public.loyalty_reward_claim_sessions
     set revoked_at = now()
   where reward_id = v_reward.id and consumed_at is null and revoked_at is null;

  return to_jsonb(v_reward);
end;
$$;

revoke all on function public.cancel_loyalty_reward(uuid, text) from public;
grant execute on function public.cancel_loyalty_reward(uuid, text) to authenticated;

-- 8h. get_business_reward_redemptions(...)
create or replace function public.get_business_reward_redemptions(
  p_business_id uuid,
  p_branch_id uuid default null,
  p_campaign_id uuid default null,
  p_reward_type text default null,
  p_status text default null,
  p_search text default null,
  p_date_from timestamptz default null,
  p_date_to timestamptz default null,
  p_page integer default 1,
  p_page_size integer default 15
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_page integer := greatest(1, coalesce(p_page, 1));
  v_page_size integer := least(100, greatest(1, coalesce(p_page_size, 15)));
  v_total integer;
  v_items jsonb;
  v_q text := lower(trim(coalesce(p_search, '')));
begin
  if not public.actor_has_stamp_permission(p_business_id, 'rewards.history', p_branch_id) then
    raise exception 'You do not have permission to view reward redemption history.';
  end if;

  select count(*)::integer
    into v_total
    from public.loyalty_reward_redemptions r
   where r.business_id = p_business_id
     and (p_branch_id is null or r.branch_id = p_branch_id)
     and (p_campaign_id is null or r.campaign_id = p_campaign_id)
     and (p_reward_type is null or r.reward_snapshot->>'reward_type' = p_reward_type)
     and (p_date_from is null or r.created_at >= p_date_from)
     and (p_date_to is null or r.created_at <= p_date_to)
     and (
       p_status is null
       or (p_status = 'REVERSED' and (
         r.transaction_type = 'REWARD_REVERSED'
         or exists (select 1 from public.loyalty_reward_redemptions rv where rv.original_redemption_id = r.id and rv.transaction_type = 'REWARD_REVERSED')
       ))
       or (p_status = 'COMPLETED' and r.transaction_type = 'REWARD_REDEEMED' and not exists (
         select 1 from public.loyalty_reward_redemptions rv where rv.original_redemption_id = r.id and rv.transaction_type = 'REWARD_REVERSED'
       ))
     )
     and (
       v_q = ''
       or lower(r.transaction_reference || ' ' || r.customer_display_name || ' ' || coalesce(r.reward_snapshot->>'reward_name', '') || ' ' || r.campaign_name || ' ' || r.branch_name || ' ' || r.operator_name || ' ' || coalesce(r.receipt_reference, '')) like '%' || v_q || '%'
     );

  select coalesce(jsonb_agg(to_jsonb(sub)), '[]'::jsonb)
    into v_items
    from (
      select r.*
        from public.loyalty_reward_redemptions r
       where r.business_id = p_business_id
         and (p_branch_id is null or r.branch_id = p_branch_id)
         and (p_campaign_id is null or r.campaign_id = p_campaign_id)
         and (p_reward_type is null or r.reward_snapshot->>'reward_type' = p_reward_type)
         and (p_date_from is null or r.created_at >= p_date_from)
         and (p_date_to is null or r.created_at <= p_date_to)
         and (
           p_status is null
           or (p_status = 'REVERSED' and (
             r.transaction_type = 'REWARD_REVERSED'
             or exists (select 1 from public.loyalty_reward_redemptions rv where rv.original_redemption_id = r.id and rv.transaction_type = 'REWARD_REVERSED')
           ))
           or (p_status = 'COMPLETED' and r.transaction_type = 'REWARD_REDEEMED' and not exists (
             select 1 from public.loyalty_reward_redemptions rv where rv.original_redemption_id = r.id and rv.transaction_type = 'REWARD_REVERSED'
           ))
         )
         and (
           v_q = ''
           or lower(r.transaction_reference || ' ' || r.customer_display_name || ' ' || coalesce(r.reward_snapshot->>'reward_name', '') || ' ' || r.campaign_name || ' ' || r.branch_name || ' ' || r.operator_name || ' ' || coalesce(r.receipt_reference, '')) like '%' || v_q || '%'
         )
       order by r.created_at desc
       offset (v_page - 1) * v_page_size
       limit v_page_size
    ) sub;

  return jsonb_build_object(
    'items', v_items,
    'total', v_total,
    'page', v_page,
    'pageSize', v_page_size
  );
end;
$$;

revoke all on function public.get_business_reward_redemptions(uuid, uuid, uuid, text, text, text, timestamptz, timestamptz, integer, integer) from public;
grant execute on function public.get_business_reward_redemptions(uuid, uuid, uuid, text, text, text, timestamptz, timestamptz, integer, integer) to authenticated;

-- 8i. get_business_redemption_metrics(p_business_id, p_branch_id)
create or replace function public.get_business_redemption_metrics(
  p_business_id uuid,
  p_branch_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today_manila date := (now() at time zone 'Asia/Manila')::date;
  v_available integer;
  v_total integer;
  v_today integer;
  v_month integer;
  v_reversed integer;
  v_branch_totals jsonb;
begin
  if not (
    public.actor_has_stamp_permission(p_business_id, 'rewards.view', p_branch_id)
    or public.actor_has_stamp_permission(p_business_id, 'rewards.history', p_branch_id)
  ) then
    raise exception 'You do not have permission to view reward redemption metrics.';
  end if;

  select count(*)::integer into v_available
    from public.loyalty_rewards
   where business_id = p_business_id
     and status in ('AVAILABLE', 'CLAIM_IN_PROGRESS');

  select count(*)::integer into v_total
    from public.loyalty_reward_redemptions
   where business_id = p_business_id
     and (p_branch_id is null or branch_id = p_branch_id)
     and transaction_type = 'REWARD_REDEEMED';

  select count(*)::integer into v_today
    from public.loyalty_reward_redemptions
   where business_id = p_business_id
     and (p_branch_id is null or branch_id = p_branch_id)
     and transaction_type = 'REWARD_REDEEMED'
     and (created_at at time zone 'Asia/Manila')::date = v_today_manila;

  select count(*)::integer into v_month
    from public.loyalty_reward_redemptions
   where business_id = p_business_id
     and (p_branch_id is null or branch_id = p_branch_id)
     and transaction_type = 'REWARD_REDEEMED'
     and date_trunc('month', created_at at time zone 'Asia/Manila') = date_trunc('month', now() at time zone 'Asia/Manila');

  select count(*)::integer into v_reversed
    from public.loyalty_reward_redemptions
   where business_id = p_business_id
     and (p_branch_id is null or branch_id = p_branch_id)
     and transaction_type = 'REWARD_REVERSED';

  select coalesce(jsonb_agg(jsonb_build_object(
    'branch_id', bb.id,
    'branch_name', bb.branch_name,
    'redeemed_count', coalesce((
      select count(*)::integer from public.loyalty_reward_redemptions r
       where r.branch_id = bb.id and r.transaction_type = 'REWARD_REDEEMED'
    ), 0),
    'reversed_count', coalesce((
      select count(*)::integer from public.loyalty_reward_redemptions r
       where r.branch_id = bb.id and r.transaction_type = 'REWARD_REVERSED'
    ), 0)
  )), '[]'::jsonb)
    into v_branch_totals
    from public.business_branches bb
   where bb.business_id = p_business_id
     and (p_branch_id is null or bb.id = p_branch_id);

  return jsonb_build_object(
    'available_rewards', v_available,
    'total_redeemed', v_total,
    'redemptions_today', v_today,
    'redemptions_this_month', v_month,
    'reversed_redemptions', v_reversed,
    'branch_totals', v_branch_totals
  );
end;
$$;

revoke all on function public.get_business_redemption_metrics(uuid, uuid) from public;
grant execute on function public.get_business_redemption_metrics(uuid, uuid) to authenticated;

-- 8j. get_customer_reward_history(p_reward_id)
create or replace function public.get_customer_reward_history(p_reward_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc), '[]'::jsonb)
    into v_result
    from public.loyalty_reward_redemptions r
   where r.customer_id = v_uid
     and (p_reward_id is null or r.reward_id = p_reward_id);

  return v_result;
end;
$$;

revoke all on function public.get_customer_reward_history(uuid) from public;
grant execute on function public.get_customer_reward_history(uuid) to authenticated;

-- 8k. start_next_loyalty_cycle(p_reward_id)
create or replace function public.start_next_loyalty_cycle(p_reward_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_reward public.loyalty_rewards%rowtype;
  v_biz public.businesses%rowtype;
  v_campaign public.loyalty_campaigns%rowtype;
  v_latest_version public.loyalty_campaign_versions%rowtype;
  v_next_cycle integer;
  v_new_card public.customer_wallet_cards%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_reward
    from public.loyalty_rewards
   where id = p_reward_id and customer_id = v_uid
   for update;
  if not found then
    raise exception 'Reward record not found.';
  end if;
  if v_reward.status <> 'REDEEMED' then
    raise exception 'Complete and redeem your current reward before starting a new cycle.';
  end if;
  if coalesce((v_reward.reward_snapshot->>'allow_repeat_cycles')::boolean, true) = false then
    raise exception 'This campaign does not allow repeat loyalty cycles.';
  end if;

  select * into v_biz from public.businesses where id = v_reward.business_id;
  if not found or v_biz.status <> 'active' then
    raise exception 'This business is currently inactive.';
  end if;

  select * into v_campaign from public.loyalty_campaigns where id = v_reward.campaign_id;
  if not found or v_campaign.status <> 'published' then
    raise exception 'This loyalty campaign is no longer active for new cycles.';
  end if;

  select coalesce(max(cycle_number), 1) + 1
    into v_next_cycle
    from public.customer_wallet_cards
   where customer_id = v_uid and campaign_id = v_reward.campaign_id;

  select * into v_latest_version
    from public.loyalty_campaign_versions
   where campaign_id = v_campaign.id
   order by version_number desc
   limit 1;

  insert into public.customer_wallet_cards (
    customer_id,
    campaign_id,
    business_id,
    campaign_version_id,
    campaign_version_number,
    enrollment_status,
    cycle_number,
    previous_wallet_card_id
  ) values (
    v_uid,
    v_campaign.id,
    v_biz.id,
    v_latest_version.id,
    v_latest_version.version_number,
    'enrolled',
    v_next_cycle,
    v_reward.wallet_card_id
  )
  returning * into v_new_card;

  insert into public.customer_notifications (
    customer_id,
    notification_type,
    title,
    message,
    related_entity_id
  ) values (
    v_uid,
    'card_added',
    format('Cycle %s started at %s', v_next_cycle, v_biz.business_name),
    format('Your new "%s" card starts fresh at 0 stamps. Previous cycle history is preserved.', v_campaign.name),
    v_new_card.id::text
  );

  return jsonb_build_object(
    'wallet_card', to_jsonb(v_new_card),
    'cycle_number', v_next_cycle
  );
end;
$$;

revoke all on function public.start_next_loyalty_cycle(uuid) from public;
grant execute on function public.start_next_loyalty_cycle(uuid) to authenticated;
