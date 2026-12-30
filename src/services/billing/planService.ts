import type {
  BillingRolloutSettings,
  CustomPaymentMethodOption,
  SubscriptionPlan,
  SubscriptionPlanFeatures,
  SubscriptionPlanLimits,
  SubscriptionPlanStatus,
  SubscriptionPlanVersion,
} from '@/src/types/billing';
import {
  assertSuperAdminBillingPermission,
  buildInitialPlanTemplates,
  genBillingId,
  readBillingLocalStore,
  writeBillingLocalStore,
} from '@/src/services/billing/billingStorage';
import { appendBillingAuditEvent } from '@/src/services/billing/billingAuditService';
import { fromCentavos, toCentavos } from '@/src/services/analytics/analyticsService';

export interface SavePlanInput {
  code: string;
  name: string;
  tagline?: string;
  description: string;
  is_trial_plan?: boolean;
  is_custom_pricing?: boolean;
  is_featured?: boolean;
  sort_order?: number;
  price_monthly_php: number;
  price_annual_php: number;
  trial_duration_days: number;
  grace_period_days: number;
  limits: SubscriptionPlanLimits;
  features: SubscriptionPlanFeatures;
}

export function validatePlanInput(input: SavePlanInput): void {
  const code = input.code.trim().toUpperCase();
  if (!/^[A-Z0-9_]{2,24}$/.test(code)) {
    throw new Error('Plan code must be 2–24 characters using letters, numbers, or underscores.');
  }
  if (input.name.trim().length < 2) {
    throw new Error('Plan name must be at least 2 characters.');
  }
  if (input.description.trim().length < 8) {
    throw new Error('Provide a short plan description (at least 8 characters).');
  }
  if (!input.is_custom_pricing && !input.is_trial_plan) {
    if (!Number.isFinite(input.price_monthly_php) || input.price_monthly_php < 0) {
      throw new Error('Monthly price must be zero or a positive PHP amount.');
    }
    if (!Number.isFinite(input.price_annual_php) || input.price_annual_php < 0) {
      throw new Error('Annual price must be zero or a positive PHP amount.');
    }
  }
  if (!Number.isInteger(input.trial_duration_days) || input.trial_duration_days < 0 || input.trial_duration_days > 365) {
    throw new Error('Trial duration must be between 0 and 365 days.');
  }
  if (!Number.isInteger(input.grace_period_days) || input.grace_period_days < 0 || input.grace_period_days > 90) {
    throw new Error('Grace period must be between 0 and 90 days.');
  }
  const { limits } = input;
  if (limits.max_branches < 1 || limits.max_staff < 1 || limits.max_loyalty_campaigns < 1) {
    throw new Error('Max branches, staff, and loyalty campaigns must each be at least 1.');
  }
  if (limits.max_promotions < 0 || limits.max_referral_campaigns < 0) {
    throw new Error('Promotion and referral campaign limits cannot be negative.');
  }
}

export function listSubscriptionPlans(options?: {
  includeDrafts?: boolean;
  includeArchived?: boolean;
  excludeTrial?: boolean;
}): SubscriptionPlan[] {
  const store = readBillingLocalStore();
  return store.plans
    .filter((plan) => {
      if (!options?.includeDrafts && plan.status === 'DRAFT') return false;
      if (!options?.includeArchived && plan.status === 'ARCHIVED') return false;
      if (options?.excludeTrial && plan.is_trial_plan) return false;
      return true;
    })
    .sort((a, b) => a.sort_order - b.sort_order || a.price_monthly_php - b.price_monthly_php);
}

export function getSubscriptionPlanById(planId: string): SubscriptionPlan | null {
  const store = readBillingLocalStore();
  return store.plans.find((p) => p.id === planId) || null;
}

export function getPlanVersions(planId: string): SubscriptionPlanVersion[] {
  const store = readBillingLocalStore();
  return store.plan_versions
    .filter((v) => v.plan_id === planId)
    .sort((a, b) => b.version_number - a.version_number);
}

export function getLatestPublishedPlanVersion(planId: string): SubscriptionPlanVersion | null {
  const versions = getPlanVersions(planId);
  return versions[0] || null;
}

