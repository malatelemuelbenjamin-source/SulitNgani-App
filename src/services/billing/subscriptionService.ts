import type {
  BillingCycle,
  BusinessSubscription,
  ChargeCalculationResult,
  SubscriptionStatus,
} from '@/src/types/billing';
import { VALID_SUBSCRIPTION_TRANSITIONS } from '@/src/types/billing';
import {
  addBillingCycleUtc,
  addCalendarDaysUtc,
  assertBusinessBillingAccess,
  assertSuperAdminBillingPermission,
  daysRemainingUtc,
  genBillingId,
  readBillingLocalStore,
  writeBillingLocalStore,
} from '@/src/services/billing/billingStorage';
import { appendBillingAuditEvent } from '@/src/services/billing/billingAuditService';
import {
  emitBillingNotification,
  getBusinessOwnerId,
} from '@/src/services/billing/billingNotificationService';
import {
  evaluateDowngradeCompatibility,
  syncSubscriptionEntitlementsRecord,
} from '@/src/services/billing/entitlementService';
import { fromCentavos, toCentavos } from '@/src/services/analytics/analyticsService';

export function assertValidSubscriptionTransition(
  current: SubscriptionStatus,
  next: SubscriptionStatus
): void {
  const allowed = VALID_SUBSCRIPTION_TRANSITIONS[current] || [];
  if (!allowed.includes(next)) {
    throw new Error(`Invalid subscription transition from ${current} to ${next}.`);
  }
}

export function getBusinessSubscription(businessId: string): BusinessSubscription | null {
  const store = readBillingLocalStore();
  return store.subscriptions.find((s) => s.business_id === businessId) || null;
}

export function listAllSubscriptions(): BusinessSubscription[] {
  const store = readBillingLocalStore();
  return [...store.subscriptions].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );
}

export function hasClaimedFreeTrial(businessId: string): boolean {
  const store = readBillingLocalStore();
  return (
    store.trial_claims.some((c) => c.business_id === businessId) ||
    store.subscriptions.some((s) => s.business_id === businessId && s.trial_started_at !== null)
  );
}

/**
 * Simple manual plan change policy (no automatic proration by default).
 * Returns exact centavo-safe charge and previewed UTC billing period.
 */
export function calculatePlanCharge(params: {
  businessId: string;
  planId: string;
  billingCycle: BillingCycle;
  intent: 'activation' | 'renewal' | 'upgrade';
  nowIso?: string;
}): ChargeCalculationResult {
  const store = readBillingLocalStore();
  const plan = store.plans.find((p) => p.id === params.planId && p.status === 'PUBLISHED');
  if (!plan) {
    throw new Error('Selected subscription plan is not published or does not exist.');
  }
  if (plan.is_trial_plan) {
    throw new Error('Free Trial plans do not require manual payment checkout.');
  }
  if (plan.is_custom_pricing) {
    throw new Error('Enterprise plans use custom pricing managed by a Super Admin.');
  }

  const nowIso = params.nowIso || new Date().toISOString();
  const sub = store.subscriptions.find((s) => s.business_id === params.businessId) || null;
  const priceRaw =
    params.billingCycle === 'annual' ? plan.price_annual_php : plan.price_monthly_php;
  const amount = fromCentavos(toCentavos(priceRaw));

  // Renewals extend from current_period_end if still in the future; otherwise from approval/now.
  let periodStart = nowIso;
  if (
    params.intent === 'renewal' &&
    sub &&
    !sub.is_trial &&
    sub.status === 'ACTIVE' &&
    new Date(sub.current_period_end).getTime() > new Date(nowIso).getTime()
  ) {
    periodStart = sub.current_period_end;
  }

  const periodEnd = addBillingCycleUtc(periodStart, params.billingCycle);

  const policyNote =
    params.intent === 'upgrade'
      ? 'Manual flat-rate upgrade policy: full selected cycle charge applies upon admin verification (no automatic proration).'
      : params.intent === 'renewal'
        ? 'Renewal extends from your current period end if still active, or from approval date if expired.'
        : 'Subscription activates only after manual payment verification by an authorized Super Admin.';

  return {
    plan_id: plan.id,
    plan_name: plan.name,
    plan_code: plan.code,
    plan_version: plan.current_version,
    billing_cycle: params.billingCycle,
    intent: params.intent,
    currency: 'PHP',
    charge_amount_php: amount,
    policy_note: policyNote,
    period_start: periodStart,
    period_end: periodEnd,
  };
}

