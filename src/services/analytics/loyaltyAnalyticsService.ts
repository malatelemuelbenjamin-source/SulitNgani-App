import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { readLocalCustomerWallet } from '@/src/services/customer/customerStorage';
import { readLocalStampStore } from '@/src/services/stamp/stampStorage';
import { readLocalRewardStore } from '@/src/services/reward/rewardStorage';
import type {
  AnalyticsFilterState,
  CampaignPerformanceRow,
  FunnelStage,
  LoyaltyPerformanceData,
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
  isInDateRange,
  resolveLocalAnalyticsScope,
  resolveManilaDateRange,
} from '@/src/services/analytics/analyticsService';

function pct(num: number, den: number): number | null {
  if (den <= 0) return null;
  return Number(((num / den) * 100).toFixed(1));
}

export async function fetchLoyaltyPerformance(params: {
  actorId: string;
  businessId: string;
  filters: AnalyticsFilterState;
  now?: Date;
}): Promise<LoyaltyPerformanceData> {
  const dateRange = resolveManilaDateRange(
    params.filters.datePreset,
    params.filters.customStartDate,
    params.filters.customEndDate,
    params.now
  );
  const previousDateRange = getPreviousDateRange(dateRange);

  if (getAnalyticsDataMode() === 'supabase') {
    return callAnalyticsRpc<LoyaltyPerformanceData>('get_business_loyalty_analytics', {
      p_business_id: params.businessId,
      p_branch_id: params.filters.branchId === 'all' ? null : params.filters.branchId,
      p_start_utc: dateRange.startUtc,
      p_end_utc: dateRange.endUtc,
      p_prev_start_utc: previousDateRange.startUtc,
      p_prev_end_utc: previousDateRange.endUtc,
      p_campaign_id: params.filters.campaignId === 'all' ? null : params.filters.campaignId,
      p_reward_type: params.filters.rewardType === 'all' ? null : params.filters.rewardType,
      p_granularity: params.filters.granularity,
    });
  }

  const scope = resolveLocalAnalyticsScope({
    actorId: params.actorId,
    businessId: params.businessId,
    requiredPermission: 'analytics.loyalty',
    requestedBranchId: params.filters.branchId,
  });

  const loyaltyStore = readLoyaltyLocalStore();
  const wallet = readLocalCustomerWallet();
  const stampStore = readLocalStampStore();
  const rewardStore = readLocalRewardStore();
  const branchFilter = (bId: string | null | undefined) => branchMatches(bId, scope);

  const bizCampaigns = loyaltyStore.campaigns.filter((c) => {
    if (c.business_id !== scope.businessId) return false;
    if (params.filters.campaignId !== 'all' && c.id !== params.filters.campaignId) return false;
    if (params.filters.rewardType !== 'all' && c.reward_config.reward_type !== params.filters.rewardType) return false;
    return true;
  });
  const allowedCampaignIds = new Set(bizCampaigns.map((c) => c.id));

  const publishedCampaigns = bizCampaigns.filter((c) => c.status === 'published').length;
  const bizWallet = wallet.filter(
    (w) =>
      w.business_id === scope.businessId &&
      w.enrollment_status === 'enrolled' &&
      (params.filters.campaignId === 'all' || w.campaign_id === params.filters.campaignId) &&
      (params.filters.rewardType === 'all' || allowedCampaignIds.has(w.campaign_id))
  );

  // Stamp aggregations (current & previous)
  let stampsIssuedCur = 0;
  let stampsReversedCur = 0;
  let stampsIssuedPrev = 0;
  let stampsReversedPrev = 0;

  for (const t of stampStore.transactions) {
    if (t.business_id !== scope.businessId) continue;
    if (!branchFilter(t.branch_id)) continue;
    if (params.filters.campaignId !== 'all' && t.campaign_id !== params.filters.campaignId) continue;
    if (params.filters.rewardType !== 'all' && !allowedCampaignIds.has(t.campaign_id)) continue;
    const qty = Math.abs(t.stamp_delta || 1);
    if (isInDateRange(t.created_at, dateRange)) {
      if (t.transaction_type === 'STAMP_ISSUED') stampsIssuedCur += qty;
      else if (t.transaction_type === 'STAMP_REVERSED') stampsReversedCur += qty;
    } else if (isInDateRange(t.created_at, previousDateRange)) {
      if (t.transaction_type === 'STAMP_ISSUED') stampsIssuedPrev += qty;
      else if (t.transaction_type === 'STAMP_REVERSED') stampsReversedPrev += qty;
    }
  }

  // Rewards aggregations
  let completedCur = 0;
  let completedPrev = 0;
  let repeatCyclesCompleted = 0;
  let rewardsAvailable = 0;
  for (const rw of rewardStore.rewards) {
    if (rw.business_id !== scope.businessId || rw.status === 'CANCELLED') continue;
    if (params.filters.campaignId !== 'all' && rw.campaign_id !== params.filters.campaignId) continue;
    if (params.filters.rewardType !== 'all' && rw.reward_type !== params.filters.rewardType) continue;
    if (rw.status === 'AVAILABLE' || rw.status === 'CLAIM_IN_PROGRESS') rewardsAvailable += 1;
    if (isInDateRange(rw.unlocked_at, dateRange)) {
      completedCur += 1;
      if (rw.cycle_number > 1) repeatCyclesCompleted += 1;
    } else if (isInDateRange(rw.unlocked_at, previousDateRange)) {
      completedPrev += 1;
    }
  }

  let redemptionsGrossCur = 0;
  let redemptionsRevCur = 0;
  let redemptionsGrossPrev = 0;
  let redemptionsRevPrev = 0;

  for (const r of rewardStore.redemptions) {
    if (r.business_id !== scope.businessId) continue;
    if (!branchFilter(r.branch_id)) continue;
    if (params.filters.campaignId !== 'all' && r.campaign_id !== params.filters.campaignId) continue;
    if (params.filters.rewardType !== 'all' && r.reward_snapshot.reward_type !== params.filters.rewardType) continue;
    if (isInDateRange(r.created_at, dateRange)) {
      if (r.transaction_type === 'REWARD_REDEEMED') redemptionsGrossCur += 1;
      else if (r.transaction_type === 'REWARD_REVERSED') redemptionsRevCur += 1;
    } else if (isInDateRange(r.created_at, previousDateRange)) {
      if (r.transaction_type === 'REWARD_REDEEMED') redemptionsGrossPrev += 1;
      else if (r.transaction_type === 'REWARD_REVERSED') redemptionsRevPrev += 1;
    }
  }

  // Activity Trend
  const effGranularity =
    params.filters.granularity === 'day' && dateRange.dayCount > 120 ? 'week' : params.filters.granularity;
  const buckets = createEmptySeriesBuckets(dateRange, effGranularity, {
    stampsIssued: 0,
    stampsReversed: 0,
    stampsNet: 0,
    cardsCompleted: 0,
    rewardsRedeemed: 0,
  });

  for (const t of stampStore.transactions) {
    if (t.business_id !== scope.businessId || !isInDateRange(t.created_at, dateRange)) continue;
    if (!branchFilter(t.branch_id)) continue;
    if (params.filters.campaignId !== 'all' && t.campaign_id !== params.filters.campaignId) continue;
    if (params.filters.rewardType !== 'all' && !allowedCampaignIds.has(t.campaign_id)) continue;
    const p = buckets.get(getBucketKey(t.created_at, effGranularity).key);
    if (!p) continue;
    const qty = Math.abs(t.stamp_delta || 1);
    if (t.transaction_type === 'STAMP_ISSUED') {
      p.stampsIssued = Number(p.stampsIssued || 0) + qty;
      p.stampsNet = Number(p.stampsNet || 0) + qty;
    } else {
      p.stampsReversed = Number(p.stampsReversed || 0) + qty;
      p.stampsNet = Number(p.stampsNet || 0) - qty;
    }
  }

  for (const rw of rewardStore.rewards) {
    if (rw.business_id !== scope.businessId || rw.status === 'CANCELLED') continue;
    if (!isInDateRange(rw.unlocked_at, dateRange)) continue;
    if (params.filters.campaignId !== 'all' && rw.campaign_id !== params.filters.campaignId) continue;
    if (params.filters.rewardType !== 'all' && rw.reward_type !== params.filters.rewardType) continue;
    const p = buckets.get(getBucketKey(rw.unlocked_at as string, effGranularity).key);
    if (p) p.cardsCompleted = Number(p.cardsCompleted || 0) + 1;
  }

  for (const r of rewardStore.redemptions) {
    if (r.business_id !== scope.businessId || !isInDateRange(r.created_at, dateRange)) continue;
    if (!branchFilter(r.branch_id)) continue;
    if (params.filters.campaignId !== 'all' && r.campaign_id !== params.filters.campaignId) continue;
    if (params.filters.rewardType !== 'all' && r.reward_snapshot.reward_type !== params.filters.rewardType) continue;
    const p = buckets.get(getBucketKey(r.created_at, effGranularity).key);
    if (p) {
      p.rewardsRedeemed =
        Number(p.rewardsRedeemed || 0) + (r.transaction_type === 'REWARD_REDEEMED' ? 1 : -1);
    }
  }

  // Per-campaign comparison rows
  const campaigns: CampaignPerformanceRow[] = bizCampaigns.map((c) => {
    const activeEnrollments = bizWallet.filter((w) => w.campaign_id === c.id).length;
    let issued = 0;
    let reversed = 0;
    for (const t of stampStore.transactions) {
      if (t.business_id !== scope.businessId || t.campaign_id !== c.id) continue;
      if (!isInDateRange(t.created_at, dateRange)) continue;
      if (!branchFilter(t.branch_id)) continue;
      const qty = Math.abs(t.stamp_delta || 1);
      if (t.transaction_type === 'STAMP_ISSUED') issued += qty;
      else if (t.transaction_type === 'STAMP_REVERSED') reversed += qty;
    }
    const unlocked = rewardStore.rewards.filter(
      (rw) =>
        rw.business_id === scope.businessId &&
        rw.campaign_id === c.id &&
        rw.status !== 'CANCELLED' &&
        isInDateRange(rw.unlocked_at, dateRange)
    ).length;
    let rGross = 0;
    let rRev = 0;
    for (const r of rewardStore.redemptions) {
      if (r.business_id !== scope.businessId || r.campaign_id !== c.id) continue;
      if (!isInDateRange(r.created_at, dateRange)) continue;
      if (!branchFilter(r.branch_id)) continue;
      if (r.transaction_type === 'REWARD_REDEEMED') rGross += 1;
      else if (r.transaction_type === 'REWARD_REVERSED') rRev += 1;
    }
    const rNet = rGross - rRev;
    return {
      campaignId: c.id,
      campaignName: c.name,
      status: c.status,
      requiredStamps: c.required_stamps,
      rewardType: c.reward_config.reward_type,
      activeEnrollments,
      stampsIssuedGross: issued,
      stampsReversed: reversed,
      stampsNet: issued - reversed,
      completedCards: unlocked,
      rewardsUnlocked: unlocked,
      rewardsRedeemedNet: rNet,
      rewardsReversed: rRev,
      completionRatePct: pct(unlocked, activeEnrollments),
      redemptionRatePct: pct(rNet, unlocked),
    };
  });

  // 5-Stage Loyalty Conversion Funnel (Consistent Card-Cycle Cohort: all enrolled cards for selected campaign/reward type)
  const netStampsByWalletCard = new Map<string, number>();
  for (const t of stampStore.transactions) {
    if (t.business_id !== scope.businessId) continue;
    if (!branchFilter(t.branch_id)) continue;
    const qty = Math.abs(t.stamp_delta || 1);
    const prevVal = netStampsByWalletCard.get(t.wallet_card_id) || 0;
    netStampsByWalletCard.set(
      t.wallet_card_id,
      prevVal + (t.transaction_type === 'STAMP_ISSUED' ? qty : -qty)
    );
  }

  const requiredByCampaign = new Map<string, number>();
  bizCampaigns.forEach((c) => requiredByCampaign.set(c.id, Math.max(1, c.required_stamps)));

  const redeemedWalletCardIds = new Set(
    rewardStore.rewards
      .filter((rw) => rw.business_id === scope.businessId && rw.status === 'REDEEMED')
      .map((rw) => rw.wallet_card_id)
  );
  const unlockedWalletCardIds = new Set(
    rewardStore.rewards
      .filter((rw) => rw.business_id === scope.businessId && rw.status !== 'CANCELLED' && rw.unlocked_at)
      .map((rw) => rw.wallet_card_id)
  );

  // Use enrolled wallet cards whose enrollment occurred up to the end of the selected period for consistent cohort progression
  const cohortCards = bizWallet.filter((w) => w.enrolled_at < dateRange.endUtc);
  const stageEnrolled = cohortCards.length;
  let stageFirstStamp = 0;
  let stageHalfway = 0;
  let stageCompleted = 0;
  let stageRedeemed = 0;

  for (const w of cohortCards) {
    const net = netStampsByWalletCard.get(w.id) || 0;
    const req = requiredByCampaign.get(w.campaign_id) || 10;
    const isCompleted = unlockedWalletCardIds.has(w.id) || net >= req;
    const isRedeemed = redeemedWalletCardIds.has(w.id);
    if (net >= 1 || isCompleted || isRedeemed) stageFirstStamp += 1;
    if (net >= Math.ceil(req / 2) || isCompleted || isRedeemed) stageHalfway += 1;
    if (isCompleted || isRedeemed) stageCompleted += 1;
    if (isRedeemed) stageRedeemed += 1;
  }

  const rawStages = [
    {
      stageKey: 'enrolled',
      label: 'Enrolled',
      count: stageEnrolled,
      tooltip: 'Active wallet cards enrolled through the end of the selected period.',
    },
    {
      stageKey: 'first_stamp',
      label: 'First Stamp',
      count: stageFirstStamp,
      tooltip: 'Cards in cohort that earned at least 1 net-valid stamp.',
    },
    {
      stageKey: 'halfway',
      label: 'Halfway',
      count: stageHalfway,
      tooltip: 'Cards reaching at least 50% (rounded up) of their required stamps.',
    },
    {
      stageKey: 'completed',
      label: 'Completed',
      count: stageCompleted,
      tooltip: 'Cards that reached required stamps and unlocked a reward.',
    },
    {
      stageKey: 'redeemed',
      label: 'Reward Redeemed',
      count: stageRedeemed,
      tooltip: 'Completed cards whose unlocked reward has been validly redeemed.',
    },
  ];

  const funnel: FunnelStage[] = rawStages.map((s, idx) => {
    const prevCount = idx === 0 ? s.count : rawStages[idx - 1].count;
    const dropOffCount = idx === 0 ? 0 : Math.max(0, prevCount - s.count);
    return {
      stageKey: s.stageKey,
      label: s.label,
      count: s.count,
      unitLabel: 'wallet cards',
      conversionFromPreviousPct: idx === 0 ? null : pct(s.count, prevCount),
      conversionFromStartPct: pct(s.count, stageEnrolled),
      dropOffCount,
      dropOffPct: idx === 0 ? null : pct(dropOffCount, prevCount),
      tooltip: s.tooltip,
    };
  });

  return {
    meta: buildAnalyticsMeta({
      scope,
      filters: params.filters,
      dateRange,
      previousDateRange,
      methodologyNotes: [
        'Net stamps equal gross STAMP_ISSUED minus STAMP_REVERSED from the immutable stamp ledger.',
        'Net rewards redeemed equal REWARD_REDEEMED minus REWARD_REVERSED from the immutable redemption ledger.',
        'Conversion funnel tracks wallet card cycles consistently from enrollment through reward redemption.',
      ],
    }),
    kpis: {
      publishedCampaigns,
      activeEnrollments: bizWallet.length,
      stampsIssuedGross: computeComparison(stampsIssuedCur, stampsIssuedPrev, true),
      stampsReversed: stampsReversedCur,
      stampsNet: computeComparison(
        stampsIssuedCur - stampsReversedCur,
        stampsIssuedPrev - stampsReversedPrev,
        true
      ),
      completedCards: computeComparison(completedCur, completedPrev, true),
      rewardsAvailable,
      rewardsRedeemedGross: redemptionsGrossCur,
      rewardsReversed: redemptionsRevCur,
      rewardsRedeemedNet: computeComparison(
        redemptionsGrossCur - redemptionsRevCur,
        redemptionsGrossPrev - redemptionsRevPrev,
        true
      ),
      repeatCyclesCompleted,
    },
    activityTrend: Array.from(buckets.values()),
    campaigns,
    funnel,
    funnelCohortNote:
      'Funnel cohort measures enrolled wallet card cycles created on or before the end date of the selected range, counting net-valid stamps (reversals deducted).',
  };
}
