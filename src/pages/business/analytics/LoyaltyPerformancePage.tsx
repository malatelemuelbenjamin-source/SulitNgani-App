import { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Gift, Layers, Repeat } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { ErrorState } from '@/src/components/ui/Feedback';
import { AnalyticsPermissionGuard } from '@/src/components/analytics/AnalyticsPermissionGuard';
import { AnalyticsPageHeader } from '@/src/components/analytics/AnalyticsPageHeader';
import { AnalyticsFilterBar } from '@/src/components/analytics/AnalyticsFilterBar';
import { AnalyticsKpiCard } from '@/src/components/analytics/AnalyticsKpiCard';
import { AnalyticsLineChart } from '@/src/components/analytics/AnalyticsCharts';
import { AnalyticsFunnel } from '@/src/components/analytics/AnalyticsFunnel';
import { AnalyticsDataTable } from '@/src/components/analytics/AnalyticsDataTable';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { formatNumber, formatPct } from '@/src/services/analytics/analyticsService';
import { fetchLoyaltyPerformance } from '@/src/services/analytics/loyaltyAnalyticsService';
import {
  DEFAULT_ANALYTICS_FILTERS,
  type AnalyticsFilterState,
  type LoyaltyPerformanceData,
} from '@/src/types/analytics';

export function LoyaltyPerformancePage() {
  const { user, business } = useAuth();
  const { authorizedBranches } = useBranchContext();
  const db = useLocalDb();

  const [filters, setFilters] = useState<AnalyticsFilterState>({ ...DEFAULT_ANALYTICS_FILTERS });
  const [data, setData] = useState<LoyaltyPerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Loyalty Performance | SulitNgani Analytics',
    description: 'Track stamp velocity, card completion rates, reward redemptions, and conversion funnel.',
    noIndex: true,
  });

  const campaigns = useMemo(
    () => (business ? readLoyaltyLocalStore().campaigns.filter((c) => c.business_id === business.id) : []),
    [business, db]
  );

  useEffect(() => {
    if (!user?.id || !business?.id) return;
    let cancelled = false;
    setLoading(true);
    setErr(null);
    void fetchLoyaltyPerformance({ actorId: user.id, businessId: business.id, filters })
      .then((res) => !cancelled && setData(res))
      .catch((e) => !cancelled && setErr(e instanceof Error ? e.message : 'Unable to load loyalty analytics.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [user?.id, business?.id, filters, db]);

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Analytics', to: '/business/analytics/overview' },
        { label: 'Loyalty' },
      ]}
    >
      <AnalyticsPermissionGuard requiredPermissions={['analytics.loyalty']}>
        <div className="space-y-6">
          <AnalyticsPageHeader
            title="Loyalty & Reward Performance"
            description="Immutable stamp and reward ledger metrics, campaign comparisons, and your 5-stage wallet card conversion funnel."
            generatedAt={data?.meta.generatedAt}
          />

          <AnalyticsFilterBar
            filters={filters}
            onChange={setFilters}
            branches={authorizedBranches}
            campaigns={campaigns}
            showBranch
            showCampaign
            showRewardType
            showGranularity
          />

          {err && <ErrorState description={err} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <AnalyticsKpiCard
              title="Published Campaigns"
              value={formatNumber(data?.kpis.publishedCampaigns)}
              subtitle={`${formatNumber(data?.kpis.activeEnrollments)} active enrollments`}
              icon={<Layers className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Net Stamps Issued"
              value={formatNumber(data?.kpis.stampsNet.current)}
              comparison={data?.kpis.stampsNet}
              previousFormatted={formatNumber(data?.kpis.stampsNet.previous)}
              subtitle={`${formatNumber(data?.kpis.stampsIssuedGross.current)} gross · ${formatNumber(data?.kpis.stampsReversed)} reversed`}
              icon={<CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Completed Cards"
              value={formatNumber(data?.kpis.completedCards.current)}
              comparison={data?.kpis.completedCards}
              previousFormatted={formatNumber(data?.kpis.completedCards.previous)}
              icon={<Award className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Rewards Redeemed (Net)"
              value={formatNumber(data?.kpis.rewardsRedeemedNet.current)}
              comparison={data?.kpis.rewardsRedeemedNet}
              previousFormatted={formatNumber(data?.kpis.rewardsRedeemedNet.previous)}
              subtitle={`${formatNumber(data?.kpis.rewardsAvailable)} available · ${formatNumber(data?.kpis.rewardsReversed)} reversed`}
              icon={<Gift className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Repeat Cycles"
              value={formatNumber(data?.kpis.repeatCyclesCompleted)}
              subtitle="Cycle 2+ completions in period"
              icon={<Repeat className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <AnalyticsLineChart
              title="Stamp Issuance & Reversal Trend"
              description="Compare gross stamps issued, reversals, and net stamps"
              data={data?.activityTrend || []}
              series={[
                { dataKey: 'stampsNet', label: 'Net Stamps', color: '#087F5B' },
                { dataKey: 'stampsIssued', label: 'Gross Issued', color: '#34D399', dashed: true },
                { dataKey: 'stampsReversed', label: 'Reversed', color: '#DC2626' },
              ]}
            />
            <AnalyticsLineChart
              title="Card Completion & Reward Redemption Trend"
              description="Cards unlocked vs net rewards redeemed over time"
              data={data?.activityTrend || []}
              series={[
                { dataKey: 'cardsCompleted', label: 'Completed Cards', color: '#064E3B' },
                { dataKey: 'rewardsRedeemed', label: 'Rewards Redeemed (Net)', color: '#F5B942' },
              ]}
            />
          </div>

          <AnalyticsFunnel
            title="5-Stage Loyalty Conversion Funnel"
            description="Progression of enrolled wallet cards through first stamp, halfway mark, completion, and reward redemption"
            stages={data?.funnel || []}
            cohortNote={data?.funnelCohortNote}
          />

          <AnalyticsDataTable
            title="Campaign Comparison"
            description="Performance across loyalty card campaigns for the selected filters"
            columns={[
              'Campaign',
              'Status',
              'Target',
              'Enrollments',
              'Gross Stamps',
              'Reversed',
              'Net Stamps',
              'Completed',
              'Redeemed (Net)',
              'Completion %',
              'Redemption %',
            ]}
            rows={(data?.campaigns || []).map((c) => [
              c.campaignName,
              c.status,
              c.requiredStamps,
              c.activeEnrollments,
              c.stampsIssuedGross,
              c.stampsReversed,
              c.stampsNet,
              c.completedCards,
              c.rewardsRedeemedNet,
              formatPct(c.completionRatePct),
              formatPct(c.redemptionRatePct),
            ])}
            emptyMessage="No loyalty campaigns match the selected filters."
          />
        </div>
      </AnalyticsPermissionGuard>
    </BusinessDashboardLayout>
  );
}