/**
 * Explicit, optional seeding of configurable plan templates.
 * Does NOT insert any fake paid subscriptions or payments.
 */
export function seedDefaultPlanTemplates(adminId: string): {
  seededCount: number;
  skippedCount: number;
  plans: SubscriptionPlan[];
} {
  const admin = assertSuperAdminBillingPermission(adminId, 'billing.plans.manage');
  const store = readBillingLocalStore();
  const now = new Date().toISOString();
  const { plans, versions } = buildInitialPlanTemplates(admin.actorId, now);

  let seededCount = 0;
  let skippedCount = 0;

  for (const tpl of plans) {
    const exists = store.plans.some((p) => p.code.toUpperCase() === tpl.code.toUpperCase());
    if (exists) {
      skippedCount += 1;
      continue;
    }
    store.plans.push(tpl);
    const ver = versions.find((v) => v.plan_id === tpl.id);
    if (ver) store.plan_versions.push(ver);
    seededCount += 1;
    appendBillingAuditEvent(store, {
      actorId: admin.actorId,
      actorName: admin.actorName,
      actorRole: 'super_admin',
      eventType: 'PLAN_PUBLISHED',
      previousState: null,
      newState: `${tpl.code} v1 (PUBLISHED)`,
      reason: 'Explicit default plan template seed',
      metadata: { plan_id: tpl.id, price_monthly_php: tpl.price_monthly_php },
      createdAt: now,
    });
  }

  if (seededCount > 0) {
    store.plans_seeded_at = now;
    writeBillingLocalStore(store);
  }

  return { seededCount, skippedCount, plans: store.plans };
}

export function createDraftPlan(adminId: string, input: SavePlanInput): SubscriptionPlan {
  const admin = assertSuperAdminBillingPermission(adminId, 'billing.plans.manage');
  validatePlanInput(input);

  const store = readBillingLocalStore();
  const cleanCode = input.code.trim().toUpperCase();
  if (store.plans.some((p) => p.code.toUpperCase() === cleanCode)) {
    throw new Error(`A subscription plan with code "${cleanCode}" already exists.`);
  }

  const now = new Date().toISOString();
  const plan: SubscriptionPlan = {
    id: genBillingId(),
    code: cleanCode,
    name: input.name.trim(),
    tagline: input.tagline?.trim() || '',
    description: input.description.trim(),
    status: 'DRAFT',
    is_trial_plan: Boolean(input.is_trial_plan),
    is_custom_pricing: Boolean(input.is_custom_pricing),
    is_featured: Boolean(input.is_featured),
    sort_order: Number.isFinite(input.sort_order) ? Number(input.sort_order) : store.plans.length + 1,
    currency: 'PHP',
    price_monthly_php: fromCentavos(toCentavos(input.is_custom_pricing ? 0 : input.price_monthly_php)),
    price_annual_php: fromCentavos(toCentavos(input.is_custom_pricing ? 0 : input.price_annual_php)),
    trial_duration_days: input.trial_duration_days,
    grace_period_days: input.grace_period_days,
    limits: { ...input.limits },
    features: { ...input.features },
    current_version: 0,
    created_by: admin.actorId,
    created_at: now,
    updated_at: now,
  };

  store.plans.push(plan);
  appendBillingAuditEvent(store, {
    actorId: admin.actorId,
    actorName: admin.actorName,
    actorRole: 'super_admin',
    eventType: 'PLAN_CREATED',
    newState: `${plan.code} (DRAFT)`,
    reason: 'Created draft subscription plan',
    metadata: { plan_id: plan.id, price_monthly_php: plan.price_monthly_php },
    createdAt: now,
  });
  writeBillingLocalStore(store);
  return plan;
}

/**
 * Updates a plan configuration.
 * Existing subscribers keep their `agreed_price_php` and `limits_snapshot` —
 * never silently mutating an existing customer's agreed price.
 */
