import { isSupabaseConfigured, mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readLocalDb } from '@/src/services/localDb';
import { resolveActorBusinessAccess } from '@/src/services/businessStore';
import type {
  AnalyticsDataMode,
  AnalyticsDatePreset,
  AnalyticsDateRange,
  AnalyticsFilterState,
  AnalyticsMeta,
  AnalyticsPermissionKey,
  KpiComparison,
  MetricDefinition,
  TimeSeriesPoint,
} from '@/src/types/analytics';

/** Philippines uses Asia/Manila (UTC+8) with no daylight saving time. */
export const MANILA_TZ = 'Asia/Manila' as const;
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getAnalyticsDataMode(): AnalyticsDataMode {
  return isSupabaseConfigured ? 'supabase' : 'local';
}

export function requireAnalyticsSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

export async function callAnalyticsRpc<T>(
  rpcName: string,
  params: Record<string, unknown>
): Promise<T> {
  const client = requireAnalyticsSupabase();
  const { data, error } = await client.rpc(rpcName, params);
  if (error) throw new Error(mapAuthError(error));
  return data as T;
}

// =============================================================================
// Centralized Metric Definitions (Single Source of Truth)
// =============================================================================
export const METRIC_DEFINITIONS: Record<string, MetricDefinition> = {
  uniqueCustomers: {
    key: 'uniqueCustomers',
    name: 'Unique Customers',
    shortLabel: 'Unique Customers',
    description: 'Distinct customers who completed at least one qualifying event in the selected period.',
    unit: 'count',
    qualifyingEvents: 'Loyalty card enrollment, net-valid stamp issued, reward redemption, coupon claim/redemption, or referral recorded.',
    reversalRule: 'Reversed stamps, reversed rewards, and reversed coupon redemptions are excluded as qualifying activity.',
    higherIsBetter: true,
  },
  newCustomers: {
    key: 'newCustomers',
    name: 'New Customers',
    shortLabel: 'New Customers',
    description: 'Distinct customers whose very first qualifying event with this business occurred within the selected period.',
    unit: 'count',
    qualifyingEvents: 'First-ever enrollment, valid stamp, reward redemption, or coupon claim/redemption at this business.',
    reversalRule: 'Evaluated from valid non-reversed records.',
    higherIsBetter: true,
  },
  returningCustomers: {
    key: 'returningCustomers',
    name: 'Returning Customers',
    shortLabel: 'Returning Customers',
    description: 'Distinct customers active in the selected period whose first qualifying event occurred before the period started.',
    unit: 'count',
    qualifyingEvents: 'Any valid stamp, reward redemption, or coupon activity by a previously seen customer.',
    reversalRule: 'Reversed transactions are excluded.',
    higherIsBetter: true,
  },
  netStampsIssued: {
    key: 'netStampsIssued',
    name: 'Net Stamps Issued',
    shortLabel: 'Net Stamps',
    description: 'Total stamps issued minus reversed stamps within the selected period.',
    unit: 'count',
    qualifyingEvents: 'STAMP_ISSUED minus STAMP_REVERSED ledger entries.',
    reversalRule: 'Compensating reversal entries subtract from gross issued stamps.',
    higherIsBetter: true,
  },
  completedCards: {
    key: 'completedCards',
    name: 'Completed Cards',
    shortLabel: 'Completed Cards',
    description: 'Loyalty card cycles that reached their required stamp count and unlocked a reward in the selected period.',
    unit: 'count',
    qualifyingEvents: 'Unlocked reward records with unlocked_at inside the selected period.',
    reversalRule: 'Cancelled reward records are excluded.',
    higherIsBetter: true,
  },
  rewardsRedeemed: {
    key: 'rewardsRedeemed',
    name: 'Rewards Redeemed',
    shortLabel: 'Rewards Redeemed',
    description: 'Net valid reward redemptions (REWARD_REDEEMED minus REWARD_REVERSED) in the selected period.',
    unit: 'count',
    qualifyingEvents: 'Immutable reward redemption ledger entries.',
    reversalRule: 'Reversed redemptions subtract from gross count.',
    higherIsBetter: true,
  },
  couponsClaimed: {
    key: 'couponsClaimed',
    name: 'Coupons Claimed',
    shortLabel: 'Coupons Claimed',
    description: 'Digital coupons claimed by customers during the selected period.',
    unit: 'count',
    qualifyingEvents: 'Customer coupon records with claimed_at inside the selected period.',
    reversalRule: 'Cancelled claims remain tracked separately.',
    higherIsBetter: true,
  },
  couponsRedeemed: {
    key: 'couponsRedeemed',
    name: 'Coupons Redeemed',
    shortLabel: 'Coupons Redeemed',
    description: 'Net valid coupon redemptions (COUPON_REDEEMED minus COUPON_REVERSED) in the selected period.',
    unit: 'count',
    qualifyingEvents: 'Immutable coupon redemption ledger entries.',
    reversalRule: 'Reversed redemptions subtract from gross count.',
    higherIsBetter: true,
  },
  recordedDiscountValue: {
    key: 'recordedDiscountValue',
    name: 'Net Recorded Discount Value',
    shortLabel: 'Recorded Discounts',
    description: 'Total peso discount value recorded on valid coupon redemptions minus reversed discounts. Not verified sales revenue.',
    unit: 'currency_php',
    qualifyingEvents: 'COUPON_REDEEMED discount_amount minus COUPON_REVERSED discount_amount.',
    reversalRule: 'Calculated in integer centavos to avoid floating-point drift.',
    higherIsBetter: null, // Neutral — higher discount spend isn't universally "better" or "worse"
  },
  qualifiedReferrals: {
    key: 'qualifiedReferrals',
    name: 'Qualified Referrals',
    shortLabel: 'Qualified Referrals',
    description: 'Referrals that met their qualification rule (QUALIFIED or REWARDED) during the selected period.',
    unit: 'count',
    qualifyingEvents: 'Referral transactions with qualified_at in period (excluding rejected/expired).',
    reversalRule: 'Rejected and expired referrals are tracked separately.',
    higherIsBetter: true,
  },
};

