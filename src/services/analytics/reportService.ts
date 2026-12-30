import type {
  AnalyticsFilterState,
  AnalyticsReportType,
  GeneratedReportResult,
  ReportDefinitionMeta,
} from '@/src/types/analytics';
import { formatNumber, formatPct, formatPeso } from '@/src/services/analytics/analyticsService';
import { fetchExecutiveOverview } from '@/src/services/analytics/overviewService';
import { fetchCustomerInsights } from '@/src/services/analytics/customerAnalyticsService';
import { fetchLoyaltyPerformance } from '@/src/services/analytics/loyaltyAnalyticsService';
import { fetchPromotionAnalytics } from '@/src/services/analytics/promotionAnalyticsService';
import { fetchReferralAnalytics } from '@/src/services/analytics/referralAnalyticsService';
import { fetchBranchAnalytics } from '@/src/services/analytics/branchAnalyticsService';
import { readLocalStampStore } from '@/src/services/stamp/stampStorage';
import { readLocalRewardStore } from '@/src/services/reward/rewardStorage';
import { readLocalPromotionStore } from '@/src/services/promotion/promotionStorage';
import { isInDateRange, getAnalyticsDataMode } from '@/src/services/analytics/analyticsService';

export const REPORT_CATALOG: ReportDefinitionMeta[] = [
  {
    type: 'business_overview',
    title: 'Business Overview Report',
    description: 'Executive summary of customers, net stamps, rewards, coupons, discounts, and referrals.',
    requiredPermission: 'analytics.reports',
    availableFilters: ['branch', 'campaign', 'promotion'],
  },
  {
    type: 'customer_activity',
    title: 'Customer Activity Report',
    description: 'Active customers ranked by qualifying events, stamps, rewards, and coupon redemptions.',
    requiredPermission: 'analytics.customers',
    availableFilters: ['branch', 'campaign'],
  },
  {
    type: 'customer_retention',
    title: 'Customer Retention Cohort Report',
    description: 'Monthly acquisition cohorts with M0–M5 retention rates and incomplete-period flags.',
    requiredPermission: 'analytics.customers',
    availableFilters: ['branch', 'campaign'],
  },
  {
    type: 'loyalty_stamps',
    title: 'Loyalty Stamp Activity Report',
    description: 'Immutable stamp issuance and reversal ledger rows for the selected period.',
    requiredPermission: 'analytics.loyalty',
    availableFilters: ['branch', 'campaign'],
  },
  {
    type: 'reward_redemptions',
    title: 'Reward Redemption Report',
    description: 'Net reward redemptions and compensating reversals recorded by authorized staff.',
    requiredPermission: 'analytics.loyalty',
    availableFilters: ['branch', 'campaign', 'rewardType'],
  },
  {
    type: 'promotion_performance',
    title: 'Promotion Performance Report',
    description: 'Claims, net redemptions, claim-cohort conversion, and recorded discounts per promotion.',
    requiredPermission: 'analytics.promotions',
    availableFilters: ['branch', 'promotion', 'promotionType'],
  },
  {
    type: 'coupon_redemptions',
    title: 'Coupon Redemption Report',
    description: 'Immutable coupon redemption and reversal ledger with recorded purchase & discount amounts.',
    requiredPermission: 'analytics.promotions',
    availableFilters: ['branch', 'promotion', 'promotionType'],
  },
  {
    type: 'referral_performance',
    title: 'Referral Performance Report',
    description: 'Campaign breakdown of recorded, qualified, rewarded, expired, and rejected referrals.',
    requiredPermission: 'analytics.referrals',
    availableFilters: [],
  },
  {
    type: 'branch_comparison',
    title: 'Branch Comparison Report',
    description: 'Side-by-side customer, stamp, reward, coupon, and recorded discount metrics by branch.',
    requiredPermission: 'analytics.branches',
    availableFilters: ['branch'],
  },
  {
    type: 'recorded_discounts',
    title: 'Recorded Discount Value Report',
    description: 'Gross, reversed, and net recorded coupon discounts by branch (not verified revenue).',
    requiredPermission: 'analytics.promotions',
    availableFilters: ['branch', 'promotion', 'promotionType'],
  },
];

