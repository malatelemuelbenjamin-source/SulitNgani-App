import { isSupabaseConfigured } from '@/src/lib/supabase/client';
import type {
  CustomerDeletionRequest,
  CustomerNotification,
  CustomerPreferences,
  CustomerProfile,
  CustomerWalletCard,
} from '@/src/types/customer';

export const CUSTOMER_PROFILES_STORAGE_KEY = 'sulitngani_customer_profiles_v1';
export const CUSTOMER_WALLET_STORAGE_KEY = 'sulitngani_customer_wallet_v1';
export const CUSTOMER_NOTIFICATIONS_STORAGE_KEY = 'sulitngani_customer_notifications_v1';
export const CUSTOMER_PREFERENCES_STORAGE_KEY = 'sulitngani_customer_preferences_v1';
export const CUSTOMER_DELETION_REQUESTS_KEY = 'sulitngani_customer_deletion_requests_v1';

const DB_EVENT = 'sulitngani-local-db-updated';

export type CustomerDataMode = 'local' | 'supabase';

export function getCustomerDataMode(): CustomerDataMode {
  return isSupabaseConfigured ? 'supabase' : 'local';
}

export function genCustomerEntityId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeArray<T>(key: string, value: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(DB_EVENT));
    }
  } catch {
    throw new Error(
      'Browser storage is full. Please remove large images or export and clear old local data.'
    );
  }
}

export function readLocalCustomerProfiles(): CustomerProfile[] {
  return readArray<CustomerProfile>(CUSTOMER_PROFILES_STORAGE_KEY);
}

export function writeLocalCustomerProfiles(rows: CustomerProfile[]): void {
  writeArray(CUSTOMER_PROFILES_STORAGE_KEY, rows);
}

export function readLocalCustomerWallet(): CustomerWalletCard[] {
  return readArray<CustomerWalletCard>(CUSTOMER_WALLET_STORAGE_KEY);
}

export function writeLocalCustomerWallet(rows: CustomerWalletCard[]): void {
  writeArray(CUSTOMER_WALLET_STORAGE_KEY, rows);
}

export function readLocalCustomerNotifications(): CustomerNotification[] {
  return readArray<CustomerNotification>(CUSTOMER_NOTIFICATIONS_STORAGE_KEY);
}

export function writeLocalCustomerNotifications(rows: CustomerNotification[]): void {
  writeArray(CUSTOMER_NOTIFICATIONS_STORAGE_KEY, rows);
}

export function readLocalCustomerPreferences(): CustomerPreferences[] {
  return readArray<CustomerPreferences>(CUSTOMER_PREFERENCES_STORAGE_KEY);
}

export function writeLocalCustomerPreferences(rows: CustomerPreferences[]): void {
  writeArray(CUSTOMER_PREFERENCES_STORAGE_KEY, rows);
}

export function readLocalDeletionRequests(): CustomerDeletionRequest[] {
  return readArray<CustomerDeletionRequest>(CUSTOMER_DELETION_REQUESTS_KEY);
}

export function writeLocalDeletionRequests(rows: CustomerDeletionRequest[]): void {
  writeArray(CUSTOMER_DELETION_REQUESTS_KEY, rows);
}
