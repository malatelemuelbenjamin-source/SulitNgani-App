import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readAdminStore } from '@/src/services/adminStore';
import { readBusinessStore, resolveActorBusinessAccess } from '@/src/services/businessStore';
import { readLocalDb } from '@/src/services/localDb';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { resolveEffectiveStatus, sanitizePlainText } from '@/src/services/loyalty/loyaltyValidationService';
import { createCustomerNotification } from '@/src/services/customer/customerNotificationService';
import {
  readLocalCustomerProfiles,
  readLocalCustomerWallet,
} from '@/src/services/customer/customerStorage';
import { computeWalletProgressFromLedger } from '@/src/services/stamp/stampProgressService';
import { ensureAndSyncRewardRecordLocal } from '@/src/services/reward/rewardEligibilityService';
import {
  formatTransactionRef,
  genStampUuid,
  getStampDataMode,
  normalizeManualCode,
  readLocalStampStore,
  sha256Hex,
  writeLocalStampStore,
} from '@/src/services/stamp/stampStorage';
import type { IssueStampResult, LoyaltyStampTransaction } from '@/src/types/stamp';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

/**
 * Atomic, idempotent single-stamp issuance engine.
 * Never trusts client-supplied business_id, customer_id, or actor_id in Supabase mode.
 * Always issues exactly 1 stamp per confirmed eligible transaction.
 */
