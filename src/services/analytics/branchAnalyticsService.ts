import { readLocalDb } from '@/src/services/localDb';
import { getBranchMetadata, readBusinessStore } from '@/src/services/businessStore';
import { readAdminStore } from '@/src/services/adminStore';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { readLocalStampStore } from '@/src/services/stamp/stampStorage';
import { readLocalRewardStore } from '@/src/services/reward/rewardStorage';
import { readLocalPromotionStore } from '@/src/services/promotion/promotionStorage';
import type {
  AnalyticsFilterState,
  BranchAnalyticsData,
  BranchComparisonRow,
  LocationBreakdownRow,
  SuperAdminBusinessMetricRow,
  SuperAdminPlatformAnalyticsData,
} from '@/src/types/analytics';
import {
  buildAnalyticsMeta,
  callAnalyticsRpc,
  computeComparison,
  createEmptySeriesBuckets,
  fromCentavos,
  getAnalyticsDataMode,
  getBucketKey,
  getPreviousDateRange,
  isInDateRange,
  resolveLocalAnalyticsScope,
  resolveManilaDateRange,
  toCentavos,
} from '@/src/services/analytics/analyticsService';

function inferRegion(province: string): string {
  const norm = province.trim().toLowerCase();
  if (['marinduque', 'occidental mindoro', 'oriental mindoro', 'palawan', 'romblon'].includes(norm)) {
    return 'MIMAROPA (Region IV-B)';
  }
  if (norm.includes('manila') || norm === 'ncr' || norm.includes('metro manila')) {
    return 'NCR';
  }
  return province ? `${province} Region` : 'Philippines';
}