/**
 * Activates a single free trial per business (configurable duration, default 14 days).
 * Strictly prevents duplicate trial activations.
 */
export function activateFreeTrial(params: {
  actorId: string;
  businessId: string;
  planId?: string;
  nowIso?: string;
}): BusinessSubscription {
  const access = assertBusinessBillingAccess(params.actorId, params.businessId, 'billing.manage', {
    allowSuperAdmin: true,
  });

  const store = readBillingLocalStore();
  if (
    store.trial_claims.some((c) => c.business_id === params.businessId) ||
    store.subscriptions.some((s) => s.business_id === params.businessId && s.trial_started_at !== null)
  ) {
    throw new Error('This business has already used its eligible free trial.');
  }

  const existingSub = store.subscriptions.find((s) => s.business_id === params.businessId);
  if (existingSub && existingSub.status === 'ACTIVE' && !existingSub.is_trial) {
    throw new Error('This business already has an active paid subscription.');
  }

  const trialPlan =
    (params.planId
      ? store.plans.find((p) => p.id === params.planId && p.status === 'PUBLISHED')
      : store.plans.find((p) => p.is_trial_plan && p.status === 'PUBLISHED')) ||
    store.plans.find((p) => p.code === 'FREE_TRIAL' && p.status === 'PUBLISHED');

  if (!trialPlan) {
    throw new Error('No published Free Trial plan is available. Ask Super Admin to seed or publish a trial plan.');
  }

  const nowIso = params.nowIso || new Date().toISOString();
  const durationDays = trialPlan.trial_duration_days || store.settings.default_trial_days || 14;
  const trialEndsAt = addCalendarDaysUtc(nowIso, durationDays);

  const sub: BusinessSubscription = {
    id: existingSub?.id || genBillingId(),
    business_id: params.businessId,
    plan_id: trialPlan.id,
    plan_code: trialPlan.code,
    plan_name: trialPlan.name,
    plan_version: trialPlan.current_version,
    agreed_price_php: 0,
    currency: 'PHP',
    billing_cycle: 'monthly',
    status: 'TRIAL',
    is_trial: true,
    trial_started_at: nowIso,
    trial_ends_at: trialEndsAt,
    trial_extension_count: 0,
    current_period_start: nowIso,
    current_period_end: trialEndsAt,
    grace_period_ends_at: null,
    grace_period_days: trialPlan.grace_period_days,
    limits_snapshot: { ...trialPlan.limits },
    features_snapshot: { ...trialPlan.features },
    scheduled_change: null,
    cancelled_at: null,
    suspended_at: null,
    status_reason: `Free trial activated (${durationDays} days)`,
    last_payment_id: null,
    created_at: existingSub?.created_at || nowIso,
    updated_at: nowIso,
  };

  if (existingSub) {
    const idx = store.subscriptions.findIndex((s) => s.id === existingSub.id);
    store.subscriptions[idx] = sub;
  } else {
    store.subscriptions.push(sub);
  }

  store.trial_claims.push({
    business_id: params.businessId,
    claimed_at: nowIso,
    plan_code: trialPlan.code,
  });

  const entIdx = store.entitlements.findIndex((e) => e.business_id === params.businessId);
  const ent = syncSubscriptionEntitlementsRecord(sub);
  if (entIdx >= 0) store.entitlements[entIdx] = ent;
  else store.entitlements.push(ent);

  appendBillingAuditEvent(store, {
    actorId: params.actorId,
    actorName: access.actorName,
    actorRole: access.actorRole,
    businessId: params.businessId,
    subscriptionId: sub.id,
    eventType: 'TRIAL_ACTIVATED',
    previousState: existingSub?.status || null,
    newState: `TRIAL (${durationDays} days)`,
    reason: 'Activated eligible free trial',
    metadata: { trial_ends_at: trialEndsAt, plan_code: trialPlan.code },
    createdAt: nowIso,
  });

  emitBillingNotification(store, {
    userId: access.ownerId,
    businessId: params.businessId,
    eventType: 'trial_activated',
    dedupKey: `trial_activated:${params.businessId}`,
    title: 'Free Trial Activated',
    message: `Your ${durationDays}-day ${trialPlan.name} for ${access.businessName} is now active.`,
    createdAt: nowIso,
  });

  writeBillingLocalStore(store);
  return sub;
}