export function updatePlan(adminId: string, planId: string, input: SavePlanInput): SubscriptionPlan {
  const admin = assertSuperAdminBillingPermission(adminId, 'billing.plans.manage');
  validatePlanInput(input);

  const store = readBillingLocalStore();
  const idx = store.plans.findIndex((p) => p.id === planId);
  if (idx < 0) throw new Error('Subscription plan not found.');

  const existing = store.plans[idx];
  const cleanCode = input.code.trim().toUpperCase();
  if (store.plans.some((p) => p.id !== planId && p.code.toUpperCase() === cleanCode)) {
    throw new Error(`Another plan already uses code "${cleanCode}".`);
  }

  const now = new Date().toISOString();
  const prevPrice = existing.price_monthly_php;
  const updated: SubscriptionPlan = {
    ...existing,
    code: cleanCode,
    name: input.name.trim(),
    tagline: input.tagline?.trim() ?? existing.tagline,
    description: input.description.trim(),
    is_trial_plan: Boolean(input.is_trial_plan),
    is_custom_pricing: Boolean(input.is_custom_pricing),
    is_featured: Boolean(input.is_featured),
    sort_order: Number.isFinite(input.sort_order) ? Number(input.sort_order) : existing.sort_order,
    price_monthly_php: fromCentavos(toCentavos(input.is_custom_pricing ? 0 : input.price_monthly_php)),
    price_annual_php: fromCentavos(toCentavos(input.is_custom_pricing ? 0 : input.price_annual_php)),
    trial_duration_days: input.trial_duration_days,
    grace_period_days: input.grace_period_days,
    limits: { ...input.limits },
    features: { ...input.features },
    updated_at: now,
  };

  store.plans[idx] = updated;
  appendBillingAuditEvent(store, {
    actorId: admin.actorId,
    actorName: admin.actorName,
    actorRole: 'super_admin',
    eventType: 'PLAN_UPDATED',
    previousState: `${existing.code} PHP ${prevPrice}/mo`,
    newState: `${updated.code} PHP ${updated.price_monthly_php}/mo`,
    reason: 'Updated plan definition (existing subscriber price snapshots preserved)',
    metadata: {
      plan_id: updated.id,
      status: updated.status,
      existing_version: existing.current_version,
    },
    createdAt: now,
  });
  writeBillingLocalStore(store);
  return updated;
}

/**
 * Publishes a plan and records an immutable version snapshot so future edits
 * never alter historical or active subscriber pricing.
 */
export function publishPlan(adminId: string, planId: string): {
  plan: SubscriptionPlan;
  version: SubscriptionPlanVersion;
} {
  const admin = assertSuperAdminBillingPermission(adminId, 'billing.plans.manage');
  const store = readBillingLocalStore();
  const idx = store.plans.findIndex((p) => p.id === planId);
  if (idx < 0) throw new Error('Subscription plan not found.');

  const plan = store.plans[idx];
  validatePlanInput({
    code: plan.code,
    name: plan.name,
    tagline: plan.tagline,
    description: plan.description,
    is_trial_plan: plan.is_trial_plan,
    is_custom_pricing: plan.is_custom_pricing,
    is_featured: plan.is_featured,
    sort_order: plan.sort_order,
    price_monthly_php: plan.price_monthly_php,
    price_annual_php: plan.price_annual_php,
    trial_duration_days: plan.trial_duration_days,
    grace_period_days: plan.grace_period_days,
    limits: plan.limits,
    features: plan.features,
  });

  const now = new Date().toISOString();
  const nextVersion = plan.current_version + 1;
  const previousStatus: SubscriptionPlanStatus = plan.status;

  const updatedPlan: SubscriptionPlan = {
    ...plan,
    status: 'PUBLISHED',
    current_version: nextVersion,
    updated_at: now,
  };
  store.plans[idx] = updatedPlan;

  const version: SubscriptionPlanVersion = {
    id: `${plan.id}-v${nextVersion}-${genBillingId().slice(0, 6)}`,
    plan_id: plan.id,
    version_number: nextVersion,
    plan_code: updatedPlan.code,
    plan_name: updatedPlan.name,
    currency: 'PHP',
    is_custom_pricing: updatedPlan.is_custom_pricing,
    is_trial_plan: updatedPlan.is_trial_plan,
    price_monthly_php: updatedPlan.price_monthly_php,
    price_annual_php: updatedPlan.price_annual_php,
    trial_duration_days: updatedPlan.trial_duration_days,
    grace_period_days: updatedPlan.grace_period_days,
    limits: { ...updatedPlan.limits },
    features: { ...updatedPlan.features },
    published_by: admin.actorId,
    published_at: now,
  };
  store.plan_versions.push(version);

  appendBillingAuditEvent(store, {
    actorId: admin.actorId,
    actorName: admin.actorName,
    actorRole: 'super_admin',
    eventType: 'PLAN_PUBLISHED',
    previousState: `${plan.code} v${plan.current_version} (${previousStatus})`,
    newState: `${updatedPlan.code} v${nextVersion} (PUBLISHED)`,
    reason: 'Published immutable subscription plan version snapshot',
    metadata: {
      plan_id: updatedPlan.id,
      version_id: version.id,
      price_monthly_php: version.price_monthly_php,
      price_annual_php: version.price_annual_php,
    },
    createdAt: now,
  });

  writeBillingLocalStore(store);
  return { plan: updatedPlan, version };
}

