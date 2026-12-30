import type { RewardType } from '@/src/types/loyalty';
import type { PromotionCampaignType } from '@/src/types/promotion';

export type AnalyticsPermissionKey =
  | 'analytics.view'
  | 'analytics.customers'
  | 'analytics.loyalty'
  | 'analytics.promotions'
  | 'analytics.referrals'
  | 'analytics.branches'
  | 'analytics.export'
  | 'analytics.reports';

export const ANALYTICS_PERMISSION_KEYS: AnalyticsPermissionKey[] = [
  'analytics.view',
  'analytics.customers',
  'analytics.loyalty',
  'analytics.promotions',
  'analytics.referrals',
  'analytics.branches',
  'analytics.export',
  'analytics.reports',
];

export type AnalyticsDataMode = 'local' | 'supabase';

export type AnalyticsDatePreset =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'this_year'
  | 'custom';

export const ANALYTICS_DATE_PRESET_LABELS: Record<AnalyticsDatePreset, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  last_7_days: 'Last 7 Days',
  last_30_days: 'Last 30 Days',
  this_month: 'This Month',
  last_month: 'Last Month',
  this_quarter: 'This Quarter',
  this_year: 'This Year',
  custom: 'Custom Range',
};

export interface AnalyticsDateRange {
  preset: AnalyticsDatePreset;
  /** YYYY-MM-DD in Asia/Manila (inclusive start date) */
  startDate: string;
  /** YYYY-MM-DD in Asia/Manila (inclusive end date for UI display) */
  endDate: string;
  /** UTC ISO string (inclusive lower bound: timestamp >= startUtc) */
  startUtc: string;
  /** UTC ISO string (exclusive upper bound: timestamp < endUtc) */
  endUtc: string;
  /** Number of calendar days in Asia/Manila covered by the range */
  dayCount: number;
  /** Friendly range label */
  label: string;
  /** Timezone used for boundaries */
  timezone: 'Asia/Manila';
}

export interface AnalyticsFilterState {
  datePreset: AnalyticsDatePreset;
  customStartDate?: string;
  customEndDate?: string;
  branchId: string; // 'all' or specific branch UUID
  campaignId: string; // 'all' or specific loyalty campaign UUID
  promotionId: string; // 'all' or specific promotion UUID
  rewardType: 'all' | RewardType;
  promotionType: 'all' | PromotionCampaignType;
  granularity: 'day' | 'week' | 'month';
}

export const DEFAULT_ANALYTICS_FILTERS: AnalyticsFilterState = {
  datePreset: 'last_30_days',
  branchId: 'all',
  campaignId: 'all',
  promotionId: 'all',
  rewardType: 'all',
  promotionType: 'all',
  granularity: 'day',
};

export type ComparisonDirection = 'up' | 'down' | 'flat' | 'no_baseline';
export type ComparisonSentiment = 'positive' | 'negative' | 'neutral';

export interface KpiComparison {
  current: number;
  previous: number;
  delta: number;
  percentChange: number | null; // null when previous === 0
  direction: ComparisonDirection;
  sentiment: ComparisonSentiment;
  label: string; // e.g., "+12.5%", "-4.0%", "0.0%", "No previous baseline"
}

export interface MetricDefinition {
  key: string;
  name: string;
  shortLabel: string;
  description: string;
  unit: 'count' | 'currency_php' | 'percentage' | 'ratio';
  qualifyingEvents: string;
  reversalRule: string;
  higherIsBetter: boolean | null; // null = neutral interpretation
}

export interface TimeSeriesPoint {
  bucketKey: string;
  label: string;
  date: string;
  [key: string]: string | number;
}

export interface AnalyticsMeta {
  dataMode: AnalyticsDataMode;
  timezone: 'Asia/Manila';
  currency: 'PHP';
  businessId: string;
  businessName: string;
  authorizedBranchIds: string[];
  appliedBranchId: string;
  appliedFilters: AnalyticsFilterState;
  dateRange: AnalyticsDateRange;
  previousDateRange: AnalyticsDateRange;
  generatedAt: string;
  methodologyNotes: string[];
}

