-- =============================================================================
-- SulitNgani Phase 6: QR Scanning & Digital Stamp Engine
-- Incremental migration preserving all Phase 1–5 records.
-- Run AFTER 20261230000006_phase5_customer_wallet.sql
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. Seed Phase 6 business permissions & default role matrix
insert into public.business_permissions (key, label, category, is_active_phase, phase_label)
values
  ('scanner.access', 'Access QR Scanner', 'Loyalty & Scanning', true, 'Phase 6'),
  ('scanner.validate', 'Validate Customer QR Sessions', 'Loyalty & Scanning', true, 'Phase 6'),
  ('stamps.issue', 'Issue Digital Stamps', 'Loyalty & Scanning', true, 'Phase 6'),
  ('stamps.history.view', 'View Stamp Transaction History', 'Loyalty & Scanning', true, 'Phase 6'),
  ('stamps.reverse', 'Reverse Issued Stamps', 'Loyalty & Scanning', true, 'Phase 6'),
  ('stamps.audit.view', 'View Stamp Audit Details', 'Loyalty & Scanning', true, 'Phase 6')
on conflict (key) do nothing;

update public.business_permissions
set is_active_phase = true, phase_label = 'Phase 6'
where key in ('issue_stamps', 'view_customer_records');

insert into public.business_role_permissions (role, permission_key)
values
  ('business_owner', 'scanner.access'),
  ('business_owner', 'scanner.validate'),
  ('business_owner', 'stamps.issue'),
  ('business_owner', 'stamps.history.view'),
  ('business_owner', 'stamps.reverse'),
  ('business_owner', 'stamps.audit.view'),
  ('branch_manager', 'scanner.access'),
  ('branch_manager', 'scanner.validate'),
  ('branch_manager', 'stamps.issue'),
  ('branch_manager', 'stamps.history.view'),
  ('branch_manager', 'stamps.reverse'),
  ('branch_manager', 'stamps.audit.view'),
  ('cashier', 'scanner.access'),
  ('cashier', 'scanner.validate'),
  ('cashier', 'stamps.issue'),
  ('cashier', 'stamps.history.view'),
  ('staff', 'scanner.access'),
  ('staff', 'scanner.validate'),
  ('staff', 'stamps.issue'),
  ('viewer', 'stamps.history.view'),
  ('viewer', 'stamps.audit.view')
on conflict (role, permission_key) do nothing;

-- 2. Extend customer_notifications allowed types for Phase 6 stamp events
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
      'card_completed'
    )
  );

-- 3. Short-Lived Single-Use QR Sessions (stores SHA-256 hashes ONLY — never raw tokens)
create table if not exists public.loyalty_qr_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  manual_code_hash text not null unique,
  customer_id uuid not null references auth.users (id) on delete cascade,
  wallet_card_id uuid not null references public.customer_wallet_cards (id) on delete cascade,
  campaign_id uuid not null references public.loyalty_campaigns (id) on delete restrict,
  business_id uuid not null references public.businesses (id) on delete restrict,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_qr_sessions_wallet_active
  on public.loyalty_qr_sessions (wallet_card_id, created_at desc)
  where consumed_at is null and revoked_at is null;

create index if not exists idx_qr_sessions_customer_created
  on public.loyalty_qr_sessions (customer_id, created_at desc);

create index if not exists idx_qr_sessions_expires
  on public.loyalty_qr_sessions (expires_at);

alter table public.loyalty_qr_sessions enable row level security;

-- Customers can read only their own session metadata (never hashes of other users; no direct writes)
drop policy if exists "Customers read own qr sessions" on public.loyalty_qr_sessions;
create policy "Customers read own qr sessions"
  on public.loyalty_qr_sessions for select
  to authenticated
  using (customer_id = auth.uid());

-- 4. Immutable Append-Only Digital Stamp Ledger
create table if not exists public.loyalty_stamp_transactions (
  id uuid primary key default gen_random_uuid(),
  transaction_ref text not null unique,
  business_id uuid not null references public.businesses (id) on delete restrict,
  business_name text not null,
  branch_id uuid not null references public.business_branches (id) on delete restrict,
  branch_name text not null,
  campaign_id uuid not null references public.loyalty_campaigns (id) on delete restrict,
  campaign_name text not null,
  campaign_version_id uuid references public.loyalty_campaign_versions (id) on delete restrict,
  wallet_card_id uuid not null references public.customer_wallet_cards (id) on delete restrict,
  customer_id uuid not null references auth.users (id) on delete restrict,
  customer_display_name text not null,
  actor_id uuid not null references auth.users (id) on delete restrict,
  actor_name text not null,
  qr_session_id uuid references public.loyalty_qr_sessions (id) on delete restrict,
  transaction_type text not null check (transaction_type in ('STAMP_ISSUED', 'STAMP_REVERSED')),
  stamp_delta integer not null check (
    (transaction_type = 'STAMP_ISSUED' and stamp_delta = 1) or
    (transaction_type = 'STAMP_REVERSED' and stamp_delta = -1)
  ),
  original_transaction_id uuid references public.loyalty_stamp_transactions (id) on delete restrict,
  purchase_reference text check (purchase_reference is null or char_length(purchase_reference) <= 64),
  purchase_amount numeric(12, 2) check (purchase_amount is null or purchase_amount >= 0),
  staff_note text check (staff_note is null or char_length(staff_note) <= 240),
  reversal_reason text check (reversal_reason is null or char_length(reversal_reason) <= 300),
  idempotency_key text not null check (char_length(trim(idempotency_key)) >= 8),
  created_at timestamptz not null default now(),
  constraint uq_stamp_tx_idempotency unique (business_id, idempotency_key)
);

