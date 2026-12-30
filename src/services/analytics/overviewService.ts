import { readLocalDb } from '@/src/services/localDb';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { readLocalCustomerWallet } from '@/src/services/customer/customerStorage';
import { readLocalStampStore } from '@/src/services/stamp/stampStorage';
import { readLocalRewardStore } from '@/src/services/reward/rewardStorage';
import { readLocalPromotionStore } from '@/src/services/promotion/promotionStorage';
import type {
  AnalyticsDateRange,
  AnalyticsFilterState,
  ExecutiveOverviewData,
} from '@/src/types/analytics';
import {
  branchMatches,
  buildAnalyticsMeta,
  callAnalyticsRpc,
  computeComparison,
  createEmptySeriesBuckets,
  fromCentavos,
  getAnalyticsDataMode,
  getBucketKey,
  getPreviousDateRange,
  isBeforeDateRange,
  isInDateRange,
  resolveLocalAnalyticsScope,
  resolveManilaDateRange,
  toCentavos,
} from '@/src/services/analytics/analyticsService';

function collectQualifyingEventsForBusiness(
  businessId: string,
  branchFilter: (branchId: string | null | undefined) => boolean,
  campaignId: string,
  promotionId: string
): Array<{ customerId: string; timestamp: string }> {
  const wallet = readLocalCustomerWallet();
  const stampStore = readLocalStampStore();
  const rewardStore = readLocalRewardStore();
  const promoStore = readLocalPromotionStore();

  const events: Array<{ customerId: string; timestamp: string }> = [];

  const reversedStampIds = new Set(
    stampStore.transactions
      .filter((t) => t.business_id === businessId && t.transaction_type === 'STAMP_REVERSED' && t.original_transaction_id)
      .map((t) => t.original_transaction_id as string)
  );
  const reversedRewardIds = new Set(
    rewardStore.redemptions
      .filter((r) => r.business_id === businessId && r.transaction_type === 'REWARD_REVERSED' && r.original_redemption_id)
      .map((r) => r.original_redemption_id as string)
  );
  const reversedCouponIds = new Set(
    promoStore.redemptions
      .filter((c) => c.business_id === businessId && c.transaction_type === 'COUPON_REVERSED' && c.original_transaction_id)
      .map((c) => c.original_transaction_id as string)
  );

  // Enrollments (no branch on enrollment, include when viewing all branches)
  if (promotionId === 'all') {
    for (const w of wallet) {
      if (w.business_id !== businessId) continue;
      if (campaignId !== 'all' && w.campaign_id !== campaignId) continue;
      events.push({ customerId: w.customer_id, timestamp: w.enrolled_at });
    }
  }

  for (const t of stampStore.transactions) {
    if (t.business_id !== businessId) continue;
    if (t.transaction_type !== 'STAMP_ISSUED') continue;
    if (reversedStampIds.has(t.id)) continue;
    if (!branchFilter(t.branch_id)) continue;
    if (campaignId !== 'all' && t.campaign_id !== campaignId) continue;
    events.push({ customerId: t.customer_id, timestamp: t.created_at });
  }

  for (const r of rewardStore.redemptions) {
    if (r.business_id !== businessId) continue;
    if (r.transaction_type !== 'REWARD_REDEEMED') continue;
    if (reversedRewardIds.has(r.id)) continue;
    if (!branchFilter(r.branch_id)) continue;
    if (campaignId !== 'all' && r.campaign_id !== campaignId) continue;
    events.push({ customerId: r.customer_id, timestamp: r.created_at });
  }

  if (campaignId === 'all') {
    for (const c of promoStore.coupons) {
      if (c.business_id !== businessId) continue;
      if (promotionId !== 'all' && c.promotion_id !== promotionId) continue;
      events.push({ customerId: c.customer_id, timestamp: c.claimed_at });
    }

    for (const cr of promoStore.redemptions) {
      if (cr.business_id !== businessId) continue;
      if (cr.transaction_type !== 'COUPON_REDEEMED') continue;
      if (reversedCouponIds.has(cr.id)) continue;
      if (!branchFilter(cr.branch_id)) continue;
      if (promotionId !== 'all' && cr.promotion_id !== promotionId) continue;
      events.push({ customerId: cr.customer_id, timestamp: cr.created_at });
    }
  }

  return events;
}