// =============================================================================
// Integer-Centavo Currency Arithmetic (Exact Decimal Safety)
// =============================================================================
export function toCentavos(amount: number | null | undefined): number {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

export function fromCentavos(centavos: number): number {
  if (!Number.isFinite(centavos)) return 0;
  return Math.round(centavos) / 100;
}

export function formatPeso(amount: number | null | undefined): string {
  const safe = amount !== null && amount !== undefined && Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatNumber(value: number | null | undefined): string {
  const safe = value !== null && value !== undefined && Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-PH').format(safe);
}

export function formatPct(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toFixed(digits)}%`;
}

// =============================================================================
// Asia/Manila (UTC+8) Date Boundary & Time-Series Helpers
// =============================================================================
export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Converts a UTC timestamp string or Date to its YYYY-MM-DD calendar date in Asia/Manila. */
export function toManilaDateString(input: string | Date | number): string {
  const ms = typeof input === 'number' ? input : new Date(input).getTime();
  if (!Number.isFinite(ms)) return '1970-01-01';
  const shifted = new Date(ms + MANILA_OFFSET_MS);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
}

/** Converts a UTC timestamp to YYYY-MM in Asia/Manila. */
export function toManilaMonthString(input: string | Date | number): string {
  return toManilaDateString(input).slice(0, 7);
}

/** Converts YYYY-MM-DD in Asia/Manila to UTC start-of-day ISO string (00:00:00+08:00). */
export function manilaDateStartToUtcIso(dateStr: string): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!parts) {
    throw new Error(`Invalid date format "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const y = Number(parts[1]);
  const m = Number(parts[2]);
  const d = Number(parts[3]);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
    throw new Error(`Invalid calendar date "${dateStr}".`);
  }
  return new Date(Date.UTC(y, m - 1, d) - MANILA_OFFSET_MS).toISOString();
}

export function addManilaDays(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + deltaDays * DAY_MS);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function diffManilaDaysInclusive(startDate: string, endDate: string): number {
  const s = new Date(manilaDateStartToUtcIso(startDate)).getTime();
  const e = new Date(manilaDateStartToUtcIso(endDate)).getTime();
  return Math.round((e - s) / DAY_MS) + 1;
}

