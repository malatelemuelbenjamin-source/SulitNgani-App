import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readAdminStore } from '@/src/services/adminStore';
import { readLocalDb } from '@/src/services/localDb';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { resolveEffectiveStatus } from '@/src/services/loyalty/loyaltyValidationService';
import { readLocalCustomerWallet } from '@/src/services/customer/customerStorage';
import { computeWalletProgressFromLedger } from '@/src/services/stamp/stampProgressService';
import {
  checkAndRecordLocalRateLimit,
  generateManualCode,
  generateOpaqueQrToken,
  genStampUuid,
  getStampDataMode,
  readLocalStampStore,
  sha256Hex,
  writeLocalStampStore,
} from '@/src/services/stamp/stampStorage';
import type { GeneratedQrSessionResult, LoyaltyQrSession } from '@/src/types/stamp';

export const QR_SESSION_VALIDITY_SECONDS = 60;

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

/**
 * Creates a cryptographically random, single-use, short-lived QR session
 * bound to the authenticated customer's eligible wallet enrollment.
 * Never embeds emails, phones, passwords, or auth tokens.
 * Refreshes invalidate any previous unused QR session for that card.
 */
export async function createCustomerQrSession(params: {
  customerId: string;
  walletCardId: string;
}): Promise<GeneratedQrSessionResult> {
  if (getStampDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('create_customer_qr_session', {
      p_wallet_card_id: params.walletCardId,
    });
    if (error) throw new Error(mapAuthError(error));
    if (!data) throw new Error('Unable to generate QR session. Please try again.');
    return data as GeneratedQrSessionResult;
  }

  // Local development simulation mode
  const db = readLocalDb();
  const loyalty = readLoyaltyLocalStore();
  const admin = readAdminStore();
  const walletCards = readLocalCustomerWallet();
  const store = readLocalStampStore();

  checkAndRecordLocalRateLimit(store, `qr-gen:${params.customerId}`, 12, 60_000);

  const profile = db.profiles.find((p) => p.id === params.customerId);
  if (!profile || profile.account_status === 'suspended') {
    throw new Error('Your account is not eligible to generate a loyalty QR code.');
  }

  const walletCard = walletCards.find(
    (w) => w.id === params.walletCardId && w.customer_id === params.customerId
  );
  if (!walletCard) {
    throw new Error('Loyalty wallet card not found or does not belong to your account.');
  }
  if (walletCard.enrollment_status !== 'enrolled') {
    throw new Error('This loyalty card enrollment is archived and cannot generate a QR code.');
  }

  const campaign = loyalty.campaigns.find((c) => c.id === walletCard.campaign_id);
  if (!campaign) {
    throw new Error('This loyalty campaign no longer exists.');
  }

  const effStatus = resolveEffectiveStatus(campaign);
  if (campaign.status === 'draft') {
    throw new Error('Draft loyalty campaigns cannot generate customer QR codes.');
  }
  if (campaign.status === 'paused') {
    throw new Error('This campaign is temporarily paused by the business.');
  }
  if (campaign.status === 'archived') {
    throw new Error('This campaign has been archived and is no longer active.');
  }
  if (effStatus === 'expired' || campaign.status !== 'published') {
    throw new Error('This loyalty campaign has expired or is not currently active.');
  }

  const business = db.businesses.find((b) => b.id === walletCard.business_id);
  if (!business || business.status !== 'active') {
    throw new Error('This business is currently inactive or unavailable.');
  }

  const verReq = admin.verification_requests
    .filter((r) => r.business_id === business.id)
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))[0];
  if (verReq && (verReq.status === 'rejected' || verReq.status === 'correction_requested')) {
    throw new Error('This business is currently pending verification review.');
  }

  const version = walletCard.campaign_version_id
    ? loyalty.campaign_versions.find(
        (v) => v.id === walletCard.campaign_version_id && v.campaign_id === campaign.id
      )
    : undefined;
  if (walletCard.campaign_version_id && !version) {
    throw new Error('Campaign version record could not be verified.');
  }

  const requiredStamps = version?.configuration_snapshot?.required_stamps ?? campaign.required_stamps;
  const progress = computeWalletProgressFromLedger(walletCard.id, requiredStamps, store);
  if (progress.is_completed) {
    throw new Error('Stamp Card Completed! You have already reached the required stamps.');
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const expiresAtIso = new Date(nowMs + QR_SESSION_VALIDITY_SECONDS * 1000).toISOString();

  // Revoke any previous unused, unrevoked session for this wallet card
  for (const s of store.qr_sessions) {
    if (
      s.wallet_card_id === walletCard.id &&
      s.customer_id === params.customerId &&
      s.consumed_at === null &&
      s.revoked_at === null
    ) {
      s.revoked_at = nowIso;
    }
  }

  const rawToken = generateOpaqueQrToken();
  const manualCode = generateManualCode();
  const [tokenHash, manualCodeHash] = await Promise.all([
    sha256Hex(rawToken),
    sha256Hex(manualCode),
  ]);

  const session: LoyaltyQrSession = {
    id: genStampUuid(),
    token_hash: tokenHash,
    manual_code_hash: manualCodeHash,
    customer_id: params.customerId,
    wallet_card_id: walletCard.id,
    campaign_id: campaign.id,
    business_id: business.id,
    expires_at: expiresAtIso,
    consumed_at: null,
    revoked_at: null,
    created_at: nowIso,
  };

  store.qr_sessions.unshift(session);
  // Keep storage tidy by dropping expired sessions older than 24 hours
  const pruneCutoff = nowMs - 86_400_000;
  store.qr_sessions = store.qr_sessions.filter(
    (s) => s.consumed_at !== null || new Date(s.expires_at).getTime() > pruneCutoff
  );
  writeLocalStampStore(store);

  return {
    session_id: session.id,
    qr_token: rawToken,
    manual_code: manualCode,
    wallet_card_id: walletCard.id,
    campaign_id: campaign.id,
    business_id: business.id,
    business_name: business.business_name,
    business_logo_url: business.logo_url,
    campaign_name: version?.configuration_snapshot?.name || campaign.name,
    expires_at: expiresAtIso,
    validity_seconds: QR_SESSION_VALIDITY_SECONDS,
    current_stamps: progress.collected_stamps,
    required_stamps: requiredStamps,
    is_completed: progress.is_completed,
  };
}

/**
 * Revokes an active QR session owned by the authenticated customer.
 */
export async function revokeCustomerQrSession(params: {
  customerId: string;
  sessionId: string;
}): Promise<void> {
  if (getStampDataMode() === 'supabase') {
    const client = requireSupabase();
    const { error } = await client.rpc('revoke_customer_qr_session', {
      p_session_id: params.sessionId,
    });
    if (error) throw new Error(mapAuthError(error));
    return;
  }

  const store = readLocalStampStore();
  const target = store.qr_sessions.find(
    (s) => s.id === params.sessionId && s.customer_id === params.customerId
  );
  if (!target || target.consumed_at !== null || target.revoked_at !== null) return;
  target.revoked_at = new Date().toISOString();
  writeLocalStampStore(store);
}