// =============================================================================
// Executive Overview
// =============================================================================
export interface ExecutiveOverviewData {
  meta: AnalyticsMeta;
  kpis: {
    uniqueCustomers: KpiComparison;
    newCustomers: KpiComparison;
    returningCustomers: KpiComparison;
    netStampsIssued: KpiComparison;
    completedCards: KpiComparison;
    rewardsRedeemed: KpiComparison;
    couponsClaimed: KpiComparison;
    couponsRedeemed: KpiComparison;
    recordedDiscountValue: KpiComparison; // Net PHP
    qualifiedReferrals: KpiComparison;
  };
  activityTrend: TimeSeriesPoint[];
  snapshot: {
    publishedLoyaltyCampaigns: number;
    activePromotions: number;
    activeBranches: number;
    availableRewardsNow: number;
    reversedStampsInPeriod: number;
    reversedRewardsInPeriod: number;
    reversedCouponsInPeriod: number;
    grossRecordedDiscountPhp: number;
    reversedRecordedDiscountPhp: number;
    recordedPurchaseAmountPhp: number;
  };
}

// =============================================================================
// Customer Insights & Retention
// =============================================================================
export interface CohortRetentionCell {
  monthOffset: number;
  periodLabel: string;
  activeCustomers: number;
  retentionRate: number | null; // null if period is incomplete or cohort size 0
  isIncomplete: boolean;
}

export interface CustomerCohortRow {
  cohortMonth: string; // YYYY-MM in Asia/Manila
  cohortLabel: string;
  cohortSize: number;
  cells: CohortRetentionCell[];
}

export interface CustomerActivitySummaryRow {
  customerId: string;
  customerDisplayName: string;
  firstActivityAt: string;
  lastActivityAt: string;
  qualifyingEventsCount: number;
  netStampsCount: number;
  completedCardsCount: number;
  rewardsRedeemedCount: number;
  couponsRedeemedCount: number;
  isNewInPeriod: boolean;
  isReturningInPeriod: boolean;
}

export interface CustomerInsightsData {
  meta: AnalyticsMeta;
  kpis: {
    totalUniqueCustomersAllTime: number;
    uniqueCustomersInPeriod: KpiComparison;
    newCustomersInPeriod: KpiComparison;
    returningCustomersInPeriod: KpiComparison;
    activeCustomersInPeriod: KpiComparison;
    engagementRate: number; // % of all-time unique customers active in period
    avgQualifyingEventsPerActiveCustomer: number;
    customersWithActiveCards: number;
    customersWithCompletedCards: number;
    customersWhoRedeemedRewards: number;
  };
  newVsReturningTrend: TimeSeriesPoint[];
  cohorts: CustomerCohortRow[];
  topCustomers: CustomerActivitySummaryRow[];
  qualifyingEventDefinitions: string[];
}

// =============================================================================
// Loyalty Card & Reward Performance
// =============================================================================
export interface FunnelStage {
  stageKey: string;
  label: string;
  count: number;
  unitLabel: string; // e.g., "wallet cards", "customers"
  conversionFromPreviousPct: number | null; // null for stage 0 or 0 denominator
  conversionFromStartPct: number | null;
  dropOffCount: number;
  dropOffPct: number | null;
  tooltip: string;
}

export interface CampaignPerformanceRow {
  campaignId: string;
  campaignName: string;
  status: string;
  requiredStamps: number;
  rewardType: string;
  activeEnrollments: number;
  stampsIssuedGross: number;
  stampsReversed: number;
  stampsNet: number;
  completedCards: number;
  rewardsUnlocked: number;
  rewardsRedeemedNet: number;
  rewardsReversed: number;
  completionRatePct: number | null;
  redemptionRatePct: number | null;
}

