import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readBusinessStore, resolveActorBusinessAccess } from '@/src/services/businessStore';
import { readLocalDb } from '@/src/services/localDb';
import { sanitizePlainText } from '@/src/services/loyalty/loyaltyValidationService';
import {
  createCustomerNotification,
  listCustomerNotificationsSync,
} from '@/src/services/customer/customerNotificationService';
import { readLocalCustomerProfiles } from '@/src/services/customer/customerStorage';
import { normalizeManualCode } from '@/src/services/stamp/stampStorage';
import {
  assertValidRewardTransition,
  evaluateRewardEligibilityLocal,
} from '@/src/services/reward/rewardEligibilityService';
import {
  formatRedemptionRef,
  genRewardUuid,
  getRewardDataMode,
  hashRewardSecret,
  readLocalRewardStore,
  writeLocalRewardStore,
} from '@/src/services/reward/rewardStorage';
import type { LoyaltyRewardRedemption, RedeemRewardResult } from '@/src/types/reward';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

/**
 * Atomic, idempotent customer reward redemption commit.
 * Re-validates operator permissions, branch scope, claim session, reward ownership,
 * and reward eligibility before appending an immutable REWARD_REDEEMED ledger row.
 * Rejects Stamp QR codes (snq_) to prevent mode confusion.
 */
