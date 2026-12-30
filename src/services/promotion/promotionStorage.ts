import { isSupabaseConfigured } from '@/src/lib/supabase/client';
import type { PromotionLocalStore } from '@/src/types/promotion';

export const PROMOTION_STORAGE_KEY = 'sulitngani_promo_engine_v1';
const DB_EVENT = 'sulitngani-local-db-updated';

export type PromotionDataMode = 'supabase' | 'local';

export function getPromotionDataMode(): PromotionDataMode {
  return isSupabaseConfigured ? 'supabase' : 'local';
}

function emptyStore(): PromotionLocalStore {
  return {
    promotions: [],
    promotion_versions: [],
    coupons: [],
    claim_sessions: [],
    redemptions: [],
    referral_campaigns: [],
    referral_codes: [],
    referrals: [],
    rate_limits: [],
  };
}

export function readLocalPromotionStore(): PromotionLocalStore {
  try {
    const raw = localStorage.getItem(PROMOTION_STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<PromotionLocalStore>;
    return {
      promotions: Array.isArray(parsed.promotions) ? parsed.promotions : [],
      promotion_versions: Array.isArray(parsed.promotion_versions) ? parsed.promotion_versions : [],
      coupons: Array.isArray(parsed.coupons) ? parsed.coupons : [],
      claim_sessions: Array.isArray(parsed.claim_sessions) ? parsed.claim_sessions : [],
      redemptions: Array.isArray(parsed.redemptions) ? parsed.redemptions : [],
      referral_campaigns: Array.isArray(parsed.referral_campaigns) ? parsed.referral_campaigns : [],
      referral_codes: Array.isArray(parsed.referral_codes) ? parsed.referral_codes : [],
      referrals: Array.isArray(parsed.referrals) ? parsed.referrals : [],
      rate_limits: Array.isArray(parsed.rate_limits) ? parsed.rate_limits : [],
    };
  } catch {
    return emptyStore();
  }
}

export function writeLocalPromotionStore(store: PromotionLocalStore): void {
  try {
    localStorage.setItem(PROMOTION_STORAGE_KEY, JSON.stringify(store));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(DB_EVENT));
    }
  } catch {
    throw new Error('Browser storage is full. Please remove old local data and try again.');
  }
}

export function genPromoUuid(): string {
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

export async function hashPromoSecret(value: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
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

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomChars(len: number): string {
  const bytes = new Uint8Array(len);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < len; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = '';
  for (let i = 0; i < len; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

/** Opaque single-use Coupon Claim QR token (prefix: snc_) */
export function generateCouponClaimToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `snc_${hex}`;
}

export function generateCouponManualCode(): string {
  const raw = randomChars(8);
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

export function generateCouponPublicCode(): string {
  return `CPN-${randomChars(8)}`;
}

export function generateReferralCode(): string {
  return `SULIT-${randomChars(6)}`;
}

export function formatCouponTransactionRef(uuid: string): string {
  return `SNC-${uuid.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function checkAndRecordPromoRateLimit(
  store: PromotionLocalStore,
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
    throw new Error('Too many coupon claim attempts. Please wait a few seconds before trying again.');
  }
  entry.timestamps.push(now);
}