function countPeriodSlice(
  businessId: string,
  range: AnalyticsDateRange,
  branchFilter: (branchId: string | null | undefined) => boolean,
  filters: AnalyticsFilterState,
  allEvents: Array<{ customerId: string; timestamp: string }>
) {
  const stampStore = readLocalStampStore();
  const rewardStore = readLocalRewardStore();
  const promoStore = readLocalPromotionStore();

  const firstSeenByCustomer = new Map<string, number>();
  for (const ev of allEvents) {
    const ms = new Date(ev.timestamp).getTime();
    if (!Number.isFinite(ms)) continue;
    const prev = firstSeenByCustomer.get(ev.customerId);
    if (prev === undefined || ms < prev) firstSeenByCustomer.set(ev.customerId, ms);
  }

  const activeSet = new Set<string>();
  const newSet = new Set<string>();
  const returningSet = new Set<string>();
  const startMs = new Date(range.startUtc).getTime();

  for (const ev of allEvents) {
    if (!isInDateRange(ev.timestamp, range)) continue;
    activeSet.add(ev.customerId);
    const firstMs = firstSeenByCustomer.get(ev.customerId) ?? startMs;
    if (firstMs >= startMs) newSet.add(ev.customerId);
    else if (isBeforeDateRange(new Date(firstMs).toISOString(), range)) returningSet.add(ev.customerId);
  }

  let stampsIssued = 0;
  let stampsReversed = 0;
  for (const t of stampStore.transactions) {
    if (t.business_id !== businessId) continue;
    if (!isInDateRange(t.created_at, range)) continue;
    if (!branchFilter(t.branch_id)) continue;
    if (filters.campaignId !== 'all' && t.campaign_id !== filters.campaignId) continue;
    const qty = Math.abs(t.stamp_delta || 1);
    if (t.transaction_type === 'STAMP_ISSUED') stampsIssued += qty;
    else if (t.transaction_type === 'STAMP_REVERSED') stampsReversed += qty;
  }

  let completedCards = 0;
  for (const rw of rewardStore.rewards) {
    if (rw.business_id !== businessId) continue;
    if (rw.status === 'CANCELLED') continue;
    if (!isInDateRange(rw.unlocked_at, range)) continue;
    if (filters.campaignId !== 'all' && rw.campaign_id !== filters.campaignId) continue;
    if (filters.rewardType !== 'all' && rw.reward_type !== filters.rewardType) continue;
    completedCards += 1;
  }

  let rewardsRedeemed = 0;
  let rewardsReversed = 0;
  for (const r of rewardStore.redemptions) {
    if (r.business_id !== businessId) continue;
    if (!isInDateRange(r.created_at, range)) continue;
    if (!branchFilter(r.branch_id)) continue;
    if (filters.campaignId !== 'all' && r.campaign_id !== filters.campaignId) continue;
    if (filters.rewardType !== 'all' && r.reward_snapshot.reward_type !== filters.rewardType) continue;
    if (r.transaction_type === 'REWARD_REDEEMED') rewardsRedeemed += 1;
    else if (r.transaction_type === 'REWARD_REVERSED') rewardsReversed += 1;
  }

  let couponsClaimed = 0;
  for (const c of promoStore.coupons) {
    if (c.business_id !== businessId) continue;
    if (!isInDateRange(c.claimed_at, range)) continue;
    if (filters.promotionId !== 'all' && c.promotion_id !== filters.promotionId) continue;
    if (filters.promotionType !== 'all' && c.promotion_snapshot.promotion_type !== filters.promotionType) continue;
    couponsClaimed += 1;
  }

  let couponsRedeemed = 0;
  let couponsReversed = 0;
  let grossDiscountCents = 0;
  let reversedDiscountCents = 0;
  let grossPurchaseCents = 0;
  let reversedPurchaseCents = 0;

  for (const cr of promoStore.redemptions) {
    if (cr.business_id !== businessId) continue;
    if (!isInDateRange(cr.created_at, range)) continue;
    if (!branchFilter(cr.branch_id)) continue;
    if (filters.promotionId !== 'all' && cr.promotion_id !== filters.promotionId) continue;
    if (filters.promotionType !== 'all' && cr.promotion_snapshot.promotion_type !== filters.promotionType) continue;
    const discCents = Math.abs(toCentavos(cr.discount_amount));
    const purCents = Math.abs(toCentavos(cr.purchase_amount));
    if (cr.transaction_type === 'COUPON_REDEEMED') {
      couponsRedeemed += 1;
      grossDiscountCents += discCents;
      grossPurchaseCents += purCents;
    } else if (cr.transaction_type === 'COUPON_REVERSED') {
      couponsReversed += 1;
      reversedDiscountCents += discCents;
      reversedPurchaseCents += purCents;
    }
  }

  let qualifiedReferrals = 0;
  for (const ref of promoStore.referrals) {
    if (ref.business_id !== businessId) continue;
    if (ref.status !== 'QUALIFIED' && ref.status !== 'REWARDED') continue;
    if (!isInDateRange(ref.qualified_at || ref.created_at, range)) continue;
    qualifiedReferrals += 1;
  }

  return {
    uniqueCustomers: activeSet.size,
    newCustomers: newSet.size,
    returningCustomers: returningSet.size,
    netStamps: stampsIssued - stampsReversed,
    stampsReversed,
    completedCards,
    rewardsRedeemedNet: rewardsRedeemed - rewardsReversed,
    rewardsReversed,
    couponsClaimed,
    couponsRedeemedNet: couponsRedeemed - couponsReversed,
    couponsReversed,
    grossDiscountPhp: fromCentavos(grossDiscountCents),
    reversedDiscountPhp: fromCentavos(reversedDiscountCents),
    netDiscountPhp: fromCentavos(grossDiscountCents - reversedDiscountCents),
    netPurchasePhp: fromCentavos(grossPurchaseCents - reversedPurchaseCents),
    qualifiedReferrals,
  };
}

