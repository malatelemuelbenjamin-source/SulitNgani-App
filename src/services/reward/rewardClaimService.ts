import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { resolveActorBusinessAccess } from '@/src/services/businessStore';
import { readLocalDb } from '@/src/services/localDb';
import { readLocalCustomerProfiles } from '@/src/services/customer/customerStorage';
import { normalizeManualCode } from '@/src/services/stamp/stampStorage';
import { computeWalletProgressFromLedger } from '@/src/services/stamp/stampProgressService';
import { readLocalStampStore } from '@/src/services/stamp/stampStorage';
import {
  assertValidRewardTransition,
  ensureAndSyncRewardRecordLocal,
  evaluateRewardEligibilityLocal,
  isRewardExpired,
} from '@/src/services/reward/rewardEligibilityService';
import {
  checkAndRecordRewardRateLimit,
  generateRewardClaimToken,
  generateRewardManualCode,
  genRewardUuid,
  getRewardDataMode,
  hashRewardSecret,
  readLocalRewardStore,
  writeLocalRewardStore,
} from '@/src/services/reward/rewardStorage';
import type {
  GeneratedRewardClaimSessionResult,
  LoyaltyRewardClaimSession,
  ValidatedRewardClaimView,
} from '@/src/types/reward';

export const REWARD_CLAIM_VALIDITY_SECONDS = 60;

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

/**
 * Generates a short-lived (60s), single-use, opaque reward claim QR session (prefix: snr_).
 * Stamp QR tokens (snq_) and reward claim QR tokens (snr_) are strictly separate.
 * Only SHA-256 hashes are persisted.
 */
