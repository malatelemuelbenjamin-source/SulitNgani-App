-- =============================================================================
-- SulitNgani — Phase 10: SaaS Subscription, Billing & Monetization System
-- Incremental migration (preserves all Phase 1–9 migrations 000001–000010)
-- =============================================================================

-- 1. Seed Phase 10 billing permissions (if business_permissions table exists)
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'business_permissions'
  ) then
    insert into public.business_permissions (key, label, description)
    values
      ('billing.view', 'View subscription & billing', 'View own business subscription status, limits, and billing history.'),
      ('billing.manage', 'Manage subscription & payments', 'Activate trial, request plan changes, and submit manual payments.'),
      ('billing.plans.manage', 'Manage subscription plans', 'Super Admin: create, edit, publish, and archive plans.'),
      ('billing.payments.review', 'Review manual payments', 'Super Admin: inspect manual payment submissions and private proofs.'),
      ('billing.payments.approve', 'Approve/reject manual payments', 'Super Admin: atomically approve or reject manual payment submissions.'),
      ('billing.subscriptions.manage', 'Manage business subscriptions', 'Super Admin: extend trials, suspend, reactivate, or cancel subscriptions.'),
      ('billing.reports.view', 'View monetization reports', 'Super Admin: access platform monetization metrics and billing exports.'),
      ('billing.audit.view', 'View billing audit ledger', 'Super Admin: inspect immutable billing audit events.')
    on conflict (key) do nothing;
  end if;
end $$;

-- Grant owner-only business billing permissions (staff get NO billing access by default)
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'business_role_permissions'
  ) then
    insert into public.business_role_permissions (role_key, permission_key)
    select 'business_owner', p
    from unnest(array['billing.view', 'billing.manage']) as p
    on conflict do nothing;
  end if;
end $$;

-- 2. Billing rollout & settings table (prevents silently locking out existing businesses)
create table if not exists public.billing_settings (
  id text primary key default 'global',
  rollout_mode text not null default 'grandfathered_advisory'
    check (rollout_mode in ('grandfathered_advisory', 'enforce_all')),
  default_trial_days integer not null default 14 check (default_trial_days between 1 and 90),
  default_grace_period_days integer not null default 7 check (default_grace_period_days between 0 and 60),
  expiry_warning_days integer not null default 3 check (expiry_warning_days between 1 and 30),
  payment_methods jsonb not null default '[]'::jsonb,
  updated_by uuid null,
  updated_at timestamptz not null default timezone('utc', now())
);

insert into public.billing_settings (id) values ('global') on conflict (id) do nothing;

-- 3. Subscription plans (configurable templates, no fake paid subscriptions seeded)
create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_]{2,24}$'),
  name text not null,
  tagline text not null default '',
  description text not null,
  status text not null default 'DRAFT' check (status in ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  is_trial_plan boolean not null default false,
  is_custom_pricing boolean not null default false,
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  currency text not null default 'PHP' check (currency = 'PHP'),
  price_monthly_centavos integer not null default 0 check (price_monthly_centavos >= 0),
  price_annual_centavos integer not null default 0 check (price_annual_centavos >= 0),
  trial_duration_days integer not null default 14 check (trial_duration_days between 0 and 365),
  grace_period_days integer not null default 7 check (grace_period_days between 0 and 90),
  limits jsonb not null default '{}'::jsonb,
  features jsonb not null default '{}'::jsonb,
  current_version integer not null default 0,
  created_by uuid null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 4. Immutable plan version snapshots (preserves agreed pricing across future edits)
create table if not exists public.subscription_plan_versions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.subscription_plans(id) on delete restrict,
  version_number integer not null check (version_number >= 1),
  plan_code text not null,
  plan_name text not null,
  currency text not null default 'PHP' check (currency = 'PHP'),
  is_custom_pricing boolean not null default false,
  is_trial_plan boolean not null default false,
  price_monthly_centavos integer not null default 0 check (price_monthly_centavos >= 0),
  price_annual_centavos integer not null default 0 check (price_annual_centavos >= 0),
  trial_duration_days integer not null default 0,
  grace_period_days integer not null default 0,
  limits jsonb not null,
  features jsonb not null,
  published_by uuid null,
  published_at timestamptz not null default timezone('utc', now()),
  unique (plan_id, version_number)
);