export async function fetchExecutiveOverview(params: {
  actorId: string;
  businessId: string;
  filters: AnalyticsFilterState;
  now?: Date;
}): Promise<ExecutiveOverviewData> {
  const dateRange = resolveManilaDateRange(
    params.filters.datePreset,
    params.filters.customStartDate,
    params.filters.customEndDate,
    params.now
  );
  const previousDateRange = getPreviousDateRange(dateRange);

  if (getAnalyticsDataMode() === 'supabase') {
    return callAnalyticsRpc<ExecutiveOverviewData>('get_business_analytics_overview', {
      p_business_id: params.businessId,
      p_branch_id: params.filters.branchId === 'all' ? null : params.filters.branchId,
      p_start_utc: dateRange.startUtc,
      p_end_utc: dateRange.endUtc,
      p_prev_start_utc: previousDateRange.startUtc,
      p_prev_end_utc: previousDateRange.endUtc,
      p_campaign_id: params.filters.campaignId === 'all' ? null : params.filters.campaignId,
      p_promotion_id: params.filters.promotionId === 'all' ? null : params.filters.promotionId,
      p_granularity: params.filters.granularity,
    });
  }

  const scope = resolveLocalAnalyticsScope({
    actorId: params.actorId,
    businessId: params.businessId,
    requiredPermission: 'analytics.view',
    requestedBranchId: params.filters.branchId,
  });

  const branchFilter = (bId: string | null | undefined) => branchMatches(bId, scope);
  const allEvents = collectQualifyingEventsForBusiness(
    scope.businessId,
    branchFilter,
    params.filters.campaignId,
    params.filters.promotionId
  );

  const cur = countPeriodSlice(scope.businessId, dateRange, branchFilter, params.filters, allEvents);
  const prev = countPeriodSlice(scope.businessId, previousDateRange, branchFilter, params.filters, allEvents);

  // Build daily/weekly/monthly trend series
  const effectiveGranularity =
    params.filters.granularity === 'day' && dateRange.dayCount > 120 ? 'week' : params.filters.granularity;
  const buckets = createEmptySeriesBuckets(dateRange, effectiveGranularity, {
    stamps: 0,
    rewards: 0,
    coupons: 0,
  });

  const stampStore = readLocalStampStore();
  for (const t of stampStore.transactions) {
    if (t.business_id !== scope.businessId) continue;
    if (!isInDateRange(t.created_at, dateRange)) continue;
    if (!branchFilter(t.branch_id)) continue;
    if (params.filters.campaignId !== 'all' && t.campaign_id !== params.filters.campaignId) continue;
    const b = getBucketKey(t.created_at, effectiveGranularity);
    const point = buckets.get(b.key);
    if (point) {
      const qty = Math.abs(t.stamp_delta || 1);
      point.stamps = Number(point.stamps || 0) + (t.transaction_type === 'STAMP_ISSUED' ? qty : -qty);
    }
  }

  const rewardStore = readLocalRewardStore();
  for (const r of rewardStore.redemptions) {
    if (r.business_id !== scope.businessId) continue;
    if (!isInDateRange(r.created_at, dateRange)) continue;
    if (!branchFilter(r.branch_id)) continue;
    if (params.filters.campaignId !== 'all' && r.campaign_id !== params.filters.campaignId) continue;
    const b = getBucketKey(r.created_at, effectiveGranularity);
    const point = buckets.get(b.key);
    if (point) {
      point.rewards = Number(point.rewards || 0) + (r.transaction_type === 'REWARD_REDEEMED' ? 1 : -1);
    }
  }

  const promoStore = readLocalPromotionStore();
  for (const c of promoStore.redemptions) {
    if (c.business_id !== scope.businessId) continue;
    if (!isInDateRange(c.created_at, dateRange)) continue;
    if (!branchFilter(c.branch_id)) continue;
    if (params.filters.promotionId !== 'all' && c.promotion_id !== params.filters.promotionId) continue;
    const b = getBucketKey(c.created_at, effectiveGranularity);
    const point = buckets.get(b.key);
    if (point) {
      point.coupons = Number(point.coupons || 0) + (c.transaction_type === 'COUPON_REDEEMED' ? 1 : -1);
    }
  }

  const db = readLocalDb();
  const loyaltyStore = readLoyaltyLocalStore();

  return {
    meta: buildAnalyticsMeta({
      scope,
      filters: params.filters,
      dateRange,
      previousDateRange,
    }),
    kpis: {
      uniqueCustomers: computeComparison(cur.uniqueCustomers, prev.uniqueCustomers, true),
      newCustomers: computeComparison(cur.newCustomers, prev.newCustomers, true),
      returningCustomers: computeComparison(cur.returningCustomers, prev.returningCustomers, true),
      netStampsIssued: computeComparison(cur.netStamps, prev.netStamps, true),
      completedCards: computeComparison(cur.completedCards, prev.completedCards, true),
      rewardsRedeemed: computeComparison(cur.rewardsRedeemedNet, prev.rewardsRedeemedNet, true),
      couponsClaimed: computeComparison(cur.couponsClaimed, prev.couponsClaimed, true),
      couponsRedeemed: computeComparison(cur.couponsRedeemedNet, prev.couponsRedeemedNet, true),
      recordedDiscountValue: computeComparison(cur.netDiscountPhp, prev.netDiscountPhp, null),
      qualifiedReferrals: computeComparison(cur.qualifiedReferrals, prev.qualifiedReferrals, true),
    },
    activityTrend: Array.from(buckets.values()),
    snapshot: {
      publishedLoyaltyCampaigns: loyaltyStore.campaigns.filter(
        (c) => c.business_id === scope.businessId && c.status === 'published'
      ).length,
      activePromotions: promoStore.promotions.filter(
        (p) => p.business_id === scope.businessId && p.status === 'ACTIVE'
      ).length,
      activeBranches: db.branches.filter(
        (b) => b.business_id === scope.businessId && b.is_active && scope.effectiveBranchIds.has(b.id)
      ).length,
      availableRewardsNow: rewardStore.rewards.filter(
        (r) => r.business_id === scope.businessId && r.status === 'AVAILABLE'
      ).length,
      reversedStampsInPeriod: cur.stampsReversed,
      reversedRewardsInPeriod: cur.rewardsReversed,
      reversedCouponsInPeriod: cur.couponsReversed,
      grossRecordedDiscountPhp: cur.grossDiscountPhp,
      reversedRecordedDiscountPhp: cur.reversedDiscountPhp,
      recordedPurchaseAmountPhp: cur.netPurchasePhp,
    },
  };
}