/**
 * Authorized Super Admin trial extension with mandatory reason and immutable audit entry.
 */
export function extendBusinessTrial(params: {
  adminId: string;
  businessId: string;
  extraDays: number;
  reason: string;
  nowIso?: string;
}): BusinessSubscription {
  const admin = assertSuperAdminBillingPermission(params.adminId, 'billing.subscriptions.manage');
  const reason = params.reason.trim();
  if (reason.length < 5) {
    throw new Error('A mandatory reason (at least 5 characters) is required to extend a trial.');
  }
  const extraDays = Math.floor(params.extraDays);
  if (!Number.isFinite(extraDays) || extraDays < 1 || extraDays > 90) {
    throw new Error('Extension days must be between 1 and 90.');
  }

  const store = readBillingLocalStore();
  const idx = store.subscriptions.findIndex((s) => s.business_id === params.businessId);
  if (idx < 0) throw new Error('Subscription record not found for this business.');

  const sub = store.subscriptions[idx];
  if (!sub.is_trial) {
    throw new Error('Only trial subscriptions can receive a trial extension.');
  }

  const nowIso = params.nowIso || new Date().toISOString();
  const baseEnd =
    new Date(sub.current_period_end).getTime() > new Date(nowIso).getTime()
      ? sub.current_period_end
      : nowIso;
  const newEnd = addCalendarDaysUtc(baseEnd, extraDays);
  const prevState = `${sub.status} (ends ${sub.current_period_end})`;

  const updated: BusinessSubscription = {
    ...sub,
    status: 'TRIAL',
    trial_ends_at: newEnd,
    current_period_end: newEnd,
    grace_period_ends_at: null,
    trial_extension_count: sub.trial_extension_count + 1,
    status_reason: `Trial extended by ${extraDays} days: ${reason}`,
    updated_at: nowIso,
  };
  store.subscriptions[idx] = updated;

  const entIdx = store.entitlements.findIndex((e) => e.business_id === params.businessId);
  if (entIdx >= 0) store.entitlements[entIdx] = syncSubscriptionEntitlementsRecord(updated);

  appendBillingAuditEvent(store, {
    actorId: admin.actorId,
    actorName: admin.actorName,
    actorRole: 'super_admin',
    businessId: params.businessId,
    subscriptionId: updated.id,
    eventType: 'TRIAL_EXTENDED',
    previousState: prevState,
    newState: `TRIAL (ends ${newEnd})`,
    reason,
    metadata: { extra_days: extraDays, extension_count: updated.trial_extension_count },
    createdAt: nowIso,
  });

  writeBillingLocalStore(store);
  return updated;
}

/**
 * Evaluates subscription expiration warnings, grace period transitions, and expirations.
 * Uses UTC timestamps strictly and NEVER deletes business data or customer rewards.
 * Safe to invoke repeatedly because notifications are deterministically deduplicated.
 */
