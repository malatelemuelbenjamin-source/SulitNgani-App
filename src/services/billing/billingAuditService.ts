import type {
  BillingAuditEventType,
  BillingLocalStore,
  SubscriptionAuditEvent,
} from '@/src/types/billing';
import {
  assertSuperAdminBillingPermission,
  genBillingId,
  readBillingLocalStore,
  writeBillingLocalStore,
} from '@/src/services/billing/billingStorage';

/**
 * Append-only helper that records an immutable billing audit event onto a store draft.
 * Strictly NO edit or delete functions exist for historical billing audit records.
 */
export function appendBillingAuditEvent(
  store: BillingLocalStore,
  params: {
    actorId: string;
    actorName: string;
    actorRole: 'business_owner' | 'super_admin' | 'system';
    businessId?: string | null;
    subscriptionId?: string | null;
    paymentSubmissionId?: string | null;
    eventType: BillingAuditEventType;
    previousState?: string | null;
    newState?: string | null;
    reason?: string | null;
    metadata?: Record<string, unknown>;
    createdAt?: string;
  }
): SubscriptionAuditEvent {
  const event: SubscriptionAuditEvent = {
    id: genBillingId(),
    actor_id: params.actorId,
    actor_name: params.actorName,
    actor_role: params.actorRole,
    business_id: params.businessId ?? null,
    subscription_id: params.subscriptionId ?? null,
    payment_submission_id: params.paymentSubmissionId ?? null,
    event_type: params.eventType,
    previous_state: params.previousState ?? null,
    new_state: params.newState ?? null,
    reason: params.reason?.trim() || null,
    metadata: params.metadata ? { ...params.metadata } : {},
    created_at: params.createdAt || new Date().toISOString(),
  };
  store.audit_events.unshift(event);
  return event;
}

/**
 * Returns a defensive shallow copy of billing audit events (read-only).
 */
export function getBillingAuditEvents(filters?: {
  businessId?: string;
  subscriptionId?: string;
  paymentSubmissionId?: string;
  eventType?: BillingAuditEventType;
}): SubscriptionAuditEvent[] {
  const store = readBillingLocalStore();
  return store.audit_events
    .filter((ev) => {
      if (filters?.businessId && ev.business_id !== filters.businessId) return false;
      if (filters?.subscriptionId && ev.subscription_id !== filters.subscriptionId) return false;
      if (filters?.paymentSubmissionId && ev.payment_submission_id !== filters.paymentSubmissionId) {
        return false;
      }
      if (filters?.eventType && ev.event_type !== filters.eventType) return false;
      return true;
    })
    .map((ev) => ({ ...ev, metadata: { ...ev.metadata } }));
}

/**
 * Records a compensating adjustment event instead of mutating or deleting historical entries.
 */
export function recordCompensatingAuditAdjustment(params: {
  adminId: string;
  businessId?: string | null;
  subscriptionId?: string | null;
  paymentSubmissionId?: string | null;
  previousState?: string | null;
  newState?: string | null;
  reason: string;
  metadata?: Record<string, unknown>;
}): SubscriptionAuditEvent {
  const admin = assertSuperAdminBillingPermission(params.adminId, 'billing.audit.view');
  const reason = params.reason.trim();
  if (reason.length < 5) {
    throw new Error('A clear reason (at least 5 characters) is required for compensating billing adjustments.');
  }
  const store = readBillingLocalStore();
  const event = appendBillingAuditEvent(store, {
    actorId: admin.actorId,
    actorName: admin.actorName,
    actorRole: 'super_admin',
    businessId: params.businessId ?? null,
    subscriptionId: params.subscriptionId ?? null,
    paymentSubmissionId: params.paymentSubmissionId ?? null,
    eventType: 'COMPENSATING_ADJUSTMENT',
    previousState: params.previousState ?? null,
    newState: params.newState ?? null,
    reason,
    metadata: params.metadata,
  });
  writeBillingLocalStore(store);
  return event;
}