export async function fetchBranchAnalytics(params: {
  actorId: string;
  businessId: string;
  filters: AnalyticsFilterState;
  now?: Date;
}): Promise<BranchAnalyticsData> {
  const dateRange = resolveManilaDateRange(
    params.filters.datePreset,
    params.filters.customStartDate,
    params.filters.customEndDate,
    params.now
  );
  const previousDateRange = getPreviousDateRange(dateRange);

  if (getAnalyticsDataMode() === 'supabase') {
    return callAnalyticsRpc<BranchAnalyticsData>('get_business_branch_analytics', {
      p_business_id: params.businessId,
      p_branch_id: params.filters.branchId === 'all' ? null : params.filters.branchId,
      p_start_utc: dateRange.startUtc,
      p_end_utc: dateRange.endUtc,
      p_prev_start_utc: previousDateRange.startUtc,
      p_prev_end_utc: previousDateRange.endUtc,
    });
  }

  const scope = resolveLocalAnalyticsScope({
    actorId: params.actorId,
    businessId: params.businessId,
    requiredPermission: 'analytics.branches',
    requestedBranchId: params.filters.branchId,
  });

  const db = readLocalDb();
  const bStore = readBusinessStore();
  const stampStore = readLocalStampStore();
  const rewardStore = readLocalRewardStore();
  const promoStore = readLocalPromotionStore();

  const reversedStampIds = new Set(
    stampStore.transactions
      .filter((t) => t.business_id === scope.businessId && t.transaction_type === 'STAMP_REVERSED' && t.original_transaction_id)
      .map((t) => t.original_transaction_id as string)
  );
  const reversedRewardIds = new Set(
    rewardStore.redemptions
      .filter((r) => r.business_id === scope.businessId && r.transaction_type === 'REWARD_REVERSED' && r.original_redemption_id)
      .map((r) => r.original_redemption_id as string)
  );
  const reversedCouponIds = new Set(
    promoStore.redemptions
      .filter((c) => c.business_id === scope.businessId && c.transaction_type === 'COUPON_REVERSED' && c.original_transaction_id)
      .map((c) => c.original_transaction_id as string)
  );

  const authorizedBranches = db.branches.filter(
    (b) => b.business_id === scope.businessId && scope.effectiveBranchIds.has(b.id)
  );

  const branches: BranchComparisonRow[] = authorizedBranches.map((branch, idx) => {
    const meta = getBranchMetadata(bStore, branch.id, scope.businessId, idx === 0);
    const customerSet = new Set<string>();

    let stampsIssued = 0;
    let stampsReversed = 0;
    for (const t of stampStore.transactions) {
      if (t.business_id !== scope.businessId || t.branch_id !== branch.id) continue;
      if (!isInDateRange(t.created_at, dateRange)) continue;
      const qty = Math.abs(t.stamp_delta || 1);
      if (t.transaction_type === 'STAMP_ISSUED') {
        stampsIssued += qty;
        if (!reversedStampIds.has(t.id)) customerSet.add(t.customer_id);
      } else {
        stampsReversed += qty;
      }
    }

    let rGross = 0;
    let rRev = 0;
    for (const r of rewardStore.redemptions) {
      if (r.business_id !== scope.businessId || r.branch_id !== branch.id) continue;
      if (!isInDateRange(r.created_at, dateRange)) continue;
      if (r.transaction_type === 'REWARD_REDEEMED') {
        rGross += 1;
        if (!reversedRewardIds.has(r.id)) customerSet.add(r.customer_id);
      } else {
        rRev += 1;
      }
    }

    let cGross = 0;
    let cRev = 0;
    let gDiscCents = 0;
    let revDiscCents = 0;
    let gPurCents = 0;
    let revPurCents = 0;

    for (const cr of promoStore.redemptions) {
      if (cr.business_id !== scope.businessId || cr.branch_id !== branch.id) continue;
      if (!isInDateRange(cr.created_at, dateRange)) continue;
      const dC = Math.abs(toCentavos(cr.discount_amount));
      const pC = Math.abs(toCentavos(cr.purchase_amount));
      if (cr.transaction_type === 'COUPON_REDEEMED') {
        cGross += 1;
        gDiscCents += dC;
        gPurCents += pC;
        if (!reversedCouponIds.has(cr.id)) customerSet.add(cr.customer_id);
      } else {
        cRev += 1;
        revDiscCents += dC;
        revPurCents += pC;
      }
    }

    const activeStaffCount = bStore.staff_records.filter(
      (s) =>
        s.business_id === scope.businessId &&
        s.status === 'active' &&
        s.assigned_branch_ids.includes(branch.id)
    ).length;

    return {
      branchId: branch.id,
      branchName: branch.branch_name,
      branchCode: meta.branch_code,
      municipality: branch.municipality,
      province: meta.province || 'Marinduque',
      status: meta.status,
      isMainBranch: meta.is_main_branch,
      uniqueCustomers: customerSet.size,
      netStamps: stampsIssued - stampsReversed,
      stampsReversed,
      rewardsRedeemedNet: rGross - rRev,
      rewardsReversed: rRev,
      couponsRedeemedNet: cGross - cRev,
      couponsReversed: cRev,
      grossDiscountPhp: fromCentavos(gDiscCents),
      reversedDiscountPhp: fromCentavos(revDiscCents),
      netDiscountPhp: fromCentavos(gDiscCents - revDiscCents),
      recordedPurchaseAmountPhp: fromCentavos(gPurCents - revPurCents),
      activeStaffCount,
    };
  });

  // Aggregate by Municipality / Province / Region
  const locMap = new Map<string, LocationBreakdownRow>();
  for (const br of branches) {
    const key = `${br.province}|${br.municipality}`;
    let row = locMap.get(key);
    if (!row) {
      row = {
        key,
        municipality: br.municipality,
        province: br.province,
        region: inferRegion(br.province),
        businessCount: 1,
        branchCount: 0,
        customerCount: 0,
        netStamps: 0,
        rewardsRedeemedNet: 0,
        couponsRedeemedNet: 0,
      };
      locMap.set(key, row);
    }
    row.branchCount += 1;
    row.customerCount += br.uniqueCustomers;
    row.netStamps += br.netStamps;
    row.rewardsRedeemedNet += br.rewardsRedeemedNet;
    row.couponsRedeemedNet += br.couponsRedeemedNet;
  }

  return {
    meta: buildAnalyticsMeta({
      scope,
      filters: params.filters,
      dateRange,
      previousDateRange,
      methodologyNotes: [
        'Branches are ranked by the single metric you select—no arbitrary composite score is used.',
        'Customers who transact at multiple branches are counted in each branch row; totals across branches may exceed business-wide unique customers.',
      ],
    }),
    branches,
    municipalityBreakdown: Array.from(locMap.values()).sort((a, b) => b.netStamps - a.netStamps),
    overlapNote:
      'A customer who visits more than one branch is counted once per branch. Therefore, summing branch Unique Customers can exceed your business-wide Unique Customers total.',
  };
}