export function evaluateSubscriptionLifecycles(nowIso = new Date().toISOString()): {
  warnedCount: number;
  graceEnteredCount: number;
  expiredCount: number;
} {
  const store = readBillingLocalStore();
  const nowMs = new Date(nowIso).getTime();
  const warningDays = store.settings.expiry_warning_days || 3;

  let warnedCount = 0;
  let graceEnteredCount = 0;
  let expiredCount = 0;
  let mutated = false;

  for (let i = 0; i < store.subscriptions.length; i += 1) {
    const sub = store.subscriptions[i];
    if (sub.status === 'SUSPENDED' || sub.status === 'CANCELLED') continue;

    const ownerId = getBusinessOwnerId(sub.business_id);
    const endMs = new Date(sub.current_period_end).getTime();
    const graceMs = sub.grace_period_ends_at ? new Date(sub.grace_period_ends_at).getTime() : null;

    // 1. Nearing expiration notification (deduped per period end date)
    if (sub.status === 'TRIAL' || sub.status === 'ACTIVE') {
      const rem = daysRemainingUtc(sub.current_period_end, nowMs);
      if (endMs > nowMs && rem <= warningDays) {
        const trigger = sub.status === 'TRIAL' ? 'trial_nearing_expiration' : 'subscription_nearing_expiration';
        const periodKey = sub.current_period_end.slice(0, 10);
        if (ownerId) {
          const sent = emitBillingNotification(store, {
            userId: ownerId,
            businessId: sub.business_id,
            eventType: trigger,
            dedupKey: `${trigger}:${sub.id}:${periodKey}`,
            title: sub.status === 'TRIAL' ? 'Free Trial Ending Soon' : 'Subscription Expiring Soon',
            message: `Your ${sub.plan_name} expires in ${rem} day${rem === 1 ? '' : 's'}. Submit a manual renewal payment to avoid interruption.`,
            createdAt: nowIso,
          });
          if (sent) {
            warnedCount += 1;
            mutated = true;
          }
        }
      }
    }

    // 2. Period ended -> GRACE_PERIOD (for paid plans with grace_period_days > 0) or EXPIRED
    if (endMs <= nowMs && (sub.status === 'TRIAL' || sub.status === 'ACTIVE')) {
      const graceDays = sub.is_trial ? 0 : Math.max(0, sub.grace_period_days);
      if (graceDays > 0) {
        assertValidSubscriptionTransition(sub.status, 'GRACE_PERIOD');
        const graceEndsAt = addCalendarDaysUtc(sub.current_period_end, graceDays);
        if (new Date(graceEndsAt).getTime() > nowMs) {
          const updated: BusinessSubscription = {
            ...sub,
            status: 'GRACE_PERIOD',
            grace_period_ends_at: graceEndsAt,
            status_reason: `Entered ${graceDays}-day grace period after ${sub.current_period_end.slice(0, 10)}`,
            updated_at: nowIso,
          };
          store.subscriptions[i] = updated;
          const eIdx = store.entitlements.findIndex((e) => e.business_id === sub.business_id);
          if (eIdx >= 0) store.entitlements[eIdx] = syncSubscriptionEntitlementsRecord(updated);
          appendBillingAuditEvent(store, {
            actorId: 'system',
            actorName: 'System Lifecycle Evaluator',
            actorRole: 'system',
            businessId: sub.business_id,
            subscriptionId: sub.id,
            eventType: 'SUBSCRIPTION_GRACE_PERIOD',
            previousState: sub.status,
            newState: 'GRACE_PERIOD',
            reason: `Grace period until ${graceEndsAt}`,
            createdAt: nowIso,
          });
          graceEnteredCount += 1;
          mutated = true;
          continue;
        }
      }

      // Expired immediately (trial or zero grace or grace already elapsed)
      assertValidSubscriptionTransition(sub.status, 'EXPIRED');
      const updated: BusinessSubscription = {
        ...sub,
        status: 'EXPIRED',
        status_reason: sub.is_trial ? 'Free trial expired' : 'Subscription period expired',
        updated_at: nowIso,
      };
      store.subscriptions[i] = updated;
      const eIdx = store.entitlements.findIndex((e) => e.business_id === sub.business_id);
      if (eIdx >= 0) store.entitlements[eIdx] = syncSubscriptionEntitlementsRecord(updated);
      appendBillingAuditEvent(store, {
        actorId: 'system',
        actorName: 'System Lifecycle Evaluator',
        actorRole: 'system',
        businessId: sub.business_id,
        subscriptionId: sub.id,
        eventType: 'SUBSCRIPTION_EXPIRED',
        previousState: sub.status,
        newState: 'EXPIRED',
        reason: updated.status_reason,
        createdAt: nowIso,
      });
      if (ownerId) {
        emitBillingNotification(store, {
          userId: ownerId,
          businessId: sub.business_id,
          eventType: sub.is_trial ? 'trial_expired' : 'subscription_expired',
          dedupKey: `${sub.is_trial ? 'trial_expired' : 'subscription_expired'}:${sub.id}:${sub.current_period_end.slice(0, 10)}`,
          title: sub.is_trial ? 'Free Trial Expired' : 'Subscription Expired',
          message: `Your ${sub.plan_name} has expired. Existing business data and customer rewards remain safely preserved. Visit Billing to renew.`,
          createdAt: nowIso,
        });
      }
      expiredCount += 1;
      mutated = true;
      continue;
    }

    // 3. Grace period elapsed -> EXPIRED
    if (sub.status === 'GRACE_PERIOD' && graceMs !== null && graceMs <= nowMs) {
      assertValidSubscriptionTransition('GRACE_PERIOD', 'EXPIRED');
      const updated: BusinessSubscription = {
        ...sub,
        status: 'EXPIRED',
        status_reason: 'Grace period ended without confirmed payment',
        updated_at: nowIso,
      };
      store.subscriptions[i] = updated;
      const eIdx = store.entitlements.findIndex((e) => e.business_id === sub.business_id);
      if (eIdx >= 0) store.entitlements[eIdx] = syncSubscriptionEntitlementsRecord(updated);
      appendBillingAuditEvent(store, {
        actorId: 'system',
        actorName: 'System Lifecycle Evaluator',
        actorRole: 'system',
        businessId: sub.business_id,
        subscriptionId: sub.id,
        eventType: 'SUBSCRIPTION_EXPIRED',
        previousState: 'GRACE_PERIOD',
        newState: 'EXPIRED',
        reason: updated.status_reason,
        createdAt: nowIso,
      });
      if (ownerId) {
        emitBillingNotification(store, {
          userId: ownerId,
          businessId: sub.business_id,
          eventType: 'subscription_expired',
          dedupKey: `subscription_expired:${sub.id}:${sub.grace_period_ends_at?.slice(0, 10)}`,
          title: 'Subscription Expired',
          message: `Your grace period for ${sub.plan_name} has ended. Your business data and customer rewards remain preserved. Submit payment to restore full access.`,
          createdAt: nowIso,
        });
      }
      expiredCount += 1;
      mutated = true;
    }
  }

  if (mutated) {
    writeBillingLocalStore(store);
  }
  return { warnedCount, graceEnteredCount, expiredCount };
}