export async function issueLoyaltyStamp(params: {
  actorId: string;
  businessId: string;
  branchId: string;
  qrTokenOrCode: string;
  inputType: 'qr' | 'manual';
  idempotencyKey: string;
  purchaseReference?: string | null;
  purchaseAmount?: number | null;
  staffNote?: string | null;
}): Promise<IssueStampResult> {
  const cleanKey = params.idempotencyKey.trim();
  if (cleanKey.length < 8) {
    throw new Error('A valid transaction idempotency key is required.');
  }

  const cleanRef = params.purchaseReference
    ? sanitizePlainText(params.purchaseReference, 64) || null
    : null;
  const cleanNote = params.staffNote
    ? sanitizePlainText(params.staffNote, 240) || null
    : null;
  const normalizedToken =
    params.inputType === 'manual'
      ? normalizeManualCode(params.qrTokenOrCode)
      : params.qrTokenOrCode.trim();

  if (normalizedToken.toLowerCase().startsWith('snr_')) {
    throw new Error(
      'This is a Reward Claim QR code, not a Digital Stamp QR code. Switch scanner mode to "Redeem Customer Reward".'
    );
  }

  if (
    params.purchaseAmount !== undefined &&
    params.purchaseAmount !== null &&
    (Number.isNaN(params.purchaseAmount) || params.purchaseAmount < 0)
  ) {
    throw new Error('Purchase amount must be a valid non-negative PHP value.');
  }

  if (getStampDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('issue_loyalty_stamp', {
      p_qr_session_token: normalizedToken,
      p_input_type: params.inputType,
      p_branch_id: params.branchId,
      p_idempotency_key: cleanKey,
      p_purchase_reference: cleanRef,
      p_purchase_amount: params.purchaseAmount ?? null,
      p_staff_note: cleanNote,
    });
    if (error) throw new Error(mapAuthError(error));
    if (!data) throw new Error('Stamp transaction did not return a confirmation.');
    return data as IssueStampResult;
  }

  // Local transactional mode (atomic in-memory commit — fails before writing anything)
  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (access.businessStatus !== 'active') {
    throw new Error('Your business must be active before issuing stamps.');
  }
  if (!access.isOwner && !access.permissions.includes('stamps.issue')) {
    throw new Error('You do not have permission to issue digital stamps.');
  }

  const store = readLocalStampStore();
  const loyalty = readLoyaltyLocalStore();
  const db = readLocalDb();

  // 1. Check idempotency key first (returns original result without issuing again)
  const existingTx = store.transactions.find(
    (t) =>
      t.business_id === params.businessId &&
      t.idempotency_key === cleanKey &&
      t.transaction_type === 'STAMP_ISSUED'
  );
  if (existingTx) {
    const camp = loyalty.campaigns.find((c) => c.id === existingTx.campaign_id);
    const reqStamps = camp?.required_stamps ?? 10;
    const progress = computeWalletProgressFromLedger(existingTx.wallet_card_id, reqStamps, store);
    return {
      transaction: existingTx,
      current_stamps: progress.collected_stamps,
      required_stamps: progress.required_stamps,
      progress_percentage: progress.progress_percentage,
      is_completed: progress.is_completed,
      idempotent_replay: true,
    };
  }

  // 2. Validate branch ownership, active status, and staff assignment
  const branch = db.branches.find(
    (b) => b.id === params.branchId && b.business_id === params.businessId
  );
  if (!branch || !branch.is_active) {
    throw new Error('Selected branch is inactive or does not belong to this business.');
  }
  if (
    !access.isOwner &&
    access.staffRecord &&
    !access.staffRecord.assigned_branch_ids.includes(branch.id)
  ) {
    throw new Error('You are not authorized to issue stamps at this branch.');
  }

  // 3. Validate QR session
  const lookupHash = await sha256Hex(normalizedToken);
  const session = store.qr_sessions.find((s) =>
    params.inputType === 'manual'
      ? s.manual_code_hash === lookupHash
      : s.token_hash === lookupHash
  );
  if (!session) {
    throw new Error('Invalid or unrecognized QR session token.');
  }
  if (session.revoked_at !== null) {
    throw new Error('This QR code has been revoked. Ask the customer to refresh.');
  }
  if (session.consumed_at !== null) {
    throw new Error('This QR code has already been used for a stamp.');
  }
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    throw new Error('This QR code has expired. Ask the customer to refresh.');
  }
  if (session.business_id !== params.businessId) {
    throw new Error('This loyalty card belongs to a different business.');
  }

  // 4. Validate business verification
  const admin = readAdminStore();
  const verReq = admin.verification_requests
    .filter((r) => r.business_id === params.businessId)
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))[0];
  if (verReq && (verReq.status === 'rejected' || verReq.status === 'correction_requested')) {
    throw new Error('Resolve verification review before issuing stamps.');
  }

  // 5. Validate campaign, schedule, branch eligibility, and enrollment
  const campaign = loyalty.campaigns.find(
    (c) => c.id === session.campaign_id && c.business_id === params.businessId
  );
  if (!campaign) {
    throw new Error('Loyalty campaign not found.');
  }
  const effStatus = resolveEffectiveStatus(campaign);
  if (campaign.status !== 'published' || effStatus !== 'published') {
    throw new Error(`This loyalty campaign is currently ${effStatus} and cannot accept stamps.`);
  }
  const assignedBranchIds = loyalty.campaign_branches
    .filter((cb) => cb.campaign_id === campaign.id && cb.business_id === params.businessId)
    .map((cb) => cb.branch_id);
  if (!assignedBranchIds.includes(branch.id)) {
    throw new Error('This loyalty card is not available at the selected branch.');
  }

  const walletCard = readLocalCustomerWallet().find(
    (w) =>
      w.id === session.wallet_card_id &&
      w.customer_id === session.customer_id &&
      w.enrollment_status === 'enrolled'
  );
  if (!walletCard) {
    throw new Error('Customer wallet card enrollment is invalid or archived.');
  }

  const version = walletCard.campaign_version_id
    ? loyalty.campaign_versions.find(
        (v) => v.id === walletCard.campaign_version_id && v.campaign_id === campaign.id
      )
    : undefined;
  const requiredStamps = version?.configuration_snapshot?.required_stamps ?? campaign.required_stamps;
  const rewardCfg = version?.configuration_snapshot?.reward_config ?? campaign.reward_config;

  // 6. Minimum purchase validation
  const minPurchase = Math.max(0, Number(rewardCfg.minimum_purchase_php || 0));
  if (minPurchase > 0) {
    if (params.purchaseAmount === undefined || params.purchaseAmount === null) {
      throw new Error(
        `Enter a valid purchase amount (minimum ₱${minPurchase.toLocaleString('en-PH')}) for this campaign.`
      );
    }
    if (params.purchaseAmount < minPurchase) {
      throw new Error(
        `Purchase amount must be at least ₱${minPurchase.toLocaleString('en-PH')} to earn a stamp.`
      );
    }
  }

  // 7. Duplicate purchase reference prevention (when provided for same business)
  if (cleanRef) {
    const dupRef = store.transactions.some(
      (t) =>
        t.business_id === params.businessId &&
        t.transaction_type === 'STAMP_ISSUED' &&
        t.purchase_reference?.toLowerCase() === cleanRef.toLowerCase()
    );
    if (dupRef) {
      throw new Error(`Purchase reference "${cleanRef}" was already used for another stamp.`);
    }
  }

  // 8. Completed card protection
  const beforeProgress = computeWalletProgressFromLedger(walletCard.id, requiredStamps, store);
  if (beforeProgress.is_completed) {
    throw new Error('Stamp Card Completed! No additional stamps can be added to this card.');
  }

  // 9. Atomic commit: consume QR session + append immutable STAMP_ISSUED ledger row
  const nowIso = new Date().toISOString();
  const txId = genStampUuid();
  const custProfile = readLocalCustomerProfiles().find((p) => p.user_id === session.customer_id);
  const baseProfile = db.profiles.find((p) => p.id === session.customer_id);
  const customerName = custProfile?.full_name || baseProfile?.full_name || 'SulitNgani Member';

  const tx: LoyaltyStampTransaction = {
    id: txId,
    transaction_ref: formatTransactionRef(txId),
    business_id: params.businessId,
    business_name: access.businessName,
    branch_id: branch.id,
    branch_name: branch.branch_name,
    campaign_id: campaign.id,
    campaign_name: version?.configuration_snapshot?.name || campaign.name,
    campaign_version_id: walletCard.campaign_version_id,
    wallet_card_id: walletCard.id,
    customer_id: session.customer_id,
    customer_display_name: customerName,
    actor_id: params.actorId,
    actor_name: access.actorName,
    qr_session_id: session.id,
    transaction_type: 'STAMP_ISSUED',
    stamp_delta: 1,
    original_transaction_id: null,
    purchase_reference: cleanRef,
    purchase_amount:
      params.purchaseAmount !== undefined && params.purchaseAmount !== null
        ? Number(params.purchaseAmount)
        : null,
    staff_note: cleanNote,
    reversal_reason: null,
    idempotency_key: cleanKey,
    created_at: nowIso,
  };

  session.consumed_at = nowIso;
  store.transactions.unshift(tx);
  writeLocalStampStore(store);

  const afterProgress = computeWalletProgressFromLedger(walletCard.id, requiredStamps, store);

  // 10. Append audit event to business activity log (never logs raw QR tokens)
  const bStore = readBusinessStore();
  bStore.activity_logs.unshift({
    id: genStampUuid(),
    business_id: params.businessId,
    actor_id: params.actorId,
    actor_name: access.actorName,
    branch_id: branch.id,
    branch_name: branch.branch_name,
    action: 'stamp_issued',
    target_type: 'loyalty_stamp_transaction',
    target_id: tx.id,
    description: `Issued +1 stamp (${tx.transaction_ref}) to ${customerName} on "${tx.campaign_name}" (${afterProgress.collected_stamps}/${requiredStamps}).`,
    created_at: nowIso,
  });
  localStorage.setItem('sulitngani_business_ext_v1', JSON.stringify(bStore));

  // 11. Emit customer notifications (only after committed write)
  await createCustomerNotification({
    customerId: session.customer_id,
    type: 'stamp_added',
    title: 'Stamp added to your card',
    message: `Your "${tx.campaign_name}" card at ${access.businessName} (${branch.branch_name}) received a new stamp (${afterProgress.collected_stamps}/${requiredStamps}).`,
    relatedEntityId: walletCard.id,
  });

  if (afterProgress.is_completed) {
    await createCustomerNotification({
      customerId: session.customer_id,
      type: 'card_completed',
      title: 'Stamp Card Completed!',
      message: `Congratulations! Your "${tx.campaign_name}" card at ${access.businessName} reached ${requiredStamps}/${requiredStamps} stamps. Open My Rewards to claim your reward.`,
      relatedEntityId: walletCard.id,
    });
  }

  // Keep reward eligibility record synchronized immediately (unlocks reward & emits reward_unlocked once)
  ensureAndSyncRewardRecordLocal({
    walletCardId: walletCard.id,
    emitNotifications: true,
  });

  return {
    transaction: tx,
    current_stamps: afterProgress.collected_stamps,
    required_stamps: requiredStamps,
    progress_percentage: afterProgress.progress_percentage,
    is_completed: afterProgress.is_completed,
    idempotent_replay: false,
  };
}
