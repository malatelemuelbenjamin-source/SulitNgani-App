import { isSupabaseConfigured, mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readLocalDb } from '@/src/services/localDb';
import { resolveActorBusinessAccess } from '@/src/services/businessStore';
import { MANILA_TZ, fromCentavos, toCentavos } from '@/src/services/analytics/analyticsService';
import type {
  BillingDataMode,
  BillingLocalStore,
  BillingPermissionKey,
  BillingRolloutSettings,
  CustomPaymentMethodOption,
  SubscriptionPlan,
  SubscriptionPlanVersion,
} from '@/src/types/billing';

export const BILLING_STORAGE_KEY = 'sulitngani_billing_engine_v1';
const DB_EVENT = 'sulitngani-local-db-updated';

export const PAYMENT_CONFIRMATION_DISCLAIMER =
  'Payment Confirmation Record only. Not an official BIR tax invoice or official receipt.';

export const DEFAULT_PAYMENT_METHODS: CustomPaymentMethodOption[] = [
  {
    id: 'pm-gcash',
    type: 'gcash',
    label: 'GCash',
    account_name: 'Configure in Billing Settings',
    account_number: 'Not yet configured',
    instructions: 'Send exact subscription amount via GCash and enter the reference number below.',
    enabled: true,
  },
  {
    id: 'pm-maya',
    type: 'maya',
    label: 'Maya',
    account_name: 'Configure in Billing Settings',
    account_number: 'Not yet configured',
    instructions: 'Send exact subscription amount via Maya and enter the reference number below.',
    enabled: true,
  },
  {
    id: 'pm-bank',
    type: 'bank_transfer',
    label: 'Bank Transfer',
    account_name: 'Configure in Billing Settings',
    account_number: 'Not yet configured',
    instructions: 'Transfer via InstaPay or PESONet and attach your transfer confirmation screenshot.',
    enabled: true,
  },
];

export function defaultBillingSettings(now = new Date().toISOString()): BillingRolloutSettings {
  return {
    rollout_mode: 'grandfathered_advisory',
    default_trial_days: 14,
    default_grace_period_days: 7,
    expiry_warning_days: 3,
    payment_methods: DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m })),
    updated_by: null,
    updated_at: now,
  };
}

export function emptyBillingStore(): BillingLocalStore {
  return {
    plans: [],
    plan_versions: [],
    subscriptions: [],
    entitlements: [],
    payment_submissions: [],
    billing_periods: [],
    audit_events: [],
    trial_claims: [],
    notification_dedup: [],
    settings: defaultBillingSettings(),
    plans_seeded_at: null,
  };
}

export function getBillingDataMode(): BillingDataMode {
  return isSupabaseConfigured ? 'supabase' : 'local';
}

export function requireBillingSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

export async function callBillingRpc<T>(
  rpcName: string,
  params: Record<string, unknown>
): Promise<T> {
  const client = requireBillingSupabase();
  const { data, error } = await client.rpc(rpcName, params);
  if (error) throw new Error(mapAuthError(error));
  return data as T;
}

export function readBillingLocalStore(): BillingLocalStore {
  const base = emptyBillingStore();
  try {
    const raw = localStorage.getItem(BILLING_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<BillingLocalStore>;
    return {
      ...base,
      ...parsed,
      plans: Array.isArray(parsed.plans) ? parsed.plans : [],
      plan_versions: Array.isArray(parsed.plan_versions) ? parsed.plan_versions : [],
      subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
      entitlements: Array.isArray(parsed.entitlements) ? parsed.entitlements : [],
      payment_submissions: Array.isArray(parsed.payment_submissions) ? parsed.payment_submissions : [],
      billing_periods: Array.isArray(parsed.billing_periods) ? parsed.billing_periods : [],
      audit_events: Array.isArray(parsed.audit_events) ? parsed.audit_events : [],
      trial_claims: Array.isArray(parsed.trial_claims) ? parsed.trial_claims : [],
      notification_dedup: Array.isArray(parsed.notification_dedup) ? parsed.notification_dedup : [],
      settings: {
        ...base.settings,
        ...(parsed.settings || {}),
        payment_methods: Array.isArray(parsed.settings?.payment_methods)
          ? parsed.settings.payment_methods
          : base.settings.payment_methods,
      },
      plans_seeded_at: parsed.plans_seeded_at ?? null,
    };
  } catch {
    return base;
  }
}

export function writeBillingLocalStore(store: BillingLocalStore): void {
  localStorage.setItem(BILLING_STORAGE_KEY, JSON.stringify(store));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DB_EVENT));
  }
}