export function resolveManilaDateRange(
  preset: AnalyticsDatePreset,
  customStartDate?: string,
  customEndDate?: string,
  nowInput?: Date | string | number
): AnalyticsDateRange {
  const todayStr = toManilaDateString(nowInput ?? Date.now());
  const [ty, tm] = todayStr.split('-').map(Number);

  let startDate = todayStr;
  let endDate = todayStr;

  switch (preset) {
    case 'today':
      startDate = todayStr;
      endDate = todayStr;
      break;
    case 'yesterday':
      startDate = addManilaDays(todayStr, -1);
      endDate = startDate;
      break;
    case 'last_7_days':
      startDate = addManilaDays(todayStr, -6);
      endDate = todayStr;
      break;
    case 'last_30_days':
      startDate = addManilaDays(todayStr, -29);
      endDate = todayStr;
      break;
    case 'this_month':
      startDate = `${ty}-${pad2(tm)}-01`;
      endDate = todayStr;
      break;
    case 'last_month': {
      const firstOfThisMonth = `${ty}-${pad2(tm)}-01`;
      endDate = addManilaDays(firstOfThisMonth, -1);
      startDate = `${endDate.slice(0, 7)}-01`;
      break;
    }
    case 'this_quarter': {
      const qStartMonth = Math.floor((tm - 1) / 3) * 3 + 1;
      startDate = `${ty}-${pad2(qStartMonth)}-01`;
      endDate = todayStr;
      break;
    }
    case 'this_year':
      startDate = `${ty}-01-01`;
      endDate = todayStr;
      break;
    case 'custom': {
      if (!customStartDate || !customEndDate) {
        throw new Error('Both start date and end date are required for a custom range.');
      }
      // Validate format & real calendar date
      manilaDateStartToUtcIso(customStartDate);
      manilaDateStartToUtcIso(customEndDate);
      if (customStartDate > customEndDate) {
        throw new Error('Start date cannot be later than end date.');
      }
      const span = diffManilaDaysInclusive(customStartDate, customEndDate);
      if (span > 731) {
        throw new Error('Custom date range cannot exceed 2 years (731 days).');
      }
      startDate = customStartDate;
      endDate = customEndDate;
      break;
    }
  }

  const startUtc = manilaDateStartToUtcIso(startDate);
  const endExclusiveDate = addManilaDays(endDate, 1);
  const endUtc = manilaDateStartToUtcIso(endExclusiveDate);
  const dayCount = diffManilaDaysInclusive(startDate, endDate);

  return {
    preset,
    startDate,
    endDate,
    startUtc,
    endUtc,
    dayCount,
    label: startDate === endDate ? startDate : `${startDate} to ${endDate}`,
    timezone: MANILA_TZ,
  };
}

export function getPreviousDateRange(range: AnalyticsDateRange): AnalyticsDateRange {
  const prevEndDate = addManilaDays(range.startDate, -1);
  const prevStartDate = addManilaDays(prevEndDate, -(range.dayCount - 1));
  return {
    preset: 'custom',
    startDate: prevStartDate,
    endDate: prevEndDate,
    startUtc: manilaDateStartToUtcIso(prevStartDate),
    endUtc: manilaDateStartToUtcIso(addManilaDays(prevEndDate, 1)),
    dayCount: range.dayCount,
    label: prevStartDate === prevEndDate ? prevStartDate : `${prevStartDate} to ${prevEndDate}`,
    timezone: MANILA_TZ,
  };
}

/** Inclusive lower bound, exclusive upper bound check: [startUtc, endUtc) */
export function isInDateRange(timestampIso: string | null | undefined, range: AnalyticsDateRange): boolean {
  if (!timestampIso) return false;
  const ms = new Date(timestampIso).getTime();
  if (!Number.isFinite(ms)) return false;
  const startMs = new Date(range.startUtc).getTime();
  const endMs = new Date(range.endUtc).getTime();
  return ms >= startMs && ms < endMs;
}

export function isBeforeDateRange(timestampIso: string | null | undefined, range: AnalyticsDateRange): boolean {
  if (!timestampIso) return false;
  const ms = new Date(timestampIso).getTime();
  if (!Number.isFinite(ms)) return false;
  return ms < new Date(range.startUtc).getTime();
}

