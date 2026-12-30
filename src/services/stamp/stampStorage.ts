import { isSupabaseConfigured } from '@/src/lib/supabase/client';
import type { StampLocalStore } from '@/src/types/stamp';

export const STAMP_STORAGE_KEY = 'sulitngani_stamp_engine_v1';
const DB_EVENT = 'sulitngani-local-db-updated';

export type StampDataMode = 'supabase' | 'local';

export function getStampDataMode(): StampDataMode {
  return isSupabaseConfigured ? 'supabase' : 'local';
}

function emptyStore(): StampLocalStore {
  return {
    qr_sessions: [],
    transactions: [],
    rate_limits: [],
  };
}

export function readLocalStampStore(): StampLocalStore {
  try {
    const raw = localStorage.getItem(STAMP_STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<StampLocalStore>;
    return {
      qr_sessions: Array.isArray(parsed.qr_sessions) ? parsed.qr_sessions : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      rate_limits: Array.isArray(parsed.rate_limits) ? parsed.rate_limits : [],
    };
  } catch {
    return emptyStore();
  }
}

export function writeLocalStampStore(store: StampLocalStore): void {
  try {
    localStorage.setItem(STAMP_STORAGE_KEY, JSON.stringify(store));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(DB_EVENT));
    }
  } catch {
    throw new Error('Browser storage is full. Please clear unused local data and try again.');
  }
}

export function genStampUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function sha256Hex(value: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback strictly for constrained local runtimes without SubtleCrypto
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < value.length; i++) {
    const ch = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function generateOpaqueQrToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `snq_${hex}`;
}

const MANUAL_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excludes ambiguous 0/O/1/I

export function generateManualCode(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let raw = '';
  for (let i = 0; i < bytes.length; i++) {
    raw += MANUAL_ALPHABET[bytes[i] % MANUAL_ALPHABET.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

export function normalizeManualCode(input: string): string {
  const clean = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length === 8) {
    return `${clean.slice(0, 4)}-${clean.slice(4, 8)}`;
  }
  return clean;
}

export function formatTransactionRef(uuid: string): string {
  return `SN-${uuid.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

export function checkAndRecordLocalRateLimit(
  store: StampLocalStore,
  key: string,
  maxRequests: number,
  windowMs: number
): void {
  const now = Date.now();
  const cutoff = now - windowMs;
  let entry = store.rate_limits.find((r) => r.key === key);
  if (!entry) {
    entry = { key, timestamps: [] };
    store.rate_limits.push(entry);
  }
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);
  if (entry.timestamps.length >= maxRequests) {
    throw new Error('Too many attempts. Please wait a few seconds before trying again.');
  }
  entry.timestamps.push(now);
}
