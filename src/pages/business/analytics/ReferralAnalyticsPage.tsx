import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, Share2, XCircle } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card } from '@/src/components/ui/Card';
import { ErrorState } from '@/src/components/ui/Feedback';
import { AnalyticsPermissionGuard } from '@/src/components/analytics/AnalyticsPermissionGuard';
import { AnalyticsPageHeader } from '@/src/components/analytics/AnalyticsPageHeader';
import { AnalyticsFilterBar } from '@/src/components/analytics/AnalyticsFilterBar';
import { AnalyticsKpiCard } from '@/src/components/analytics/AnalyticsKpiCard';
import { AnalyticsLineChart } from '@/src/components/analytics/AnalyticsCharts';
import { AnalyticsFunnel } from '@/src/components/analytics/AnalyticsFunnel';
import { AnalyticsDataTable } from '@/src/components/analytics/AnalyticsDataTable';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { formatNumber, formatPct } from '@/src/services/analytics/analyticsService';
import { fetchReferralAnalytics } from '@/src/services/analytics/referralAnalyticsService';
import {
  DEFAULT_ANALYTICS_FILTERS,
  type AnalyticsFilterState,
  type ReferralAnalyticsData,
} from '@/src/types/analytics';

export function ReferralAnalyticsPage() {
  const { user, business } = useAuth();
  const db = useLocalDb();

  const [filters, setFilters] = useState<AnalyticsFilterState>({ ...DEFAULT_ANALYTICS_FILTERS });
  const [data, setData] = useState<ReferralAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Referral Analytics | SulitNgani',
    description: 'Track recorded, qualified, rewarded, expired, and rejected referral conversions.',
    noIndex: true,
  });

  useEffect(() => {
    if (!user?.id || !business?.id) return;
    let cancelled = false;
    setLoading(true);
    setErr(null);
    void fetchReferralAnalytics({ actorId: user.id, businessId: business.id, filters })
      .then((res) => !cancelled && setData(res))
      .catch((e) => !cancelled && setErr(e instanceof Error ? e.message : 'Unable to load referral analytics.'))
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
        { label: 'Referrals' },
      ]}
    >
      <AnalyticsPermissionGuard requiredPermissions={['analytics.referrals']}>
        <div className="space-y-6">
          <AnalyticsPageHeader
            title="Referral Performance Analytics"
            description="Cohort-consistent qualification and reward rates computed strictly from recorded referral records."
            generatedAt={data?.meta.generatedAt}
          />

          <AnalyticsFilterBar
            filters={filters}
            onChange={setFilters}
            showBranch={false}
            showGranularity
          />

          {err && <ErrorState description={err} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <AnalyticsKpiCard
              title="Referrals Recorded"
              value={formatNumber(data?.kpis.referralsRecorded.current)}
              comparison={data?.kpis.referralsRecorded}
              previousFormatted={formatNumber(data?.kpis.referralsRecorded.previous)}
              subtitle={`${formatNumber(data?.kpis.uniqueCodesGenerated)} unique codes used`}
              icon={<Share2 className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Pending"
              value={formatNumber(data?.kpis.pendingReferrals)}
              icon={<Clock className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Qualified"
              value={formatNumber(data?.kpis.qualifiedReferrals.current)}
              comparison={data?.kpis.qualifiedReferrals}
              previousFormatted={formatNumber(data?.kpis.qualifiedReferrals.previous)}
              subtitle={`Qualification rate: ${formatPct(data?.kpis.qualificationRatePct)}`}
              icon={<CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Rewarded"
              value={formatNumber(data?.kpis.rewardedReferrals.current)}
              comparison={data?.kpis.rewardedReferrals}
              previousFormatted={formatNumber(data?.kpis.rewardedReferrals.previous)}
              subtitle={`Reward rate: ${formatPct(data?.kpis.rewardRatePct)}`}
              icon={<Award className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Expired / Rejected"
              value={`${formatNumber(data?.kpis.expiredReferrals)} / ${formatNumber(data?.kpis.rejectedReferrals)}`}
              icon={<XCircle className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
          </div>

          <Card className="p-4 bg-[#F7F9F7] dark:bg-[#0F1C18]">
            <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
              {data?.trackingLimitationNote ||
                'Referral link click counts are not collected in Phase 8/9. Metrics reflect verified recorded, qualified, rewarded, expired, and rejected referrals only.'}
            </p>
          </Card>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <AnalyticsLineChart
              title="Referral Activity Over Time"
              description="Cohort referrals recorded, qualified, and rewarded"
              data={data?.activityTrend || []}
              series={[
                { dataKey: 'recorded', label: 'Recorded', color: '#087F5B' },
                { dataKey: 'qualified', label: 'Qualified', color: '#F5B942' },
                { dataKey: 'rewarded', label: 'Rewarded', color: '#064E3B', dashed: true },
              ]}
            />
            <AnalyticsFunnel
              title="Referral Qualification Funnel"
              description="Consistent period cohort progression from recorded referral to reward issued"
              stages={data?.funnel || []}
            />
          </div>

          <AnalyticsDataTable
            title="Referral Campaign Comparison"
            columns={['Campaign', 'Active', 'Recorded', 'Pending', 'Qualified', 'Rewarded', 'Expired', 'Rejected', 'Qual Rate', 'Reward Rate']}
            rows={(data?.campaigns || []).map((c) => [
              c.campaignName,
              c.isActive ? 'Yes' : 'No',
              c.recordedCount,
              c.pendingCount,
              c.qualifiedCount,
              c.rewardedCount,
              c.expiredCount,
              c.rejectedCount,
              formatPct(c.qualificationRatePct),
              formatPct(c.rewardRatePct),
            ])}
            emptyMessage="No referral campaigns created or active in this period."
          />
        </div>
      </AnalyticsPermissionGuard>
    </BusinessDashboardLayout>
  );
}
