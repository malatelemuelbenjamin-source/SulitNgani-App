import { readLocalDb } from '@/src/services/localDb';
import { readBusinessStore } from '@/src/services/businessStore';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { readLocalPromotionStore } from '@/src/services/promotion/promotionStorage';
import type {
  BusinessSubscription,
  DowngradeCompatibilityReport,
  EntitlementCheckResult,
  EntitlementFeatureKey,
  EntitlementResourceKey,
  ResourceUsageItem,
  ResourceUsageSnapshot,
  SubscriptionEntitlements,
  SubscriptionPlan,
  SubscriptionPlanFeatures,
  SubscriptionPlanLimits,
  SubscriptionStatus,
} from '@/src/types/billing';
import { readBillingLocalStore } from '@/src/services/billing/billingStorage';

export const FEATURE_LABELS: Record<EntitlementFeatureKey, string> = {
  loyalty_cards: 'Digital Loyalty Cards',
  digital_stamps: 'QR Scanning & Digital Stamps',
  reward_redemption: 'Reward Redemption Engine',
  coupons: 'Digital Coupons',
  promotions: 'Discount & Promo Campaigns',
  referrals: 'Referral Campaigns',
  analytics_access: 'Business Analytics',
  advanced_reports: 'Advanced Reporting',
  report_export: 'CSV Report Export',
  custom_branding: 'Custom Card Branding',
};

export const RESOURCE_LABELS: Record<EntitlementResourceKey, string> = {
  branches: 'Branches',
  staff: 'Staff Accounts',
  loyalty_campaigns: 'Loyalty Campaigns',
  promotions: 'Promotional Campaigns',
  referral_campaigns: 'Referral Campaigns',
};

const RESOURCE_GUIDANCE: Record<EntitlementResourceKey, string> = {
  branches: 'Deactivate excess branches before the renewal date, or stay on a higher plan. Existing branch data will NOT be deleted.',
  staff: 'Deactivate excess staff seats or revoke pending invitations before renewal. Historical records remain intact.',
  loyalty_campaigns: 'Archive excess loyalty campaigns before renewal. Customer cards and stamps remain preserved.',
  promotions: 'Pause or archive excess promotional campaigns before renewal. Existing coupon history remains intact.',
  referral_campaigns: 'Pause or archive excess referral campaigns before renewal. Historical referrals remain preserved.',
};

const ADVISORY_DEFAULT_FEATURES: SubscriptionPlanFeatures = {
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
};

const ADVISORY_DEFAULT_LIMITS: SubscriptionPlanLimits = {
  max_branches: 10,
  max_staff: 30,
  max_loyalty_campaigns: 15,
  max_promotions: 30,
  max_referral_campaigns: 10,
};

export function syncSubscriptionEntitlementsRecord(
  subscription: BusinessSubscription
): SubscriptionEntitlements {
  return {
    business_id: subscription.business_id,
    plan_id: subscription.plan_id,
    plan_code: subscription.plan_code,
    plan_name: subscription.plan_name,
    plan_version: subscription.plan_version,
    status: subscription.status,
    limits: { ...subscription.limits_snapshot },
    features: { ...subscription.features_snapshot },
    updated_at: subscription.updated_at,
  };
}

/**
 * Calculates real resource usage directly from existing Phase 1-9 business records.
 * Never fabricates or hardcodes counts.
 */
export function getActualBusinessResourceCounts(
  businessId: string,
  nowMs = Date.now()
): Record<EntitlementResourceKey, number> {
  const db = readLocalDb();
  const bizStore = readBusinessStore();
  const loyaltyStore = readLoyaltyLocalStore();
  const promoStore = readLocalPromotionStore();

  const branches = db.branches.filter((b) => b.business_id === businessId && b.is_active).length;

  const staffRecords = bizStore.staff_records.filter(
    (s) => s.business_id === businessId && (s.status === 'active' || s.status === 'invited')
  ).length;
  const pendingInvites = bizStore.invitations.filter(
    (i) =>
      i.business_id === businessId &&
      i.status === 'pending' &&
      new Date(i.expires_at).getTime() > nowMs
  ).length;

  const loyaltyFromPhase4 = loyaltyStore.campaigns.filter(
    (c) => c.business_id === businessId && c.status !== 'archived'
  ).length;
  const loyaltyFromLegacy =
    loyaltyFromPhase4 > 0
      ? 0
      : db.loyalty_programs.filter((p) => p.business_id === businessId).length;

  const promotions = promoStore.promotions.filter(
    (p) => p.business_id === businessId && p.status !== 'ARCHIVED'
  ).length;

  const referralCampaigns = promoStore.referral_campaigns.filter(
    (r) => r.business_id === businessId && r.is_active
  ).length;

  return {
    branches,
    staff: staffRecords + pendingInvites,
    loyalty_campaigns: loyaltyFromPhase4 + loyaltyFromLegacy,
    promotions,
    referral_campaigns: referralCampaigns,
  };
}

