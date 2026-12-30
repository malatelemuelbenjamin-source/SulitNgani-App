import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Database,
  Download,
  Gift,
  MapPin,
  Share2,
  Store,
  Tag,
  Ticket,
  Users,
} from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Select } from '@/src/components/ui/FormControls';
import { ErrorState } from '@/src/components/ui/Feedback';
import { AnalyticsKpiCard } from '@/src/components/analytics/AnalyticsKpiCard';
import { AnalyticsBarChart, AnalyticsDonutChart, AnalyticsLineChart } from '@/src/components/analytics/AnalyticsCharts';
import { AnalyticsDataTable } from '@/src/components/analytics/AnalyticsDataTable';
import { BUSINESS_CATEGORIES } from '@/src/config/constants';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  ANALYTICS_DATE_PRESET_LABELS,
  type AnalyticsDatePreset,
  type SuperAdminPlatformAnalyticsData,
} from '@/src/types/analytics';
import { formatNumber, getAnalyticsDataMode } from '@/src/services/analytics/analyticsService';
import { fetchSuperAdminAnalytics } from '@/src/services/analytics/branchAnalyticsService';
import { escapeCsvField } from '@/src/services/analytics/exportService';
import { cn } from '@/src/lib/utilities/helpers';

const ADMIN_ANALYTICS_TABS = [
  { label: 'Platform Overview', to: '/admin/analytics' },
  { label: 'Businesses', to: '/admin/analytics/businesses' },
  { label: 'Engagement', to: '/admin/analytics/engagement' },
  { label: 'Locations', to: '/admin/analytics/locations' },
];

export type AdminAnalyticsViewMode = 'overview' | 'businesses' | 'engagement' | 'locations';

