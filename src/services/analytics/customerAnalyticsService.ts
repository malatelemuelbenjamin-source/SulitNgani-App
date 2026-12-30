import { readLocalDb } from '@/src/services/localDb';
import { readLocalCustomerWallet } from '@/src/services/customer/customerStorage';
import { readLocalStampStore } from '@/src/services/stamp/stampStorage';
import { readLocalRewardStore } from '@/src/services/reward/rewardStorage';
import { readLocalPromotionStore } from '@/src/services/promotion/promotionStorage';
import type {
  AnalyticsDateRange,
  AnalyticsFilterState,
  CohortRetentionCell,
  CustomerActivitySummaryRow,
  CustomerCohortRow,
  CustomerInsightsData,
} from '@/src/types/analytics';
import {
  branchMatches,
  buildAnalyticsMeta,
  callAnalyticsRpc,
  computeComparison,
  createEmptySeriesBuckets,
  getAnalyticsDataMode,
  getBucketKey,
  getPreviousDateRange,
  isBeforeDateRange,
  isInDateRange,
  pad2,
  resolveLocalAnalyticsScope,
  resolveManilaDateRange,
  toManilaMonthString,
} from '@/src/services/analytics/analyticsService';

const QUALIFYING_EVENT_DEFINITIONS = [
  'Digital loyalty card enrollment (valid non-archived enrollment)',
  'Net-valid digital stamp issuance (excluding reversed stamps)',
  'Net-valid reward redemption (excluding reversed redemptions)',
  'Digital coupon claim (excluding cancelled coupons)',
  'Net-valid digital coupon redemption (excluding reversed redemptions)',
];