-- 5. Business subscriptions (one active record per business, UTC timestamps)
create table if not exists public.business_subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses(id) on delete restrict,
  plan_id uuid not null references public.subscription_plans(id) on delete restrict,
  plan_code text not null,
  plan_name text not null,
  plan_version integer not null,
  agreed_price_centavos integer not null default 0 check (agreed_price_centavos >= 0),
  currency text not null default 'PHP' check (currency = 'PHP'),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'annual')),
  status text not null check (status in (
    'TRIAL', 'ACTIVE', 'PENDING_PAYMENT', 'GRACE_PERIOD', 'EXPIRED', 'SUSPENDED', 'CANCELLED'
  )),
  is_trial boolean not null default false,
  trial_started_at timestamptz null,
  trial_ends_at timestamptz null,
  trial_extension_count integer not null default 0 check (trial_extension_count >= 0),
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  grace_period_ends_at timestamptz null,
  grace_period_days integer not null default 7,
  limits_snapshot jsonb not null,
  features_snapshot jsonb not null,
  scheduled_change jsonb null,
  cancelled_at timestamptz null,
  suspended_at timestamptz null,
  status_reason text null,
  last_payment_id uuid null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (current_period_end >= current_period_start)
);

-- One-time trial claim registry (enforces 1 eligible free trial per business)
create table if not exists public.subscription_trial_claims (
  business_id uuid primary key references public.businesses(id) on delete restrict,
  plan_code text not null,
  claimed_at timestamptz not null default timezone('utc', now())
);

-- 6. Denormalized current entitlement snapshot for fast SQL enforcement
create table if not exists public.subscription_entitlements (
  business_id uuid primary key references public.businesses(id) on delete restrict,
  plan_id uuid not null references public.subscription_plans(id) on delete restrict,
  plan_code text not null,
  plan_name text not null,
  plan_version integer not null,
  status text not null,
  limits jsonb not null,
  features jsonb not null,
  updated_at timestamptz not null default timezone('utc', now())
);

-- 7. Manual payment submissions (private proof path only — never public URLs)
create table if not exists public.subscription_payment_submissions (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  business_id uuid not null references public.businesses(id) on delete restrict,
  business_name_snapshot text not null,
  subscription_id uuid null references public.business_subscriptions(id) on delete restrict,
  plan_id uuid not null references public.subscription_plans(id) on delete restrict,
  plan_code text not null,
  plan_name text not null,
  plan_version integer not null,
  billing_cycle text not null check (billing_cycle in ('monthly', 'annual')),
  intent text not null check (intent in ('activation', 'renewal', 'upgrade')),
  period_start_preview timestamptz not null,
  period_end_preview timestamptz not null,
  currency text not null default 'PHP' check (currency = 'PHP'),
  expected_amount_centavos integer not null check (expected_amount_centavos >= 0),
  submitted_amount_centavos integer not null check (submitted_amount_centavos > 0),
  payment_method text not null check (payment_method in ('gcash', 'maya', 'bank_transfer', 'other')),
  payment_method_label text not null,
  payment_reference_number text not null,
  payment_date date not null,
  proof_storage_path text null,
  proof_file_name text null,
  proof_mime_type text null,
  proof_size_bytes integer null,
  customer_note text null,
  status text not null default 'PENDING' check (status in (
    'PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED'
  )),
  submitted_by uuid not null,
  submitted_by_name text not null,
  submitted_at timestamptz not null default timezone('utc', now()),
  reviewed_by uuid null,
  reviewed_by_name text null,
  reviewed_at timestamptz null,
  review_note text null,
  rejection_reason text null,
  approval_idempotency_key text null unique,
  updated_at timestamptz not null default timezone('utc', now())
);

-- Prevent duplicate active/approved reference numbers per payment method
create unique index if not exists idx_p10_unique_active_payment_ref
  on public.subscription_payment_submissions (payment_method, upper(payment_reference_number))
  where status not in ('REJECTED', 'CANCELLED');

create index if not exists idx_p10_payments_biz_status
  on public.subscription_payment_submissions (business_id, status, submitted_at desc);