export interface LoyaltyPerformanceData {
  meta: AnalyticsMeta;
  kpis: {
    publishedCampaigns: number;
    activeEnrollments: number;
    stampsIssuedGross: KpiComparison;
    stampsReversed: number;
    stampsNet: KpiComparison;
    completedCards: KpiComparison;
    rewardsAvailable: number;
    rewardsRedeemedGross: number;
    rewardsReversed: number;
    rewardsRedeemedNet: KpiComparison;
    repeatCyclesCompleted: number;
  };
  activityTrend: TimeSeriesPoint[];
  campaigns: CampaignPerformanceRow[];
  funnel: FunnelStage[];
  funnelCohortNote: string;
}

// =============================================================================
// Promotions, Coupons & Recorded Discount Analytics
// =============================================================================
export interface PromotionPerformanceRow {
  promotionId: string;
  title: string;
  promotionType: PromotionCampaignType;
  status: string;
  claimsInPeriod: number;
  redemptionsInPeriodGross: number;
  redemptionsInPeriodReversed: number;
  redemptionsInPeriodNet: number;
  expiredCouponsInPeriod: number;
  cancelledCouponsInPeriod: number;
  /** Redemptions of coupons that were claimed during the selected period (cohort-consistent) */
  cohortRedeemedFromClaims: number;
  /** cohortRedeemedFromClaims / claimsInPeriod * 100, or null when claimsInPeriod === 0 */
  claimCohortConversionPct: number | null;
  grossDiscountPhp: number;
  reversedDiscountPhp: number;
  netDiscountPhp: number;
  recordedPurchaseAmountPhp: number;
  avgNetDiscountPhp: number | null;
}

export interface DiscountByBranchRow {
  branchId: string;
  branchName: string;
  redemptionCountNet: number;
  grossDiscountPhp: number;
  reversedDiscountPhp: number;
  netDiscountPhp: number;
  recordedPurchaseAmountPhp: number;
}

export interface PromotionAnalyticsData {
  meta: AnalyticsMeta;
  kpis: {
    publishedPromotions: number;
    activePromotions: number;
    couponsClaimed: KpiComparison;
    couponsRedeemedGross: number;
    couponsReversed: number;
    couponsRedeemedNet: KpiComparison;
    couponsExpired: number;
    couponsCancelled: number;
    claimCohortRedeemedCount: number;
    claimCohortConversionPct: number | null;
    grossDiscountPhp: number;
    reversedDiscountPhp: number;
    netDiscountPhp: KpiComparison;
    avgDiscountPhp: number | null;
    recordedPurchaseAmountPhp: number;
  };
  activityTrend: TimeSeriesPoint[];
  discountTrend: TimeSeriesPoint[];
  promotions: PromotionPerformanceRow[];
  topPromotions: PromotionPerformanceRow[];
  lowEngagementPromotions: PromotionPerformanceRow[];
  discountsByBranch: DiscountByBranchRow[];
  nonRevenueDisclaimer: string;
}

// =============================================================================
// Referral Performance Analytics
// =============================================================================
export interface ReferralCampaignPerformanceRow {
  campaignId: string;
  campaignName: string;
  isActive: boolean;
  recordedCount: number;
  pendingCount: number;
  qualifiedCount: number;
  rewardedCount: number;
  expiredCount: number;
  rejectedCount: number;
  qualificationRatePct: number | null;
  rewardRatePct: number | null;
}

export interface ReferralAnalyticsData {
  meta: AnalyticsMeta;
  kpis: {
    uniqueCodesGenerated: number;
    referralsRecorded: KpiComparison;
    pendingReferrals: number;
    qualifiedReferrals: KpiComparison;
    rewardedReferrals: KpiComparison;
    expiredReferrals: number;
    rejectedReferrals: number;
    qualificationRatePct: number | null;
    rewardRatePct: number | null;
  };
  activityTrend: TimeSeriesPoint[];
  funnel: FunnelStage[];
  campaigns: ReferralCampaignPerformanceRow[];
  trackingLimitationNote: string;
}