export function genBillingId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `bill-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function manilaDateStamp(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: MANILA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  return parts.replace(/-/g, '');
}

export function generatePaymentRefCode(seed?: string): string {
  const suffix = (seed || genBillingId()).replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
  return `SBP-${manilaDateStamp()}-${suffix}`;
}

export function generateBillingPeriodRef(seed?: string): string {
  const suffix = (seed || genBillingId()).replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
  return `SBN-${manilaDateStamp()}-${suffix}`;
}

export function addCalendarDaysUtc(isoStart: string, days: number): string {
  const start = new Date(isoStart).getTime();
  return new Date(start + days * 24 * 60 * 60 * 1000).toISOString();
}

export function addBillingCycleUtc(isoStart: string, cycle: 'monthly' | 'annual'): string {
  return addCalendarDaysUtc(isoStart, cycle === 'annual' ? 365 : 30);
}

export function formatBillingPhp(amount: number): string {
  const exact = fromCentavos(toCentavos(amount));
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: exact % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(exact);
}

export function formatBillingManilaDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: MANILA_TZ,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function formatBillingManilaDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: MANILA_TZ,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

export function daysRemainingUtc(targetIso: string | null | undefined, nowMs = Date.now()): number {
  if (!targetIso) return 0;
  const target = new Date(targetIso).getTime();
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.ceil((target - nowMs) / (24 * 60 * 60 * 1000)));
}

export function isSuperAdminUser(userId: string): boolean {
  const db = readLocalDb();
  return db.user_roles.some((r) => r.user_id === userId && r.role === 'super_admin');
}

export function getActorDisplayName(userId: string, fallback = 'User'): string {
  const db = readLocalDb();
  const prof = db.profiles.find((p) => p.id === userId);
  return prof?.full_name || fallback;
}

/**
 * Enforces Super Admin authorization for billing administration actions.
 * Business owners and staff are always rejected.
 */
export function assertSuperAdminBillingPermission(
  actorId: string,
  _permission: BillingPermissionKey
): { actorName: string; actorId: string } {
  if (!actorId || !isSuperAdminUser(actorId)) {
    throw new Error('Unauthorized: Super Admin billing permission is required for this action.');
  }
  return { actorId, actorName: getActorDisplayName(actorId, 'Super Admin') };
}

/**
 * Enforces strict business ownership isolation for billing portal actions.
 * Staff accounts do NOT have billing access by default.
 * Super Admins may inspect any business when explicitly permitted by the caller.
 */
export function assertBusinessBillingAccess(
  actorId: string,
  businessId: string,
  permission: 'billing.view' | 'billing.manage',
  options?: { allowSuperAdmin?: boolean }
): { actorName: string; actorRole: 'business_owner' | 'super_admin'; businessName: string; ownerId: string } {
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === businessId);
  if (!biz) {
    throw new Error('Business record not found.');
  }

  if (options?.allowSuperAdmin && isSuperAdminUser(actorId)) {
    return {
      actorName: getActorDisplayName(actorId, 'Super Admin'),
      actorRole: 'super_admin',
      businessName: biz.business_name,
      ownerId: biz.owner_id,
    };
  }

  if (biz.owner_id === actorId) {
    return {
      actorName: getActorDisplayName(actorId, 'Business Owner'),
      actorRole: 'business_owner',
      businessName: biz.business_name,
      ownerId: biz.owner_id,
    };
  }

  // Check if staff member was explicitly granted billing permission (default is NONE)
  const access = resolveActorBusinessAccess(actorId, businessId);
  if (!access.permissions.includes(permission)) {
    throw new Error('Access denied: Billing management is restricted to the business owner.');
  }

  return {
    actorName: access.actorName,
    actorRole: 'business_owner',
    businessName: biz.business_name,
    ownerId: biz.owner_id,
  };
}

/**
 * Configurable suggested plan templates (NOT mandatory hardcoded prices, NOT fake paid subscriptions).
 * Must be explicitly seeded by an authorized action or admin button.
 */
export function buildInitialPlanTemplates(
  actorId: string,
  now = new Date().toISOString()
): { plans: SubscriptionPlan[]; versions: SubscriptionPlanVersion[] } {
  const templates: Array<Omit<SubscriptionPlan, 'id' | 'created_by' | 'created_at' | 'updated_at' | 'current_version'>> = [
    {
      code: 'FREE_TRIAL',
      name: 'Free Trial',
      tagline: 'Try SulitNgani risk-free for 14 days',
      description: 'Limited trial access with core digital loyalty card features for new businesses.',
      status: 'PUBLISHED',
      is_trial_plan: true,
      is_custom_pricing: false,
      is_featured: false,
      sort_order: 0,
      currency: 'PHP',
      price_monthly_php: 0,
      price_annual_php: 0,
      trial_duration_days: 14,
      grace_period_days: 3,
      limits: {
        max_branches: 1,
        max_staff: 2,
        max_loyalty_campaigns: 1,
        max_promotions: 1,
        max_referral_campaigns: 0,
      },
      features: {
        loyalty_cards: true,
        digital_stamps: true,
        reward_redemption: true,
        coupons: false,
        promotions: false,
        referrals: false,
        analytics_access: true,
        advanced_reports: false,
        report_export: false,
        custom_branding: false,
      },
    },
    {
      code: 'STARTER',
      name: 'Starter',
      tagline: 'Core loyalty foundation for single-branch shops',
      description: 'Basic loyalty cards, digital stamps, reward redemption, and basic analytics.',
      status: 'PUBLISHED',
      is_trial_plan: false,
      is_custom_pricing: false,
      is_featured: false,
      sort_order: 1,
      currency: 'PHP',
      price_monthly_php: 299,
      price_annual_php: 2990,
      trial_duration_days: 14,
      grace_period_days: 7,
      limits: {
        max_branches: 1,
        max_staff: 3,
        max_loyalty_campaigns: 2,
        max_promotions: 2,
        max_referral_campaigns: 0,
      },
      features: {
        loyalty_cards: true,
        digital_stamps: true,
        reward_redemption: true,
        coupons: false,
        promotions: false,
        referrals: false,
        analytics_access: true,
        advanced_reports: false,
        report_export: false,
        custom_branding: false,
      },
    },
    {
      code: 'GROWTH',
      name: 'Growth',
      tagline: 'Built for growing local businesses',
      description: 'Starter features plus coupons, promotions, referral campaigns, expanded analytics, and additional branches.',
      status: 'PUBLISHED',
      is_trial_plan: false,
      is_custom_pricing: false,
      is_featured: true,
      sort_order: 2,
      currency: 'PHP',
      price_monthly_php: 599,
      price_annual_php: 5990,
      trial_duration_days: 14,
      grace_period_days: 7,
      limits: {
        max_branches: 3,
        max_staff: 10,
        max_loyalty_campaigns: 5,
        max_promotions: 10,
        max_referral_campaigns: 3,
      },
      features: {
        loyalty_cards: true,
        digital_stamps: true,
        reward_redemption: true,
        coupons: true,
        promotions: true,
        referrals: true,
        analytics_access: true,
        advanced_reports: true,
        report_export: true,
        custom_branding: false,
      },
    },
    {
      code: 'PRO',
      name: 'Pro',
      tagline: 'Full multi-branch control & advanced reporting',
      description: 'Growth features with advanced reporting, higher configurable limits, and more staff seats.',
      status: 'PUBLISHED',
      is_trial_plan: false,
      is_custom_pricing: false,
      is_featured: false,
      sort_order: 3,
      currency: 'PHP',
      price_monthly_php: 999,
      price_annual_php: 9990,
      trial_duration_days: 14,
      grace_period_days: 10,
      limits: {
        max_branches: 10,
        max_staff: 30,
        max_loyalty_campaigns: 15,
        max_promotions: 30,
        max_referral_campaigns: 10,
      },
      features: {
        loyalty_cards: true,
        digital_stamps: true,
        reward_redemption: true,
        coupons: true,
        promotions: true,
        referrals: true,
        analytics_access: true,
        advanced_reports: true,
        report_export: true,
        custom_branding: true,
      },
    },
    {
      code: 'ENTERPRISE',
      name: 'Enterprise',
      tagline: 'Custom pricing and dedicated configuration',
      description: 'Tailored branch limits, staff capacity, and admin-managed subscription terms for multi-town brands.',
      status: 'PUBLISHED',
      is_trial_plan: false,
      is_custom_pricing: true,
      is_featured: false,
      sort_order: 4,
      currency: 'PHP',
      price_monthly_php: 0,
      price_annual_php: 0,
      trial_duration_days: 0,
      grace_period_days: 14,
      limits: {
        max_branches: 50,
        max_staff: 150,
        max_loyalty_campaigns: 50,
        max_promotions: 100,
        max_referral_campaigns: 25,
      },
      features: {
        loyalty_cards: true,
        digital_stamps: true,
        reward_redemption: true,
        coupons: true,
        promotions: true,
        referrals: true,
        analytics_access: true,
        advanced_reports: true,
        report_export: true,
        custom_branding: true,
      },
    },
  ];

  const plans: SubscriptionPlan[] = [];
  const versions: SubscriptionPlanVersion[] = [];

  for (const tpl of templates) {
    const id = `tpl-${tpl.code.toLowerCase()}`;
    const plan: SubscriptionPlan = {
      ...tpl,
      id,
      current_version: 1,
      created_by: actorId,
      created_at: now,
      updated_at: now,
    };
    plans.push(plan);
    versions.push({
      id: `${id}-v1`,
      plan_id: id,
      version_number: 1,
      plan_code: plan.code,
      plan_name: plan.name,
      currency: 'PHP',
      is_custom_pricing: plan.is_custom_pricing,
      is_trial_plan: plan.is_trial_plan,
      price_monthly_php: plan.price_monthly_php,
      price_annual_php: plan.price_annual_php,
      trial_duration_days: plan.trial_duration_days,
      grace_period_days: plan.grace_period_days,
      limits: { ...plan.limits },
      features: { ...plan.features },
      published_by: actorId,
      published_at: now,
    });
  }

  return { plans, versions };
}
