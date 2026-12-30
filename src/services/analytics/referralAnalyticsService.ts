import { readLocalPromotionStore } from '@/src/services/promotion/promotionStorage';
import type {
  AnalyticsFilterState,
  FunnelStage,
  ReferralAnalyticsData,
  ReferralCampaignPerformanceRow,
} from '@/src/types/analytics';
import {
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

export async function fetchReferralAnalytics(params: {
  actorId: string;
  businessId: string;
  filters: AnalyticsFilterState;
  now?: Date;
}): Promise<ReferralAnalyticsData> {
  const dateRange = resolveManilaDateRange(
    params.filters.datePreset,
    params.filters.customStartDate,
    params.filters.customEndDate,
    params.now
  );
  const previousDateRange = getPreviousDateRange(dateRange);

  if (getAnalyticsDataMode() === 'supabase') {
    return callAnalyticsRpc<ReferralAnalyticsData>('get_business_referral_analytics', {
      p_business_id: params.businessId,
      p_start_utc: dateRange.startUtc,
      p_end_utc: dateRange.endUtc,
      p_prev_start_utc: previousDateRange.startUtc,
      p_prev_end_utc: previousDateRange.endUtc,
      p_granularity: params.filters.granularity,
    });
  }

  const scope = resolveLocalAnalyticsScope({
    actorId: params.actorId,
    businessId: params.businessId,
    requiredPermission: 'analytics.referrals',
    requestedBranchId: params.filters.branchId,
  });

  const promoStore = readLocalPromotionStore();
  const bizRefs = promoStore.referrals.filter((r) => r.business_id === scope.businessId);
  const bizCampaigns = promoStore.referral_campaigns.filter((c) => c.business_id === scope.businessId);

  // Cohort-consistent counts for referrals recorded during the selected period
  const refsCur = bizRefs.filter((r) => isInDateRange(r.created_at, dateRange));
  const refsPrev = bizRefs.filter((r) => isInDateRange(r.created_at, previousDateRange));

  const recordedCur = refsCur.length;
  const recordedPrev = refsPrev.length;
  const pendingCur = refsCur.filter((r) => r.status === 'PENDING').length;
  const qualifiedCur = refsCur.filter((r) => r.status === 'QUALIFIED' || r.status === 'REWARDED').length;
  const qualifiedPrev = refsPrev.filter((r) => r.status === 'QUALIFIED' || r.status === 'REWARDED').length;
  const rewardedCur = refsCur.filter((r) => r.status === 'REWARDED').length;
  const rewardedPrev = refsPrev.filter((r) => r.status === 'REWARDED').length;
  const expiredCur = refsCur.filter((r) => r.status === 'EXPIRED').length;
  const rejectedCur = refsCur.filter((r) => r.status === 'REJECTED').length;

  // Unique codes generated across referrals for this business (plus active referral codes tied to recorded referrals)
  const uniqueCodesGenerated = new Set(
    bizRefs.map((r) => r.referral_code)
  ).size;

  const effGranularity =
    params.filters.granularity === 'day' && dateRange.dayCount > 120 ? 'week' : params.filters.granularity;
  const buckets = createEmptySeriesBuckets(dateRange, effGranularity, {
    recorded: 0,
    qualified: 0,
    rewarded: 0,
  });

  for (const r of refsCur) {
    const p = buckets.get(getBucketKey(r.created_at, effGranularity).key);
    if (p) {
      p.recorded = Number(p.recorded || 0) + 1;
      if (r.status === 'QUALIFIED' || r.status === 'REWARDED') {
        p.qualified = Number(p.qualified || 0) + 1;
      }
      if (r.status === 'REWARDED') {
        p.rewarded = Number(p.rewarded || 0) + 1;
      }
    }
  }

  const rawStages = [
    {
      stageKey: 'recorded',
      label: 'Referrals Recorded',
      count: recordedCur,
      tooltip: 'Customer referrals linked to this business recorded in the selected period.',
    },
    {
      stageKey: 'qualified',
      label: 'Qualified',
      count: qualifiedCur,
      tooltip: 'Referrals from the same cohort that fulfilled their qualification rule.',
    },
    {
      stageKey: 'rewarded',
      label: 'Rewarded',
      count: rewardedCur,
      tooltip: 'Qualified referrals whose referral reward has been issued.',
    },
  ];

  const funnel: FunnelStage[] = rawStages.map((s, idx) => {
    const prevCount = idx === 0 ? s.count : rawStages[idx - 1].count;
    const dropOff = idx === 0 ? 0 : Math.max(0, prevCount - s.count);
    return {
      stageKey: s.stageKey,
      label: s.label,
      count: s.count,
      unitLabel: 'referrals',
      conversionFromPreviousPct: idx === 0 ? null : pct(s.count, prevCount),
      conversionFromStartPct: pct(s.count, recordedCur),
      dropOffCount: dropOff,
      dropOffPct: idx === 0 ? null : pct(dropOff, prevCount),
      tooltip: s.tooltip,
    };
  });

  const campaigns: ReferralCampaignPerformanceRow[] = bizCampaigns.map((c) => {
    const cRefs = refsCur.filter((r) => r.campaign_id === c.id);
    const rec = cRefs.length;
    const qual = cRefs.filter((r) => r.status === 'QUALIFIED' || r.status === 'REWARDED').length;
    const rew = cRefs.filter((r) => r.status === 'REWARDED').length;
    return {
      campaignId: c.id,
      campaignName: c.name,
      isActive: c.is_active,
      recordedCount: rec,
      pendingCount: cRefs.filter((r) => r.status === 'PENDING').length,
      qualifiedCount: qual,
      rewardedCount: rew,
      expiredCount: cRefs.filter((r) => r.status === 'EXPIRED').length,
      rejectedCount: cRefs.filter((r) => r.status === 'REJECTED').length,
      qualificationRatePct: pct(qual, rec),
      rewardRatePct: pct(rew, qual),
    };
  });

  return {
    meta: buildAnalyticsMeta({
      scope,
      filters: params.filters,
      dateRange,
      previousDateRange,
      methodologyNotes: [
        'Qualification Rate = (Qualified + Rewarded) / Recorded referrals from the same period cohort.',
        'Reward Rate = Rewarded / (Qualified + Rewarded) referrals from the same period cohort.',
        'Share link click counts are not tracked by SulitNgani and are never fabricated.',
      ],
    }),
    kpis: {
      uniqueCodesGenerated,
      referralsRecorded: computeComparison(recordedCur, recordedPrev, true),
      pendingReferrals: pendingCur,
      qualifiedReferrals: computeComparison(qualifiedCur, qualifiedPrev, true),
      rewardedReferrals: computeComparison(rewardedCur, rewardedPrev, true),
      expiredReferrals: expiredCur,
      rejectedReferrals: rejectedCur,
      qualificationRatePct: pct(qualifiedCur, recordedCur),
      rewardRatePct: pct(rewardedCur, qualifiedCur),
    },
    activityTrend: Array.from(buckets.values()),
    funnel,
    campaigns,
    trackingLimitationNote:
      'Referral link click counts are not collected in Phase 8/9. Metrics reflect verified recorded, qualified, rewarded, expired, and rejected referrals only.',
  };
}
