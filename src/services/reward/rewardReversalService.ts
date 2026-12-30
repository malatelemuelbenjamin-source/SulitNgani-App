import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readBusinessStore, resolveActorBusinessAccess } from '@/src/services/businessStore';
import { sanitizePlainText } from '@/src/services/loyalty/loyaltyValidationService';
import { createCustomerNotification } from '@/src/services/customer/customerNotificationService';
import {
  assertValidRewardTransition,
  isRewardExpired,
} from '@/src/services/reward/rewardEligibilityService';
import {
  formatRedemptionRef,
  genRewardUuid,
  getRewardDataMode,
  readLocalRewardStore,
  writeLocalRewardStore,
} from '@/src/services/reward/rewardStorage';
import type { LoyaltyRewardRedemption, ReverseRedemptionResult } from '@/src/types/reward';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

/**
 * Records a compensating REWARD_REVERSED ledger entry without deleting the original record.
 * Never automatically restores stamps.
 * Restores reward eligibility to AVAILABLE only when the original reward remains valid.
 */
export async function reverseRewardRedemption(params: {
  actorId: string;
  businessId: string;
  originalRedemptionId: string;
  reason: string;
}): Promise<ReverseRedemptionResult> {
  const cleanReason = sanitizePlainText(params.reason, 300);
  if (cleanReason.length < 5) {
    throw new Error('Please provide a clear reversal reason (at least 5 characters).');
  }

  if (getRewardDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('reverse_reward_redemption', {
      p_original_redemption_id: params.originalRedemptionId,
      p_reason: cleanReason,
    });
    if (error) throw new Error(mapAuthError(error));
    if (!data) throw new Error('Reversal did not return a confirmation.');
    return data as ReverseRedemptionResult;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (!access.isOwner && !access.permissions.includes('rewards.reverse')) {
    throw new Error('You do not have permission to reverse reward redemptions.');
  }

  const store = readLocalRewardStore();
  const original = store.redemptions.find(
    (r) => r.id === params.originalRedemptionId && r.business_id === params.businessId
  );
  if (!original) {
    throw new Error('Original redemption transaction not found in this business.');
  }
  if (original.transaction_type !== 'REWARD_REDEEMED') {
    throw new Error('Only completed reward redemption entries can be reversed.');
  }
  if (
    !access.isOwner &&
    access.staffRecord &&
    !access.staffRecord.assigned_branch_ids.includes(original.branch_id)
  ) {
    throw new Error('You are not authorized to reverse redemptions from this branch.');
  }

  const alreadyReversed = store.redemptions.some(
    (r) =>
      r.transaction_type === 'REWARD_REVERSED' &&
      r.original_redemption_id === original.id
  );
  if (alreadyReversed) {
    throw new Error('This reward redemption has already been reversed.');
  }

  const reward = store.rewards.find(
    (rw) => rw.id === original.reward_id && rw.business_id === params.businessId
  );
  if (!reward) {
    throw new Error('Associated reward record could not be found.');
  }

  const nowIso = new Date().toISOString();
  const revId = genRewardUuid();
  const reversal: LoyaltyRewardRedemption = {
    id: revId,
    transaction_reference: formatRedemptionRef(revId),
    business_id: original.business_id,
    business_name: original.business_name,
    branch_id: original.branch_id,
    branch_name: original.branch_name,
    customer_id: original.customer_id,
    customer_display_name: original.customer_display_name,
    enrollment_id: original.enrollment_id,
    reward_id: original.reward_id,
    campaign_id: original.campaign_id,
    campaign_name: original.campaign_name,
    campaign_version_id: original.campaign_version_id,
    operator_id: params.actorId,
    operator_name: access.actorName,
    claim_session_id: null,
    receipt_reference: original.receipt_reference,
    reward_snapshot: { ...original.reward_snapshot },
    redemption_status: 'REVERSED',
    transaction_type: 'REWARD_REVERSED',
    original_redemption_id: original.id,
    transaction_note: null,
    reversal_reason: cleanReason,
    idempotency_key: `rrev:${original.id}`,
    created_at: nowIso,
  };

  // Restore reward eligibility only when it remains valid (not expired or cancelled)
  if (reward.status === 'REDEEMED' && !reward.cancelled_at && !isRewardExpired(reward)) {
    assertValidRewardTransition('REDEEMED', 'AVAILABLE');
    reward.status = 'AVAILABLE';
    reward.redeemed_at = null;
    reward.redeemed_branch_id = null;
    reward.updated_at = nowIso;
  }

  store.redemptions.unshift(reversal);
  writeLocalRewardStore(store);

  const bStore = readBusinessStore();
  bStore.activity_logs.unshift({
    id: genRewardUuid(),
    business_id: original.business_id,
    actor_id: params.actorId,
    actor_name: access.actorName,
    branch_id: original.branch_id,
    branch_name: original.branch_name,
    action: 'reward_reversed',
    target_type: 'loyalty_reward_redemption',
    target_id: reversal.id,
    description: `Reversed redemption ${original.transaction_reference} (entry ${reversal.transaction_reference}). Reason: ${cleanReason}`,
    created_at: nowIso,
  });
  localStorage.setItem('sulitngani_business_ext_v1', JSON.stringify(bStore));

  await createCustomerNotification({
    customerId: original.customer_id,
    type: 'reward_reversed',
    title: 'Reward redemption adjustment',
    message: `Redemption ${original.transaction_reference} for "${original.reward_snapshot.reward_name}" at ${original.business_name} was reversed. Reason: ${cleanReason}`,
    relatedEntityId: original.reward_id,
  });

  return {
    reversal,
    original_redemption_id: original.id,
    reward: { ...reward },
  };
}