function buildUsageItem(
  key: EntitlementResourceKey,
  used: number,
  limit: number
): ResourceUsageItem {
  const safeLimit = Math.max(0, limit);
  const remaining = Math.max(0, safeLimit - used);
  const percent = safeLimit === 0 ? (used > 0 ? 100 : 0) : Math.min(100, Math.round((used / safeLimit) * 100));
  return {
    key,
    label: RESOURCE_LABELS[key],
    used,
    limit: safeLimit,
    remaining,
    percent,
    atLimit: used >= safeLimit,
    overLimit: used > safeLimit,
  };
}

export function getBusinessResourceUsageSnapshot(
  businessId: string,
  nowMs = Date.now()
): ResourceUsageSnapshot {
  const store = readBillingLocalStore();
  const sub = store.subscriptions.find((s) => s.business_id === businessId) || null;
  const counts = getActualBusinessResourceCounts(businessId, nowMs);

  const limits = sub ? sub.limits_snapshot : ADVISORY_DEFAULT_LIMITS;
  const features = sub ? sub.features_snapshot : ADVISORY_DEFAULT_FEATURES;

  const items: Record<EntitlementResourceKey, ResourceUsageItem> = {
    branches: buildUsageItem('branches', counts.branches, limits.max_branches),
    staff: buildUsageItem('staff', counts.staff, limits.max_staff),
    loyalty_campaigns: buildUsageItem(
      'loyalty_campaigns',
      counts.loyalty_campaigns,
      limits.max_loyalty_campaigns
    ),
    promotions: buildUsageItem('promotions', counts.promotions, limits.max_promotions),
    referral_campaigns: buildUsageItem(
      'referral_campaigns',
      counts.referral_campaigns,
      limits.max_referral_campaigns
    ),
  };

  return {
    business_id: businessId,
    plan_name: sub ? sub.plan_name : 'No Active Subscription',
    plan_code: sub ? sub.plan_code : 'UNASSIGNED',
    status: sub ? sub.status : 'NONE',
    rollout_mode: store.settings.rollout_mode,
    items,
    ordered: [
      items.branches,
      items.staff,
      items.loyalty_campaigns,
      items.promotions,
      items.referral_campaigns,
    ],
    features: { ...features },
    checked_at: new Date(nowMs).toISOString(),
  };
}

function isStatusOperational(status: SubscriptionStatus): boolean {
  return status === 'TRIAL' || status === 'ACTIVE' || status === 'GRACE_PERIOD';
}

/**
 * Centralized entitlement check for resource creation (branches, staff, campaigns, promotions, referrals).
 * Honors rollout_mode so existing businesses are not silently locked out during migration.
 */
export function checkResourceEntitlement(
  businessId: string,
  resource: EntitlementResourceKey,
  options?: { increment?: number; forceEnforce?: boolean }
): EntitlementCheckResult {
  const store = readBillingLocalStore();
  const sub = store.subscriptions.find((s) => s.business_id === businessId) || null;
  const rolloutMode = store.settings.rollout_mode;
  const shouldEnforce = Boolean(options?.forceEnforce) || rolloutMode === 'enforce_all';
  const increment = options?.increment ?? 1;
  const counts = getActualBusinessResourceCounts(businessId);
  const used = counts[resource];

  if (!sub) {
    if (!shouldEnforce) {
      return {
        allowed: true,
        enforced: false,
        reason: 'Grandfathered advisory mode: activate a trial or paid plan before full enforcement begins.',
        current_used: used,
        limit: ADVISORY_DEFAULT_LIMITS[limitKeyForResource(resource)],
        status: 'NONE',
        rollout_mode: rolloutMode,
        upgrade_recommended: true,
      };
    }
    return {
      allowed: false,
      enforced: true,
      reason: `An active trial or paid subscription is required to create new ${RESOURCE_LABELS[resource].toLowerCase()}.`,
      current_used: used,
      limit: 0,
      status: 'NONE',
      rollout_mode: rolloutMode,
      upgrade_recommended: true,
    };
  }

  const limit = sub.limits_snapshot[limitKeyForResource(resource)];

  if (!isStatusOperational(sub.status)) {
    return {
      allowed: false,
      enforced: true,
      reason: `Your subscription is currently ${sub.status.replace('_', ' ')}. Renew or reactivate to create new ${RESOURCE_LABELS[resource].toLowerCase()}. Existing data remains preserved.`,
      current_used: used,
      limit,
      status: sub.status,
      rollout_mode: rolloutMode,
      upgrade_recommended: true,
    };
  }

  if (used + increment > limit) {
    return {
      allowed: false,
      enforced: true,
      reason: `${RESOURCE_LABELS[resource]} limit reached (${used} / ${limit}) on your ${sub.plan_name} plan. Upgrade your plan to add more — existing records are preserved.`,
      current_used: used,
      limit,
      status: sub.status,
      rollout_mode: rolloutMode,
      upgrade_recommended: true,
    };
  }

  return {
    allowed: true,
    enforced: true,
    reason: null,
    current_used: used,
    limit,
    status: sub.status,
    rollout_mode: rolloutMode,
    upgrade_recommended: false,
  };
}