-- Prevent duplicate reversal of the same original issued stamp
create unique index if not exists uq_stamp_single_reversal
  on public.loyalty_stamp_transactions (original_transaction_id)
  where transaction_type = 'STAMP_REVERSED' and original_transaction_id is not null;

-- Prevent duplicate non-empty receipt reference for the same business
create unique index if not exists uq_stamp_business_purchase_ref
  on public.loyalty_stamp_transactions (business_id, lower(purchase_reference))
  where transaction_type = 'STAMP_ISSUED' and purchase_reference is not null;

create index if not exists idx_stamp_tx_wallet_created
  on public.loyalty_stamp_transactions (wallet_card_id, created_at desc);

create index if not exists idx_stamp_tx_business_created
  on public.loyalty_stamp_transactions (business_id, created_at desc);

create index if not exists idx_stamp_tx_branch_created
  on public.loyalty_stamp_transactions (branch_id, created_at desc);

create index if not exists idx_stamp_tx_customer_created
  on public.loyalty_stamp_transactions (customer_id, created_at desc);

-- Strictly block UPDATE and DELETE on immutable stamp ledger
create or replace function public.prevent_stamp_ledger_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'loyalty_stamp_transactions is append-only and cannot be modified or deleted.';
end;
$$;

drop trigger if exists trg_prevent_stamp_tx_update on public.loyalty_stamp_transactions;
create trigger trg_prevent_stamp_tx_update
  before update or delete on public.loyalty_stamp_transactions
  for each row execute function public.prevent_stamp_ledger_mutation();

-- Strict RLS on immutable ledger: NO direct INSERT/UPDATE/DELETE by clients
alter table public.loyalty_stamp_transactions enable row level security;

drop policy if exists "Customers read own stamp history" on public.loyalty_stamp_transactions;
create policy "Customers read own stamp history"
  on public.loyalty_stamp_transactions for select
  to authenticated
  using (customer_id = auth.uid());

drop policy if exists "Business owners and authorized staff read stamp history" on public.loyalty_stamp_transactions;
create policy "Business owners and authorized staff read stamp history"
  on public.loyalty_stamp_transactions for select
  to authenticated
  using (
    public.has_role(auth.uid(), 'super_admin')
    or public.is_business_owner(business_id, auth.uid())
    or exists (
      select 1
      from public.business_staff_records bsr
      join public.business_role_permissions brp
        on brp.role = bsr.role
       and brp.permission_key in ('stamps.history.view', 'stamps.audit.view')
      join public.business_staff_branches bsb
        on bsb.staff_id = bsr.id
       and bsb.branch_id = loyalty_stamp_transactions.branch_id
      where bsr.business_id = loyalty_stamp_transactions.business_id
        and bsr.user_id = auth.uid()
        and bsr.status = 'active'
    )
  );