// =============================================================================
// Branch & Geographic Comparison
// =============================================================================
export type BranchRankingMetric =
  | 'netStamps'
  | 'rewardsRedeemedNet'
  | 'couponsRedeemedNet'
  | 'netDiscountPhp'
  | 'uniqueCustomers';

export interface BranchComparisonRow {
  branchId: string;
  branchName: string;
  branchCode: string;
  municipality: string;
  province: string;
  status: string;
  isMainBranch: boolean;
  uniqueCustomers: number;
  netStamps: number;
  stampsReversed: number;
  rewardsRedeemedNet: number;
  rewardsReversed: number;
  couponsRedeemedNet: number;
  couponsReversed: number;
  grossDiscountPhp: number;
  reversedDiscountPhp: number;
  netDiscountPhp: number;
  recordedPurchaseAmountPhp: number;
  activeStaffCount: number;
}

export interface LocationBreakdownRow {
  key: string;
  municipality: string;
  province: string;
  region: string;
  businessCount: number;
  branchCount: number;
  customerCount: number;
  netStamps: number;
  rewardsRedeemedNet: number;
  couponsRedeemedNet: number;
}

export interface BranchAnalyticsData {
  meta: AnalyticsMeta;
  branches: BranchComparisonRow[];
  municipalityBreakdown: LocationBreakdownRow[];
  overlapNote: string;
}

// =============================================================================
// Reports & Export Center (10 Reports)
// =============================================================================
export type AnalyticsReportType =
  | 'business_overview'
  | 'customer_activity'
  | 'customer_retention'
  | 'loyalty_stamps'
  | 'reward_redemptions'
  | 'promotion_performance'
  | 'coupon_redemptions'
  | 'referral_performance'
  | 'branch_comparison'
  | 'recorded_discounts';

export interface ReportDefinitionMeta {
  type: AnalyticsReportType;
  title: string;
  description: string;
  requiredPermission: AnalyticsPermissionKey;
  availableFilters: Array<'branch' | 'campaign' | 'promotion' | 'rewardType' | 'promotionType'>;
}

export interface GeneratedReportResult {
  reportType: AnalyticsReportType;
  title: string;
  subtitle: string;
  meta: AnalyticsMeta;
  summaryPairs: Array<{ label: string; value: string }>;
  columns: string[];
  rows: Array<Array<string | number>>;
  emptyMessage: string;
  filenameSlug: string;
}

// =============================================================================
// Super Admin Platform Analytics (Phase 9 — no subscription revenue)
// =============================================================================
export interface SuperAdminBusinessMetricRow {
  businessId: string;
  businessName: string;
  category: string;
  municipality: string;
  province: string;
  status: string;
  branchCount: number;
  publishedCampaigns: number;
  activePromotions: number;
  netStamps: number;
  rewardsRedeemedNet: number;
  couponsRedeemedNet: number;
  qualifiedReferrals: number;
  createdAt: string;
}

export interface SuperAdminPlatformAnalyticsData {
  dataMode: AnalyticsDataMode;
  dateRange: AnalyticsDateRange;
  previousDateRange: AnalyticsDateRange;
  generatedAt: string;
  kpis: {
    registeredBusinessesTotal: number;
    activeBusinessesTotal: number;
    totalBranches: number;
    registeredCustomersTotal: number;
    activeCustomersInPeriod: KpiComparison;
    loyaltyCampaignsPublished: number;
    netStampsInPeriod: KpiComparison;
    rewardsRedeemedNetInPeriod: KpiComparison;
    couponsClaimedInPeriod: KpiComparison;
    couponsRedeemedNetInPeriod: KpiComparison;
    qualifiedReferralsInPeriod: KpiComparison;
  };
  activityTrend: TimeSeriesPoint[];
  categoryBreakdown: Array<{ name: string; count: number }>;
  locationBreakdown: LocationBreakdownRow[];
  businessRows: SuperAdminBusinessMetricRow[];
  nonBillingNote: string;
}
