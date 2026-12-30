import { useEffect, useMemo, useState } from 'react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card } from '@/src/components/ui/Card';
import { Select } from '@/src/components/ui/FormControls';
import { ErrorState } from '@/src/components/ui/Feedback';
import { AnalyticsPermissionGuard } from '@/src/components/analytics/AnalyticsPermissionGuard';
import { AnalyticsPageHeader } from '@/src/components/analytics/AnalyticsPageHeader';
import { AnalyticsFilterBar } from '@/src/components/analytics/AnalyticsFilterBar';
import { AnalyticsBarChart } from '@/src/components/analytics/AnalyticsCharts';
import { AnalyticsDataTable } from '@/src/components/analytics/AnalyticsDataTable';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { formatPeso } from '@/src/services/analytics/analyticsService';
import { fetchBranchAnalytics } from '@/src/services/analytics/branchAnalyticsService';
import {
  DEFAULT_ANALYTICS_FILTERS,
  type AnalyticsFilterState,
  type BranchAnalyticsData,
  type BranchRankingMetric,
} from '@/src/types/analytics';

const RANKING_OPTIONS: Array<{ value: BranchRankingMetric; label: string }> = [
  { value: 'netStamps', label: 'Net Stamps Issued' },
  { value: 'rewardsRedeemedNet', label: 'Rewards Redeemed (Net)' },
  { value: 'couponsRedeemedNet', label: 'Coupons Redeemed (Net)' },
  { value: 'netDiscountPhp', label: 'Net Recorded Discount (PHP)' },
  { value: 'uniqueCustomers', label: 'Unique Customers per Branch' },
];

export function BranchComparisonPage() {
  const { user, business } = useAuth();
  const { authorizedBranches } = useBranchContext();
  const db = useLocalDb();

  const [filters, setFilters] = useState<AnalyticsFilterState>({ ...DEFAULT_ANALYTICS_FILTERS });
  const [rankingMetric, setRankingMetric] = useState<BranchRankingMetric>('netStamps');
  const [data, setData] = useState<BranchAnalyticsData | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Branch Comparison | SulitNgani Analytics',
    description: 'Compare performance across authorized branches and municipalities.',
    noIndex: true,
  });

  useEffect(() => {
    if (!user?.id || !business?.id) return;
    let cancelled = false;
    setErr(null);
    void fetchBranchAnalytics({ actorId: user.id, businessId: business.id, filters })
      .then((res) => !cancelled && setData(res))
      .catch((e) => !cancelled && setErr(e instanceof Error ? e.message : 'Unable to load branch analytics.'));
    return () => {
      cancelled = true;
    };
  }, [user?.id, business?.id, filters, db]);

  const rankedBranches = useMemo(() => {
    const list = [...(data?.branches || [])];
    return list.sort((a, b) => Number(b[rankingMetric]) - Number(a[rankingMetric]));
  }, [data, rankingMetric]);

  const rankingLabel =
    RANKING_OPTIONS.find((o) => o.value === rankingMetric)?.label || 'Net Stamps Issued';

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Analytics', to: '/business/analytics/overview' },
        { label: 'Branches' },
      ]}
    >
      <AnalyticsPermissionGuard requiredPermissions={['analytics.branches']}>
        <div className="space-y-6">
          <AnalyticsPageHeader
            title="Branch & Location Comparison"
            description="Single-metric branch ranking with transparent overlap notes across authorized branches and municipalities."
            generatedAt={data?.meta.generatedAt}
          />

          <AnalyticsFilterBar
            filters={filters}
            onChange={setFilters}
            branches={authorizedBranches}
            showBranch
            showGranularity={false}
          />

          {err && <ErrorState description={err} />}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div className="md:col-span-1">
              <Select
                label="Rank Branches By"
                value={rankingMetric}
                onChange={(e) => setRankingMetric(e.target.value as BranchRankingMetric)}
                options={RANKING_OPTIONS}
              />
            </div>
            <Card className="p-3.5 md:col-span-2 bg-[#F7F9F7] dark:bg-[#0F1C18]">
              <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                {data?.overlapNote ||
                  'A customer who visits more than one branch is counted once per branch. Therefore, summing branch Unique Customers can exceed your business-wide Unique Customers total.'}
              </p>
            </Card>
          </div>

          <AnalyticsBarChart
            title={`Branches Ranked by ${rankingLabel}`}
            description={`Showing ${rankedBranches.length} authorized branch(es) for ${data?.meta.dateRange.label || 'selected period'}`}
            data={rankedBranches.map((b) => ({
              label: b.branchName,
              value: b[rankingMetric],
            }))}
            dataKey="value"
            barLabel={rankingLabel}
            color="#087F5B"
          />

          <AnalyticsDataTable
            title="Branch Performance Table"
            description="No arbitrary composite score—compare raw net metrics side by side"
            columns={[
              'Rank',
              'Branch',
              'Code',
              'Municipality',
              'Status',
              'Active Staff',
              'Unique Customers*',
              'Net Stamps',
              'Rewards (Net)',
              'Coupons (Net)',
              'Net Recorded Discount',
            ]}
            rows={rankedBranches.map((b, idx) => [
              idx + 1,
              b.branchName,
              b.branchCode,
              `${b.municipality}, ${b.province}`,
              b.status,
              b.activeStaffCount,
              b.uniqueCustomers,
              b.netStamps,
              b.rewardsRedeemedNet,
              b.couponsRedeemedNet,
              formatPeso(b.netDiscountPhp),
            ])}
            footnote="*Customers visiting multiple branches are counted in each branch row."
            emptyMessage="No branches match the selected filters."
          />

          <AnalyticsDataTable
            title="Municipality & Province Breakdown"
            description="Aggregated across authorized branch locations"
            columns={['Municipality', 'Province', 'Region', 'Branches', 'Customer Visits*', 'Net Stamps', 'Rewards (Net)', 'Coupons (Net)']}
            rows={(data?.municipalityBreakdown || []).map((loc) => [
              loc.municipality,
              loc.province,
              loc.region,
              loc.branchCount,
              loc.customerCount,
              loc.netStamps,
              loc.rewardsRedeemedNet,
              loc.couponsRedeemedNet,
            ])}
            emptyMessage="No location records yet."
          />
        </div>
      </AnalyticsPermissionGuard>
    </BusinessDashboardLayout>
  );
}
