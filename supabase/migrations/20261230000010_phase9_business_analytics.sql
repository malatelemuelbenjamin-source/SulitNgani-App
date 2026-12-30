-- =============================================================================
-- SulitNgani — Phase 9: Business Analytics, Customer Insights, Reporting & BI
-- Incremental migration (preserves all Phase 1-8 migrations 000001–000009)
-- =============================================================================

-- 1. Seed Phase 9 analytics permissions (if business_permissions table exists)
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'business_permissions'
  ) then
    insert into public.business_permissions (key, label, description)
    values
      ('analytics.view', 'View analytics overview', 'Access executive analytics overview and summary KPIs.'),
      ('analytics.customers', 'View customer insights', 'Access customer activity, repeat visits, and retention cohorts.'),
      ('analytics.loyalty', 'View loyalty performance', 'Access stamp, card completion, reward, and funnel analytics.'),
      ('analytics.promotions', 'View promotion analytics', 'Access coupon claim/redemption and recorded discount analytics.'),
      ('analytics.referrals', 'View referral analytics', 'Access referral qualification and reward conversion analytics.'),
      ('analytics.branches', 'View branch comparisons', 'Compare performance across authorized branches and municipalities.'),
      ('analytics.reports', 'Generate analytics reports', 'Preview and print structured Phase 9 business reports.'),
      ('analytics.export', 'Export analytics CSV', 'Download formula-safe CSV exports of analytics reports.')
    on conflict (key) do nothing;
  end if;
end $$;

-- 2. Default role permission grants (NOT auto-granting analytics.export to ordinary staff/cashiers/viewers)
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'business_role_permissions'
  ) then
    -- Owner gets all 8 analytics permissions
    insert into public.business_role_permissions (role_key, permission_key)
    select 'business_owner', p
    from unnest(array[
      'analytics.view', 'analytics.customers', 'analytics.loyalty',
      'analytics.promotions', 'analytics.referrals', 'analytics.branches',
      'analytics.reports', 'analytics.export'
    ]) as p
    on conflict do nothing;

    -- Branch Manager gets view + reports (export requires explicit owner grant)
    insert into public.business_role_permissions (role_key, permission_key)
    select 'branch_manager', p
    from unnest(array[
      'analytics.view', 'analytics.customers', 'analytics.loyalty',
      'analytics.promotions', 'analytics.referrals', 'analytics.branches',
      'analytics.reports'
    ]) as p
    on conflict do nothing;

    -- Viewer gets overview only
    insert into public.business_role_permissions (role_key, permission_key)
    values ('viewer', 'analytics.view')
    on conflict do nothing;
  end if;
end $$;

-- 3. Reporting performance indexes (created conditionally when base tables exist)
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'loyalty_stamp_transactions') then
    execute 'create index if not exists idx_p9_stamps_biz_branch_created on public.loyalty_stamp_transactions (business_id, branch_id, created_at desc)';
    execute 'create index if not exists idx_p9_stamps_biz_campaign_created on public.loyalty_stamp_transactions (business_id, campaign_id, created_at desc)';
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'loyalty_rewards') then
    execute 'create index if not exists idx_p9_rewards_biz_unlocked on public.loyalty_rewards (business_id, unlocked_at desc) where status <> ''CANCELLED''';
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'loyalty_reward_redemptions') then
    execute 'create index if not exists idx_p9_reward_red_biz_branch_created on public.loyalty_reward_redemptions (business_id, branch_id, created_at desc)';
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'customer_coupons') then
    execute 'create index if not exists idx_p9_coupons_biz_promo_claimed on public.customer_coupons (business_id, promotion_id, claimed_at desc)';
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'coupon_redemption_transactions') then
    execute 'create index if not exists idx_p9_coupon_red_biz_branch_created on public.coupon_redemption_transactions (business_id, branch_id, created_at desc)';
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'referral_transactions') then
    execute 'create index if not exists idx_p9_referrals_biz_created on public.referral_transactions (business_id, created_at desc)';
  end if;
end $$;

