import { useEffect, useMemo, useState } from 'react';
import { Percent, Tag, Ticket, Wallet } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card } from '@/src/components/ui/Card';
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
import { readLocalPromotionStore } from '@/src/services/promotion/promotionStorage';
import { formatNumber, formatPct, formatPeso } from '@/src/services/analytics/analyticsService';
import { fetchPromotionAnalytics } from '@/src/services/analytics/promotionAnalyticsService';
import {
  DEFAULT_ANALYTICS_FILTERS,
  type AnalyticsFilterState,
  type PromotionAnalyticsData,
} from '@/src/types/analytics';

export function PromotionAnalyticsPage() {
  const { user, business } = useAuth();
  const { authorizedBranches } = useBranchContext();
  const db = useLocalDb();

  const [filters, setFilters] = useState<AnalyticsFilterState>({ ...DEFAULT_ANALYTICS_FILTERS });
  const [data, setData] = useState<PromotionAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Promotion & Discount Analytics | SulitNgani',
    description: 'Analyze coupon claims, redemptions, claim-cohort conversion, and recorded discount values.',
    noIndex: true,
  });

  const promotions = useMemo(
    () => (business ? readLocalPromotionStore().promotions.filter((p) => p.business_id === business.id) : []),
    [business, db]
  );

  useEffect(() => {
    if (!user?.id || !business?.id) return;
    let cancelled = false;
    setLoading(true);
    setErr(null);
    void fetchPromotionAnalytics({ actorId: user.id, businessId: business.id, filters })
      .then((res) => !cancelled && setData(res))
      .catch((e) => !cancelled && setErr(e instanceof Error ? e.message : 'Unable to load promotion analytics.'))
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
        { label: 'Promotions' },
      ]}
    >
      <AnalyticsPermissionGuard requiredPermissions={['analytics.promotions']}>
        <div className="space-y-6">
          <AnalyticsPageHeader
            title="Promotions, Coupons & Recorded Discounts"
            description="Separates claims in period, redemptions in period, and claim-cohort conversion rates. Discount values use exact integer-centavo math."
            generatedAt={data?.meta.generatedAt}
          />

          <AnalyticsFilterBar
            filters={filters}
            onChange={setFilters}
            branches={authorizedBranches}
            promotions={promotions}
            showBranch
            showPromotion
            showPromotionType
            showGranularity
          />

          {err && <ErrorState description={err} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <AnalyticsKpiCard
              title="Coupons Claimed in Period"
              value={formatNumber(data?.kpis.couponsClaimed.current)}
              comparison={data?.kpis.couponsClaimed}
              previousFormatted={formatNumber(data?.kpis.couponsClaimed.previous)}
              subtitle={`${formatNumber(data?.kpis.couponsExpired)} expired · ${formatNumber(data?.kpis.couponsCancelled)} cancelled`}
              icon={<Ticket className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Coupons Redeemed (Net)"
              value={formatNumber(data?.kpis.couponsRedeemedNet.current)}
              comparison={data?.kpis.couponsRedeemedNet}
              previousFormatted={formatNumber(data?.kpis.couponsRedeemedNet.previous)}
              subtitle={`${formatNumber(data?.kpis.couponsRedeemedGross)} gross · ${formatNumber(data?.kpis.couponsReversed)} reversed`}
              icon={<Tag className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Claim-Cohort Conversion"
              value={formatPct(data?.kpis.claimCohortConversionPct)}
              subtitle={`${formatNumber(data?.kpis.claimCohortRedeemedCount)} of ${formatNumber(data?.kpis.couponsClaimed.current)} claimed in period redeemed`}
              icon={<Percent className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
            <AnalyticsKpiCard
              title="Net Recorded Discount Value"
              value={formatPeso(data?.kpis.netDiscountPhp.current)}
              comparison={data?.kpis.netDiscountPhp}
              previousFormatted={formatPeso(data?.kpis.netDiscountPhp.previous)}
              subtitle={`Gross ${formatPeso(data?.kpis.grossDiscountPhp)} · Reversed ${formatPeso(data?.kpis.reversedDiscountPhp)}`}
              icon={<Wallet className="w-4 h-4" aria-hidden="true" />}
              loading={loading}
            />
          </div>

          <Card className="p-4 border-[#FDE68A] dark:border-[#78350F] bg-[#FFFBEB] dark:bg-[#2A1F0A]">
            <p className="text-xs font-medium text-[#92400E] dark:text-[#FDE68A]">
              {data?.nonRevenueDisclaimer ||
                'Recorded Purchase Amount and Recorded Discount Value are derived strictly from staff-entered coupon redemption records and do not represent verified accounting sales or revenue.'}
              {data && (
                <span className="ml-1 font-semibold tabular-nums">
                  Recorded Purchase Amount: {formatPeso(data.kpis.recordedPurchaseAmountPhp)} · Avg Net Discount:{' '}
                  {data.kpis.avgDiscountPhp !== null ? formatPeso(data.kpis.avgDiscountPhp) : '—'}.
                </span>
              )}
            </p>
          </Card>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <AnalyticsLineChart
              title="Coupon Claims vs Net Redemptions"
              description="Separate timelines for claims and redemptions occurring inside each bucket"
              data={data?.activityTrend || []}
              series={[
                { dataKey: 'claims', label: 'Coupons Claimed', color: '#087F5B' },
                { dataKey: 'redemptionsNet', label: 'Net Redeemed', color: '#F5B942' },
              ]}
            />
            <AnalyticsLineChart
              title="Recorded Discount Value Over Time (PHP)"
              description="Gross, reversed, and net recorded discounts (not verified sales revenue)"
              data={data?.discountTrend || []}
              series={[
                { dataKey: 'netDiscountPhp', label: 'Net Discount (PHP)', color: '#064E3B' },
                { dataKey: 'grossDiscountPhp', label: 'Gross Discount', color: '#34D399', dashed: true },
                { dataKey: 'reversedDiscountPhp', label: 'Reversed', color: '#DC2626' },
              ]}
            />
          </div>

          <AnalyticsDataTable
            title="Promotion Performance Breakdown"
            description="Claim-cohort conversion measures redemption rate strictly among coupons claimed during the selected period"
            columns={[
              'Promotion',
              'Type',
              'Status',
              'Claims',
              'Net Redeemed',
              'Cohort Conv %',
              'Gross Discount',
              'Reversed',
              'Net Discount',
              'Recorded Purchase',
            ]}
            rows={(data?.promotions || []).map((p) => [
              p.title,
              p.promotionType.replace(/_/g, ' '),
              p.status,
              p.claimsInPeriod,
              p.redemptionsInPeriodNet,
              formatPct(p.claimCohortConversionPct),
              formatPeso(p.grossDiscountPhp),
              formatPeso(p.reversedDiscountPhp),
              formatPeso(p.netDiscountPhp),
              formatPeso(p.recordedPurchaseAmountPhp),
            ])}
            emptyMessage="No promotions match the selected filters."
          />

          <AnalyticsDataTable
            title="Recorded Discounts by Branch"
            description="Branch-level summary of coupon redemptions and recorded discount totals"
            columns={['Branch', 'Net Redemptions', 'Gross Discount', 'Reversed', 'Net Discount', 'Recorded Purchase Amount']}
            rows={(data?.discountsByBranch || []).map((b) => [
              b.branchName,
              b.redemptionCountNet,
              formatPeso(b.grossDiscountPhp),
              formatPeso(b.reversedDiscountPhp),
              formatPeso(b.netDiscountPhp),
              formatPeso(b.recordedPurchaseAmountPhp),
            ])}
            emptyMessage="No branch coupon redemptions recorded for this period."
          />
        </div>
      </AnalyticsPermissionGuard>
    </BusinessDashboardLayout>
  );
}
