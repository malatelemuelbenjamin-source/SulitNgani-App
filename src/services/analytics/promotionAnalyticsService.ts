import { readLocalDb } from '@/src/services/localDb';
import { readLocalPromotionStore } from '@/src/services/promotion/promotionStorage';
import type {
  AnalyticsFilterState,
  DiscountByBranchRow,
  PromotionAnalyticsData,
  PromotionPerformanceRow,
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
  isInDateRange,
  resolveLocalAnalyticsScope,
  resolveManilaDateRange,
  toCentavos,
} from '@/src/services/analytics/analyticsService';

function pct(num: number, den: number): number | null {
  if (den <= 0) return null;
  return Number(((num / den) * 100).toFixed(1));
}

export async function fetchPromotionAnalytics(params: {
  actorId: string;
  businessId: string;
  filters: AnalyticsFilterState;
  now?: Date;
}): Promise<PromotionAnalyticsData> {
  const dateRange = resolveManilaDateRange(
    params.filters.datePreset,
    params.filters.customStartDate,
    params.filters.customEndDate,
    params.now
  );
  const previousDateRange = getPreviousDateRange(dateRange);

  if (getAnalyticsDataMode() === 'supabase') {
    return callAnalyticsRpc<PromotionAnalyticsData>('get_business_promotion_analytics', {
      p_business_id: params.businessId,
      p_branch_id: params.filters.branchId === 'all' ? null : params.filters.branchId,
      p_start_utc: dateRange.startUtc,
      p_end_utc: dateRange.endUtc,
      p_prev_start_utc: previousDateRange.startUtc,
      p_prev_end_utc: previousDateRange.endUtc,
      p_promotion_id: params.filters.promotionId === 'all' ? null : params.filters.promotionId,
      p_promotion_type: params.filters.promotionType === 'all' ? null : params.filters.promotionType,
      p_granularity: params.filters.granularity,
    });
  }

  const scope = resolveLocalAnalyticsScope({
    actorId: params.actorId,
    businessId: params.businessId,
    requiredPermission: 'analytics.promotions',
    requestedBranchId: params.filters.branchId,
  });

  const db = readLocalDb();
  const promoStore = readLocalPromotionStore();
  const branchFilter = (bId: string | null | undefined) => branchMatches(bId, scope);

  const bizPromos = promoStore.promotions.filter((p) => {
    if (p.business_id !== scope.businessId) return false;
    if (params.filters.promotionId !== 'all' && p.id !== params.filters.promotionId) return false;
    if (params.filters.promotionType !== 'all' && p.promotion_type !== params.filters.promotionType) return false;
    return true;
  });

  const promoMatchesFilters = (promoId: string, promoType: string) => {
    if (params.filters.promotionId !== 'all' && promoId !== params.filters.promotionId) return false;
    if (params.filters.promotionType !== 'all' && promoType !== params.filters.promotionType) return false;
    return true;
  };

  // Reversed redemption IDs (so cohort redemption counts stay net-valid)
  const reversedRedemptionIds = new Set(
    promoStore.redemptions
      .filter((r) => r.business_id === scope.businessId && r.transaction_type === 'COUPON_REVERSED' && r.original_transaction_id)
      .map((r) => r.original_transaction_id as string)
  );
  const netRedeemedCouponIds = new Set(
    promoStore.redemptions
      .filter(
        (r) =>
          r.business_id === scope.businessId &&
          r.transaction_type === 'COUPON_REDEEMED' &&
          !reversedRedemptionIds.has(r.id) &&
          branchFilter(r.branch_id)
      )
      .map((r) => r.coupon_id)
  );

  // Claims in current & previous periods + claim-cohort conversion
  let claimsCur = 0;
  let claimsPrev = 0;
  let claimCohortRedeemed = 0;
  let expiredCur = 0;
  let cancelledCur = 0;

  for (const c of promoStore.coupons) {
    if (c.business_id !== scope.businessId) continue;
    if (!promoMatchesFilters(c.promotion_id, c.promotion_snapshot.promotion_type)) continue;
    if (isInDateRange(c.claimed_at, dateRange)) {
      claimsCur += 1;
      if (netRedeemedCouponIds.has(c.id)) claimCohortRedeemed += 1;
      if (c.status === 'EXPIRED') expiredCur += 1;
      if (c.status === 'CANCELLED') cancelledCur += 1;
    } else if (isInDateRange(c.claimed_at, previousDateRange)) {
      claimsPrev += 1;
    }
  }

  // Redemptions & integer-centavo recorded discounts
  let redGrossCur = 0;
  let redRevCur = 0;
  let redGrossPrev = 0;
  let redRevPrev = 0;
  let grossDiscCentsCur = 0;
  let revDiscCentsCur = 0;
  let grossDiscCentsPrev = 0;
  let revDiscCentsPrev = 0;
  let grossPurCentsCur = 0;
  let revPurCentsCur = 0;

  const branchNameMap = new Map<string, string>();
  db.branches
    .filter((b) => b.business_id === scope.businessId)
    .forEach((b) => branchNameMap.set(b.id, b.branch_name));

  const branchAgg = new Map<
    string,
    {
      branchId: string;
      branchName: string;
      red: number;
      rev: number;
      grossDiscCents: number;
      revDiscCents: number;
      grossPurCents: number;
      revPurCents: number;
    }
  >();

  for (const cr of promoStore.redemptions) {
    if (cr.business_id !== scope.businessId) continue;
    if (!branchFilter(cr.branch_id)) continue;
    if (!promoMatchesFilters(cr.promotion_id, cr.promotion_snapshot.promotion_type)) continue;
    const discCents = Math.abs(toCentavos(cr.discount_amount));
    const purCents = Math.abs(toCentavos(cr.purchase_amount));

    if (isInDateRange(cr.created_at, dateRange)) {
      let bRow = branchAgg.get(cr.branch_id);
      if (!bRow) {
        bRow = {
          branchId: cr.branch_id,
          branchName: cr.branch_name || branchNameMap.get(cr.branch_id) || 'Branch',
          red: 0,
          rev: 0,
          grossDiscCents: 0,
          revDiscCents: 0,
          grossPurCents: 0,
          revPurCents: 0,
        };
        branchAgg.set(cr.branch_id, bRow);
      }

      if (cr.transaction_type === 'COUPON_REDEEMED') {
        redGrossCur += 1;
        grossDiscCentsCur += discCents;
        grossPurCentsCur += purCents;
        bRow.red += 1;
        bRow.grossDiscCents += discCents;
        bRow.grossPurCents += purCents;
      } else if (cr.transaction_type === 'COUPON_REVERSED') {
        redRevCur += 1;
        revDiscCentsCur += discCents;
        revPurCentsCur += purCents;
        bRow.rev += 1;
        bRow.revDiscCents += discCents;
        bRow.revPurCents += purCents;
      }
    } else if (isInDateRange(cr.created_at, previousDateRange)) {
      if (cr.transaction_type === 'COUPON_REDEEMED') {
        redGrossPrev += 1;
        grossDiscCentsPrev += discCents;
      } else if (cr.transaction_type === 'COUPON_REVERSED') {
        redRevPrev += 1;
        revDiscCentsPrev += discCents;
      }
    }
  }

  const netRedCur = redGrossCur - redRevCur;
  const netRedPrev = redGrossPrev - redRevPrev;
  const netDiscCentsCur = grossDiscCentsCur - revDiscCentsCur;
  const netDiscCentsPrev = grossDiscCentsPrev - revDiscCentsPrev;
  const netPurCentsCur = grossPurCentsCur - revPurCentsCur;

  const avgDiscountPhp =
    netRedCur > 0 ? fromCentavos(Math.round(netDiscCentsCur / netRedCur)) : null;

  // Trend series
  const effGranularity =
    params.filters.granularity === 'day' && dateRange.dayCount > 120 ? 'week' : params.filters.granularity;
  const activityBuckets = createEmptySeriesBuckets(dateRange, effGranularity, {
    claims: 0,
    redemptionsNet: 0,
  });
  const discountBuckets = createEmptySeriesBuckets(dateRange, effGranularity, {
    netDiscountPhp: 0,
    grossDiscountPhp: 0,
    reversedDiscountPhp: 0,
  });
  const discBucketCents = new Map<string, { gross: number; rev: number }>();

  for (const c of promoStore.coupons) {
    if (c.business_id !== scope.businessId || !isInDateRange(c.claimed_at, dateRange)) continue;
    if (!promoMatchesFilters(c.promotion_id, c.promotion_snapshot.promotion_type)) continue;
    const p = activityBuckets.get(getBucketKey(c.claimed_at, effGranularity).key);
    if (p) p.claims = Number(p.claims || 0) + 1;
  }

  for (const cr of promoStore.redemptions) {
    if (cr.business_id !== scope.businessId || !isInDateRange(cr.created_at, dateRange)) continue;
    if (!branchFilter(cr.branch_id)) continue;
    if (!promoMatchesFilters(cr.promotion_id, cr.promotion_snapshot.promotion_type)) continue;
    const bKey = getBucketKey(cr.created_at, effGranularity).key;
    const act = activityBuckets.get(bKey);
    if (act) {
      act.redemptionsNet =
        Number(act.redemptionsNet || 0) + (cr.transaction_type === 'COUPON_REDEEMED' ? 1 : -1);
    }
    let dc = discBucketCents.get(bKey);
    if (!dc) {
      dc = { gross: 0, rev: 0 };
      discBucketCents.set(bKey, dc);
    }
    const amt = Math.abs(toCentavos(cr.discount_amount));
    if (cr.transaction_type === 'COUPON_REDEEMED') dc.gross += amt;
    else dc.rev += amt;
  }

  for (const [bKey, dc] of discBucketCents.entries()) {
    const dp = discountBuckets.get(bKey);
    if (dp) {
      dp.grossDiscountPhp = fromCentavos(dc.gross);
      dp.reversedDiscountPhp = fromCentavos(dc.rev);
      dp.netDiscountPhp = fromCentavos(dc.gross - dc.rev);
    }
  }

  // Per-promotion performance rows
  const promotions: PromotionPerformanceRow[] = bizPromos.map((promo) => {
    const claimedCoupons = promoStore.coupons.filter(
      (c) => c.business_id === scope.businessId && c.promotion_id === promo.id && isInDateRange(c.claimed_at, dateRange)
    );
    const claimsInPeriod = claimedCoupons.length;
    const cohortRedeemedFromClaims = claimedCoupons.filter((c) => netRedeemedCouponIds.has(c.id)).length;
    const expiredCouponsInPeriod = claimedCoupons.filter((c) => c.status === 'EXPIRED').length;
    const cancelledCouponsInPeriod = claimedCoupons.filter((c) => c.status === 'CANCELLED').length;

    let rGross = 0;
    let rRev = 0;
    let gDisc = 0;
    let revDisc = 0;
    let gPur = 0;
    let revPur = 0;

    for (const cr of promoStore.redemptions) {
      if (cr.business_id !== scope.businessId || cr.promotion_id !== promo.id) continue;
      if (!isInDateRange(cr.created_at, dateRange) || !branchFilter(cr.branch_id)) continue;
      const dC = Math.abs(toCentavos(cr.discount_amount));
      const pC = Math.abs(toCentavos(cr.purchase_amount));
      if (cr.transaction_type === 'COUPON_REDEEMED') {
        rGross += 1;
        gDisc += dC;
        gPur += pC;
      } else {
        rRev += 1;
        revDisc += dC;
        revPur += pC;
      }
    }
    const rNet = rGross - rRev;
    const nDisc = gDisc - revDisc;

    return {
      promotionId: promo.id,
      title: promo.title,
      promotionType: promo.promotion_type,
      status: promo.status,
      claimsInPeriod,
      redemptionsInPeriodGross: rGross,
      redemptionsInPeriodReversed: rRev,
      redemptionsInPeriodNet: rNet,
      expiredCouponsInPeriod,
      cancelledCouponsInPeriod,
      cohortRedeemedFromClaims,
      claimCohortConversionPct: pct(cohortRedeemedFromClaims, claimsInPeriod),
      grossDiscountPhp: fromCentavos(gDisc),
      reversedDiscountPhp: fromCentavos(revDisc),
      netDiscountPhp: fromCentavos(nDisc),
      recordedPurchaseAmountPhp: fromCentavos(gPur - revPur),
      avgNetDiscountPhp: rNet > 0 ? fromCentavos(Math.round(nDisc / rNet)) : null,
    };
  });

  const topPromotions = [...promotions]
    .filter((p) => p.redemptionsInPeriodNet > 0 || p.claimsInPeriod > 0)
    .sort((a, b) => b.redemptionsInPeriodNet - a.redemptionsInPeriodNet || b.claimsInPeriod - a.claimsInPeriod)
    .slice(0, 5);

  const lowEngagementPromotions = [...promotions]
    .filter((p) => p.status === 'ACTIVE' && p.claimsInPeriod <= 2)
    .sort((a, b) => a.claimsInPeriod - b.claimsInPeriod)
    .slice(0, 5);

  const discountsByBranch: DiscountByBranchRow[] = Array.from(branchAgg.values())
    .map((b) => ({
      branchId: b.branchId,
      branchName: b.branchName,
      redemptionCountNet: b.red - b.rev,
      grossDiscountPhp: fromCentavos(b.grossDiscCents),
      reversedDiscountPhp: fromCentavos(b.revDiscCents),
      netDiscountPhp: fromCentavos(b.grossDiscCents - b.revDiscCents),
      recordedPurchaseAmountPhp: fromCentavos(b.grossPurCents - b.revPurCents),
    }))
    .sort((a, b) => b.netDiscountPhp - a.netDiscountPhp);

  return {
    meta: buildAnalyticsMeta({
      scope,
      filters: params.filters,
      dateRange,
      previousDateRange,
      methodologyNotes: [
        'Claim-cohort conversion measures how many coupons claimed in the selected period were subsequently redeemed (net of reversals).',
        'Redemptions in Period reflects all redemptions occurring inside the selected dates, even if claimed earlier.',
        'All peso discount calculations use integer centavos to prevent floating-point rounding drift.',
      ],
    }),
    kpis: {
      publishedPromotions: bizPromos.filter((p) => p.status !== 'DRAFT').length,
      activePromotions: bizPromos.filter((p) => p.status === 'ACTIVE').length,
      couponsClaimed: computeComparison(claimsCur, claimsPrev, true),
      couponsRedeemedGross: redGrossCur,
      couponsReversed: redRevCur,
      couponsRedeemedNet: computeComparison(netRedCur, netRedPrev, true),
      couponsExpired: expiredCur,
      couponsCancelled: cancelledCur,
      claimCohortRedeemedCount: claimCohortRedeemed,
      claimCohortConversionPct: pct(claimCohortRedeemed, claimsCur),
      grossDiscountPhp: fromCentavos(grossDiscCentsCur),
      reversedDiscountPhp: fromCentavos(revDiscCentsCur),
      netDiscountPhp: computeComparison(
        fromCentavos(netDiscCentsCur),
        fromCentavos(netDiscCentsPrev),
        null
      ),
      avgDiscountPhp,
      recordedPurchaseAmountPhp: fromCentavos(netPurCentsCur),
    },
    activityTrend: Array.from(activityBuckets.values()),
    discountTrend: Array.from(discountBuckets.values()),
    promotions,
    topPromotions,
    lowEngagementPromotions,
    discountsByBranch,
    nonRevenueDisclaimer:
      'Recorded Purchase Amount and Recorded Discount Value are derived strictly from staff-entered coupon redemption records and do not represent verified accounting sales or revenue.',
  };
}