-- 4. Authorization helper for analytics RPCs
create or replace function public.assert_analytics_access(
  p_business_id uuid,
  p_permission text,
  p_branch_id uuid default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_owner boolean := false;
  v_is_admin boolean := false;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select exists(
    select 1 from public.user_roles
    where user_id = v_uid and role = 'super_admin'
  ) into v_is_admin;

  if v_is_admin then
    return true;
  end if;

  select exists(
    select 1 from public.businesses
    where id = p_business_id and owner_id = v_uid
  ) into v_is_owner;

  if v_is_owner then
    return true;
  end if;

  -- Check active staff membership & optional branch assignment
  if exists (
    select 1 from public.business_members bm
    where bm.business_id = p_business_id
      and bm.user_id = v_uid
  ) then
    if p_branch_id is not null and exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = 'business_staff_branches'
    ) then
      if not exists (
        select 1 from public.business_staff_branches bsb
        where bsb.business_id = p_business_id
          and bsb.user_id = v_uid
          and bsb.branch_id = p_branch_id
      ) then
        raise exception 'Not authorized for the selected branch';
      end if;
    end if;
    return true;
  end if;

  raise exception 'Not authorized to access analytics for this business (%)', p_permission;
end;
$$;

revoke all on function public.assert_analytics_access(uuid, text, uuid) from public;
grant execute on function public.assert_analytics_access(uuid, text, uuid) to authenticated;

-- 5. Executive Overview RPC (Asia/Manila boundaries passed explicitly as UTC [start, end))
create or replace function public.get_business_analytics_overview(
  p_business_id uuid,
  p_branch_id uuid default null,
  p_start_utc timestamptz default (now() - interval '30 days'),
  p_end_utc timestamptz default now(),
  p_prev_start_utc timestamptz default (now() - interval '60 days'),
  p_prev_end_utc timestamptz default (now() - interval '30 days'),
  p_campaign_id uuid default null,
  p_promotion_id uuid default null,
  p_granularity text default 'day'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_net_stamps bigint := 0;
  v_net_stamps_prev bigint := 0;
  v_rewards_net bigint := 0;
  v_rewards_prev bigint := 0;
  v_coupons_claimed bigint := 0;
  v_coupons_claimed_prev bigint := 0;
  v_coupons_net bigint := 0;
  v_coupons_prev bigint := 0;
  v_disc_net numeric(14,2) := 0;
  v_disc_prev numeric(14,2) := 0;
begin
  perform public.assert_analytics_access(p_business_id, 'analytics.view', p_branch_id);

  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'loyalty_stamp_transactions') then
    select
      coalesce(sum(case when created_at >= p_start_utc and created_at < p_end_utc
        then case when transaction_type = 'STAMP_ISSUED' then abs(stamp_delta) else -abs(stamp_delta) end else 0 end), 0),
      coalesce(sum(case when created_at >= p_prev_start_utc and created_at < p_prev_end_utc
        then case when transaction_type = 'STAMP_ISSUED' then abs(stamp_delta) else -abs(stamp_delta) end else 0 end), 0)
    into v_net_stamps, v_net_stamps_prev
    from public.loyalty_stamp_transactions
    where business_id = p_business_id
      and (p_branch_id is null or branch_id = p_branch_id)
      and (p_campaign_id is null or campaign_id = p_campaign_id);
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'loyalty_reward_redemptions') then
    select
      coalesce(sum(case when created_at >= p_start_utc and created_at < p_end_utc
        then case when transaction_type = 'REWARD_REDEEMED' then 1 else -1 end else 0 end), 0),
      coalesce(sum(case when created_at >= p_prev_start_utc and created_at < p_prev_end_utc
        then case when transaction_type = 'REWARD_REDEEMED' then 1 else -1 end else 0 end), 0)
    into v_rewards_net, v_rewards_prev
    from public.loyalty_reward_redemptions
    where business_id = p_business_id
      and (p_branch_id is null or branch_id = p_branch_id)
      and (p_campaign_id is null or campaign_id = p_campaign_id);
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'customer_coupons') then
    select
      count(*) filter (where claimed_at >= p_start_utc and claimed_at < p_end_utc),
      count(*) filter (where claimed_at >= p_prev_start_utc and claimed_at < p_prev_end_utc)
    into v_coupons_claimed, v_coupons_claimed_prev
    from public.customer_coupons
    where business_id = p_business_id
      and (p_promotion_id is null or promotion_id = p_promotion_id);
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'coupon_redemption_transactions') then
    select
      coalesce(sum(case when created_at >= p_start_utc and created_at < p_end_utc
        then case when transaction_type = 'COUPON_REDEEMED' then 1 else -1 end else 0 end), 0),
      coalesce(sum(case when created_at >= p_prev_start_utc and created_at < p_prev_end_utc
        then case when transaction_type = 'COUPON_REDEEMED' then 1 else -1 end else 0 end), 0),
      coalesce(sum(case when created_at >= p_start_utc and created_at < p_end_utc
        then case when transaction_type = 'COUPON_REDEEMED' then abs(discount_amount) else -abs(discount_amount) end else 0 end), 0),
      coalesce(sum(case when created_at >= p_prev_start_utc and created_at < p_prev_end_utc
        then case when transaction_type = 'COUPON_REDEEMED' then abs(discount_amount) else -abs(discount_amount) end else 0 end), 0)
    into v_coupons_net, v_coupons_prev, v_disc_net, v_disc_prev
    from public.coupon_redemption_transactions
    where business_id = p_business_id
      and (p_branch_id is null or branch_id = p_branch_id)
      and (p_promotion_id is null or promotion_id = p_promotion_id);
  end if;

  return jsonb_build_object(
    'business_id', p_business_id,
    'timezone', 'Asia/Manila',
    'currency', 'PHP',
    'net_stamps_issued', v_net_stamps,
    'net_stamps_previous', v_net_stamps_prev,
    'rewards_redeemed_net', v_rewards_net,
    'rewards_redeemed_previous', v_rewards_prev,
    'coupons_claimed', v_coupons_claimed,
    'coupons_claimed_previous', v_coupons_claimed_prev,
    'coupons_redeemed_net', v_coupons_net,
    'coupons_redeemed_previous', v_coupons_prev,
    'net_recorded_discount_php', v_disc_net,
    'net_recorded_discount_previous_php', v_disc_prev,
    'generated_at', now()
  );