-- 8. Immutable billing history periods (NOT official BIR tax invoices)
create table if not exists public.subscription_billing_periods (
  id uuid primary key default gen_random_uuid(),
  billing_reference text not null unique,
  business_id uuid not null references public.businesses(id) on delete restrict,
  business_name_snapshot text not null,
  subscription_id uuid not null references public.business_subscriptions(id) on delete restrict,
  payment_submission_id uuid not null unique references public.subscription_payment_submissions(id) on delete restrict,
  plan_id uuid not null references public.subscription_plans(id) on delete restrict,
  plan_code text not null,
  plan_name text not null,
  plan_version integer not null,
  billing_cycle text not null check (billing_cycle in ('monthly', 'annual')),
  intent text not null check (intent in ('activation', 'renewal', 'upgrade')),
  currency text not null default 'PHP' check (currency = 'PHP'),
  amount_centavos integer not null check (amount_centavos >= 0),
  payment_method text not null,
  payment_method_label text not null,
  payment_reference_number text not null,
  payment_status text not null default 'APPROVED' check (payment_status = 'APPROVED'),
  period_start timestamptz not null,
  period_end timestamptz not null,
  approved_at timestamptz not null,
  reviewed_by uuid not null,
  reviewed_by_name text not null,
  document_disclaimer text not null default 'Payment Confirmation Record only. Not an official BIR tax invoice or official receipt.',
  created_at timestamptz not null default timezone('utc', now())
);

-- 9. Immutable append-only billing audit ledger
create table if not exists public.subscription_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid null,
  actor_name text not null,
  actor_role text not null check (actor_role in ('business_owner', 'super_admin', 'system')),
  business_id uuid null references public.businesses(id) on delete set null,
  subscription_id uuid null references public.business_subscriptions(id) on delete set null,
  payment_submission_id uuid null references public.subscription_payment_submissions(id) on delete set null,
  event_type text not null,
  previous_state text null,
  new_state text null,
  reason text null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_p10_audit_biz_created
  on public.subscription_audit_events (business_id, created_at desc);

-- Immutable ledger protection triggers (block UPDATE and DELETE)
create or replace function public.prevent_billing_ledger_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Historical billing ledger records are immutable. Use a compensating record instead.';
end;
$$;

drop trigger if exists trg_p10_immutable_billing_periods on public.subscription_billing_periods;
create trigger trg_p10_immutable_billing_periods
  before update or delete on public.subscription_billing_periods
  for each row execute function public.prevent_billing_ledger_mutation();

drop trigger if exists trg_p10_immutable_audit_events on public.subscription_audit_events;
create trigger trg_p10_immutable_audit_events
  before update or delete on public.subscription_audit_events
  for each row execute function public.prevent_billing_ledger_mutation();

-- 10. Helper authorization predicates
create or replace function public.is_billing_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'super_admin'
  );
$$;

create or replace function public.is_business_owner_of(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.businesses
    where id = p_business_id and owner_id = auth.uid()
  );
$$;

-- 11. Row Level Security (strict business isolation + private proofs)
alter table public.billing_settings enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.subscription_plan_versions enable row level security;
alter table public.business_subscriptions enable row level security;
alter table public.subscription_trial_claims enable row level security;
alter table public.subscription_entitlements enable row level security;
alter table public.subscription_payment_submissions enable row level security;
alter table public.subscription_billing_periods enable row level security;
alter table public.subscription_audit_events enable row level security;

create policy "p10_plans_read_published" on public.subscription_plans
  for select using (status = 'PUBLISHED' or public.is_billing_super_admin());

create policy "p10_plans_admin_all" on public.subscription_plans
  for all using (public.is_billing_super_admin()) with check (public.is_billing_super_admin());

create policy "p10_plan_versions_read" on public.subscription_plan_versions
  for select using (true);

create policy "p10_billing_settings_read" on public.billing_settings
  for select using (auth.uid() is not null);

create policy "p10_billing_settings_admin" on public.billing_settings
  for all using (public.is_billing_super_admin()) with check (public.is_billing_super_admin());

create policy "p10_subs_owner_or_admin_read" on public.business_subscriptions
  for select using (public.is_business_owner_of(business_id) or public.is_billing_super_admin());

create policy "p10_entitlements_owner_or_admin_read" on public.subscription_entitlements
  for select using (public.is_business_owner_of(business_id) or public.is_billing_super_admin());

create policy "p10_payments_owner_or_admin_read" on public.subscription_payment_submissions
  for select using (public.is_business_owner_of(business_id) or public.is_billing_super_admin());

create policy "p10_payments_owner_insert" on public.subscription_payment_submissions
  for insert with check (public.is_business_owner_of(business_id) and submitted_by = auth.uid() and status = 'PENDING');

create policy "p10_periods_owner_or_admin_read" on public.subscription_billing_periods
  for select using (public.is_business_owner_of(business_id) or public.is_billing_super_admin());

create policy "p10_audit_admin_read" on public.subscription_audit_events
  for select using (public.is_billing_super_admin());