-- 5. Internal Helper: Resolve actor's active membership & permission check
create or replace function public.actor_has_stamp_permission(
  p_business_id uuid,
  p_permission_key text,
  p_branch_id uuid default null
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return false;
  end if;

  if public.is_business_owner(p_business_id, v_uid) then
    return true;
  end if;

  return exists (
    select 1
    from public.business_staff_records bsr
    join public.business_role_permissions brp
      on brp.role = bsr.role
     and brp.permission_key = p_permission_key
    where bsr.business_id = p_business_id
      and bsr.user_id = v_uid
      and bsr.status = 'active'
      and (
        p_branch_id is null
        or exists (
          select 1
          from public.business_staff_branches bsb
          where bsb.staff_id = bsr.id
            and bsb.branch_id = p_branch_id
        )
      )
  );
end;
$$;

revoke all on function public.actor_has_stamp_permission(uuid, text, uuid) from public;
grant execute on function public.actor_has_stamp_permission(uuid, text, uuid) to authenticated;

-- 6. Internal Helper: Check if a stamp transaction is already reversed
create or replace function public.format_stamp_tx_ref(p_id uuid)
returns text
language sql
immutable
as $$
  select 'SN-' || upper(left(replace(p_id::text, '-', ''), 8));
$$;

-- 7. RPC: Update get_my_wallet_cards() to compute real stamp progress from ledger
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
        'required_stamps', req.required_stamps,
        'collected_stamps', greatest(0, least(req.required_stamps, coalesce(prog.net_stamps, 0))),
        'progress_percentage', round(
          (greatest(0, least(req.required_stamps, coalesce(prog.net_stamps, 0)))::numeric
            / greatest(1, req.required_stamps)::numeric) * 100
        )::integer,
        'is_completed', greatest(0, coalesce(prog.net_stamps, 0)) >= req.required_stamps,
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
  cross join lateral (
    select greatest(1, coalesce((lcv.configuration_snapshot->>'required_stamps')::integer, lc.required_stamps)) as required_stamps
  ) req
  left join lateral (
    select coalesce(sum(lst.stamp_delta), 0)::integer as net_stamps
    from public.loyalty_stamp_transactions lst
    where lst.wallet_card_id = cwc.id
  ) prog on true
  where cwc.customer_id = auth.uid();
$$;

revoke all on function public.get_my_wallet_cards() from public;
grant execute on function public.get_my_wallet_cards() to authenticated;

-- 8. RPC: create_customer_qr_session (60s single-use opaque hashed token + manual backup code)
create or replace function public.create_customer_qr_session(p_wallet_card_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_wallet public.customer_wallet_cards%rowtype;
  v_camp public.loyalty_campaigns%rowtype;
  v_biz public.businesses%rowtype;
  v_ver public.loyalty_campaign_versions%rowtype;
  v_ver_status text;
  v_required integer;
  v_current integer;
  v_raw_token text;
  v_manual_raw text := '';
  v_manual_code text;
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_rand_bytes bytea;
  v_i integer;
  v_token_hash text;
  v_manual_hash text;
  v_session_id uuid;
  v_now timestamptz := now();
  v_expires timestamptz := now() + interval '60 seconds';
  v_recent_count integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  if not public.has_role(v_uid, 'customer') then
    raise exception 'Only customer accounts can generate loyalty QR codes.';
  end if;

  -- Simple server-side rate limit: max 12 sessions per minute per customer
  select count(*) into v_recent_count
  from public.loyalty_qr_sessions
  where customer_id = v_uid
    and created_at >= v_now - interval '60 seconds';

  if v_recent_count >= 12 then
    raise exception 'Too many QR refresh attempts. Please wait a few seconds.';
  end if;

  select * into v_wallet
  from public.customer_wallet_cards
  where id = p_wallet_card_id
    and customer_id = v_uid;

  if not found then
    raise exception 'Wallet card not found or does not belong to you.';
  end if;

  if v_wallet.enrollment_status <> 'enrolled' then
    raise exception 'Archived loyalty cards cannot generate a QR code.';
  end if;

  select * into v_camp
  from public.loyalty_campaigns
  where id = v_wallet.campaign_id
    and business_id = v_wallet.business_id;

  if not found or v_camp.status <> 'published' then
    raise exception 'This loyalty campaign is currently unavailable for stamping.';
  end if;

  if v_camp.no_expiration = false and v_camp.ends_at is not null and v_camp.ends_at < v_now then
    raise exception 'This loyalty campaign has expired.';
  end if;

  select * into v_biz
  from public.businesses
  where id = v_wallet.business_id;

  if not found or v_biz.status <> 'active' then
    raise exception 'This business is not currently active.';
  end if;

  select bvr.status into v_ver_status
  from public.business_verification_requests bvr
  where bvr.business_id = v_biz.id
  order by bvr.submitted_at desc
  limit 1;

  if v_ver_status in ('rejected', 'correction_requested') then
    raise exception 'This business is pending verification review.';
  end if;

  if v_wallet.campaign_version_id is not null then
    select * into v_ver
    from public.loyalty_campaign_versions
    where id = v_wallet.campaign_version_id
      and campaign_id = v_camp.id;
  end if;

  v_required := greatest(1, coalesce((v_ver.configuration_snapshot->>'required_stamps')::integer, v_camp.required_stamps));
  select greatest(0, coalesce(sum(stamp_delta), 0))::integer into v_current
  from public.loyalty_stamp_transactions
  where wallet_card_id = v_wallet.id;

  if v_current >= v_required then
    raise exception 'Stamp Card Completed! You have already reached the required stamps.';
  end if;

  -- Revoke any previous unused session for this wallet card
  update public.loyalty_qr_sessions
  set revoked_at = v_now
  where wallet_card_id = v_wallet.id
    and consumed_at is null
    and revoked_at is null;

  v_raw_token := 'snq_' || encode(gen_random_bytes(24), 'hex');
  v_rand_bytes := gen_random_bytes(8);
  for v_i in 0..7 loop
    v_manual_raw := v_manual_raw || substr(v_alphabet, (get_byte(v_rand_bytes, v_i) % 32) + 1, 1);
  end loop;
  v_manual_code := substr(v_manual_raw, 1, 4) || '-' || substr(v_manual_raw, 5, 4);

  v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');
  v_manual_hash := encode(digest(v_manual_code, 'sha256'), 'hex');

  insert into public.loyalty_qr_sessions (
    token_hash,
    manual_code_hash,
    customer_id,
    wallet_card_id,
    campaign_id,
    business_id,
    expires_at,
    created_at
  )
  values (
    v_token_hash,
    v_manual_hash,
    v_uid,
    v_wallet.id,
    v_camp.id,
    v_biz.id,
    v_expires,
    v_now
  )
  returning id into v_session_id;

  return jsonb_build_object(
    'session_id', v_session_id,
    'qr_token', v_raw_token,
    'manual_code', v_manual_code,
    'wallet_card_id', v_wallet.id,
    'campaign_id', v_camp.id,
    'business_id', v_biz.id,
    'business_name', v_biz.business_name,
    'business_logo_url', v_biz.logo_url,
    'campaign_name', coalesce(v_ver.configuration_snapshot->>'name', v_camp.name),
    'expires_at', v_expires,
    'validity_seconds', 60,
    'current_stamps', v_current,
    'required_stamps', v_required,
    'is_completed', false
  );
end;
$$;

revoke all on function public.create_customer_qr_session(uuid) from public;
grant execute on function public.create_customer_qr_session(uuid) to authenticated;

-- 9. RPC: revoke_customer_qr_session
create or replace function public.revoke_customer_qr_session(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required.';
  end if;

  update public.loyalty_qr_sessions
  set revoked_at = now()
  where id = p_session_id
    and customer_id = auth.uid()
    and consumed_at is null
    and revoked_at is null;
end;
$$;

revoke all on function public.revoke_customer_qr_session(uuid) from public;
grant execute on function public.revoke_customer_qr_session(uuid) to authenticated;

-- 10. RPC: validate_customer_qr_session (read-only preview before explicit confirmation)
create or replace function public.validate_customer_qr_session(
  p_token_or_code text,
  p_input_type text,
  p_branch_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_hash text;
  v_session public.loyalty_qr_sessions%rowtype;
  v_branch public.business_branches%rowtype;
  v_biz public.businesses%rowtype;
  v_camp public.loyalty_campaigns%rowtype;
  v_wallet public.customer_wallet_cards%rowtype;
  v_ver public.loyalty_campaign_versions%rowtype;
  v_ver_status text;
  v_required integer;
  v_current integer;
  v_min_purchase numeric := 0;
  v_reward_cfg jsonb;
  v_customer_name text;
  v_customer_avatar text;
  v_now timestamptz := now();
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  v_hash := encode(digest(trim(p_token_or_code), 'sha256'), 'hex');

  select * into v_session
  from public.loyalty_qr_sessions
  where (p_input_type = 'manual' and manual_code_hash = v_hash)
     or (p_input_type <> 'manual' and token_hash = v_hash);

  if not found then
    raise exception 'Invalid or unrecognized QR code.';
  end if;

  if v_session.revoked_at is not null then
    raise exception 'This QR code was refreshed or revoked. Please scan the newest code.';
  end if;

  if v_session.consumed_at is not null then
    raise exception 'This QR code has already been used.';
  end if;

  if v_session.expires_at <= v_now then
    raise exception 'This QR code has expired. Ask the customer to tap Refresh QR.';
  end if;

  -- Authorize actor against session's business and requested branch
  select * into v_branch
  from public.business_branches
  where id = p_branch_id
    and business_id = v_session.business_id
    and is_active = true
    and status = 'active';

  if not found then
    raise exception 'Selected branch is inactive or does not belong to this card''s business.';
  end if;

  if not (
    public.actor_has_stamp_permission(v_session.business_id, 'scanner.validate', p_branch_id)
    or public.actor_has_stamp_permission(v_session.business_id, 'stamps.issue', p_branch_id)
  ) then
    raise exception 'You are not authorized to scan cards at this business or branch.';
  end if;

  select * into v_biz from public.businesses where id = v_session.business_id;
  if not found or v_biz.status <> 'active' then
    raise exception 'This business must be active before scanning customer cards.';
  end if;

  select bvr.status into v_ver_status
  from public.business_verification_requests bvr
  where bvr.business_id = v_biz.id
  order by bvr.submitted_at desc
  limit 1;

  if v_ver_status in ('rejected', 'correction_requested') then
    raise exception 'Business verification must be active before issuing stamps.';
  end if;

  select * into v_camp
  from public.loyalty_campaigns
  where id = v_session.campaign_id
    and business_id = v_session.business_id;

  if not found or v_camp.status <> 'published' then
    raise exception 'This loyalty campaign is currently unavailable.';
  end if;

  if v_camp.no_expiration = false and v_camp.ends_at is not null and v_camp.ends_at < v_now then
    raise exception 'This loyalty campaign has expired.';
  end if;

  if not exists (
    select 1
    from public.loyalty_campaign_branches lcb
    where lcb.campaign_id = v_camp.id
      and lcb.business_id = v_biz.id
      and lcb.branch_id = v_branch.id
  ) then
    raise exception 'This loyalty card is not available at the selected branch.';
  end if;

  select * into v_wallet
  from public.customer_wallet_cards
  where id = v_session.wallet_card_id
    and customer_id = v_session.customer_id
    and enrollment_status = 'enrolled';

  if not found then
    raise exception 'Customer wallet enrollment is unavailable or archived.';
  end if;

  if v_wallet.campaign_version_id is not null then
    select * into v_ver
    from public.loyalty_campaign_versions
    where id = v_wallet.campaign_version_id
      and campaign_id = v_camp.id;
  end if;

  v_required := greatest(1, coalesce((v_ver.configuration_snapshot->>'required_stamps')::integer, v_camp.required_stamps));
  v_reward_cfg := coalesce(v_ver.configuration_snapshot->'reward_config', v_camp.reward_config);
  v_min_purchase := greatest(0, coalesce((v_reward_cfg->>'minimum_purchase_php')::numeric, 0));

  select greatest(0, coalesce(sum(stamp_delta), 0))::integer into v_current
  from public.loyalty_stamp_transactions
  where wallet_card_id = v_wallet.id;

  if v_current >= v_required then
    raise exception 'Stamp Card Completed! No additional stamps can be added.';
  end if;

  select cp.full_name, cp.avatar_url into v_customer_name, v_customer_avatar
  from public.customer_profiles cp
  where cp.user_id = v_session.customer_id;

  if v_customer_name is null then
    select p.full_name, p.avatar_url into v_customer_name, v_customer_avatar
    from public.profiles p
    where p.id = v_session.customer_id;
  end if;

  return jsonb_build_object(
    'session_id', v_session.id,
    'customer_id', v_session.customer_id,
    'customer_display_name', coalesce(v_customer_name, 'SulitNgani Member'),
    'customer_avatar_url', v_customer_avatar,
    'wallet_card_id', v_wallet.id,
    'business_id', v_biz.id,
    'business_name', v_biz.business_name,
    'business_logo_url', v_biz.logo_url,
    'branch_id', v_branch.id,
    'branch_name', v_branch.branch_name,
    'campaign_id', v_camp.id,
    'campaign_version_id', v_wallet.campaign_version_id,
    'campaign_name', coalesce(v_ver.configuration_snapshot->>'name', v_camp.name),
    'reward_summary', coalesce(nullif(trim(v_reward_cfg->>'reward_name'), ''), nullif(trim(v_reward_cfg->>'product_or_service_details'), ''), 'Loyalty Reward'),
    'minimum_purchase_php', v_min_purchase,
    'current_stamps', v_current,
    'required_stamps', v_required,
    'after_stamps', least(v_required, v_current + 1),
    'is_completed', false,
    'expires_at', v_session.expires_at
  );
end;
$$;

revoke all on function public.validate_customer_qr_session(text, text, uuid) from public;
grant execute on function public.validate_customer_qr_session(text, text, uuid) to authenticated;

-- 11. RPC: issue_loyalty_stamp (atomic, row-locked, idempotent single-stamp commit)
create or replace function public.issue_loyalty_stamp(
  p_qr_session_token text,
  p_input_type text,
  p_branch_id uuid,
  p_idempotency_key text,
  p_purchase_reference text default null,
  p_purchase_amount numeric default null,
  p_staff_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean_key text := trim(coalesce(p_idempotency_key, ''));
  v_clean_ref text := nullif(trim(coalesce(p_purchase_reference, '')), '');
  v_clean_note text := nullif(trim(coalesce(p_staff_note, '')), '');
  v_hash text;
  v_session public.loyalty_qr_sessions%rowtype;
  v_existing public.loyalty_stamp_transactions%rowtype;
  v_branch public.business_branches%rowtype;
  v_biz public.businesses%rowtype;
  v_camp public.loyalty_campaigns%rowtype;
  v_wallet public.customer_wallet_cards%rowtype;
  v_ver public.loyalty_campaign_versions%rowtype;
  v_ver_status text;
  v_required integer;
  v_before integer;
  v_after integer;
  v_min_purchase numeric := 0;
  v_reward_cfg jsonb;
  v_customer_name text;
  v_actor_name text;
  v_tx public.loyalty_stamp_transactions%rowtype;
  v_tx_id uuid := gen_random_uuid();
  v_now timestamptz := now();
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  if char_length(v_clean_key) < 8 then
    raise exception 'A valid transaction idempotency key is required.';
  end if;

  if p_purchase_amount is not null and p_purchase_amount < 0 then
    raise exception 'Purchase amount must be non-negative.';
  end if;

  -- Lock the QR session row first to prevent concurrent double-consumption
  v_hash := encode(digest(trim(p_qr_session_token), 'sha256'), 'hex');
  select * into v_session
  from public.loyalty_qr_sessions
  where (p_input_type = 'manual' and manual_code_hash = v_hash)
     or (p_input_type <> 'manual' and token_hash = v_hash)
  for update;

  if not found then
    raise exception 'Invalid or unrecognized QR session token.';
  end if;

  -- Idempotency replay check scoped to business + actor
  select * into v_existing
  from public.loyalty_stamp_transactions
  where business_id = v_session.business_id
    and idempotency_key = v_clean_key
    and transaction_type = 'STAMP_ISSUED';

  if found then
    if not public.actor_has_stamp_permission(v_existing.business_id, 'stamps.issue', v_existing.branch_id) then
      raise exception 'Unauthorized idempotency replay.';
    end if;
    select coalesce(sum(stamp_delta), 0)::integer into v_after
    from public.loyalty_stamp_transactions
    where wallet_card_id = v_existing.wallet_card_id;
    select required_stamps into v_required from public.loyalty_campaigns where id = v_existing.campaign_id;
    return jsonb_build_object(
      'transaction', to_jsonb(v_existing),
      'current_stamps', greatest(0, least(coalesce(v_required, 10), v_after)),
      'required_stamps', coalesce(v_required, 10),
      'progress_percentage', round((greatest(0, least(coalesce(v_required, 10), v_after))::numeric / greatest(1, coalesce(v_required, 10))::numeric) * 100)::integer,
      'is_completed', v_after >= coalesce(v_required, 10),
      'idempotent_replay', true
    );
  end if;

  if v_session.revoked_at is not null then
    raise exception 'This QR code has been revoked.';
  end if;

  if v_session.consumed_at is not null then
    raise exception 'This QR code has already been used for a stamp.';
  end if;

  if v_session.expires_at <= v_now then
    raise exception 'This QR code has expired.';
  end if;

  -- Strict authorization & branch ownership
  select * into v_branch
  from public.business_branches
  where id = p_branch_id
    and business_id = v_session.business_id
    and is_active = true
    and status = 'active';

  if not found then
    raise exception 'Selected branch is inactive or does not belong to this business.';
  end if;

  if not public.actor_has_stamp_permission(v_session.business_id, 'stamps.issue', p_branch_id) then
    raise exception 'You do not have permission to issue stamps at this branch.';
  end if;

  select * into v_biz from public.businesses where id = v_session.business_id;
  if not found or v_biz.status <> 'active' then
    raise exception 'Business must be active before issuing stamps.';
  end if;

  select bvr.status into v_ver_status
  from public.business_verification_requests bvr
  where bvr.business_id = v_biz.id
  order by bvr.submitted_at desc
  limit 1;

  if v_ver_status in ('rejected', 'correction_requested') then
    raise exception 'Resolve verification review before issuing stamps.';
  end if;

  select * into v_camp
  from public.loyalty_campaigns
  where id = v_session.campaign_id
    and business_id = v_biz.id;

  if not found or v_camp.status <> 'published' then
    raise exception 'This loyalty campaign is not currently eligible for stamps.';
  end if;

  if v_camp.no_expiration = false and v_camp.ends_at is not null and v_camp.ends_at < v_now then
    raise exception 'This loyalty campaign has expired.';
  end if;

  if not exists (
    select 1
    from public.loyalty_campaign_branches lcb
    where lcb.campaign_id = v_camp.id
      and lcb.business_id = v_biz.id
      and lcb.branch_id = v_branch.id
  ) then
    raise exception 'This loyalty card is not available at the selected branch.';
  end if;

  -- Lock wallet card row to prevent concurrent over-stamping past target
  select * into v_wallet
  from public.customer_wallet_cards
  where id = v_session.wallet_card_id
    and customer_id = v_session.customer_id
    and enrollment_status = 'enrolled'
  for update;

  if not found then
    raise exception 'Customer wallet card enrollment is invalid or archived.';
  end if;

  if v_wallet.campaign_version_id is not null then
    select * into v_ver
    from public.loyalty_campaign_versions
    where id = v_wallet.campaign_version_id
      and campaign_id = v_camp.id;
  end if;

  v_required := greatest(1, coalesce((v_ver.configuration_snapshot->>'required_stamps')::integer, v_camp.required_stamps));
  v_reward_cfg := coalesce(v_ver.configuration_snapshot->'reward_config', v_camp.reward_config);
  v_min_purchase := greatest(0, coalesce((v_reward_cfg->>'minimum_purchase_php')::numeric, 0));

  if v_min_purchase > 0 then
    if p_purchase_amount is null or p_purchase_amount < v_min_purchase then
      raise exception 'Purchase amount must be at least PHP % to earn a stamp.', v_min_purchase;
    end if;
  end if;

  select greatest(0, coalesce(sum(stamp_delta), 0))::integer into v_before
  from public.loyalty_stamp_transactions
  where wallet_card_id = v_wallet.id;

  if v_before >= v_required then
    raise exception 'Stamp Card Completed! No additional stamps can be added.';
  end if;

  select coalesce(cp.full_name, p.full_name, 'SulitNgani Member') into v_customer_name
  from public.profiles p
  left join public.customer_profiles cp on cp.user_id = p.id
  where p.id = v_session.customer_id;

  select coalesce(p.full_name, p.email, 'Team Member') into v_actor_name
  from public.profiles p
  where p.id = v_uid;

  -- Atomic commit: consume QR session + append STAMP_ISSUED ledger row
  update public.loyalty_qr_sessions
  set consumed_at = v_now
  where id = v_session.id;

  insert into public.loyalty_stamp_transactions (
    id,
    transaction_ref,
    business_id,
    business_name,
    branch_id,
    branch_name,
    campaign_id,
    campaign_name,
    campaign_version_id,
    wallet_card_id,
    customer_id,
    customer_display_name,
    actor_id,
    actor_name,
    qr_session_id,
    transaction_type,
    stamp_delta,
    purchase_reference,
    purchase_amount,
    staff_note,
    idempotency_key,
    created_at
  )
  values (
    v_tx_id,
    public.format_stamp_tx_ref(v_tx_id),
    v_biz.id,
    v_biz.business_name,
    v_branch.id,
    v_branch.branch_name,
    v_camp.id,
    coalesce(v_ver.configuration_snapshot->>'name', v_camp.name),
    v_wallet.campaign_version_id,
    v_wallet.id,
    v_session.customer_id,
    coalesce(v_customer_name, 'SulitNgani Member'),
    v_uid,
    coalesce(v_actor_name, 'Team Member'),
    v_session.id,
    'STAMP_ISSUED',
    1,
    v_clean_ref,
    p_purchase_amount,
    v_clean_note,
    v_clean_key,
    v_now
  )
  returning * into v_tx;

  v_after := v_before + 1;

  -- Audit log (NEVER logs raw QR tokens)
  insert into public.business_activity_logs (
    business_id, actor_id, actor_name, branch_id, branch_name, action, target_type, target_id, description, created_at
  )
  values (
    v_biz.id, v_uid, coalesce(v_actor_name, 'Team Member'), v_branch.id, v_branch.branch_name,
    'stamp_issued', 'loyalty_stamp_transaction', v_tx.id::text,
    format('Issued +1 stamp (%s) to %s on "%s" (%s/%s).', v_tx.transaction_ref, v_tx.customer_display_name, v_tx.campaign_name, v_after, v_required),
    v_now
  );

  -- Customer notifications
  insert into public.customer_notifications (
    customer_id, notification_type, title, message, related_entity_id, created_at
  )
  values (
    v_session.customer_id,
    'stamp_added',
    'Stamp added to your card',
    format('Your "%s" card at %s (%s) received a new stamp (%s/%s).', v_tx.campaign_name, v_biz.business_name, v_branch.branch_name, v_after, v_required),
    v_wallet.id::text,
    v_now
  );

  if v_after >= v_required then
    insert into public.customer_notifications (
      customer_id, notification_type, title, message, related_entity_id, created_at
    )
    values (
      v_session.customer_id,
      'card_completed',
      'Stamp Card Completed!',
      format('Congratulations! Your "%s" card at %s reached %s/%s stamps. Reward redemption will be available soon.', v_tx.campaign_name, v_biz.business_name, v_required, v_required),
      v_wallet.id::text,
      v_now
    );
  end if;

  return jsonb_build_object(
    'transaction', to_jsonb(v_tx),
    'current_stamps', v_after,
    'required_stamps', v_required,
    'progress_percentage', round((v_after::numeric / greatest(1, v_required)::numeric) * 100)::integer,
    'is_completed', v_after >= v_required,
    'idempotent_replay', false
  );
end;
$$;

revoke all on function public.issue_loyalty_stamp(text, text, uuid, text, text, numeric, text) from public;
grant execute on function public.issue_loyalty_stamp(text, text, uuid, text, text, numeric, text) to authenticated;

-- 12. RPC: reverse_loyalty_stamp (authorized compensating ledger entry; never deletes original)
create or replace function public.reverse_loyalty_stamp(
  p_original_transaction_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean_reason text := trim(coalesce(p_reason, ''));
  v_orig public.loyalty_stamp_transactions%rowtype;
  v_before integer;
  v_after integer;
  v_required integer;
  v_actor_name text;
  v_rev public.loyalty_stamp_transactions%rowtype;
  v_rev_id uuid := gen_random_uuid();
  v_now timestamptz := now();
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  if char_length(v_clean_reason) < 5 then
    raise exception 'Please provide a clear reversal reason (at least 5 characters).';
  end if;

  select * into v_orig
  from public.loyalty_stamp_transactions
  where id = p_original_transaction_id;

  if not found or v_orig.transaction_type <> 'STAMP_ISSUED' then
    raise exception 'Original issued stamp transaction not found.';
  end if;

  if not public.actor_has_stamp_permission(v_orig.business_id, 'stamps.reverse', v_orig.branch_id) then
    raise exception 'You do not have permission to reverse issued stamps at this branch.';
  end if;

  -- Lock wallet card to guarantee non-negative balance & prevent duplicate reversal race
  perform 1 from public.customer_wallet_cards where id = v_orig.wallet_card_id for update;

  if exists (
    select 1 from public.loyalty_stamp_transactions
    where original_transaction_id = v_orig.id
      and transaction_type = 'STAMP_REVERSED'
  ) then
    raise exception 'This stamp transaction has already been reversed.';
  end if;

  select coalesce(sum(stamp_delta), 0)::integer into v_before
  from public.loyalty_stamp_transactions
  where wallet_card_id = v_orig.wallet_card_id;

  if v_before - abs(v_orig.stamp_delta) < 0 then
    raise exception 'Reversing this transaction would result in negative stamp progress.';
  end if;

  select coalesce(p.full_name, p.email, 'Team Member') into v_actor_name
  from public.profiles p where p.id = v_uid;

  select greatest(1, coalesce((lcv.configuration_snapshot->>'required_stamps')::integer, lc.required_stamps))
  into v_required
  from public.loyalty_campaigns lc
  left join public.loyalty_campaign_versions lcv on lcv.id = v_orig.campaign_version_id
  where lc.id = v_orig.campaign_id;

  insert into public.loyalty_stamp_transactions (
    id, transaction_ref, business_id, business_name, branch_id, branch_name,
    campaign_id, campaign_name, campaign_version_id, wallet_card_id,
    customer_id, customer_display_name, actor_id, actor_name,
    transaction_type, stamp_delta, original_transaction_id,
    purchase_reference, reversal_reason, idempotency_key, created_at
  )
  values (
    v_rev_id, public.format_stamp_tx_ref(v_rev_id),
    v_orig.business_id, v_orig.business_name, v_orig.branch_id, v_orig.branch_name,
    v_orig.campaign_id, v_orig.campaign_name, v_orig.campaign_version_id, v_orig.wallet_card_id,
    v_orig.customer_id, v_orig.customer_display_name, v_uid, coalesce(v_actor_name, 'Team Member'),
    'STAMP_REVERSED', -1, v_orig.id,
    v_orig.purchase_reference, v_clean_reason, 'rev:' || v_orig.id::text, v_now
  )
  returning * into v_rev;

  v_after := v_before - 1;

  insert into public.business_activity_logs (
    business_id, actor_id, actor_name, branch_id, branch_name, action, target_type, target_id, description, created_at
  )
  values (
    v_orig.business_id, v_uid, coalesce(v_actor_name, 'Team Member'), v_orig.branch_id, v_orig.branch_name,
    'stamp_reversed', 'loyalty_stamp_transaction', v_rev.id::text,
    format('Reversed stamp %s (entry %s). Reason: %s', v_orig.transaction_ref, v_rev.transaction_ref, v_clean_reason),
    v_now
  );

  insert into public.customer_notifications (
    customer_id, notification_type, title, message, related_entity_id, created_at
  )
  values (
    v_orig.customer_id,
    'stamp_reversed',
    'Stamp adjustment recorded',
    format('A stamp issued on "%s" (%s) was reversed by %s. Reason: %s', v_orig.campaign_name, v_orig.transaction_ref, v_orig.business_name, v_clean_reason),
    v_orig.wallet_card_id::text,
    v_now
  );

  return jsonb_build_object(
    'reversal_transaction', to_jsonb(v_rev),
    'original_transaction_id', v_orig.id,
    'current_stamps', v_after,
    'required_stamps', coalesce(v_required, 10),
    'progress_percentage', round((v_after::numeric / greatest(1, coalesce(v_required, 10))::numeric) * 100)::integer,
    'is_completed', v_after >= coalesce(v_required, 10)
  );
end;
$$;

revoke all on function public.reverse_loyalty_stamp(uuid, text) from public;
grant execute on function public.reverse_loyalty_stamp(uuid, text) to authenticated;

-- 13. RPC: get_customer_stamp_history
create or replace function public.get_customer_stamp_history(p_wallet_card_id uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(to_jsonb(lst) order by lst.created_at desc),
    '[]'::jsonb
  )
  from public.loyalty_stamp_transactions lst
  where lst.customer_id = auth.uid()
    and (p_wallet_card_id is null or lst.wallet_card_id = p_wallet_card_id);
$$;

revoke all on function public.get_customer_stamp_history(uuid) from public;
grant execute on function public.get_customer_stamp_history(uuid) to authenticated;

-- 14. RPC: get_business_stamp_history (scoped by business + authorized branch + filters)
create or replace function public.get_business_stamp_history(
  p_business_id uuid,
  p_branch_id uuid default null,
  p_campaign_id uuid default null,
  p_actor_id uuid default null,
  p_transaction_type text default null,
  p_search text default null,
  p_date_from date default null,
  p_date_to date default null,
  p_page integer default 1,
  p_page_size integer default 15
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_owner boolean;
  v_page integer := greatest(1, coalesce(p_page, 1));
  v_size integer := greatest(1, least(100, coalesce(p_page_size, 15)));
  v_offset integer := (v_page - 1) * v_size;
  v_search text := nullif(lower(trim(coalesce(p_search, ''))), '');
  v_total integer;
  v_items jsonb;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  v_is_owner := public.is_business_owner(p_business_id, v_uid);
  if not (
    v_is_owner
    or public.actor_has_stamp_permission(p_business_id, 'stamps.history.view', p_branch_id)
    or public.actor_has_stamp_permission(p_business_id, 'stamps.audit.view', p_branch_id)
  ) then
    raise exception 'You do not have permission to view stamp transaction history.';
  end if;

  with scoped as (
    select lst.*
    from public.loyalty_stamp_transactions lst
    where lst.business_id = p_business_id
      and (
        v_is_owner
        or exists (
          select 1
          from public.business_staff_records bsr
          join public.business_staff_branches bsb on bsb.staff_id = bsr.id
          where bsr.business_id = p_business_id
            and bsr.user_id = v_uid
            and bsr.status = 'active'
            and bsb.branch_id = lst.branch_id
        )
      )
      and (p_branch_id is null or lst.branch_id = p_branch_id)
      and (p_campaign_id is null or lst.campaign_id = p_campaign_id)
      and (p_actor_id is null or lst.actor_id = p_actor_id)
      and (p_transaction_type is null or lst.transaction_type = p_transaction_type)
      and (p_date_from is null or lst.created_at::date >= p_date_from)
      and (p_date_to is null or lst.created_at::date <= p_date_to)
      and (
        v_search is null
        or lower(
          lst.transaction_ref || ' ' || lst.customer_display_name || ' ' ||
          lst.campaign_name || ' ' || lst.branch_name || ' ' ||
          coalesce(lst.purchase_reference, '') || ' ' || lst.actor_name
        ) like '%' || v_search || '%'
      )
  )
  select
    count(*)::integer,
    coalesce(
      (select jsonb_agg(to_jsonb(p)) from (select * from scoped order by created_at desc limit v_size offset v_offset) p),
      '[]'::jsonb
    )
  into v_total, v_items
  from scoped;

  return jsonb_build_object(
    'items', v_items,
    'total', v_total,
    'page', v_page,
    'pageSize', v_size
  );
end;
$$;

revoke all on function public.get_business_stamp_history(uuid, uuid, uuid, uuid, text, text, date, date, integer, integer) from public;
grant execute on function public.get_business_stamp_history(uuid, uuid, uuid, uuid, text, text, date, date, integer, integer) to authenticated;