/**
 * Schedules a downgrade at the next renewal date without deleting any resources.
 */
export function schedulePlanDowngrade(params: {
  actorId: string;
  businessId: string;
  targetPlanId: string;
  billingCycle: BillingCycle;
}): {
  subscription: BusinessSubscription;
  compatibility: ReturnType<typeof evaluateDowngradeCompatibility>;
} {
  const access = assertBusinessBillingAccess(params.actorId, params.businessId, 'billing.manage', {
    allowSuperAdmin: true,
  });
  const store = readBillingLocalStore();
  const idx = store.subscriptions.findIndex((s) => s.business_id === params.businessId);
  if (idx < 0) throw new Error('No active subscription found to downgrade.');
  const sub = store.subscriptions[idx];

  const targetPlan = store.plans.find(
    (p) => p.id === params.targetPlanId && p.status === 'PUBLISHED' && !p.is_trial_plan
  );
  if (!targetPlan) throw new Error('Target subscription plan not found or not published.');

  const compatibility = evaluateDowngradeCompatibility(params.businessId, targetPlan);
  const nowIso = new Date().toISOString();
  const targetPrice = fromCentavos(
    toCentavos(
      params.billingCycle === 'annual'
        ? targetPlan.price_annual_php
        : targetPlan.price_monthly_php
    )
  );

  const updated: BusinessSubscription = {
    ...sub,
    scheduled_change: {
      target_plan_id: targetPlan.id,
      target_plan_code: targetPlan.code,
      target_plan_name: targetPlan.name,
      target_plan_version: targetPlan.current_version,
      target_billing_cycle: params.billingCycle,
      target_price_php: targetPrice,
      effective_at: sub.current_period_end,
      requested_by: params.actorId,
      requested_at: nowIso,
    },
    updated_at: nowIso,
  };
  store.subscriptions[idx] = updated;

  appendBillingAuditEvent(store, {
    actorId: params.actorId,
    actorName: access.actorName,
    actorRole: access.actorRole,
    businessId: params.businessId,
    subscriptionId: updated.id,
    eventType: 'DOWNGRADE_SCHEDULED',
    previousState: `${sub.plan_code} (${sub.billing_cycle})`,
    newState: `Scheduled ${targetPlan.code} (${params.billingCycle}) at ${sub.current_period_end}`,
    reason: compatibility.compatible
      ? 'Compatible downgrade scheduled at renewal'
      : `Downgrade scheduled with ${compatibility.incompatible_resources.length} resource(s) exceeding target limits (no data deleted)`,
    metadata: {
      incompatible_resources: compatibility.incompatible_resources.map((r) => ({
        key: r.key,
        used: r.current_used,
        limit: r.target_limit,
      })),
    },
    createdAt: nowIso,
  });

  writeBillingLocalStore(store);
  return { subscription: updated, compatibility };
}

