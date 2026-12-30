import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import {
  genCustomerEntityId,
  getCustomerDataMode,
  readLocalCustomerNotifications,
  writeLocalCustomerNotifications,
} from '@/src/services/customer/customerStorage';
import type {
  CustomerNotification,
  CustomerNotificationType,
} from '@/src/types/customer';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

export function listCustomerNotificationsSync(customerId: string): CustomerNotification[] {
  return readLocalCustomerNotifications()
    .filter((n) => n.customer_id === customerId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function fetchCustomerNotifications(
  customerId: string
): Promise<CustomerNotification[]> {
  if (getCustomerDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client
      .from('customer_notifications')
      .select(
        'id, customer_id, notification_type, title, message, related_entity_id, read_at, created_at'
      )
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(mapAuthError(error));
    return (data || []) as CustomerNotification[];
  }
  return listCustomerNotificationsSync(customerId);
}

export function getUnreadNotificationCountSync(customerId: string): number {
  return readLocalCustomerNotifications().filter(
    (n) => n.customer_id === customerId && n.read_at === null
  ).length;
}

export async function createCustomerNotification(params: {
  customerId: string;
  type: CustomerNotificationType;
  title: string;
  message: string;
  relatedEntityId?: string | null;
}): Promise<CustomerNotification> {
  const now = new Date().toISOString();
  const record: CustomerNotification = {
    id: genCustomerEntityId(),
    customer_id: params.customerId,
    notification_type: params.type,
    title: params.title,
    message: params.message,
    related_entity_id: params.relatedEntityId ?? null,
    read_at: null,
    created_at: now,
  };

  if (getCustomerDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client
      .from('customer_notifications')
      .insert({
        customer_id: record.customer_id,
        notification_type: record.notification_type,
        title: record.title,
        message: record.message,
        related_entity_id: record.related_entity_id,
      })
      .select(
        'id, customer_id, notification_type, title, message, related_entity_id, read_at, created_at'
      )
      .single();
    if (error) throw new Error(mapAuthError(error));
    return data as CustomerNotification;
  }

  const all = readLocalCustomerNotifications();
  all.unshift(record);
  writeLocalCustomerNotifications(all);
  return record;
}

export async function markCustomerNotificationRead(
  customerId: string,
  notificationId: string
): Promise<void> {
  const now = new Date().toISOString();
  if (getCustomerDataMode() === 'supabase') {
    const client = requireSupabase();
    const { error } = await client
      .from('customer_notifications')
      .update({ read_at: now })
      .eq('id', notificationId)
      .eq('customer_id', customerId);
    if (error) throw new Error(mapAuthError(error));
    return;
  }

  const all = readLocalCustomerNotifications();
  const item = all.find((n) => n.id === notificationId && n.customer_id === customerId);
  if (!item || item.read_at) return;
  item.read_at = now;
  writeLocalCustomerNotifications(all);
}

export async function markAllCustomerNotificationsRead(customerId: string): Promise<void> {
  const now = new Date().toISOString();
  if (getCustomerDataMode() === 'supabase') {
    const client = requireSupabase();
    const { error } = await client
      .from('customer_notifications')
      .update({ read_at: now })
      .eq('customer_id', customerId)
      .is('read_at', null);
    if (error) throw new Error(mapAuthError(error));
    return;
  }

  const all = readLocalCustomerNotifications();
  let changed = false;
  for (const n of all) {
    if (n.customer_id === customerId && n.read_at === null) {
      n.read_at = now;
      changed = true;
    }
  }
  if (changed) writeLocalCustomerNotifications(all);
}