// =============================================================================
// Super Admin Platform-Wide Analytics (Phase 9 — no subscription billing/revenue)
// =============================================================================
export async function fetchSuperAdminAnalytics(params: {
  filters: Pick<AnalyticsFilterState, 'datePreset' | 'customStartDate' | 'customEndDate' | 'granularity'>;
  municipality?: string;
  category?: string;
  now?: Date;
}): Promise<SuperAdminPlatformAnalyticsData> {
  const dateRange = resolveManilaDateRange(
    params.filters.datePreset,
    params.filters.customStartDate,
    params.filters.customEndDate,
    params.now
  );
  const previousDateRange = getPreviousDateRange(dateRange);

  if (getAnalyticsDataMode() === 'supabase') {
    return callAnalyticsRpc<SuperAdminPlatformAnalyticsData>('get_super_admin_platform_analytics', {
      p_start_utc: dateRange.startUtc,
      p_end_utc: dateRange.endUtc,
      p_prev_start_utc: previousDateRange.startUtc,
      p_prev_end_utc: previousDateRange.endUtc,
      p_municipality: params.municipality && params.municipality !== 'all' ? params.municipality : null,
      p_category: params.category && params.category !== 'all' ? params.category : null,
      p_granularity: params.filters.granularity,
    });
  }

  const db = readLocalDb();
  const adminStore = readAdminStore();
  const loyaltyStore = readLoyaltyLocalStore();
  const stampStore = readLocalStampStore();
  const rewardStore = readLocalRewardStore();
  const promoStore = readLocalPromotionStore();

  const filteredBusinesses = db.businesses.filter((b) => {
    if (params.municipality && params.municipality !== 'all' && b.municipality !== params.municipality) return false;
    if (params.category && params.category !== 'all' && b.category !== params.category) return false;
    return true;
  });
  const bizIds = new Set(filteredBusinesses.map((b) => b.id));

  const registeredCustomersTotal = db.user_roles.filter((r) => r.role === 'customer').length;
  const activeCustomersCur = new Set<string>();
  const activeCustomersPrev = new Set<string>();

  let stampsCur = 0;
  let stampsPrev = 0;
  for (const t of stampStore.transactions) {
    if (!bizIds.has(t.business_id)) continue;
    const qty = Math.abs(t.stamp_delta || 1);
    if (isInDateRange(t.created_at, dateRange)) {
      stampsCur += t.transaction_type === 'STAMP_ISSUED' ? qty : -qty;
      if (t.transaction_type === 'STAMP_ISSUED') activeCustomersCur.add(t.customer_id);
    } else if (isInDateRange(t.created_at, previousDateRange)) {
      stampsPrev += t.transaction_type === 'STAMP_ISSUED' ? qty : -qty;
      if (t.transaction_type === 'STAMP_ISSUED') activeCustomersPrev.add(t.customer_id);
    }
  }

  let rewCur = 0;
  let rewPrev = 0;
  for (const r of rewardStore.redemptions) {
    if (!bizIds.has(r.business_id)) continue;
    if (isInDateRange(r.created_at, dateRange)) {
      rewCur += r.transaction_type === 'REWARD_REDEEMED' ? 1 : -1;
      if (r.transaction_type === 'REWARD_REDEEMED') activeCustomersCur.add(r.customer_id);
    } else if (isInDateRange(r.created_at, previousDateRange)) {
      rewPrev += r.transaction_type === 'REWARD_REDEEMED' ? 1 : -1;
      if (r.transaction_type === 'REWARD_REDEEMED') activeCustomersPrev.add(r.customer_id);
    }
  }

  let coupClaimCur = 0;
  let coupClaimPrev = 0;
  for (const c of promoStore.coupons) {
    if (!bizIds.has(c.business_id)) continue;
    if (isInDateRange(c.claimed_at, dateRange)) {
      coupClaimCur += 1;
      activeCustomersCur.add(c.customer_id);
    } else if (isInDateRange(c.claimed_at, previousDateRange)) {
      coupClaimPrev += 1;
      activeCustomersPrev.add(c.customer_id);
    }
  }

  let coupRedCur = 0;
  let coupRedPrev = 0;
  for (const cr of promoStore.redemptions) {
    if (!bizIds.has(cr.business_id)) continue;
    if (isInDateRange(cr.created_at, dateRange)) {
      coupRedCur += cr.transaction_type === 'COUPON_REDEEMED' ? 1 : -1;
      if (cr.transaction_type === 'COUPON_REDEEMED') activeCustomersCur.add(cr.customer_id);
    } else if (isInDateRange(cr.created_at, previousDateRange)) {
      coupRedPrev += cr.transaction_type === 'COUPON_REDEEMED' ? 1 : -1;
      if (cr.transaction_type === 'COUPON_REDEEMED') activeCustomersPrev.add(cr.customer_id);
    }
  }

  let refQualCur = 0;
  let refQualPrev = 0;
  for (const ref of promoStore.referrals) {
    if (!ref.business_id || !bizIds.has(ref.business_id)) continue;
    if (ref.status !== 'QUALIFIED' && ref.status !== 'REWARDED') continue;
    if (isInDateRange(ref.qualified_at || ref.created_at, dateRange)) refQualCur += 1;
    else if (isInDateRange(ref.qualified_at || ref.created_at, previousDateRange)) refQualPrev += 1;
  }

  // Activity trend
  const effGranularity =
    params.filters.granularity === 'day' && dateRange.dayCount > 120 ? 'week' : params.filters.granularity;
  const buckets = createEmptySeriesBuckets(dateRange, effGranularity, {
    stamps: 0,
    rewards: 0,
    coupons: 0,
  });
  for (const t of stampStore.transactions) {
    if (!bizIds.has(t.business_id) || !isInDateRange(t.created_at, dateRange)) continue;
    const p = buckets.get(getBucketKey(t.created_at, effGranularity).key);
    if (p) p.stamps = Number(p.stamps || 0) + (t.transaction_type === 'STAMP_ISSUED' ? Math.abs(t.stamp_delta || 1) : -Math.abs(t.stamp_delta || 1));
  }
  for (const r of rewardStore.redemptions) {
    if (!bizIds.has(r.business_id) || !isInDateRange(r.created_at, dateRange)) continue;
    const p = buckets.get(getBucketKey(r.created_at, effGranularity).key);
    if (p) p.rewards = Number(p.rewards || 0) + (r.transaction_type === 'REWARD_REDEEMED' ? 1 : -1);
  }
  for (const cr of promoStore.redemptions) {
    if (!bizIds.has(cr.business_id) || !isInDateRange(cr.created_at, dateRange)) continue;
    const p = buckets.get(getBucketKey(cr.created_at, effGranularity).key);
    if (p) p.coupons = Number(p.coupons || 0) + (cr.transaction_type === 'COUPON_REDEEMED' ? 1 : -1);
  }

  // Categories
  const catMap = new Map<string, number>();
  filteredBusinesses.forEach((b) => catMap.set(b.category, (catMap.get(b.category) || 0) + 1));
  const categoryBreakdown = Array.from(catMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  // Locations (seed configured municipalities + any nationwide municipalities from businesses)
  const locMap = new Map<string, LocationBreakdownRow>();
  for (const m of adminStore.municipalities) {
    const key = `${m.province_name}|${m.name}`;
    locMap.set(key, {
      key,
      municipality: m.name,
      province: m.province_name,
      region: inferRegion(m.province_name),
      businessCount: 0,
      branchCount: 0,
      customerCount: 0,
      netStamps: 0,
      rewardsRedeemedNet: 0,
      couponsRedeemedNet: 0,
    });
  }

  const businessRows: SuperAdminBusinessMetricRow[] = filteredBusinesses.map((biz) => {
    const brCount = db.branches.filter((br) => br.business_id === biz.id).length;
    const pubCamps = loyaltyStore.campaigns.filter((c) => c.business_id === biz.id && c.status === 'published').length;
    const actPromos = promoStore.promotions.filter((p) => p.business_id === biz.id && p.status === 'ACTIVE').length;
    const netSt = stampStore.transactions
      .filter((t) => t.business_id === biz.id && isInDateRange(t.created_at, dateRange))
      .reduce((acc, t) => acc + (t.transaction_type === 'STAMP_ISSUED' ? Math.abs(t.stamp_delta || 1) : -Math.abs(t.stamp_delta || 1)), 0);
    const netRw = rewardStore.redemptions
      .filter((r) => r.business_id === biz.id && isInDateRange(r.created_at, dateRange))
      .reduce((acc, r) => acc + (r.transaction_type === 'REWARD_REDEEMED' ? 1 : -1), 0);
    const netCp = promoStore.redemptions
      .filter((cr) => cr.business_id === biz.id && isInDateRange(cr.created_at, dateRange))
      .reduce((acc, cr) => acc + (cr.transaction_type === 'COUPON_REDEEMED' ? 1 : -1), 0);
    const qualRef = promoStore.referrals.filter(
      (ref) =>
        ref.business_id === biz.id &&
        (ref.status === 'QUALIFIED' || ref.status === 'REWARDED') &&
        isInDateRange(ref.qualified_at || ref.created_at, dateRange)
    ).length;

    const key = `${biz.province}|${biz.municipality}`;
    let loc = locMap.get(key);
    if (!loc) {
      loc = {
        key,
        municipality: biz.municipality,
        province: biz.province,
        region: inferRegion(biz.province),
        businessCount: 0,
        branchCount: 0,
        customerCount: 0,
        netStamps: 0,
        rewardsRedeemedNet: 0,
        couponsRedeemedNet: 0,
      };
      locMap.set(key, loc);
    }
    loc.businessCount += 1;
    loc.branchCount += brCount;
    loc.netStamps += netSt;
    loc.rewardsRedeemedNet += netRw;
    loc.couponsRedeemedNet += netCp;

    return {
      businessId: biz.id,
      businessName: biz.business_name,
      category: biz.category,
      municipality: biz.municipality,
      province: biz.province,
      status: biz.status,
      branchCount: brCount,
      publishedCampaigns: pubCamps,
      activePromotions: actPromos,
      netStamps: netSt,
      rewardsRedeemedNet: netRw,
      couponsRedeemedNet: netCp,
      qualifiedReferrals: qualRef,
      createdAt: biz.created_at,
    };
  });

  return {
    dataMode: getAnalyticsDataMode(),
    dateRange,
    previousDateRange,
    generatedAt: new Date().toISOString(),
    kpis: {
      registeredBusinessesTotal: filteredBusinesses.length,
      activeBusinessesTotal: filteredBusinesses.filter((b) => b.status === 'active').length,
      totalBranches: db.branches.filter((br) => bizIds.has(br.business_id)).length,
      registeredCustomersTotal,
      activeCustomersInPeriod: computeComparison(activeCustomersCur.size, activeCustomersPrev.size, true),
      loyaltyCampaignsPublished: loyaltyStore.campaigns.filter(
        (c) => bizIds.has(c.business_id) && c.status === 'published'
      ).length,
      netStampsInPeriod: computeComparison(stampsCur, stampsPrev, true),
      rewardsRedeemedNetInPeriod: computeComparison(rewCur, rewPrev, true),
      couponsClaimedInPeriod: computeComparison(coupClaimCur, coupClaimPrev, true),
      couponsRedeemedNetInPeriod: computeComparison(coupRedCur, coupRedPrev, true),
      qualifiedReferralsInPeriod: computeComparison(refQualCur, refQualPrev, true),
    },
    activityTrend: Array.from(buckets.values()),
    categoryBreakdown,
    locationBreakdown: Array.from(locMap.values()).sort((a, b) => b.businessCount - a.businessCount || a.municipality.localeCompare(b.municipality)),
    businessRows: businessRows.sort((a, b) => b.netStamps - a.netStamps),
    nonBillingNote:
      'Phase 9 reports platform engagement and loyalty metrics only. Subscription billing and revenue analytics are deferred to Phase 10.',
  };
}