export function adminUpdateSubscriptionStatus(params: {
  adminId: string;
  businessId: string;
  action: 'suspend' | 'reactivate' | 'cancel';
  reason: string;
}): BusinessSubscription {
  const admin = assertSuperAdminBillingPermission(params.adminId, 'billing.subscriptions.manage');
  const reason = params.reason.trim();
  if (reason.length < 4) {
    throw new Error('Provide a clear reason for this subscription status change.');
  }
  const store = readBillingLocalStore();
  const idx = store.subscriptions.findIndex((s) => s.business_id === params.businessId);
  if (idx < 0) throw new Error('Subscription record not found.');

  const sub = store.subscriptions[idx];
  const nowIso = new Date().toISOString();
  const nextStatus: SubscriptionStatus =
    params.action === 'suspend'
      ? 'SUSPENDED'
      : params.action === 'cancel'
        ? 'CANCELLED'
        : sub.is_trial
          ? 'TRIAL'
          : 'ACTIVE';

  assertValidSubscriptionTransition(sub.status, nextStatus);

  const updated: BusinessSubscription = {
    ...sub,
    status: nextStatus,
    suspended_at: params.action === 'suspend' ? nowIso : sub.suspended_at,
    cancelled_at: params.action === 'cancel' ? nowIso : sub.cancelled_at,
    status_reason: reason,
    updated_at: nowIso,
  };
  store.subscriptions[idx] = updated;

  const eIdx = store.entitlements.findIndex((e) => e.business_id === params.businessId);
  if (eIdx >= 0) store.entitlements[eIdx] = syncSubscriptionEntitlementsRecord(updated);

  appendBillingAuditEvent(store, {
    actorId: admin.actorId,
    actorName: admin.actorName,
    actorRole: 'super_admin',
    businessId: params.businessId,
    subscriptionId: updated.id,
    eventType:
      params.action === 'suspend'
        ? 'SUBSCRIPTION_SUSPENDED'
        : params.action === 'cancel'
          ? 'SUBSCRIPTION_CANCELLED'
          : 'SUBSCRIPTION_REACTIVATED',
    previousState: sub.status,
    newState: nextStatus,
    reason,
    createdAt: nowIso,
  });

  writeBillingLocalStore(store);
  return updated;
}
