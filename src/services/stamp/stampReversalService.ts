import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readBusinessStore, resolveActorBusinessAccess } from '@/src/services/businessStore';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { sanitizePlainText } from '@/src/services/loyalty/loyaltyValidationService';
import { createCustomerNotification } from '@/src/services/customer/customerNotificationService';
import {
  computeWalletProgressFromLedger,
  isTransactionAlreadyReversedSync,
} from '@/src/services/stamp/stampProgressService';
import {
  formatTransactionRef,
  genStampUuid,
  getStampDataMode,
  readLocalStampStore,
  writeLocalStampStore,
} from '@/src/services/stamp/stampStorage';
import type { LoyaltyStampTransaction, ReverseStampResult } from '@/src/types/stamp';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

/**
 * Creates a compensating STAMP_REVERSED ledger transaction.
 * Never deletes the original record. Prevents duplicate reversal and negative progress.
 */
export async function reverseLoyaltyStamp(params: {
  actorId: string;
  businessId: string;
  originalTransactionId: string;
  reason: string;
}): Promise<ReverseStampResult> {
  const cleanReason = sanitizePlainText(params.reason, 300);
  if (cleanReason.length < 5) {
    throw new Error('Please provide a clear reversal reason (at least 5 characters).');
  }

  if (getStampDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('reverse_loyalty_stamp', {
      p_original_transaction_id: params.originalTransactionId,
      p_reason: cleanReason,
    });
    if (error) throw new Error(mapAuthError(error));
    if (!data) throw new Error('Reversal did not return a confirmation.');
    return data as ReverseStampResult;
  }

  // Local mode
  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (!access.isOwner && !access.permissions.includes('stamps.reverse')) {
    throw new Error('You do not have permission to reverse issued stamps.');
  }

  const store = readLocalStampStore();
  const original = store.transactions.find(
    (t) => t.id === params.originalTransactionId && t.business_id === params.businessId
  );
  if (!original) {
    throw new Error('Original stamp transaction not found in this business.');
  }
  if (original.transaction_type !== 'STAMP_ISSUED') {
    throw new Error('Only issued stamp transactions can be reversed.');
  }
  if (
    !access.isOwner &&
    access.staffRecord &&
    !access.staffRecord.assigned_branch_ids.includes(original.branch_id)
  ) {
    throw new Error('You are not authorized to reverse transactions from this branch.');
  }
  if (isTransactionAlreadyReversedSync(original.id, store)) {
    throw new Error('This stamp transaction has already been reversed.');
  }

  const loyalty = readLoyaltyLocalStore();
  const campaign = loyalty.campaigns.find((c) => c.id === original.campaign_id);
  const version = original.campaign_version_id
    ? loyalty.campaign_versions.find((v) => v.id === original.campaign_version_id)
    : undefined;
  const requiredStamps =
    version?.configuration_snapshot?.required_stamps ?? campaign?.required_stamps ?? 10;

  const before = computeWalletProgressFromLedger(original.wallet_card_id, requiredStamps, store);
  if (before.collected_stamps - Math.abs(original.stamp_delta) < 0) {
    throw new Error('Reversing this transaction would result in negative stamp progress.');
  }

  const nowIso = new Date().toISOString();
  const revId = genStampUuid();
  const reversal: LoyaltyStampTransaction = {
    id: revId,
    transaction_ref: formatTransactionRef(revId),
    business_id: original.business_id,
    business_name: original.business_name,
    branch_id: original.branch_id,
    branch_name: original.branch_name,
    campaign_id: original.campaign_id,
    campaign_name: original.campaign_name,
    campaign_version_id: original.campaign_version_id,
    wallet_card_id: original.wallet_card_id,
    customer_id: original.customer_id,
    customer_display_name: original.customer_display_name,
    actor_id: params.actorId,
    actor_name: access.actorName,
    qr_session_id: null,
    transaction_type: 'STAMP_REVERSED',
    stamp_delta: -Math.abs(original.stamp_delta),
    original_transaction_id: original.id,
    purchase_reference: original.purchase_reference,
    purchase_amount: null,
    staff_note: null,
    reversal_reason: cleanReason,
    idempotency_key: `rev:${original.id}`,
    created_at: nowIso,
  };

  store.transactions.unshift(reversal);
  writeLocalStampStore(store);

  const after = computeWalletProgressFromLedger(original.wallet_card_id, requiredStamps, store);

  const bStore = readBusinessStore();
  bStore.activity_logs.unshift({
    id: genStampUuid(),
    business_id: original.business_id,
    actor_id: params.actorId,
    actor_name: access.actorName,
    branch_id: original.branch_id,
    branch_name: original.branch_name,
    action: 'stamp_reversed',
    target_type: 'loyalty_stamp_transaction',
    target_id: reversal.id,
    description: `Reversed stamp ${original.transaction_ref} (entry ${reversal.transaction_ref}). Reason: ${cleanReason}`,
    created_at: nowIso,
  });
  localStorage.setItem('sulitngani_business_ext_v1', JSON.stringify(bStore));

  await createCustomerNotification({
    customerId: original.customer_id,
    type: 'stamp_reversed',
    title: 'Stamp adjustment recorded',
    message: `A stamp issued on "${original.campaign_name}" (${original.transaction_ref}) was reversed by ${original.business_name}. Reason: ${cleanReason}`,
    relatedEntityId: original.wallet_card_id,
  });

  return {
    reversal_transaction: reversal,
    original_transaction_id: original.id,
    current_stamps: after.collected_stamps,
    required_stamps: after.required_stamps,
    progress_percentage: after.progress_percentage,
    is_completed: after.is_completed,
  };
}
