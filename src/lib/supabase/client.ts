import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = (import.meta as { env?: Record<string, string | undefined> }).env;
const supabaseUrl = env?.VITE_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = env?.VITE_SUPABASE_ANON_KEY?.trim() || '';

export const isSupabaseConfigured: boolean = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    supabaseAnonKey.length > 20
);

export const isGoogleOAuthEnabled: boolean =
  isSupabaseConfigured && env?.VITE_GOOGLE_OAUTH_ENABLED === 'true';

/**
 * Browser-safe Supabase client using only the public anon/publishable key.
 * Returns null when environment variables are not configured so the app
 * never pretends to authenticate against a fake backend.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function getAppOrigin(): string {
  const configured = env?.VITE_APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/$/, '');
  }
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return '';
}

/**
 * Translates raw Supabase/Auth errors into clear, safe user-facing messages.
 * Never exposes raw SQL details, stack traces, or internal credentials.
 */
export function mapAuthError(error: unknown): string {
  const raw =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message)
      : '';
  const lower = raw.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email address or password. Please try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address before signing in. Check your inbox for the confirmation link.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'An account with this email address already exists. Please sign in instead.';
  }
  if (lower.includes('password should be')) {
    return 'Your password does not meet the security requirements. Please use a stronger password.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment before trying again.';
  }
  if (lower.includes('expired') || lower.includes('invalid link') || lower.includes('otp')) {
    return 'This link has expired or is no longer valid. Please request a new one.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Unable to reach the server. Please check your internet connection and try again.';
  }
  if (lower.includes('permission denied') || lower.includes('row-level security')) {
    return 'You do not have permission to perform this action.';
  }
  if (raw && raw.length < 140 && !lower.includes('sql') && !lower.includes('postgres')) {
    return raw;
  }
  return 'We could not complete your request right now. Please try again.';
}