export async function createRewardClaimSession(params: {
  customerId: string;
  rewardId: string;
}): Promise<GeneratedRewardClaimSessionResult> {
  if (getRewardDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('create_reward_claim_session', {
      p_reward_id: params.rewardId,
    });
    if (error) throw new Error(mapAuthError(error));
    if (!data) throw new Error('Unable to generate reward claim QR code.');
    return data as GeneratedRewardClaimSessionResult;
  }

  const store = readLocalRewardStore();
  checkAndRecordRewardRateLimit(store, `rwd-gen:${params.customerId}`, 12, 60_000);

  const reward = store.rewards.find(
    (r) => r.id === params.rewardId && r.customer_id === params.customerId
  );
  if (!reward) {
    throw new Error('Reward not found or does not belong to your account.');
  }

  ensureAndSyncRewardRecordLocal({ walletCardId: reward.wallet_card_id, store });

  const eligibility = evaluateRewardEligibilityLocal({ reward });
  if (!eligibility.eligible) {
    throw new Error(eligibility.reason || 'This reward is not currently eligible for claiming.');
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const expiresAtIso = new Date(nowMs + REWARD_CLAIM_VALIDITY_SECONDS * 1000).toISOString();

  // Revoke any previous active claim sessions for this reward
  for (const s of store.claim_sessions) {
    if (
      s.reward_id === reward.id &&
      s.consumed_at === null &&
      s.revoked_at === null
    ) {
      s.revoked_at = nowIso;
    }
  }

  if (reward.status === 'AVAILABLE') {
    assertValidRewardTransition('AVAILABLE', 'CLAIM_IN_PROGRESS');
    reward.status = 'CLAIM_IN_PROGRESS';
    reward.updated_at = nowIso;
  }

  const rawToken = generateRewardClaimToken();
  const manualCode = generateRewardManualCode();
  const [tokenHash, manualCodeHash] = await Promise.all([
    hashRewardSecret(rawToken),
    hashRewardSecret(manualCode),
  ]);

  const session: LoyaltyRewardClaimSession = {
    id: genRewardUuid(),
    token_hash: tokenHash,
    manual_code_hash: manualCodeHash,
    reward_id: reward.id,
    wallet_card_id: reward.wallet_card_id,
    customer_id: params.customerId,
    business_id: reward.business_id,
    campaign_id: reward.campaign_id,
    expires_at: expiresAtIso,
    consumed_at: null,
    revoked_at: null,
    created_at: nowIso,
  };

  store.claim_sessions.unshift(session);
  // Prune stale unconsumed expired sessions older than 24h
  const pruneCutoff = nowMs - 86_400_000;
  store.claim_sessions = store.claim_sessions.filter(
    (s) => s.consumed_at !== null || new Date(s.expires_at).getTime() > pruneCutoff
  );
  writeLocalRewardStore(store);

  const biz = readLocalDb().businesses.find((b) => b.id === reward.business_id);

  return {
    session_id: session.id,
    claim_token: rawToken,
    manual_code: manualCode,
    reward_id: reward.id,
    wallet_card_id: reward.wallet_card_id,
    business_id: reward.business_id,
    business_name: biz?.business_name || 'Participating Business',
    business_logo_url: biz?.logo_url || null,
    reward_name: reward.reward_snapshot.reward_name,
    campaign_name: reward.reward_snapshot.campaign_name,
    expires_at: expiresAtIso,
    validity_seconds: REWARD_CLAIM_VALIDITY_SECONDS,
    reward_status: reward.status,
  };
}

/**
 * Cancels an active reward claim session and returns the reward to AVAILABLE
 * if the reward itself remains eligible (never destroys a valid reward).
 */
export async function cancelRewardClaimSession(params: {
  customerId: string;
  rewardId: string;
  sessionId?: string;
}): Promise<void> {
  if (getRewardDataMode() === 'supabase') {
    const client = requireSupabase();
    const { error } = await client.rpc('cancel_reward_claim_session', {
      p_reward_id: params.rewardId,
      p_session_id: params.sessionId ?? null,
    });
    if (error) throw new Error(mapAuthError(error));
    return;
  }

  const store = readLocalRewardStore();
  const nowIso = new Date().toISOString();
  const reward = store.rewards.find(
    (r) => r.id === params.rewardId && r.customer_id === params.customerId
  );
  if (!reward) return;

  for (const s of store.claim_sessions) {
    if (
      s.reward_id === reward.id &&
      s.customer_id === params.customerId &&
      (!params.sessionId || s.id === params.sessionId) &&
      s.consumed_at === null &&
      s.revoked_at === null
    ) {
      s.revoked_at = nowIso;
    }
  }

  if (reward.status === 'CLAIM_IN_PROGRESS') {
    if (isRewardExpired(reward)) {
      assertValidRewardTransition('CLAIM_IN_PROGRESS', 'EXPIRED');
      reward.status = 'EXPIRED';
    } else {
      assertValidRewardTransition('CLAIM_IN_PROGRESS', 'AVAILABLE');
      reward.status = 'AVAILABLE';
    }
    reward.updated_at = nowIso;
  }
  writeLocalRewardStore(store);
}

/**
 * Validates a customer reward claim QR (snr_) OR manual backup code without redeeming it.
 * Explicitly rejects Stamp QR codes (snq_) to prevent accidental mode confusion.
 */
export async function validateRewardClaimSession(params: {
  actorId: string;
  businessId: string;
  branchId: string;
  codeOrToken: string;
  inputType: 'qr' | 'manual';
}): Promise<ValidatedRewardClaimView> {
  const rawInput = params.codeOrToken.trim();
  if (!rawInput) {
    throw new Error(
      params.inputType === 'manual'
        ? 'Please enter the customer reward claim code.'
        : 'Scanned QR code appears empty.'
    );
  }

  if (rawInput.toLowerCase().startsWith('snq_')) {
    throw new Error(
      'This is a Digital Stamp QR code, not a Reward Claim QR code. Switch scanner mode to "Issue Digital Stamp".'
    );
  }
  if (rawInput.toLowerCase().startsWith('snc_')) {
    throw new Error(
      'This is a Digital Coupon QR code, not a Reward Claim QR code. Switch scanner mode to "Redeem Digital Coupon".'
    );
  }

  if (getRewardDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('validate_reward_claim_session', {
      p_token_or_code:
        params.inputType === 'manual' ? normalizeManualCode(rawInput) : rawInput,
      p_input_type: params.inputType,
      p_branch_id: params.branchId,
    });
    if (error) throw new Error(mapAuthError(error));
    if (!data) throw new Error('Unable to validate reward claim session.');
    return data as ValidatedRewardClaimView;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (access.businessStatus !== 'active') {
    throw new Error('Your business must be active before redeeming rewards.');
  }
  if (
    !access.isOwner &&
    !access.permissions.includes('rewards.verify') &&
    !access.permissions.includes('rewards.redeem')
  ) {
    throw new Error('You do not have permission to verify customer rewards.');
  }

  const db = readLocalDb();
  const branch = db.branches.find(
    (b) => b.id === params.branchId && b.business_id === params.businessId && b.is_active
  );
  if (!branch) {
    throw new Error('Selected branch is inactive or does not belong to this business.');
  }
  if (
    !access.isOwner &&
    access.staffRecord &&
    !access.staffRecord.assigned_branch_ids.includes(branch.id)
  ) {
    throw new Error('You are not authorized to redeem rewards at this branch.');
  }

  const store = readLocalRewardStore();
  checkAndRecordRewardRateLimit(
    store,
    `rwd-val:${params.actorId}`,
    params.inputType === 'manual' ? 15 : 30,
    60_000
  );
  writeLocalRewardStore(store);

  const normalized =
    params.inputType === 'manual' ? normalizeManualCode(rawInput) : rawInput;
  const lookupHash = await hashRewardSecret(normalized);

  const session = store.claim_sessions.find((s) =>
    params.inputType === 'manual'
      ? s.manual_code_hash === lookupHash
      : s.token_hash === lookupHash
  );

  if (!session) {
    throw new Error(
      params.inputType === 'manual'
        ? 'Invalid or unrecognized reward claim code. Ask the customer to refresh their Claim QR.'
        : 'Invalid or unrecognized reward QR code. Ensure you are scanning a SulitNgani Reward Claim QR.'
    );
  }
  if (session.business_id !== params.businessId) {
    throw new Error('This reward belongs to a different business.');
  }
  if (session.revoked_at !== null) {
    throw new Error('This claim QR code was refreshed or cancelled. Please scan the newest code.');
  }
  if (session.consumed_at !== null) {
    throw new Error('This reward has already been redeemed.');
  }
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    throw new Error('This reward claim QR code has expired. Ask the customer to tap Refresh QR.');
  }

  const reward = store.rewards.find(
    (r) => r.id === session.reward_id && r.business_id === params.businessId
  );
  if (!reward) {
    throw new Error('Associated reward record could not be found.');
  }

  const eligibility = evaluateRewardEligibilityLocal({ reward, branchId: branch.id });
  if (!eligibility.eligible) {
    throw new Error(eligibility.reason || 'This reward is not eligible for redemption.');
  }

  const stampStore = readLocalStampStore();
  const progress = computeWalletProgressFromLedger(
    reward.wallet_card_id,
    reward.required_stamps,
    stampStore
  );
  const custProfile = readLocalCustomerProfiles().find((p) => p.user_id === session.customer_id);
  const baseProfile = db.profiles.find((p) => p.id === session.customer_id);
  const biz = db.businesses.find((b) => b.id === params.businessId);

  return {
    session_id: session.id,
    reward_id: reward.id,
    wallet_card_id: reward.wallet_card_id,
    customer_id: session.customer_id,
    customer_display_name:
      custProfile?.full_name || baseProfile?.full_name || 'SulitNgani Member',
    customer_avatar_url: custProfile?.avatar_url || baseProfile?.avatar_url || null,
    business_id: params.businessId,
    business_name: biz?.business_name || access.businessName,
    business_logo_url: biz?.logo_url || null,
    branch_id: branch.id,
    branch_name: branch.branch_name,
    campaign_id: reward.campaign_id,
    campaign_name: reward.reward_snapshot.campaign_name,
    reward_name: reward.reward_snapshot.reward_name,
    reward_description: reward.reward_snapshot.reward_description,
    reward_type: reward.reward_snapshot.reward_type,
    terms_and_conditions: reward.reward_snapshot.terms_and_conditions,
    reward_status: reward.status,
    reward_expires_at: reward.expires_at,
    session_expires_at: session.expires_at,
    collected_stamps: progress.collected_stamps,
    required_stamps: reward.required_stamps,
  };
}