export async function redeemCustomerReward(params: {
  actorId: string;
  businessId: string;
  branchId: string;
  claimTokenOrCode: string;
  inputType: 'qr' | 'manual';
  idempotencyKey: string;
  receiptReference?: string | null;
  transactionNote?: string | null;
}): Promise<RedeemRewardResult> {
  const cleanKey = params.idempotencyKey.trim();
  if (cleanKey.length < 8) {
    throw new Error('A valid transaction idempotency key is required.');
  }

  const rawToken = params.claimTokenOrCode.trim();
  if (!rawToken) {
    throw new Error('A reward claim QR token or manual code is required.');
  }
  if (rawToken.startsWith('snq_')) {
    throw new Error(
      'This is a Digital Stamp QR code, not a Reward Claim QR code. Switch scanner mode to "Issue Digital Stamp".'
    );
  }

  const normalizedToken =
    params.inputType === 'manual' ? normalizeManualCode(rawToken) : rawToken;
  const cleanReceipt = params.receiptReference
    ? sanitizePlainText(params.receiptReference, 64) || null
    : null;
  const cleanNote = params.transactionNote
    ? sanitizePlainText(params.transactionNote, 240) || null
    : null;

  if (getRewardDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('redeem_customer_reward', {
      p_claim_token_or_code: normalizedToken,
      p_input_type: params.inputType,
      p_branch_id: params.branchId,
      p_idempotency_key: cleanKey,
      p_receipt_reference: cleanReceipt,
      p_transaction_note: cleanNote,
    });
    if (error) throw new Error(mapAuthError(error));
    if (!data) throw new Error('Redemption did not return a confirmation receipt.');
    return data as RedeemRewardResult;
  }

  // 1. Validate authenticated operator & business permissions
  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (access.businessStatus !== 'active') {
    throw new Error('Your business must be active before redeeming rewards.');
  }
  if (!access.isOwner && !access.permissions.includes('rewards.redeem')) {
    throw new Error('You do not have permission to redeem customer rewards.');
  }

  const store = readLocalRewardStore();
  const db = readLocalDb();

  // 2. Idempotency replay check scoped to business
  const existing = store.redemptions.find(
    (r) =>
      r.business_id === params.businessId &&
      r.idempotency_key === cleanKey &&
      r.transaction_type === 'REWARD_REDEEMED'
  );
  if (existing) {
    const reward = store.rewards.find((rw) => rw.id === existing.reward_id);
    if (!reward) {
      throw new Error('Original redeemed reward record could not be located.');
    }
    return {
      redemption: existing,
      reward: { ...reward },
      idempotent_replay: true,
    };
  }

  // 3. Validate branch ownership & staff assignment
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

  // 4. Validate hashed claim session
  const lookupHash = await hashRewardSecret(normalizedToken);
  const session = store.claim_sessions.find((s) =>
    params.inputType === 'manual'
      ? s.manual_code_hash === lookupHash
      : s.token_hash === lookupHash
  );
  if (!session) {
    throw new Error('Invalid or unrecognized reward claim token.');
  }
  if (session.business_id !== params.businessId) {
    throw new Error('This reward belongs to a different business.');
  }
  if (session.revoked_at !== null) {
    throw new Error('This claim QR code was refreshed or cancelled. Ask the customer to show the newest code.');
  }
  if (session.consumed_at !== null) {
    throw new Error('This reward has already been redeemed.');
  }
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    throw new Error('This reward claim QR code has expired. Ask the customer to tap Refresh QR.');
  }

  // 5. Re-validate reward ownership & full eligibility
  const reward = store.rewards.find(
    (r) =>
      r.id === session.reward_id &&
      r.customer_id === session.customer_id &&
      r.business_id === params.businessId
  );
  if (!reward) {
    throw new Error('Reward record not found for this claim session.');
  }

  const eligibility = evaluateRewardEligibilityLocal({ reward, branchId: branch.id });
  if (!eligibility.eligible) {
    throw new Error(eligibility.reason || 'This reward is not eligible for redemption.');
  }

  // Guard against duplicate completed redemption on the same reward (not reversed)
  const completedCount = store.redemptions.filter(
    (r) => r.reward_id === reward.id && r.transaction_type === 'REWARD_REDEEMED'
  ).length;
  const reversedCount = store.redemptions.filter(
    (r) => r.reward_id === reward.id && r.transaction_type === 'REWARD_REVERSED'
  ).length;
  if (completedCount > reversedCount) {
    throw new Error('This reward has already been redeemed.');
  }

  // 6. Atomic commit: transition reward -> REDEEMED, consume session, append ledger row
  const nowIso = new Date().toISOString();
  const txId = genRewardUuid();
  const custProfile = readLocalCustomerProfiles().find((p) => p.user_id === session.customer_id);
  const baseProfile = db.profiles.find((p) => p.id === session.customer_id);
  const customerName = custProfile?.full_name || baseProfile?.full_name || 'SulitNgani Member';

  assertValidRewardTransition(reward.status, 'REDEEMED');

  const redemption: LoyaltyRewardRedemption = {
    id: txId,
    transaction_reference: formatRedemptionRef(txId),
    business_id: params.businessId,
    business_name: access.businessName,
    branch_id: branch.id,
    branch_name: branch.branch_name,
    customer_id: session.customer_id,
    customer_display_name: customerName,
    enrollment_id: reward.wallet_card_id,
    reward_id: reward.id,
    campaign_id: reward.campaign_id,
    campaign_name: reward.reward_snapshot.campaign_name,
    campaign_version_id: reward.campaign_version_id,
    operator_id: params.actorId,
    operator_name: access.actorName,
    claim_session_id: session.id,
    receipt_reference: cleanReceipt,
    reward_snapshot: { ...reward.reward_snapshot },
    redemption_status: 'COMPLETED',
    transaction_type: 'REWARD_REDEEMED',
    original_redemption_id: null,
    transaction_note: cleanNote,
    reversal_reason: null,
    idempotency_key: cleanKey,
    created_at: nowIso,
  };

  reward.status = 'REDEEMED';
  reward.redeemed_at = nowIso;
  reward.redeemed_branch_id = branch.id;
  reward.updated_at = nowIso;

  session.consumed_at = nowIso;
  // Revoke any sibling unconsumed sessions for safety
  for (const s of store.claim_sessions) {
    if (s.reward_id === reward.id && s.id !== session.id && !s.consumed_at && !s.revoked_at) {
      s.revoked_at = nowIso;
    }
  }

  store.redemptions.unshift(redemption);
  writeLocalRewardStore(store);

  // 7. Record business audit log (never logs raw QR tokens)
  const bStore = readBusinessStore();
  bStore.activity_logs.unshift({
    id: genRewardUuid(),
    business_id: params.businessId,
    actor_id: params.actorId,
    actor_name: access.actorName,
    branch_id: branch.id,
    branch_name: branch.branch_name,
    action: 'reward_redeemed',
    target_type: 'loyalty_reward_redemption',
    target_id: redemption.id,
    description: `Redeemed "${reward.reward_snapshot.reward_name}" (${redemption.transaction_reference}) for ${customerName}.`,
    created_at: nowIso,
  });
  localStorage.setItem('sulitngani_business_ext_v1', JSON.stringify(bStore));

  // 8. Emit customer notification (deduplicated per redemption)
  const existingNote = listCustomerNotificationsSync(session.customer_id).some(
    (n) => n.notification_type === 'reward_redeemed' && n.related_entity_id === redemption.id
  );
  if (!existingNote) {
    await createCustomerNotification({
      customerId: session.customer_id,
      type: 'reward_redeemed',
      title: 'Your reward has been successfully redeemed.',
      message: `"${reward.reward_snapshot.reward_name}" at ${access.businessName} (${branch.branch_name}) was redeemed. Ref: ${redemption.transaction_reference}.`,
      relatedEntityId: redemption.id,
    });
  }

  return {
    redemption,
    reward: { ...reward },
    idempotent_replay: false,
  };
}
