import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readAdminStore } from '@/src/services/adminStore';
import { resolveActorBusinessAccess } from '@/src/services/businessStore';
import { readLocalDb } from '@/src/services/localDb';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { resolveEffectiveStatus } from '@/src/services/loyalty/loyaltyValidationService';
import {
  readLocalCustomerProfiles,
  readLocalCustomerWallet,
} from '@/src/services/customer/customerStorage';
import { resolveRewardPreviewSummary } from '@/src/components/loyalty/LoyaltyCardPreview';
import { computeWalletProgressFromLedger } from '@/src/services/stamp/stampProgressService';
import {
  checkAndRecordLocalRateLimit,
  getStampDataMode,
  normalizeManualCode,
  readLocalStampStore,
  sha256Hex,
  writeLocalStampStore,
} from '@/src/services/stamp/stampStorage';
import type { ValidatedQrSessionView } from '@/src/types/stamp';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

/**
 * Validates a customer QR token OR short-lived manual transaction code
 * without issuing a stamp or consuming the session.
 * Returns minimal confirmation data required for explicit staff approval.
 */
export async function validateCustomerQrSession(params: {
  actorId: string;
  businessId: string;
  branchId: string;
  codeOrToken: string;
  inputType: 'qr' | 'manual';
}): Promise<ValidatedQrSessionView> {
  const rawInput = params.codeOrToken.trim();
  if (!rawInput) {
    throw new Error(
      params.inputType === 'manual'
        ? 'Please enter the customer manual code.'
        : 'Scanned QR code appears empty.'
    );
  }
  if (rawInput.toLowerCase().startsWith('snr_')) {
    throw new Error(
      'This is a Reward Claim QR code, not a Digital Stamp QR code. Switch scanner mode to "Redeem Customer Reward".'
    );
  }
  if (rawInput.toLowerCase().startsWith('snc_')) {
    throw new Error(
      'This is a Digital Coupon QR code, not a Digital Stamp QR code. Switch scanner mode to "Redeem Digital Coupon".'
    );
  }

  if (getStampDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('validate_customer_qr_session', {
      p_token_or_code:
        params.inputType === 'manual' ? normalizeManualCode(rawInput) : rawInput,
      p_input_type: params.inputType,
      p_branch_id: params.branchId,
    });
    if (error) throw new Error(mapAuthError(error));
    if (!data) throw new Error('Unable to validate QR session.');
    return data as ValidatedQrSessionView;
  }

  // Local mode validation
  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (access.businessStatus !== 'active') {
    throw new Error('Your business must be active before scanning customer cards.');
  }
  if (
    !access.isOwner &&
    !access.permissions.includes('scanner.validate') &&
    !access.permissions.includes('stamps.issue')
  ) {
    throw new Error('You do not have permission to validate customer QR codes.');
  }

  const db = readLocalDb();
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

  const store = readLocalStampStore();
  try {
    checkAndRecordLocalRateLimit(
      store,
      `qr-val:${params.actorId}`,
      params.inputType === 'manual' ? 15 : 30,
      60_000
    );
    writeLocalStampStore(store);
  } catch (err) {
    throw err;
  }

  const lookupHash = await sha256Hex(
    params.inputType === 'manual' ? normalizeManualCode(rawInput) : rawInput
  );
  const session = store.qr_sessions.find((s) =>
    params.inputType === 'manual'
      ? s.manual_code_hash === lookupHash
      : s.token_hash === lookupHash
  );

  if (!session) {
    throw new Error(
      params.inputType === 'manual'
        ? 'Invalid or unrecognized manual code. Ask the customer to refresh their QR code.'
        : 'Invalid or unrecognized QR code. Make sure you are scanning a valid SulitNgani card.'
    );
  }
  if (session.revoked_at !== null) {
    throw new Error('This QR code was refreshed or revoked. Please scan the newest code.');
  }
  if (session.consumed_at !== null) {
    throw new Error('This QR code has already been used. Ask the customer to generate a new one.');
  }
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    throw new Error('This QR code has expired. Ask the customer to tap Refresh QR.');
  }
  if (session.business_id !== params.businessId) {
    throw new Error('This loyalty card belongs to a different business.');
  }

  const loyalty = readLoyaltyLocalStore();
  const campaign = loyalty.campaigns.find(
    (c) => c.id === session.campaign_id && c.business_id === params.businessId
  );
  if (!campaign) {
    throw new Error('The loyalty campaign linked to this card no longer exists.');
  }

  const effStatus = resolveEffectiveStatus(campaign);
  if (campaign.status === 'paused') {
    throw new Error('This loyalty campaign is currently paused.');
  }
  if (campaign.status === 'archived') {
    throw new Error('This loyalty campaign has been archived.');
  }
  if (effStatus === 'expired' || campaign.status !== 'published') {
    throw new Error('This loyalty campaign has expired or is unavailable.');
  }

  // Enforce branch eligibility for this campaign
  const assignedBranchIds = loyalty.campaign_branches
    .filter((cb) => cb.campaign_id === campaign.id && cb.business_id === params.businessId)
    .map((cb) => cb.branch_id);
  if (!assignedBranchIds.includes(branch.id)) {
    throw new Error('This loyalty card is not available at the selected branch.');
  }

  const admin = readAdminStore();
  const verReq = admin.verification_requests
    .filter((r) => r.business_id === params.businessId)
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))[0];
  if (verReq && (verReq.status === 'rejected' || verReq.status === 'correction_requested')) {
    throw new Error('Business verification must be active before issuing stamps.');
  }

  const walletCard = readLocalCustomerWallet().find(
    (w) =>
      w.id === session.wallet_card_id &&
      w.customer_id === session.customer_id &&
      w.enrollment_status === 'enrolled'
  );
  if (!walletCard) {
    throw new Error('Customer wallet enrollment is unavailable or archived.');
  }

  const version = walletCard.campaign_version_id
    ? loyalty.campaign_versions.find(
        (v) => v.id === walletCard.campaign_version_id && v.campaign_id === campaign.id
      )
    : undefined;
  const requiredStamps = version?.configuration_snapshot?.required_stamps ?? campaign.required_stamps;
  const rewardCfg = version?.configuration_snapshot?.reward_config ?? campaign.reward_config;
  const progress = computeWalletProgressFromLedger(walletCard.id, requiredStamps, store);

  if (progress.is_completed) {
    throw new Error(
      'Stamp Card Completed! This card has already reached its target stamps and cannot accept more stamps.'
    );
  }

  const custProfile = readLocalCustomerProfiles().find((p) => p.user_id === session.customer_id);
  const baseProfile = db.profiles.find((p) => p.id === session.customer_id);
  const biz = db.businesses.find((b) => b.id === params.businessId);

  return {
    session_id: session.id,
    customer_id: session.customer_id,
    customer_display_name:
      custProfile?.full_name || baseProfile?.full_name || 'SulitNgani Member',
    customer_avatar_url: custProfile?.avatar_url || baseProfile?.avatar_url || null,
    wallet_card_id: walletCard.id,
    business_id: params.businessId,
    business_name: biz?.business_name || access.businessName,
    business_logo_url: biz?.logo_url || null,
    branch_id: branch.id,
    branch_name: branch.branch_name,
    campaign_id: campaign.id,
    campaign_version_id: walletCard.campaign_version_id,
    campaign_name: version?.configuration_snapshot?.name || campaign.name,
    reward_summary: resolveRewardPreviewSummary(rewardCfg),
    minimum_purchase_php: Math.max(0, Number(rewardCfg.minimum_purchase_php || 0)),
    current_stamps: progress.collected_stamps,
    required_stamps: requiredStamps,
    after_stamps: Math.min(requiredStamps, progress.collected_stamps + 1),
    is_completed: progress.is_completed,
    expires_at: session.expires_at,
  };
}