/**
 * Centralized entitlement check for feature access (coupons, promotions, referrals, analytics, export, branding).
 */
export function checkFeatureEntitlement(
  businessId: string,
  feature: EntitlementFeatureKey,
  options?: { forceEnforce?: boolean }
): EntitlementCheckResult {
  const store = readBillingLocalStore();
  const sub = store.subscriptions.find((s) => s.business_id === businessId) || null;
  const rolloutMode = store.settings.rollout_mode;
  const shouldEnforce = Boolean(options?.forceEnforce) || rolloutMode === 'enforce_all';

  if (!sub) {
    if (!shouldEnforce) {
      return {
        allowed: true,
        enforced: false,
        reason: 'Grandfathered advisory mode: existing access preserved until enforcement is enabled.',
        status: 'NONE',
        rollout_mode: rolloutMode,
        upgrade_recommended: true,
      };
    }
    return {
      allowed: false,
      enforced: true,
      reason: `An active subscription is required to access ${FEATURE_LABELS[feature]}.`,
      status: 'NONE',
      rollout_mode: rolloutMode,
      upgrade_recommended: true,
    };
  }

  if (!isStatusOperational(sub.status)) {
    return {
      allowed: false,
      enforced: true,
      reason: `Your subscription is ${sub.status.replace('_', ' ')}. Renew to restore ${FEATURE_LABELS[feature]}. Historical records remain readable.`,
      status: sub.status,
      rollout_mode: rolloutMode,
      upgrade_recommended: true,
    };
  }

  if (!sub.features_snapshot[feature]) {
    return {
      allowed: false,
      enforced: true,
      reason: `${FEATURE_LABELS[feature]} is not included in your ${sub.plan_name} plan. Upgrade to unlock it.`,
      status: sub.status,
      rollout_mode: rolloutMode,
      upgrade_recommended: true,
    };
  }

  return {
    allowed: true,
    enforced: true,
    reason: null,
    status: sub.status,
    rollout_mode: rolloutMode,
    upgrade_recommended: false,
  };
}

function limitKeyForResource(resource: EntitlementResourceKey): keyof SubscriptionPlanLimits {
  switch (resource) {
    case 'branches':
      return 'max_branches';
    case 'staff':
      return 'max_staff';
    case 'loyalty_campaigns':
      return 'max_loyalty_campaigns';
    case 'promotions':
      return 'max_promotions';
    case 'referral_campaigns':
      return 'max_referral_campaigns';
  }
}

/**
 * Checks whether a business can downgrade to a lower plan without exceeding its limits.
 * Never deletes any resources — returns actionable incompatibility details.
 */
export function evaluateDowngradeCompatibility(
  businessId: string,
  targetPlan: SubscriptionPlan
): DowngradeCompatibilityReport {
  const store = readBillingLocalStore();
  const currentSub = store.subscriptions.find((s) => s.business_id === businessId) || null;
  const counts = getActualBusinessResourceCounts(businessId);

  const keys: EntitlementResourceKey[] = [
    'branches',
    'staff',
    'loyalty_campaigns',
    'promotions',
    'referral_campaigns',
  ];

  const incompatible_resources = keys
    .map((key) => {
      const targetLimit = targetPlan.limits[limitKeyForResource(key)];
      const used = counts[key];
      const excess = Math.max(0, used - targetLimit);
      return {
        key,
        label: RESOURCE_LABELS[key],
        current_used: used,
        target_limit: targetLimit,
        excess,
        guidance: RESOURCE_GUIDANCE[key],
      };
    })
    .filter((entry) => entry.excess > 0);

  const disabled_features = currentSub
    ? (Object.keys(FEATURE_LABELS) as EntitlementFeatureKey[])
        .filter((k) => currentSub.features_snapshot[k] && !targetPlan.features[k])
        .map((k) => ({ key: k, label: FEATURE_LABELS[k] }))
    : [];

  return {
    target_plan_id: targetPlan.id,
    target_plan_name: targetPlan.name,
    compatible: incompatible_resources.length === 0,
    incompatible_resources,
    disabled_features,
  };
}