-- 12. Atomic & idempotent Super Admin payment approval RPC
create or replace function public.approve_subscription_payment(
  p_submission_id uuid,
  p_review_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
  v_payment public.subscription_payment_submissions%rowtype;
  v_version public.subscription_plan_versions%rowtype;
  v_existing_sub public.business_subscriptions%rowtype;
  v_has_sub boolean := false;
  v_now timestamptz := timezone('utc', now());
  v_period_start timestamptz;
  v_period_end timestamptz;
  v_sub_id uuid;
  v_period_id uuid;
  v_billing_ref text;
  v_admin_name text := 'Super Admin';
begin
  if not public.is_billing_super_admin() then
    raise exception 'Unauthorized: Super Admin billing approval permission required';
  end if;

  select coalesce(full_name, 'Super Admin') into v_admin_name
  from public.profiles where id = v_admin_id;

  -- Lock payment row to guarantee atomic approval and block concurrent double-approvals
  select * into v_payment
  from public.subscription_payment_submissions
  where id = p_submission_id
  for update;

  if not found then
    raise exception 'Payment submission not found';
  end if;

  if v_payment.status = 'APPROVED' or v_payment.approval_idempotency_key is not null then
    raise exception 'Payment has already been approved (idempotency guard)';
  end if;

  if v_payment.status not in ('PENDING', 'UNDER_REVIEW') then
    raise exception 'Payment in status % cannot be approved', v_payment.status;
  end if;

  if v_payment.submitted_amount_centavos < v_payment.expected_amount_centavos then
    raise exception 'Submitted amount is less than expected amount';
  end if;

  select * into v_version
  from public.subscription_plan_versions
  where plan_id = v_payment.plan_id and version_number = v_payment.plan_version;

  if not found then
    raise exception 'Referenced immutable plan version snapshot not found';
  end if;

  select * into v_existing_sub
  from public.business_subscriptions
  where business_id = v_payment.business_id
  for update;
  v_has_sub := found;

  v_period_start := v_now;
  if v_payment.intent = 'renewal' and v_has_sub and not v_existing_sub.is_trial
     and v_existing_sub.status = 'ACTIVE' and v_existing_sub.current_period_end > v_now then
    v_period_start := v_existing_sub.current_period_end;
  end if;

  v_period_end := v_period_start + (case when v_payment.billing_cycle = 'annual' then interval '365 days' else interval '30 days' end);

  if v_has_sub then
    v_sub_id := v_existing_sub.id;
    update public.business_subscriptions set
      plan_id = v_payment.plan_id,
      plan_code = v_payment.plan_code,
      plan_name = v_payment.plan_name,
      plan_version = v_payment.plan_version,
      agreed_price_centavos = v_payment.expected_amount_centavos,
      billing_cycle = v_payment.billing_cycle,
      status = 'ACTIVE',
      is_trial = false,
      current_period_start = v_period_start,
      current_period_end = v_period_end,
      grace_period_ends_at = null,
      grace_period_days = v_version.grace_period_days,
      limits_snapshot = v_version.limits,
      features_snapshot = v_version.features,
      scheduled_change = null,
      status_reason = 'Activated via approved payment ' || v_payment.reference_code,
      last_payment_id = v_payment.id,
      updated_at = v_now
    where id = v_sub_id;
  else
    insert into public.business_subscriptions (
      business_id, plan_id, plan_code, plan_name, plan_version, agreed_price_centavos,
      billing_cycle, status, is_trial, current_period_start, current_period_end,
      grace_period_days, limits_snapshot, features_snapshot, status_reason, last_payment_id,
      created_at, updated_at
    ) values (
      v_payment.business_id, v_payment.plan_id, v_payment.plan_code, v_payment.plan_name,
      v_payment.plan_version, v_payment.expected_amount_centavos, v_payment.billing_cycle,
      'ACTIVE', false, v_period_start, v_period_end, v_version.grace_period_days,
      v_version.limits, v_version.features,
      'Activated via approved payment ' || v_payment.reference_code,
      v_payment.id, v_now, v_now
    ) returning id into v_sub_id;
  end if;

  insert into public.subscription_entitlements (
    business_id, plan_id, plan_code, plan_name, plan_version, status, limits, features, updated_at
  ) values (
    v_payment.business_id, v_payment.plan_id, v_payment.plan_code, v_payment.plan_name,
    v_payment.plan_version, 'ACTIVE', v_version.limits, v_version.features, v_now
  )
  on conflict (business_id) do update set
    plan_id = excluded.plan_id,
    plan_code = excluded.plan_code,
    plan_name = excluded.plan_name,
    plan_version = excluded.plan_version,
    status = excluded.status,
    limits = excluded.limits,
    features = excluded.features,
    updated_at = excluded.updated_at;

  update public.subscription_payment_submissions set
    subscription_id = v_sub_id,
    status = 'APPROVED',
    reviewed_by = v_admin_id,
    reviewed_by_name = v_admin_name,
    reviewed_at = v_now,
    review_note = coalesce(p_review_note, review_note),
    approval_idempotency_key = 'approved:' || v_payment.id::text,
    updated_at = v_now
  where id = v_payment.id;

  v_billing_ref := 'SBN-' || to_char(v_now at time zone 'Asia/Manila', 'YYYYMMDD') || '-' || upper(right(replace(v_payment.id::text, '-', ''), 6));

  insert into public.subscription_billing_periods (
    billing_reference, business_id, business_name_snapshot, subscription_id,
    payment_submission_id, plan_id, plan_code, plan_name, plan_version,
    billing_cycle, intent, amount_centavos, payment_method, payment_method_label,
    payment_reference_number, payment_status, period_start, period_end,
    approved_at, reviewed_by, reviewed_by_name, created_at
  ) values (
    v_billing_ref, v_payment.business_id, v_payment.business_name_snapshot, v_sub_id,
    v_payment.id, v_payment.plan_id, v_payment.plan_code, v_payment.plan_name,
    v_payment.plan_version, v_payment.billing_cycle, v_payment.intent,
    v_payment.expected_amount_centavos, v_payment.payment_method,
    v_payment.payment_method_label, v_payment.payment_reference_number, 'APPROVED',
    v_period_start, v_period_end, v_now, v_admin_id, v_admin_name, v_now
  ) returning id into v_period_id;

  insert into public.subscription_audit_events (
    actor_id, actor_name, actor_role, business_id, subscription_id,
    payment_submission_id, event_type, previous_state, new_state, reason, created_at
  ) values (
    v_admin_id, v_admin_name, 'super_admin', v_payment.business_id, v_sub_id,
    v_payment.id, 'PAYMENT_APPROVED', v_payment.status, 'APPROVED',
    coalesce(p_review_note, 'Approved payment ' || v_payment.reference_code), v_now
  );

  return jsonb_build_object(
    'subscription_id', v_sub_id,
    'billing_period_id', v_period_id,
    'billing_reference', v_billing_ref,
    'period_start', v_period_start,
    'period_end', v_period_end
  );
end;
$$;

-- 13. Super Admin rejection RPC (mandatory reason)
create or replace function public.reject_subscription_payment(
  p_submission_id uuid,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
  v_admin_name text := 'Super Admin';
  v_payment public.subscription_payment_submissions%rowtype;
  v_now timestamptz := timezone('utc', now());
begin
  if not public.is_billing_super_admin() then
    raise exception 'Unauthorized: Super Admin billing permission required';
  end if;

  if length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Mandatory rejection reason (at least 5 characters) is required';
  end if;

  select coalesce(full_name, 'Super Admin') into v_admin_name
  from public.profiles where id = v_admin_id;

  select * into v_payment from public.subscription_payment_submissions
  where id = p_submission_id for update;

  if not found then
    raise exception 'Payment submission not found';
  end if;

  if v_payment.status not in ('PENDING', 'UNDER_REVIEW') then
    raise exception 'Payment in status % cannot be rejected', v_payment.status;
  end if;

  update public.subscription_payment_submissions set
    status = 'REJECTED',
    reviewed_by = v_admin_id,
    reviewed_by_name = v_admin_name,
    reviewed_at = v_now,
    rejection_reason = trim(p_reason),
    updated_at = v_now
  where id = p_submission_id;

  insert into public.subscription_audit_events (
    actor_id, actor_name, actor_role, business_id, subscription_id,
    payment_submission_id, event_type, previous_state, new_state, reason, created_at
  ) values (
    v_admin_id, v_admin_name, 'super_admin', v_payment.business_id, v_payment.subscription_id,
    v_payment.id, 'PAYMENT_REJECTED', v_payment.status, 'REJECTED', trim(p_reason), v_now
  );

  return true;
end;
$$;

-- 14. Private payment proof storage bucket note (configure in Supabase Dashboard)
-- Bucket name: payment-proofs (PRIVATE — public = false)
-- Path format: private/payment-proofs/{business_id}/{submission_id}/{filename}
-- Policies: allow authenticated owner upload/read on own business_id prefix;
-- allow super_admin read via public.is_billing_super_admin(). Never expose public URLs.
