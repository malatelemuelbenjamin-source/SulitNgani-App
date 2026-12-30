import { useEffect, useMemo, useState } from 'react';
import { Award, Gift, Sparkles, UserCheck, UserPlus, Users } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { ErrorState } from '@/src/components/ui/Feedback';
import { AnalyticsPermissionGuard } from '@/src/components/analytics/AnalyticsPermissionGuard';
import { AnalyticsPageHeader } from '@/src/components/analytics/AnalyticsPageHeader';
import { AnalyticsFilterBar } from '@/src/components/analytics/AnalyticsFilterBar';
import { AnalyticsKpiCard } from '@/src/components/analytics/AnalyticsKpiCard';
import { AnalyticsLineChart } from '@/src/components/analytics/AnalyticsCharts';
import { AnalyticsDataTable } from '@/src/components/analytics/AnalyticsDataTable';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { formatNumber } from '@/src/services/analytics/analyticsService';
import { fetchCustomerInsights } from '@/src/services/analytics/customerAnalyticsService';
import { formatManilaDate } from '@/src/components/business/BusinessBadges';
import {
  DEFAULT_ANALYTICS_FILTERS,
  type AnalyticsFilterState,
  type CustomerInsightsData,
} from '@/src/types/analytics';

export function CustomerInsightsPage() {
  const { user, business } = useAuth();
  const { authorizedBranches } = useBranchContext();
  const db = useLocalDb();

  const [filters, setFilters] = useState<AnalyticsFilterState>({ ...DEFAULT_ANALYTICS_FILTERS });
  const [data, setData] = useState<CustomerInsightsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Customer Insights | SulitNgani Analytics',
    description: 'Analyze new vs returning customers, engagement rates, and monthly retention cohorts.',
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
    void fetchCustomerInsights({ actorId: user.id, businessId: business.id, filters })
      .then((res) => !cancelled && setData(res))
      .catch((e) => !cancelled && setErr(e instanceof Error ? e.message : 'Could not load customer insights.'))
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
        { label: 'Customers' },
      ]}
    >
      <AnalyticsPermissionGuard requiredPermissions={['analytics.customers']}>
        <div className="space-y-6">
          <AnalyticsPageHeader
            title="Customer Insights & Retention"
            description="Track unique, new, returning, and active customers plus monthly retention cohorts in Asia/Manila time."
            generatedAt={data?.meta.generatedAt}
          />

          <AnalyticsFilterBar
            filters={filters}
            onChange={setFilters}
            branches={authorizedBranches}
            campaigns={campaigns}
            showBranch
            showCampaign
            showGranularity
          />

          {err && <ErrorState description={err} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <AnalyticsKpiCard
              title="Unique Customers (All Time)"
              value={formatNumber(data?.kpis.totalUniqueCustomersAllTime)}
              subtitle={`${formatNumber(data?.kpis.customersWithActiveCards)} with active wallet cards`}
              icon={<Users className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="New Customers"
              value={formatNumber(data?.kpis.newCustomersInPeriod.current)}
              comparison={data?.kpis.newCustomersInPeriod}
              previousFormatted={formatNumber(data?.kpis.newCustomersInPeriod.previous)}
              icon={<UserPlus className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Returning Customers"
              value={formatNumber(data?.kpis.returningCustomersInPeriod.current)}
              comparison={data?.kpis.returningCustomersInPeriod}
              previousFormatted={formatNumber(data?.kpis.returningCustomersInPeriod.previous)}
              icon={<Sparkles className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Engagement Rate"
              value={`${(data?.kpis.engagementRate ?? 0).toFixed(1)}%`}
              subtitle={`Avg ${data?.kpis.avgQualifyingEventsPerActiveCustomer ?? 0} qualifying events / active customer`}
              icon={<UserCheck className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <AnalyticsKpiCard
              title="Customers with Active Cards"
              value={formatNumber(data?.kpis.customersWithActiveCards)}
              icon={<Users className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Customers Who Completed a Card"
              value={formatNumber(data?.kpis.customersWithCompletedCards)}
              icon={<Award className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Customers Who Redeemed Rewards"
              value={formatNumber(data?.kpis.customersWhoRedeemedRewards)}
              icon={<Gift className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
          </div>

          <AnalyticsLineChart
            title="New vs Returning Customers"
            description="Distinct customers per time bucket based on first-ever qualifying activity"
            data={data?.newVsReturningTrend || []}
            series={[
              { dataKey: 'newCustomers', label: 'New Customers', color: '#087F5B' },
              { dataKey: 'returningCustomers', label: 'Returning Customers', color: '#F5B942' },
            ]}
          />

          {/* Monthly Cohort Retention Table */}
          <Card padding="none" className="overflow-hidden">
            <div className="px-5 pt-5 pb-3">
              <CardHeader className="mb-0">
                <CardTitle>Monthly Customer Retention Cohorts (M0–M5)</CardTitle>
                <CardDescription>
                  Percentage of customers returning with qualifying activity in subsequent months. Ongoing and future months are clearly marked as incomplete.
                </CardDescription>
              </CardHeader>
            </div>
            {!data || data.cohorts.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-[#64748B] dark:text-[#94ABA0]">
                No cohort activity recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-y border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] text-[#64748B] dark:text-[#94ABA0] font-semibold">
                      <th className="py-3 px-4 whitespace-nowrap">Cohort</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Size</th>
                      {['M0', 'M1', 'M2', 'M3', 'M4', 'M5'].map((m) => (
                        <th key={m} className="py-3 px-3 text-center whitespace-nowrap">
                          {m}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                    {data.cohorts.map((cohort) => (
                      <tr key={cohort.cohortMonth}>
                        <td className="py-2.5 px-4 font-semibold text-[#14251F] dark:text-[#EDF4F0] whitespace-nowrap">
                          {cohort.cohortLabel}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-[#475569] dark:text-[#A9BCB3]">
                          {cohort.cohortSize}
                        </td>
                        {cohort.cells.map((cell) => {
                          if (cell.isIncomplete && cell.retentionRate === null) {
                            return (
                              <td
                                key={cell.monthOffset}
                                className="py-2.5 px-3 text-center text-[#94A3B8] dark:text-[#64748B] bg-[#F8FAFC] dark:bg-[#0F1C18]"
                                title="Observation period has not occurred yet"
                              >
                                Pending
                              </td>
                            );
                          }
                          const rate = cell.retentionRate ?? 0;
                          const alpha = Math.min(0.85, Math.max(0.08, rate / 100));
                          return (
                            <td
                              key={cell.monthOffset}
                              className="py-2.5 px-3 text-center tabular-nums font-semibold"
                              style={{
                                backgroundColor: `rgba(8, 127, 91, ${alpha * 0.25})`,
                              }}
                              title={`${cell.activeCustomers} of ${cohort.cohortSize} customers active${cell.isIncomplete ? ' (month in progress)' : ''}`}
                            >
                              {cell.retentionRate === null ? '—' : `${rate.toFixed(0)}%`}
                              {cell.isIncomplete && (
                                <span className="block text-[9px] font-normal text-[#64748B] dark:text-[#94ABA0]">
                                  in progress
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <AnalyticsDataTable
            title="Most Active Customers in Period"
            description="Ranked by valid qualifying events (excluding reversed transactions)"
            columns={['Customer', 'Segment', 'Events', 'Net Stamps', 'Cards Completed', 'Rewards Redeemed', 'Coupons Redeemed', 'Last Activity']}
            rows={(data?.topCustomers || []).map((c) => [
              c.customerDisplayName,
              c.isNewInPeriod ? 'New' : 'Returning',
              c.qualifyingEventsCount,
              c.netStampsCount,
              c.completedCardsCount,
              c.rewardsRedeemedCount,
              c.couponsRedeemedCount,
              formatManilaDate(c.lastActivityAt),
            ])}
            emptyMessage="No active customers in the selected period."
          />

          <Card className="p-4 space-y-2 bg-[#F7F9F7] dark:bg-[#0F1C18]">
            <p className="text-xs font-bold text-[#14251F] dark:text-[#EDF4F0]">
              Qualifying Event Definitions
            </p>
            <ul className="list-disc pl-5 space-y-1 text-xs text-[#64748B] dark:text-[#94ABA0]">
              {(data?.qualifyingEventDefinitions || []).map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </Card>
        </div>
      </AnalyticsPermissionGuard>
    </BusinessDashboardLayout>
  );
}