function addMonths(ym: string, offset: number): string {
  const [y, m] = ym.split('-').map(Number);
  const total = y * 12 + (m - 1) + offset;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${pad2(nm)}`;
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    month: 'short',
    year: 'numeric',
  }).format(new Date(Date.UTC(y, m - 1, 15)));
}

export async function fetchCustomerInsights(params: {
  actorId: string;
  businessId: string;
  filters: AnalyticsFilterState;
  now?: Date;
}): Promise<CustomerInsightsData> {
  const dateRange = resolveManilaDateRange(
    params.filters.datePreset,
    params.filters.customStartDate,
    params.filters.customEndDate,
    params.now
  );
  const previousDateRange = getPreviousDateRange(dateRange);

  if (getAnalyticsDataMode() === 'supabase') {
    return callAnalyticsRpc<CustomerInsightsData>('get_business_customer_analytics', {
      p_business_id: params.businessId,
      p_branch_id: params.filters.branchId === 'all' ? null : params.filters.branchId,
      p_start_utc: dateRange.startUtc,
      p_end_utc: dateRange.endUtc,
      p_prev_start_utc: previousDateRange.startUtc,
      p_prev_end_utc: previousDateRange.endUtc,
      p_campaign_id: params.filters.campaignId === 'all' ? null : params.filters.campaignId,
      p_granularity: params.filters.granularity,
    });
  }

  const scope = resolveLocalAnalyticsScope({
    actorId: params.actorId,
    businessId: params.businessId,
    requiredPermission: 'analytics.customers',
    requestedBranchId: params.filters.branchId,
  });

  const db = readLocalDb();
  const wallet = readLocalCustomerWallet();
  const stampStore = readLocalStampStore();
  const rewardStore = readLocalRewardStore();
  const promoStore = readLocalPromotionStore();
  const branchFilter = (bId: string | null | undefined) => branchMatches(bId, scope);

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

  interface EventRec {
    customerId: string;
    displayName: string;
    timestamp: string;
    kind: 'enroll' | 'stamp' | 'reward' | 'coupon_claim' | 'coupon_redeem';
  }
  const events: EventRec[] = [];

  const profileNameMap = new Map<string, string>();
  db.profiles.forEach((p) => profileNameMap.set(p.id, p.full_name));

  for (const w of wallet) {
    if (w.business_id !== scope.businessId) continue;
    if (w.enrollment_status === 'archived') continue;
    if (params.filters.campaignId !== 'all' && w.campaign_id !== params.filters.campaignId) continue;
    events.push({
      customerId: w.customer_id,
      displayName: profileNameMap.get(w.customer_id) || 'Customer',
      timestamp: w.enrolled_at,
      kind: 'enroll',
    });
  }

  for (const t of stampStore.transactions) {
    if (t.business_id !== scope.businessId) continue;
    if (t.transaction_type !== 'STAMP_ISSUED' || reversedStampIds.has(t.id)) continue;
    if (!branchFilter(t.branch_id)) continue;
    if (params.filters.campaignId !== 'all' && t.campaign_id !== params.filters.campaignId) continue;
    events.push({
      customerId: t.customer_id,
      displayName: t.customer_display_name || profileNameMap.get(t.customer_id) || 'Customer',
      timestamp: t.created_at,
      kind: 'stamp',
    });
  }

  for (const r of rewardStore.redemptions) {
    if (r.business_id !== scope.businessId) continue;
    if (r.transaction_type !== 'REWARD_REDEEMED' || reversedRewardIds.has(r.id)) continue;
    if (!branchFilter(r.branch_id)) continue;
    if (params.filters.campaignId !== 'all' && r.campaign_id !== params.filters.campaignId) continue;
    events.push({
      customerId: r.customer_id,
      displayName: r.customer_display_name || profileNameMap.get(r.customer_id) || 'Customer',
      timestamp: r.created_at,
      kind: 'reward',
    });
  }

  for (const c of promoStore.coupons) {
    if (c.business_id !== scope.businessId) continue;
    if (c.status === 'CANCELLED') continue;
    if (params.filters.promotionId !== 'all' && c.promotion_id !== params.filters.promotionId) continue;
    events.push({
      customerId: c.customer_id,
      displayName: profileNameMap.get(c.customer_id) || 'Customer',
      timestamp: c.claimed_at,
      kind: 'coupon_claim',
    });
  }

  for (const cr of promoStore.redemptions) {
    if (cr.business_id !== scope.businessId) continue;
    if (cr.transaction_type !== 'COUPON_REDEEMED' || reversedCouponIds.has(cr.id)) continue;
    if (!branchFilter(cr.branch_id)) continue;
    if (params.filters.promotionId !== 'all' && cr.promotion_id !== params.filters.promotionId) continue;
    events.push({
      customerId: cr.customer_id,
      displayName: cr.customer_display_name || profileNameMap.get(cr.customer_id) || 'Customer',
      timestamp: cr.created_at,
      kind: 'coupon_redeem',
    });
  }

  // First-ever and last-ever qualifying event per customer
  const firstSeen = new Map<string, string>();
  const lastSeen = new Map<string, string>();
  const nameMap = new Map<string, string>();
  const allTimeCustomers = new Set<string>();

  for (const ev of events) {
    allTimeCustomers.add(ev.customerId);
    if (!nameMap.has(ev.customerId)) nameMap.set(ev.customerId, ev.displayName);
    const prevFirst = firstSeen.get(ev.customerId);
    if (!prevFirst || new Date(ev.timestamp).getTime() < new Date(prevFirst).getTime()) {
      firstSeen.set(ev.customerId, ev.timestamp);
    }
    const prevLast = lastSeen.get(ev.customerId);
    if (!prevLast || new Date(ev.timestamp).getTime() > new Date(prevLast).getTime()) {
      lastSeen.set(ev.customerId, ev.timestamp);
    }
  }

  const computeCustomerSlice = (range: AnalyticsDateRange) => {
    const active = new Set<string>();
    const newlyAcquired = new Set<string>();
    const returning = new Set<string>();
    let qualifyingEvents = 0;

    for (const ev of events) {
      if (!isInDateRange(ev.timestamp, range)) continue;
      qualifyingEvents += 1;
      active.add(ev.customerId);
      const firstIso = firstSeen.get(ev.customerId);
      if (firstIso && isInDateRange(firstIso, range)) newlyAcquired.add(ev.customerId);
      else if (firstIso && isBeforeDateRange(firstIso, range)) returning.add(ev.customerId);
    }

    return {
      unique: active.size,
      newCount: newlyAcquired.size,
      returningCount: returning.size,
      active: active.size,
      qualifyingEvents,
      activeSet: active,
    };
  };

  const cur = computeCustomerSlice(dateRange);
  const prev = computeCustomerSlice(previousDateRange);

  const engagementRate =
    allTimeCustomers.size > 0
      ? Number(((cur.active / allTimeCustomers.size) * 100).toFixed(1))
      : 0;
  const avgEvents =
    cur.active > 0 ? Number((cur.qualifyingEvents / cur.active).toFixed(2)) : 0;

  // Card status customer counts
  const customersWithActiveCards = new Set(
    wallet
      .filter((w) => w.business_id === scope.businessId && w.enrollment_status === 'enrolled')
      .map((w) => w.customer_id)
  ).size;
  const customersWithCompletedCards = new Set(
    rewardStore.rewards
      .filter((r) => r.business_id === scope.businessId && r.status !== 'CANCELLED' && r.unlocked_at)
      .map((r) => r.customer_id)
  ).size;
  const customersWhoRedeemedRewards = new Set(
    rewardStore.redemptions
      .filter(
        (r) =>
          r.business_id === scope.businessId &&
          r.transaction_type === 'REWARD_REDEEMED' &&
          !reversedRewardIds.has(r.id) &&
          branchFilter(r.branch_id)
      )
      .map((r) => r.customer_id)
  ).size;

  // New vs Returning Trend
  const effGranularity =
    params.filters.granularity === 'day' && dateRange.dayCount > 120 ? 'week' : params.filters.granularity;
  const buckets = createEmptySeriesBuckets(dateRange, effGranularity, {
    newCustomers: 0,
    returningCustomers: 0,
  });
  const bucketSeenNew = new Map<string, Set<string>>();
  const bucketSeenRet = new Map<string, Set<string>>();

  for (const ev of events) {
    if (!isInDateRange(ev.timestamp, dateRange)) continue;
    const b = getBucketKey(ev.timestamp, effGranularity);
    const point = buckets.get(b.key);
    if (!point) continue;
    const firstIso = firstSeen.get(ev.customerId);
    const isNew = Boolean(firstIso && getBucketKey(firstIso, effGranularity).key === b.key);
    if (isNew) {
      let s = bucketSeenNew.get(b.key);
      if (!s) {
        s = new Set();
        bucketSeenNew.set(b.key, s);
      }
      if (!s.has(ev.customerId)) {
        s.add(ev.customerId);
        point.newCustomers = Number(point.newCustomers || 0) + 1;
      }
    } else {
      let s = bucketSeenRet.get(b.key);
      if (!s) {
        s = new Set();
        bucketSeenRet.set(b.key, s);
      }
      if (!s.has(ev.customerId)) {
        s.add(ev.customerId);
        point.returningCustomers = Number(point.returningCustomers || 0) + 1;
      }
    }
  }

  // Monthly Cohort Retention (Asia/Manila) — up to 6 recent cohorts, M0..M5
  const currentManilaMonth = toManilaMonthString(params.now ?? Date.now());
  const cohortMembers = new Map<string, Set<string>>();
  const customerActiveMonths = new Map<string, Set<string>>();

  for (const ev of events) {
    const ym = toManilaMonthString(ev.timestamp);
    let mSet = customerActiveMonths.get(ev.customerId);
    if (!mSet) {
      mSet = new Set();
      customerActiveMonths.set(ev.customerId, mSet);
    }
    mSet.add(ym);
  }
  for (const [custId, firstIso] of firstSeen.entries()) {
    const cohortYm = toManilaMonthString(firstIso);
    let cSet = cohortMembers.get(cohortYm);
    if (!cSet) {
      cSet = new Set();
      cohortMembers.set(cohortYm, cSet);
    }
    cSet.add(custId);
  }

  const sortedCohortMonths = Array.from(cohortMembers.keys()).sort().slice(-6);
  const cohorts: CustomerCohortRow[] = sortedCohortMonths.map((cohortMonth) => {
    const members = cohortMembers.get(cohortMonth) || new Set<string>();
    const cohortSize = members.size;
    const cells: CohortRetentionCell[] = [];
    for (let offset = 0; offset <= 5; offset += 1) {
      const targetMonth = addMonths(cohortMonth, offset);
      const isIncomplete = targetMonth > currentManilaMonth;
      if (isIncomplete) {
        cells.push({
          monthOffset: offset,
          periodLabel: `M${offset}`,
          activeCustomers: 0,
          retentionRate: null,
          isIncomplete: true,
        });
      } else {
        let activeCount = 0;
        for (const cid of members) {
          if (customerActiveMonths.get(cid)?.has(targetMonth)) activeCount += 1;
        }
        cells.push({
          monthOffset: offset,
          periodLabel: `M${offset}`,
          activeCustomers: activeCount,
          retentionRate:
            cohortSize > 0 ? Number(((activeCount / cohortSize) * 100).toFixed(1)) : null,
          isIncomplete: targetMonth === currentManilaMonth && offset > 0,
        });
      }
    }
    return {
      cohortMonth,
      cohortLabel: formatMonthLabel(cohortMonth),
      cohortSize,
      cells,
    };
  });

  // Top active customers in selected period
  const perCust = new Map<string, CustomerActivitySummaryRow>();
  for (const ev of events) {
    if (!isInDateRange(ev.timestamp, dateRange)) continue;
    const firstIso = firstSeen.get(ev.customerId) || ev.timestamp;
    const lastIso = lastSeen.get(ev.customerId) || ev.timestamp;
    let row = perCust.get(ev.customerId);
    if (!row) {
      row = {
        customerId: ev.customerId,
        customerDisplayName: nameMap.get(ev.customerId) || 'Customer',
        firstActivityAt: firstIso,
        lastActivityAt: lastIso,
        qualifyingEventsCount: 0,
        netStampsCount: 0,
        completedCardsCount: 0,
        rewardsRedeemedCount: 0,
        couponsRedeemedCount: 0,
        isNewInPeriod: isInDateRange(firstIso, dateRange),
        isReturningInPeriod: isBeforeDateRange(firstIso, dateRange),
      };
      perCust.set(ev.customerId, row);
    }
    row.qualifyingEventsCount += 1;
    if (ev.kind === 'stamp') row.netStampsCount += 1;
    if (ev.kind === 'reward') row.rewardsRedeemedCount += 1;
    if (ev.kind === 'coupon_redeem') row.couponsRedeemedCount += 1;
  }

  for (const rw of rewardStore.rewards) {
    if (rw.business_id !== scope.businessId || rw.status === 'CANCELLED') continue;
    if (!isInDateRange(rw.unlocked_at, dateRange)) continue;
    const row = perCust.get(rw.customer_id);
    if (row) row.completedCardsCount += 1;
  }

  const topCustomers = Array.from(perCust.values())
    .sort((a, b) => b.qualifyingEventsCount - a.qualifyingEventsCount)
    .slice(0, 25);

  return {
    meta: buildAnalyticsMeta({
      scope,
      filters: params.filters,
      dateRange,
      previousDateRange,
      methodologyNotes: [
        'Customer cohorts are grouped by first-ever qualifying activity month in Asia/Manila.',
        'Future observation months are marked incomplete rather than displayed as 0% churn.',
        'Current ongoing calendar month cells after M0 are flagged as incomplete.',
      ],
    }),
    kpis: {
      totalUniqueCustomersAllTime: allTimeCustomers.size,
      uniqueCustomersInPeriod: computeComparison(cur.unique, prev.unique, true),
      newCustomersInPeriod: computeComparison(cur.newCount, prev.newCount, true),
      returningCustomersInPeriod: computeComparison(cur.returningCount, prev.returningCount, true),
      activeCustomersInPeriod: computeComparison(cur.active, prev.active, true),
      engagementRate,
      avgQualifyingEventsPerActiveCustomer: avgEvents,
      customersWithActiveCards,
      customersWithCompletedCards,
      customersWhoRedeemedRewards,
    },
    newVsReturningTrend: Array.from(buckets.values()),
    cohorts,
    topCustomers,
    qualifyingEventDefinitions: QUALIFYING_EVENT_DEFINITIONS,
  };
}