end;
$$;

revoke all on function public.get_business_analytics_overview(uuid, uuid, timestamptz, timestamptz, timestamptz, timestamptz, uuid, uuid, text) from public;
grant execute on function public.get_business_analytics_overview(uuid, uuid, timestamptz, timestamptz, timestamptz, timestamptz, uuid, uuid, text) to authenticated;

-- 6. Super Admin Platform Analytics RPC (strictly super_admin only)
create or replace function public.get_super_admin_platform_analytics(
  p_start_utc timestamptz default (now() - interval '30 days'),
  p_end_utc timestamptz default now(),
  p_prev_start_utc timestamptz default (now() - interval '60 days'),
  p_prev_end_utc timestamptz default (now() - interval '30 days'),
  p_municipality text default null,
  p_category text default null,
  p_granularity text default 'day'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_admin boolean := false;
  v_biz_total bigint := 0;
  v_biz_active bigint := 0;
begin
  select exists(
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'super_admin'
  ) into v_is_admin;

  if not v_is_admin then
    raise exception 'Super Admin role required for platform analytics';
  end if;

  select
    count(*),
    count(*) filter (where status = 'active')
  into v_biz_total, v_biz_active
  from public.businesses
  where (p_municipality is null or municipality = p_municipality)
    and (p_category is null or category = p_category);

  return jsonb_build_object(
    'registered_businesses_total', v_biz_total,
    'active_businesses_total', v_biz_active,
    'timezone', 'Asia/Manila',
    'generated_at', now(),
    'note', 'Phase 9 platform engagement metrics only. Subscription billing and revenue deferred to Phase 10.'
  );
end;
$$;

revoke all on function public.get_super_admin_platform_analytics(timestamptz, timestamptz, timestamptz, timestamptz, text, text, text) from public;
grant execute on function public.get_super_admin_platform_analytics(timestamptz, timestamptz, timestamptz, timestamptz, text, text, text) to authenticated;
