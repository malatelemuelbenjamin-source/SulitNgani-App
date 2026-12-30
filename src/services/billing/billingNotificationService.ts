import { readLocalDb } from '@/src/services/localDb';
import type { BillingLocalStore } from '@/src/types/billing';
import { genBillingId } from '@/src/services/billing/billingStorage';

const DB_STORAGE_KEY = 'sulitngani_local_db_v1';
const DB_EVENT = 'sulitngani-local-db-updated';

export type BillingNotificationTrigger =
  | 'trial_activated'
  | 'trial_nearing_expiration'
  | 'trial_expired'
  | 'payment_submitted'
  | 'payment_approved'
  | 'payment_rejected'
  | 'subscription_activated'
  | 'subscription_nearing_expiration'
  | 'subscription_expired'
  | 'renewal_completed'
  | 'plan_change_completed';

/**
 * Emits a deduplicated in-app notification into the existing Phase 1-9 notification store.
 * Deterministic `dedupKey` prevents duplicate spam across repeated lifecycle checks.
 */
export function emitBillingNotification(
  store: BillingLocalStore,
  params: {
    userId: string;
    businessId: string;
    eventType: BillingNotificationTrigger;
    dedupKey: string;
    title: string;
    message: string;
    createdAt?: string;
  }
): boolean {
  if (!params.userId || !params.dedupKey) return false;
  const alreadySent = store.notification_dedup.some((entry) => entry.key === params.dedupKey);
  if (alreadySent) return false;

  const createdAt = params.createdAt || new Date().toISOString();
  store.notification_dedup.unshift({
    key: params.dedupKey,
    user_id: params.userId,
    business_id: params.businessId,
    event_type: params.eventType,
    created_at: createdAt,
  });

  try {
    const db = readLocalDb();
    db.notifications.unshift({
      id: genBillingId(),
      user_id: params.userId,
      title: params.title,
      message: params.message,
      read: false,
      created_at: createdAt,
    });
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(DB_EVENT));
    }
  } catch {
    // Do not break billing mutations if local notification write is unavailable in minimal mocks
  }

  return true;
}

export function getBusinessOwnerId(businessId: string): string | null {
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === businessId);
  return biz?.owner_id ?? null;
}