export function AdminAnalyticsPage({ viewMode = 'overview' }: { viewMode?: AdminAnalyticsViewMode }) {
  const location = useLocation();
  const db = useLocalDb();
  const adminStore = useAdminStore();

  const [datePreset, setDatePreset] = useState<AnalyticsDatePreset>('last_30_days');
  const [municipalityFilter, setMunicipalityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [data, setData] = useState<SuperAdminPlatformAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Platform Analytics | SulitNgani Super Admin',
    description: 'Platform-wide business, engagement, and geographic analytics without billing projections.',
    noIndex: true,
  });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErr(null);
    void fetchSuperAdminAnalytics({
      filters: { datePreset, granularity: 'day' },
      municipality: municipalityFilter,
      category: categoryFilter,
    })
      .then((res) => !cancelled && setData(res))
      .catch((e) => !cancelled && setErr(e instanceof Error ? e.message : 'Could not load platform analytics.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [datePreset, municipalityFilter, categoryFilter, db]);

  const handleExportCsv = () => {
    if (!data) return;
    const header = [
      'Business Name',
      'Category',
      'Municipality',
      'Province',
      'Status',
      'Branches',
      'Published Campaigns',
      'Active Promotions',
      'Net Stamps',
      'Rewards Redeemed',
      'Coupons Redeemed',
      'Qualified Referrals',
    ];
    const lines = [
      header.map(escapeCsvField).join(','),
      ...data.businessRows.map((b) =>
        [
          b.businessName,
          b.category,
          b.municipality,
          b.province,
          b.status,
          b.branchCount,
          b.publishedCampaigns,
          b.activePromotions,
          b.netStamps,
          b.rewardsRedeemedNet,
          b.couponsRedeemedNet,
          b.qualifiedReferrals,
        ]
          .map(escapeCsvField)
          .join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sulitngani-platform-analytics-${data.dateRange.startDate}-to-${data.dateRange.endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const dataMode = getAnalyticsDataMode();

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Analytics' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                Platform Analytics
              </h1>
              {dataMode === 'local' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24] bg-[#FEF3C7] dark:bg-[#3A280A] px-2 py-0.5 rounded-[6px]">
                  <Database className="w-3 h-3" aria-hidden="true" />
                  Development Mode — Local Data
                </span>
              )}
            </div>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              {data?.nonBillingNote ||
                'Platform-wide engagement and merchant activity. Subscription billing and revenue analytics are deferred to Phase 10.'}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={!data || data.businessRows.length === 0}
            leftIcon={<Download className="w-4 h-4" />}
          >
            Export Businesses CSV
          </Button>
        </div>

        {/* Sub-navigation */}
        <nav aria-label="Super Admin analytics views" className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {ADMIN_ANALYTICS_TABS.map((tab) => {
            const active = location.pathname === tab.to;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={cn(
                  'px-3 py-1.5 rounded-[9px] text-xs font-semibold whitespace-nowrap transition-colors',
                  active
                    ? 'bg-[#087F5B] text-white'
                    : 'text-[#475569] hover:text-[#14251F] hover:bg-[#E8EFEA] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26]'
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        {/* Filters */}
        <Card className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Date Range (Asia/Manila)"
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value as AnalyticsDatePreset)}
              options={(Object.keys(ANALYTICS_DATE_PRESET_LABELS) as AnalyticsDatePreset[])
                .filter((k) => k !== 'custom')
                .map((k) => ({ value: k, label: ANALYTICS_DATE_PRESET_LABELS[k] }))}
            />
            <Select
              label="Municipality"
              value={municipalityFilter}
              onChange={(e) => setMunicipalityFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Municipalities' },
                ...adminStore.municipalities.map((m) => ({ value: m.name, label: m.name })),
              ]}
            />
            <Select
              label="Category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Categories' },
                ...BUSINESS_CATEGORIES.map((c) => ({ value: c, label: c })),
              ]}
            />
          </div>
        </Card>

        {err && <ErrorState description={err} />}

        {/* Overview & Engagement KPIs */}
        {(viewMode === 'overview' || viewMode === 'engagement') && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <AnalyticsKpiCard
              title="Registered Businesses"
              value={formatNumber(data?.kpis.registeredBusinessesTotal)}
              subtitle={`${formatNumber(data?.kpis.activeBusinessesTotal)} active · ${formatNumber(data?.kpis.totalBranches)} branches`}
              icon={<Store className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Registered Customers"
              value={formatNumber(data?.kpis.registeredCustomersTotal)}
              subtitle={`${formatNumber(data?.kpis.activeCustomersInPeriod.current)} active in period`}
              icon={<Users className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Net Stamps Issued"
              value={formatNumber(data?.kpis.netStampsInPeriod.current)}
              comparison={data?.kpis.netStampsInPeriod}
              previousFormatted={formatNumber(data?.kpis.netStampsInPeriod.previous)}
              icon={<CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Rewards Redeemed (Net)"
              value={formatNumber(data?.kpis.rewardsRedeemedNetInPeriod.current)}
              comparison={data?.kpis.rewardsRedeemedNetInPeriod}
              previousFormatted={formatNumber(data?.kpis.rewardsRedeemedNetInPeriod.previous)}
              icon={<Gift className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Published Loyalty Campaigns"
              value={formatNumber(data?.kpis.loyaltyCampaignsPublished)}
              icon={<Building2 className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Coupons Claimed"
              value={formatNumber(data?.kpis.couponsClaimedInPeriod.current)}
              comparison={data?.kpis.couponsClaimedInPeriod}
              previousFormatted={formatNumber(data?.kpis.couponsClaimedInPeriod.previous)}
              icon={<Ticket className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Coupons Redeemed (Net)"
              value={formatNumber(data?.kpis.couponsRedeemedNetInPeriod.current)}
              comparison={data?.kpis.couponsRedeemedNetInPeriod}
              previousFormatted={formatNumber(data?.kpis.couponsRedeemedNetInPeriod.previous)}
              icon={<Tag className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Qualified Referrals"
              value={formatNumber(data?.kpis.qualifiedReferralsInPeriod.current)}
              comparison={data?.kpis.qualifiedReferralsInPeriod}
              previousFormatted={formatNumber(data?.kpis.qualifiedReferralsInPeriod.previous)}
              icon={<Share2 className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
          </div>
        )}

        {(viewMode === 'overview' || viewMode === 'engagement') && (
          <AnalyticsLineChart
            title="Platform Engagement Trend"
            description={`Daily net stamps, reward redemptions, and coupon redemptions (${data?.dateRange.label || ''})`}
            data={data?.activityTrend || []}
            series={[
              { dataKey: 'stamps', label: 'Net Stamps', color: '#087F5B' },
              { dataKey: 'rewards', label: 'Rewards Redeemed', color: '#F5B942' },
              { dataKey: 'coupons', label: 'Coupons Redeemed', color: '#064E3B', dashed: true },
            ]}
          />
        )}

        {(viewMode === 'overview' || viewMode === 'businesses') && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <AnalyticsDonutChart
              title="Businesses by Category"
              description="Merchant sector distribution matching active filters"
              data={(data?.categoryBreakdown || []).map((c) => ({ name: c.name, value: c.count }))}
            />
            <AnalyticsBarChart
              title="Businesses by Municipality"
              description="Supports Marinduque launch and future nationwide provinces"
              data={(data?.locationBreakdown || []).slice(0, 12).map((l) => ({
                label: l.municipality,
                value: l.businessCount,
              }))}
              dataKey="value"
              barLabel="Businesses"
            />
          </div>
        )}

        {(viewMode === 'businesses' || viewMode === 'overview') && (
          <AnalyticsDataTable
            title="Business Activity Directory"
            description="No fabricated revenue figures—metrics reflect verified loyalty, reward, coupon, and referral counts"
            columns={[
              'Business',
              'Category',
              'Location',
              'Status',
              'Branches',
              'Campaigns',
              'Promos',
              'Net Stamps',
              'Rewards',
              'Coupons',
              'Qualified Refs',
            ]}
            rows={(data?.businessRows || []).map((b) => [
              b.businessName,
              b.category,
              `${b.municipality}, ${b.province}`,
              b.status,
              b.branchCount,
              b.publishedCampaigns,
              b.activePromotions,
              b.netStamps,
              b.rewardsRedeemedNet,
              b.couponsRedeemedNet,
              b.qualifiedReferrals,
            ])}
            emptyMessage="No registered businesses match the selected filters."
          />
        )}

        {viewMode === 'locations' && (
          <div className="space-y-6">
            <AnalyticsBarChart
              title="Activity by Municipality (Net Stamps)"
              description="Regional geographic distribution ready for nationwide expansion"
              data={(data?.locationBreakdown || []).map((l) => ({
                label: l.municipality,
                value: l.netStamps,
              }))}
              dataKey="value"
              barLabel="Net Stamps"
            />
            <AnalyticsDataTable
              title="Geographic Performance Breakdown"
              description="Municipality, Province, and Region aggregates"
              columns={['Municipality', 'Province', 'Region', 'Businesses', 'Branches', 'Net Stamps', 'Rewards (Net)', 'Coupons (Net)']}
              rows={(data?.locationBreakdown || []).map((loc) => [
                loc.municipality,
                loc.province,
                loc.region,
                loc.businessCount,
                loc.branchCount,
                loc.netStamps,
                loc.rewardsRedeemedNet,
                loc.couponsRedeemedNet,
              ])}
              emptyMessage="No geographic records yet."
            />
            <Card className="p-4 flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94ABA0]">
              <MapPin className="w-4 h-4 text-[#087F5B] shrink-0" aria-hidden="true" />
              <span>
                Configured Marinduque municipalities appear by default. Any business registered in another province or region automatically adds its location row.
              </span>
            </Card>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