export function archivePlan(adminId: string, planId: string, reason?: string): SubscriptionPlan {
  const admin = assertSuperAdminBillingPermission(adminId, 'billing.plans.manage');
  const store = readBillingLocalStore();
  const idx = store.plans.findIndex((p) => p.id === planId);
  if (idx < 0) throw new Error('Subscription plan not found.');

  const plan = store.plans[idx];
  const now = new Date().toISOString();
  const prevStatus = plan.status;
  const updated: SubscriptionPlan = { ...plan, status: 'ARCHIVED', updated_at: now };
  store.plans[idx] = updated;

  const activeSubscribers = store.subscriptions.filter((s) => s.plan_id === planId).length;
  appendBillingAuditEvent(store, {
    actorId: admin.actorId,
    actorName: admin.actorName,
    actorRole: 'super_admin',
    eventType: 'PLAN_ARCHIVED',
    previousState: prevStatus,
    newState: 'ARCHIVED',
    reason: reason?.trim() || 'Archived from new selections (existing subscribers preserved)',
    metadata: { plan_id: plan.id, active_subscribers_retained: activeSubscribers },
    createdAt: now,
  });

  writeBillingLocalStore(store);
  return updated;
}

export function getBillingRolloutSettings(): BillingRolloutSettings {
  return readBillingLocalStore().settings;
}

export function updateBillingRolloutSettings(
  adminId: string,
  updates: Partial<{
    rollout_mode: BillingRolloutSettings['rollout_mode'];
    default_trial_days: number;
    default_grace_period_days: number;
    expiry_warning_days: number;
    payment_methods: CustomPaymentMethodOption[];
  }>
): BillingRolloutSettings {
  const admin = assertSuperAdminBillingPermission(adminId, 'billing.subscriptions.manage');
  const store = readBillingLocalStore();
  const prevMode = store.settings.rollout_mode;
  const now = new Date().toISOString();

  store.settings = {
    ...store.settings,
    ...updates,
    default_trial_days:
      updates.default_trial_days !== undefined
        ? Math.max(1, Math.min(90, Math.floor(updates.default_trial_days)))
        : store.settings.default_trial_days,
    default_grace_period_days:
      updates.default_grace_period_days !== undefined
        ? Math.max(0, Math.min(60, Math.floor(updates.default_grace_period_days)))
        : store.settings.default_grace_period_days,
    expiry_warning_days:
      updates.expiry_warning_days !== undefined
        ? Math.max(1, Math.min(30, Math.floor(updates.expiry_warning_days)))
        : store.settings.expiry_warning_days,
    updated_by: admin.actorId,
    updated_at: now,
  };

  appendBillingAuditEvent(store, {
    actorId: admin.actorId,
    actorName: admin.actorName,
    actorRole: 'super_admin',
    eventType: 'ROLLOUT_POLICY_UPDATED',
    previousState: prevMode,
    newState: store.settings.rollout_mode,
    reason: 'Updated Phase 10 billing rollout & payment method configuration',
    metadata: {
      default_trial_days: store.settings.default_trial_days,
      default_grace_period_days: store.settings.default_grace_period_days,
    },
    createdAt: now,
  });

  writeBillingLocalStore(store);
  return store.settings;
}