export function getBucketKey(
  timestampIso: string,
  granularity: 'day' | 'week' | 'month'
): { key: string; label: string; date: string } {
  const dateStr = toManilaDateString(timestampIso);
  if (granularity === 'month') {
    const key = dateStr.slice(0, 7);
    const [y, m] = key.split('-').map(Number);
    const label = new Intl.DateTimeFormat('en-PH', {
      timeZone: MANILA_TZ,
      month: 'short',
      year: 'numeric',
    }).format(new Date(Date.UTC(y, m - 1, 15)));
    return { key, label, date: `${key}-01` };
  }
  if (granularity === 'week') {
    const [y, m, d] = dateStr.split('-').map(Number);
    const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
    const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
    const weekStart = addManilaDays(dateStr, diffToMonday);
    return { key: weekStart, label: `Wk ${weekStart.slice(5)}`, date: weekStart };
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const label = new Intl.DateTimeFormat('en-PH', {
    timeZone: MANILA_TZ,
    month: 'short',
    day: 'numeric',
  }).format(new Date(Date.UTC(y, m - 1, d, 12)));
  return { key: dateStr, label, date: dateStr };
}

export function createEmptySeriesBuckets(
  range: AnalyticsDateRange,
  granularity: 'day' | 'week' | 'month',
  initialMetrics: Record<string, number>
): Map<string, TimeSeriesPoint> {
  const map = new Map<string, TimeSeriesPoint>();
  // Avoid creating thousands of empty daily buckets on huge ranges
  const effectiveStep = granularity === 'day' && range.dayCount > 120 ? 'week' : granularity;
  let cursor = range.startDate;
  while (cursor <= range.endDate) {
    const b = getBucketKey(`${cursor}T04:00:00.000Z`, effectiveStep);
    if (!map.has(b.key)) {
      map.set(b.key, {
        bucketKey: b.key,
        label: b.label,
        date: b.date,
        ...initialMetrics,
      });
    }
    cursor = addManilaDays(cursor, 1);
  }
  return map;
}

// =============================================================================
// KPI Comparison Helper
// =============================================================================
export function computeComparison(
  current: number,
  previous: number,
  higherIsBetter: boolean | null = true
): KpiComparison {
  const safeCurrent = Number.isFinite(current) ? current : 0;
  const safePrevious = Number.isFinite(previous) ? previous : 0;
  const delta = safeCurrent - safePrevious;

  if (safePrevious === 0) {
    return {
      current: safeCurrent,
      previous: 0,
      delta,
      percentChange: null,
      direction: 'no_baseline',
      sentiment: 'neutral',
      label: 'No previous baseline',
    };
  }

  const percentChange = Number(((delta / Math.abs(safePrevious)) * 100).toFixed(1));
  if (delta === 0) {
    return {
      current: safeCurrent,
      previous: safePrevious,
      delta: 0,
      percentChange: 0,
      direction: 'flat',
      sentiment: 'neutral',
      label: '0.0%',
    };
  }

  const direction = delta > 0 ? 'up' : 'down';
  let sentiment: 'positive' | 'negative' | 'neutral' = 'neutral';
  if (higherIsBetter === true) sentiment = delta > 0 ? 'positive' : 'negative';
  else if (higherIsBetter === false) sentiment = delta < 0 ? 'positive' : 'negative';

  return {
    current: safeCurrent,
    previous: safePrevious,
    delta,
    percentChange,
    direction,
    sentiment,
    label: `${percentChange > 0 ? '+' : ''}${percentChange.toFixed(1)}%`,
  };
}

// =============================================================================
// Short-Lived Scoped Analytics Cache
// =============================================================================
const CACHE_TTL_MS = 15_000;
const analyticsCache = new Map<string, { expiresAt: number; value: unknown }>();

export function buildAnalyticsCacheKey(parts: {
  namespace: string;
  userId: string;
  businessId: string;
  branchScope: string;
  filters: AnalyticsFilterState;
  extra?: string;
}): string {
  return JSON.stringify([
    parts.namespace,
    parts.userId,
    parts.businessId,
    parts.branchScope,
    parts.filters.datePreset,
    parts.filters.customStartDate || '',
    parts.filters.customEndDate || '',
    parts.filters.branchId,
    parts.filters.campaignId,
    parts.filters.promotionId,
    parts.filters.rewardType,
    parts.filters.promotionType,
    parts.filters.granularity,
    parts.extra || '',
  ]);
}

export function getCachedAnalytics<T>(key: string): T | null {
  const entry = analyticsCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    analyticsCache.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setCachedAnalytics<T>(key: string, value: T): T {
  if (analyticsCache.size > 80) {
    const oldestKey = analyticsCache.keys().next().value;
    if (oldestKey) analyticsCache.delete(oldestKey);
  }
  analyticsCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
  return value;
}

export function clearAnalyticsCache(): void {
  analyticsCache.clear();
}

// =============================================================================
// Authorization & Branch Scope Resolution (Local Mode)
// =============================================================================
export interface AuthorizedAnalyticsScope {
  businessId: string;
  businessName: string;
  actorId: string;
  actorName: string;
  isOwner: boolean;
  authorizedBranchIds: string[];
  effectiveBranchIds: Set<string>;
  appliedBranchId: string;
}

export function resolveLocalAnalyticsScope(params: {
  actorId: string;
  businessId: string;
  requiredPermission: AnalyticsPermissionKey;
  requestedBranchId?: string;
}): AuthorizedAnalyticsScope {
  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (!access.isOwner && !access.permissions.includes(params.requiredPermission)) {
    throw new Error('You do not have permission to view this analytics section.');
  }

  const db = readLocalDb();
  const businessBranches = db.branches.filter((b) => b.business_id === params.businessId);
  const authorizedBranchIds = access.isOwner
    ? businessBranches.map((b) => b.id)
    : access.staffRecord?.assigned_branch_ids.filter((id) =>
        businessBranches.some((b) => b.id === id)
      ) || [];

  const req = params.requestedBranchId || 'all';
  let effectiveBranchIds: Set<string>;
  let appliedBranchId = 'all';

  if (req !== 'all') {
    if (!authorizedBranchIds.includes(req)) {
      throw new Error('You do not have access to analytics for the selected branch.');
    }
    effectiveBranchIds = new Set([req]);
    appliedBranchId = req;
  } else {
    effectiveBranchIds = new Set(authorizedBranchIds);
  }

  return {
    businessId: params.businessId,
    businessName: access.businessName,
    actorId: params.actorId,
    actorName: access.actorName,
    isOwner: access.isOwner,
    authorizedBranchIds,
    effectiveBranchIds,
    appliedBranchId,
  };
}

export function buildAnalyticsMeta(params: {
  scope: AuthorizedAnalyticsScope;
  filters: AnalyticsFilterState;
  dateRange: AnalyticsDateRange;
  previousDateRange: AnalyticsDateRange;
  methodologyNotes?: string[];
}): AnalyticsMeta {
  return {
    dataMode: getAnalyticsDataMode(),
    timezone: MANILA_TZ,
    currency: 'PHP',
    businessId: params.scope.businessId,
    businessName: params.scope.businessName,
    authorizedBranchIds: params.scope.authorizedBranchIds,
    appliedBranchId: params.scope.appliedBranchId,
    appliedFilters: { ...params.filters },
    dateRange: params.dateRange,
    previousDateRange: params.previousDateRange,
    generatedAt: new Date().toISOString(),
    methodologyNotes: params.methodologyNotes || [
      'Date boundaries are evaluated in Asia/Manila (UTC+8) using inclusive start and exclusive end timestamps.',
      'Reversal entries subtract from gross issued stamps, reward redemptions, coupon redemptions, and recorded discounts.',
      'Recorded purchase and discount amounts reflect staff-entered redemption records, not verified accounting revenue.',
    ],
  };
}

export function branchMatches(
  branchId: string | null | undefined,
  scope: AuthorizedAnalyticsScope
): boolean {
  if (scope.appliedBranchId === 'all') {
    if (scope.isOwner) return true;
    return Boolean(branchId && scope.effectiveBranchIds.has(branchId));
  }
  return Boolean(branchId && scope.effectiveBranchIds.has(branchId));
}