export async function generateAnalyticsReport(params: {
  actorId: string;
  businessId: string;
  reportType: AnalyticsReportType;
  filters: AnalyticsFilterState;
  now?: Date;
}): Promise<GeneratedReportResult> {
  const { actorId, businessId, reportType, filters, now } = params;

  switch (reportType) {
    case 'business_overview': {
      const data = await fetchExecutiveOverview({ actorId, businessId, filters, now });
      return {
        reportType,
        title: 'Business Overview Report',
        subtitle: `Period: ${data.meta.dateRange.label} (${data.meta.timezone})`,
        meta: data.meta,
        summaryPairs: [
          { label: 'Unique Customers', value: formatNumber(data.kpis.uniqueCustomers.current) },
          { label: 'Net Stamps Issued', value: formatNumber(data.kpis.netStampsIssued.current) },
          { label: 'Rewards Redeemed', value: formatNumber(data.kpis.rewardsRedeemed.current) },
          { label: 'Coupons Redeemed', value: formatNumber(data.kpis.couponsRedeemed.current) },
          { label: 'Net Recorded Discount', value: formatPeso(data.kpis.recordedDiscountValue.current) },
        ],
        columns: ['Metric', 'Current Period', 'Previous Period', 'Change'],
        rows: [
          ['Unique Customers', data.kpis.uniqueCustomers.current, data.kpis.uniqueCustomers.previous, data.kpis.uniqueCustomers.label],
          ['New Customers', data.kpis.newCustomers.current, data.kpis.newCustomers.previous, data.kpis.newCustomers.label],
          ['Returning Customers', data.kpis.returningCustomers.current, data.kpis.returningCustomers.previous, data.kpis.returningCustomers.label],
          ['Net Stamps Issued', data.kpis.netStampsIssued.current, data.kpis.netStampsIssued.previous, data.kpis.netStampsIssued.label],
          ['Completed Cards', data.kpis.completedCards.current, data.kpis.completedCards.previous, data.kpis.completedCards.label],
          ['Rewards Redeemed (Net)', data.kpis.rewardsRedeemed.current, data.kpis.rewardsRedeemed.previous, data.kpis.rewardsRedeemed.label],
          ['Coupons Claimed', data.kpis.couponsClaimed.current, data.kpis.couponsClaimed.previous, data.kpis.couponsClaimed.label],
          ['Coupons Redeemed (Net)', data.kpis.couponsRedeemed.current, data.kpis.couponsRedeemed.previous, data.kpis.couponsRedeemed.label],
          ['Net Recorded Discount Value (PHP)', data.kpis.recordedDiscountValue.current.toFixed(2), data.kpis.recordedDiscountValue.previous.toFixed(2), data.kpis.recordedDiscountValue.label],
          ['Qualified Referrals', data.kpis.qualifiedReferrals.current, data.kpis.qualifiedReferrals.previous, data.kpis.qualifiedReferrals.label],
        ],
        emptyMessage: 'No overview metrics recorded for the selected filters.',
        filenameSlug: 'business-overview',
      };
    }

    case 'customer_activity': {
      const data = await fetchCustomerInsights({ actorId, businessId, filters, now });
      return {
        reportType,
        title: 'Customer Activity Report',
        subtitle: `Period: ${data.meta.dateRange.label} (${data.meta.timezone})`,
        meta: data.meta,
        summaryPairs: [
          { label: 'Active Customers', value: formatNumber(data.kpis.activeCustomersInPeriod.current) },
          { label: 'New Customers', value: formatNumber(data.kpis.newCustomersInPeriod.current) },
          { label: 'Returning Customers', value: formatNumber(data.kpis.returningCustomersInPeriod.current) },
          { label: 'Engagement Rate', value: `${data.kpis.engagementRate.toFixed(1)}%` },
        ],
        columns: ['Customer', 'Type', 'Qualifying Events', 'Net Stamps', 'Cards Completed', 'Rewards Redeemed', 'Coupons Redeemed', 'Last Activity'],
        rows: data.topCustomers.map((c) => [
          c.customerDisplayName,
          c.isNewInPeriod ? 'New' : 'Returning',
          c.qualifyingEventsCount,
          c.netStampsCount,
          c.completedCardsCount,
          c.rewardsRedeemedCount,
          c.couponsRedeemedCount,
          c.lastActivityAt,
        ]),
        emptyMessage: 'No customer activity found for the selected filters.',
        filenameSlug: 'customer-activity',
      };
    }

    case 'customer_retention': {
      const data = await fetchCustomerInsights({ actorId, businessId, filters, now });
      return {
        reportType,
        title: 'Customer Retention Cohort Report',
        subtitle: `Monthly cohorts in ${data.meta.timezone}`,
        meta: data.meta,
        summaryPairs: [
          { label: 'All-Time Unique Customers', value: formatNumber(data.kpis.totalUniqueCustomersAllTime) },
          { label: 'Cohort Rows', value: formatNumber(data.cohorts.length) },
        ],
        columns: ['Cohort Month', 'Cohort Size', 'M0', 'M1', 'M2', 'M3', 'M4', 'M5'],
        rows: data.cohorts.map((c) => [
          c.cohortLabel,
          c.cohortSize,
          ...c.cells.map((cell) =>
            cell.isIncomplete && cell.retentionRate === null
              ? 'Incomplete'
              : cell.retentionRate === null
                ? '—'
                : `${cell.retentionRate.toFixed(1)}%${cell.isIncomplete ? ' (in progress)' : ''}`
          ),
        ]),
        emptyMessage: 'No cohort data recorded yet.',
        filenameSlug: 'customer-retention',
      };
    }

    case 'loyalty_stamps': {
      const data = await fetchLoyaltyPerformance({ actorId, businessId, filters, now });
      const rows: Array<Array<string | number>> = [];
      if (getAnalyticsDataMode() === 'local') {
        const stampStore = readLocalStampStore();
        stampStore.transactions
          .filter((t) => {
            if (t.business_id !== businessId) return false;
            if (!isInDateRange(t.created_at, data.meta.dateRange)) return false;
            if (data.meta.appliedBranchId !== 'all' && t.branch_id !== data.meta.appliedBranchId) return false;
            if (!data.meta.authorizedBranchIds.includes(t.branch_id)) return false;
            if (filters.campaignId !== 'all' && t.campaign_id !== filters.campaignId) return false;
            return true;
          })
          .forEach((t) => {
            rows.push([
              t.transaction_ref,
              t.created_at,
              t.transaction_type,
              t.branch_name,
              t.campaign_name,
              t.customer_display_name,
              t.transaction_type === 'STAMP_ISSUED' ? Math.abs(t.stamp_delta || 1) : -Math.abs(t.stamp_delta || 1),
              t.actor_name,
              t.reversal_reason || '',
            ]);
          });
      }
      return {
        reportType,
        title: 'Loyalty Stamp Activity Report',
        subtitle: `Period: ${data.meta.dateRange.label} (${data.meta.timezone})`,
        meta: data.meta,
        summaryPairs: [
          { label: 'Gross Stamps Issued', value: formatNumber(data.kpis.stampsIssuedGross.current) },
          { label: 'Stamps Reversed', value: formatNumber(data.kpis.stampsReversed) },
          { label: 'Net Stamps', value: formatNumber(data.kpis.stampsNet.current) },
          { label: 'Completed Cards', value: formatNumber(data.kpis.completedCards.current) },
        ],
        columns: ['Reference', 'Timestamp (UTC)', 'Type', 'Branch', 'Campaign', 'Customer', 'Stamp Delta', 'Actor', 'Reversal Reason'],
        rows,
        emptyMessage: 'No stamp transactions match the selected filters.',
        filenameSlug: 'loyalty-stamps',
      };
    }

    case 'reward_redemptions': {
      const data = await fetchLoyaltyPerformance({ actorId, businessId, filters, now });
      const rows: Array<Array<string | number>> = [];
      if (getAnalyticsDataMode() === 'local') {
        const rewardStore = readLocalRewardStore();
        rewardStore.redemptions
          .filter((r) => {
            if (r.business_id !== businessId) return false;
            if (!isInDateRange(r.created_at, data.meta.dateRange)) return false;
            if (data.meta.appliedBranchId !== 'all' && r.branch_id !== data.meta.appliedBranchId) return false;
            if (!data.meta.authorizedBranchIds.includes(r.branch_id)) return false;
            if (filters.campaignId !== 'all' && r.campaign_id !== filters.campaignId) return false;
            if (filters.rewardType !== 'all' && r.reward_snapshot.reward_type !== filters.rewardType) return false;
            return true;
          })
          .forEach((r) => {
            rows.push([
              r.transaction_reference,
              r.created_at,
              r.transaction_type,
              r.branch_name,
              r.campaign_name,
              r.reward_snapshot.reward_name,
              r.customer_display_name,
              r.operator_name,
              r.reversal_reason || '',
            ]);
          });
      }
      return {
        reportType,
        title: 'Reward Redemption Report',
        subtitle: `Period: ${data.meta.dateRange.label} (${data.meta.timezone})`,
        meta: data.meta,
        summaryPairs: [
          { label: 'Gross Redeemed', value: formatNumber(data.kpis.rewardsRedeemedGross) },
          { label: 'Reversed', value: formatNumber(data.kpis.rewardsReversed) },
          { label: 'Net Redeemed', value: formatNumber(data.kpis.rewardsRedeemedNet.current) },
        ],
        columns: ['Reference', 'Timestamp (UTC)', 'Type', 'Branch', 'Campaign', 'Reward', 'Customer', 'Operator', 'Reversal Reason'],
        rows,
        emptyMessage: 'No reward redemptions match the selected filters.',
        filenameSlug: 'reward-redemptions',
      };
    }

    case 'promotion_performance': {
      const data = await fetchPromotionAnalytics({ actorId, businessId, filters, now });
      return {
        reportType,
        title: 'Promotion Performance Report',
        subtitle: `Period: ${data.meta.dateRange.label} (${data.meta.timezone})`,
        meta: data.meta,
        summaryPairs: [
          { label: 'Coupons Claimed', value: formatNumber(data.kpis.couponsClaimed.current) },
          { label: 'Net Redeemed', value: formatNumber(data.kpis.couponsRedeemedNet.current) },
          { label: 'Claim-Cohort Conversion', value: formatPct(data.kpis.claimCohortConversionPct) },
          { label: 'Net Recorded Discount', value: formatPeso(data.kpis.netDiscountPhp.current) },
        ],
        columns: ['Promotion', 'Type', 'Status', 'Claims in Period', 'Net Redemptions', 'Claim-Cohort Conv %', 'Gross Discount (PHP)', 'Reversed (PHP)', 'Net Discount (PHP)'],
        rows: data.promotions.map((p) => [
          p.title,
          p.promotionType,
          p.status,
          p.claimsInPeriod,
          p.redemptionsInPeriodNet,
          p.claimCohortConversionPct === null ? '—' : `${p.claimCohortConversionPct.toFixed(1)}%`,
          p.grossDiscountPhp.toFixed(2),
          p.reversedDiscountPhp.toFixed(2),
          p.netDiscountPhp.toFixed(2),
        ]),
        emptyMessage: 'No promotions match the selected filters.',
        filenameSlug: 'promotion-performance',
      };
    }

    case 'coupon_redemptions': {
      const data = await fetchPromotionAnalytics({ actorId, businessId, filters, now });
      const rows: Array<Array<string | number>> = [];
      if (getAnalyticsDataMode() === 'local') {
        const promoStore = readLocalPromotionStore();
        promoStore.redemptions
          .filter((cr) => {
            if (cr.business_id !== businessId) return false;
            if (!isInDateRange(cr.created_at, data.meta.dateRange)) return false;
            if (data.meta.appliedBranchId !== 'all' && cr.branch_id !== data.meta.appliedBranchId) return false;
            if (!data.meta.authorizedBranchIds.includes(cr.branch_id)) return false;
            if (filters.promotionId !== 'all' && cr.promotion_id !== filters.promotionId) return false;
            if (filters.promotionType !== 'all' && cr.promotion_snapshot.promotion_type !== filters.promotionType) return false;
            return true;
          })
          .forEach((cr) => {
            rows.push([
              cr.transaction_reference,
              cr.created_at,
              cr.transaction_type,
              cr.coupon_code,
              cr.promotion_snapshot.title,
              cr.branch_name,
              cr.customer_display_name,
              cr.purchase_amount !== null ? cr.purchase_amount.toFixed(2) : '',
              cr.discount_amount.toFixed(2),
              cr.operator_name,
              cr.reversal_reason || '',
            ]);
          });
      }
      return {
        reportType,
        title: 'Coupon Redemption Report',
        subtitle: `Period: ${data.meta.dateRange.label} (${data.meta.timezone})`,
        meta: data.meta,
        summaryPairs: [
          { label: 'Gross Redeemed', value: formatNumber(data.kpis.couponsRedeemedGross) },
          { label: 'Reversed', value: formatNumber(data.kpis.couponsReversed) },
          { label: 'Net Recorded Discount', value: formatPeso(data.kpis.netDiscountPhp.current) },
        ],
        columns: ['Reference', 'Timestamp (UTC)', 'Type', 'Coupon Code', 'Promotion', 'Branch', 'Customer', 'Recorded Purchase (PHP)', 'Recorded Discount (PHP)', 'Operator', 'Reversal Reason'],
        rows,
        emptyMessage: 'No coupon redemptions match the selected filters.',
        filenameSlug: 'coupon-redemptions',
      };
    }

    case 'referral_performance': {
      const data = await fetchReferralAnalytics({ actorId, businessId, filters, now });
      return {
        reportType,
        title: 'Referral Performance Report',
        subtitle: `Period: ${data.meta.dateRange.label} (${data.meta.timezone})`,
        meta: data.meta,
        summaryPairs: [
          { label: 'Recorded Referrals', value: formatNumber(data.kpis.referralsRecorded.current) },
          { label: 'Qualified', value: formatNumber(data.kpis.qualifiedReferrals.current) },
          { label: 'Rewarded', value: formatNumber(data.kpis.rewardedReferrals.current) },
          { label: 'Qualification Rate', value: formatPct(data.kpis.qualificationRatePct) },
        ],
        columns: ['Campaign', 'Active', 'Recorded', 'Pending', 'Qualified', 'Rewarded', 'Expired', 'Rejected', 'Qualification Rate', 'Reward Rate'],
        rows: data.campaigns.map((c) => [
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
        ]),
        emptyMessage: 'No referral campaign activity recorded for the selected period.',
        filenameSlug: 'referral-performance',
      };
    }

    case 'branch_comparison': {
      const data = await fetchBranchAnalytics({ actorId, businessId, filters, now });
      return {
        reportType,
        title: 'Branch Comparison Report',
        subtitle: `Period: ${data.meta.dateRange.label} (${data.meta.timezone})`,
        meta: data.meta,
        summaryPairs: [
          { label: 'Authorized Branches', value: formatNumber(data.branches.length) },
        ],
        columns: ['Branch', 'Code', 'Municipality', 'Province', 'Unique Customers*', 'Net Stamps', 'Rewards Redeemed', 'Coupons Redeemed', 'Net Recorded Discount (PHP)'],
        rows: data.branches.map((b) => [
          b.branchName,
          b.branchCode,
          b.municipality,
          b.province,
          b.uniqueCustomers,
          b.netStamps,
          b.rewardsRedeemedNet,
          b.couponsRedeemedNet,
          b.netDiscountPhp.toFixed(2),
        ]),
        emptyMessage: 'No branch data available for the selected filters.',
        filenameSlug: 'branch-comparison',
      };
    }

    case 'recorded_discounts': {
      const data = await fetchPromotionAnalytics({ actorId, businessId, filters, now });
      return {
        reportType,
        title: 'Recorded Discount Value Report',
        subtitle: `Period: ${data.meta.dateRange.label} (${data.meta.timezone}) — Not verified sales revenue`,
        meta: data.meta,
        summaryPairs: [
          { label: 'Gross Recorded Discount', value: formatPeso(data.kpis.grossDiscountPhp) },
          { label: 'Reversed Discount', value: formatPeso(data.kpis.reversedDiscountPhp) },
          { label: 'Net Recorded Discount', value: formatPeso(data.kpis.netDiscountPhp.current) },
          { label: 'Recorded Purchase Amount', value: formatPeso(data.kpis.recordedPurchaseAmountPhp) },
        ],
        columns: ['Branch', 'Net Coupon Redemptions', 'Gross Discount (PHP)', 'Reversed Discount (PHP)', 'Net Discount (PHP)', 'Recorded Purchase Amount (PHP)'],
        rows: data.discountsByBranch.map((b) => [
          b.branchName,
          b.redemptionCountNet,
          b.grossDiscountPhp.toFixed(2),
          b.reversedDiscountPhp.toFixed(2),
          b.netDiscountPhp.toFixed(2),
          b.recordedPurchaseAmountPhp.toFixed(2),
        ]),
        emptyMessage: 'No recorded discount transactions match the selected filters.',
        filenameSlug: 'recorded-discounts',
      };
    }
  }
}
