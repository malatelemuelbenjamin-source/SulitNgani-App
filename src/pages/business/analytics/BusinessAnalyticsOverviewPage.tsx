import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Gift,
  Share2,
  Sparkles,
  Tag,
  Ticket,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { ErrorState } from '@/src/components/ui/Feedback';
import { AnalyticsPermissionGuard } from '@/src/components/analytics/AnalyticsPermissionGuard';
import { AnalyticsPageHeader } from '@/src/components/analytics/AnalyticsPageHeader';
import { AnalyticsFilterBar } from '@/src/components/analytics/AnalyticsFilterBar';
import { AnalyticsKpiCard } from '@/src/components/analytics/AnalyticsKpiCard';
import { AnalyticsLineChart } from '@/src/components/analytics/AnalyticsCharts';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { readLocalPromotionStore } from '@/src/services/promotion/promotionStorage';
import {
  formatNumber,
  formatPeso,
  METRIC_DEFINITIONS,
} from '@/src/services/analytics/analyticsService';
import { fetchExecutiveOverview } from '@/src/services/analytics/overviewService';
import {
  DEFAULT_ANALYTICS_FILTERS,
  type AnalyticsFilterState,
  type ExecutiveOverviewData,
} from '@/src/types/analytics';

export function BusinessAnalyticsOverviewPage() {
  const { user, business } = useAuth();
  const { authorizedBranches } = useBranchContext();
  const db = useLocalDb();

  const [filters, setFilters] = useState<AnalyticsFilterState>({ ...DEFAULT_ANALYTICS_FILTERS });
  const [data, setData] = useState<ExecutiveOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Analytics Overview | SulitNgani',
    description: 'Executive business analytics overview covering customers, stamps, rewards, coupons, and referrals.',
    noIndex: true,
  });

  const campaigns = useMemo(
    () => (business ? readLoyaltyLocalStore().campaigns.filter((c) => c.business_id === business.id) : []),
    [business, db]
  );
  const promotions = useMemo(
    () => (business ? readLocalPromotionStore().promotions.filter((p) => p.business_id === business.id) : []),
    [business, db]
  );

  useEffect(() => {
    if (!user?.id || !business?.id) return;
    let cancelled = false;
    setLoading(true);
    setErr(null);
    void fetchExecutiveOverview({
      actorId: user.id,
      businessId: business.id,
      filters,
    })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((e) => {
        if (!cancelled) setErr(e instanceof Error ? e.message : 'Unable to load analytics overview.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, business?.id, filters, db]);

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Analytics' },
        { label: 'Overview' },
      ]}
    >
      <AnalyticsPermissionGuard requiredPermissions={['analytics.view']}>
        <div className="space-y-6">
          <AnalyticsPageHeader
            title="Business Analytics Overview"
            description="Verified metrics computed from your loyalty, stamp, reward, coupon, and referral records. Zero fabricated data."
            generatedAt={data?.meta.generatedAt}
          />

          <AnalyticsFilterBar
            filters={filters}
            onChange={setFilters}
            branches={authorizedBranches}
            campaigns={campaigns}
            promotions={promotions}
            showBranch
            showCampaign
            showPromotion
            showGranularity
          />

          {err && <ErrorState description={err} />}

          {/* 10 Executive KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <AnalyticsKpiCard
              title="Unique Customers"
              value={formatNumber(data?.kpis.uniqueCustomers.current)}
              comparison={data?.kpis.uniqueCustomers}
              previousFormatted={formatNumber(data?.kpis.uniqueCustomers.previous)}
              tooltip={METRIC_DEFINITIONS.uniqueCustomers.description}
              icon={<Users className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="New Customers"
              value={formatNumber(data?.kpis.newCustomers.current)}
              comparison={data?.kpis.newCustomers}
              previousFormatted={formatNumber(data?.kpis.newCustomers.previous)}
              tooltip={METRIC_DEFINITIONS.newCustomers.description}
              icon={<UserPlus className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Returning Customers"
              value={formatNumber(data?.kpis.returningCustomers.current)}
              comparison={data?.kpis.returningCustomers}
              previousFormatted={formatNumber(data?.kpis.returningCustomers.previous)}
              tooltip={METRIC_DEFINITIONS.returningCustomers.description}
              icon={<Sparkles className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Net Stamps Issued"
              value={formatNumber(data?.kpis.netStampsIssued.current)}
              comparison={data?.kpis.netStampsIssued}
              previousFormatted={formatNumber(data?.kpis.netStampsIssued.previous)}
              subtitle={
                data && data.snapshot.reversedStampsInPeriod > 0
                  ? `${formatNumber(data.snapshot.reversedStampsInPeriod)} reversed`
                  : undefined
              }
              tooltip={METRIC_DEFINITIONS.netStampsIssued.description}
              icon={<CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Completed Cards"
              value={formatNumber(data?.kpis.completedCards.current)}
              comparison={data?.kpis.completedCards}
              previousFormatted={formatNumber(data?.kpis.completedCards.previous)}
              tooltip={METRIC_DEFINITIONS.completedCards.description}
              icon={<Award className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Rewards Redeemed"
              value={formatNumber(data?.kpis.rewardsRedeemed.current)}
              comparison={data?.kpis.rewardsRedeemed}
              previousFormatted={formatNumber(data?.kpis.rewardsRedeemed.previous)}
              tooltip={METRIC_DEFINITIONS.rewardsRedeemed.description}
              icon={<Gift className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Coupons Claimed"
              value={formatNumber(data?.kpis.couponsClaimed.current)}
              comparison={data?.kpis.couponsClaimed}
              previousFormatted={formatNumber(data?.kpis.couponsClaimed.previous)}
              tooltip={METRIC_DEFINITIONS.couponsClaimed.description}
              icon={<Ticket className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Coupons Redeemed"
              value={formatNumber(data?.kpis.couponsRedeemed.current)}
              comparison={data?.kpis.couponsRedeemed}
              previousFormatted={formatNumber(data?.kpis.couponsRedeemed.previous)}
              tooltip={METRIC_DEFINITIONS.couponsRedeemed.description}
              icon={<Tag className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Net Recorded Discount"
              value={formatPeso(data?.kpis.recordedDiscountValue.current)}
              comparison={data?.kpis.recordedDiscountValue}
              previousFormatted={formatPeso(data?.kpis.recordedDiscountValue.previous)}
              subtitle="Recorded coupon discounts (not sales revenue)"
              tooltip={METRIC_DEFINITIONS.recordedDiscountValue.description}
              icon={<Wallet className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Qualified Referrals"
              value={formatNumber(data?.kpis.qualifiedReferrals.current)}
              comparison={data?.kpis.qualifiedReferrals}
              previousFormatted={formatNumber(data?.kpis.qualifiedReferrals.previous)}
              tooltip={METRIC_DEFINITIONS.qualifiedReferrals.description}
              icon={<Share2 className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
          </div>

          {/* Activity Trend */}
          <AnalyticsLineChart
            title="Operational Loyalty Activity Trend"
            description={`Net stamps, reward redemptions, and coupon redemptions for ${data?.meta.dateRange.label || 'selected period'}`}
            data={data?.activityTrend || []}
            series={[
              { dataKey: 'stamps', label: 'Net Stamps', color: '#087F5B' },
              { dataKey: 'rewards', label: 'Rewards Redeemed', color: '#F5B942' },
              { dataKey: 'coupons', label: 'Coupons Redeemed', color: '#064E3B', dashed: true },
            ]}
          />

          {/* Quick Deep-Dive Navigation */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 print:hidden">
            {[
              {
                title: 'Customer Insights & Retention',
                desc: 'New vs returning mix, engagement rate, and monthly cohort retention.',
                to: '/business/analytics/customers',
              },
              {
                title: 'Loyalty & Funnel Performance',
                desc: 'Stamp velocity, campaign comparisons, and 5-stage completion funnel.',
                to: '/business/analytics/loyalty',
              },
              {
                title: 'Promotions & Recorded Discounts',
                desc: 'Claim-cohort conversion rates and branch discount breakdowns.',
                to: '/business/analytics/promotions',
              },
              {
                title: 'Referral Performance',
                desc: 'Recorded, qualified, rewarded, and rejected referral funnels.',
                to: '/business/analytics/referrals',
              },
              {
                title: 'Branch Comparison',
                desc: 'Rank authorized branches by a single metric without arbitrary scores.',
                to: '/business/analytics/branches',
              },
              {
                title: 'Reports & Export Center',
                desc: 'Generate, preview, print, or export all 10 structured business reports.',
                to: '/business/analytics/reports',
              },
            ].map((item) => (
              <Link key={item.to} to={item.to} className="group block">
                <Card className="p-5 h-full flex flex-col justify-between gap-3 hover:border-[#087F5B]/50 transition-colors">
                  <CardHeader className="mb-0 space-y-1">
                    <CardTitle className="text-base group-hover:text-[#087F5B] dark:group-hover:text-[#34D399] transition-colors">
                      {item.title}
                    </CardTitle>
                    <CardDescription>{item.desc}</CardDescription>
                  </CardHeader>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B] dark:text-[#34D399]">
                    Open report <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </Card>
              </Link>
            ))}
          </div>

          {data && (
            <p className="text-[11px] text-[#64748B] dark:text-[#7E968C] border-t border-[#E2E8E4] dark:border-[#233830] pt-4">
              Active snapshot: {data.snapshot.publishedLoyaltyCampaigns} published loyalty campaigns ·{' '}
              {data.snapshot.activePromotions} active promotions · {data.snapshot.activeBranches} active
              branches · {data.snapshot.availableRewardsNow} unclaimed rewards available · Recorded Purchase
              Amount (from coupon redemptions): {formatPeso(data.snapshot.recordedPurchaseAmountPhp)} (not
              verified accounting revenue).
            </p>
          )}
        </div>
      </AnalyticsPermissionGuard>
    </BusinessDashboardLayout>
  );
}
