import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readLocalDb } from '@/src/services/localDb';
import { resolveActorBusinessAccess } from '@/src/services/businessStore';
import { createCustomerNotification } from '@/src/services/customer/customerNotificationService';
import { readLocalCustomerProfiles } from '@/src/services/customer/customerStorage';
import {
  generateCouponPublicCode,
  generateReferralCode,
  genPromoUuid,
  getPromotionDataMode,
  readLocalPromotionStore,
  writeLocalPromotionStore,
} from '@/src/services/promotion/promotionStorage';
import type {
  CustomerCoupon,
  CustomerReferralCode,
  ReferralCampaign,
  ReferralQualificationRule,
  ReferralRewardKind,
  ReferralStatus,
  ReferralTransaction,
} from '@/src/types/promotion';

const ALLOWED_REFERRAL_TRANSITIONS: Record<ReferralStatus, ReferralStatus[]> = {
  PENDING: ['QUALIFIED', 'EXPIRED', 'REJECTED'],
  QUALIFIED: ['REWARDED'],
  REWARDED: [],
  EXPIRED: [],
  REJECTED: [],
};

function assertReferralTransition(from: ReferralStatus, to: ReferralStatus): void {
  if (!ALLOWED_REFERRAL_TRANSITIONS[from].includes(to)) {
    throw new Error(`Invalid referral status transition: ${from} -> ${to}.`);
  }
}

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

function emitRefNotif(
  customerId: string,
  type: 'referral_recorded' | 'referral_qualified' | 'referral_rewarded' | 'referral_expired',
  title: string,
  message: string,
  relatedId: string
): void {
  try {
    void createCustomerNotification({
      customerId,
      type,
      title,
      message,
      relatedEntityId: relatedId,
    });
  } catch {
    // Non-blocking notification
  }
}

function displayNameFor(customerId: string): string {
  const cust = readLocalCustomerProfiles().find((p) => p.user_id === customerId);
  if (cust?.full_name) return cust.full_name;
  const db = readLocalDb();
  return db.profiles.find((p) => p.id === customerId)?.full_name || 'Customer';
}

export async function getOrCreateCustomerReferralCode(
  customerId: string
): Promise<CustomerReferralCode> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_or_create_my_referral_code');
    if (error) throw new Error(mapAuthError(error));
    return data as CustomerReferralCode;
  }

  const store = readLocalPromotionStore();
  const existing = store.referral_codes.find((r) => r.customer_id === customerId);
  if (existing) return existing;

  let code = generateReferralCode();
  while (store.referral_codes.some((r) => r.code === code)) {
    code = generateReferralCode();
  }

  const record: CustomerReferralCode = {
    id: genPromoUuid(),
    customer_id: customerId,
    code,
    created_at: new Date().toISOString(),
  };
  store.referral_codes.unshift(record);
  writeLocalPromotionStore(store);
  return record;
}

export async function createReferralCampaign(params: {
  actorId: string;
  businessId: string;
  input: {
    name: string;
    description: string;
    starts_at: string | null;
    ends_at: string | null;
    eligible_branch_ids: string[];
    reward_kind: ReferralRewardKind;
    reward_promotion_id: string | null;
    reward_label: string;
    reward_description: string;
    qualification_rule: ReferralQualificationRule;
    max_referrals: number | null;
    per_customer_limit: number;
  };
}): Promise<ReferralCampaign> {
  if (!params.input.name.trim()) throw new Error('Campaign name is required.');
  if (!params.input.reward_label.trim()) throw new Error('Referral reward label is required.');
  if (params.input.per_customer_limit < 1) {
    throw new Error('Per-customer referral limit must be at least 1.');
  }

  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('create_referral_campaign', {
      p_business_id: params.businessId,
      p_payload: params.input,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as ReferralCampaign;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (!access.isOwner && !access.permissions.includes('referrals.manage')) {
    throw new Error('You do not have permission to manage referral campaigns.');
  }

  const nowIso = new Date().toISOString();
  const campaign: ReferralCampaign = {
    id: genPromoUuid(),
    business_id: params.businessId,
    name: params.input.name.trim(),
    description: params.input.description.trim(),
    starts_at: params.input.starts_at,
    ends_at: params.input.ends_at,
    eligible_branch_ids: [...params.input.eligible_branch_ids],
    reward_kind: params.input.reward_kind,
    reward_promotion_id: params.input.reward_promotion_id,
    reward_label: params.input.reward_label.trim(),
    reward_description: params.input.reward_description.trim(),
    qualification_rule: params.input.qualification_rule || 'first_stamp',
    max_referrals: params.input.max_referrals,
    per_customer_limit: params.input.per_customer_limit,
    is_active: true,
    created_by: params.actorId,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const store = readLocalPromotionStore();
  store.referral_campaigns.unshift(campaign);
  writeLocalPromotionStore(store);
  return campaign;
}

export async function applyReferralCode(params: {
  referredCustomerId: string;
  referralCode: string;
  campaignId?: string | null;
}): Promise<ReferralTransaction> {
  const cleanCode = params.referralCode.trim().toUpperCase();
  if (!cleanCode) throw new Error('Enter a valid referral code.');

  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('apply_referral_code', {
      p_referral_code: cleanCode,
      p_campaign_id: params.campaignId || null,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as ReferralTransaction;
  }

  const store = readLocalPromotionStore();
  const codeRecord = store.referral_codes.find((c) => c.code.toUpperCase() === cleanCode);
  if (!codeRecord) {
    throw new Error('Referral code not found. Double-check the code and try again.');
  }

  // Block self-referrals
  if (codeRecord.customer_id === params.referredCustomerId) {
    throw new Error('You cannot use your own referral code.');
  }

  // One new customer may be attributed to only one qualifying referrer
  const alreadyAttributed = store.referrals.find(
    (r) => r.referred_customer_id === params.referredCustomerId && r.status !== 'REJECTED'
  );
  if (alreadyAttributed) {
    throw new Error('Your account has already been attributed to a referral.');
  }

  // Block circular referrals (A -> B and B -> A)
  const circular = store.referrals.find(
    (r) =>
      r.referrer_customer_id === params.referredCustomerId &&
      r.referred_customer_id === codeRecord.customer_id
  );
  if (circular) {
    throw new Error('Circular referrals are not permitted.');
  }

  const campaign = params.campaignId
    ? store.referral_campaigns.find((c) => c.id === params.campaignId && c.is_active) || null
    : store.referral_campaigns.find((c) => c.is_active) || null;

  if (campaign && campaign.max_referrals !== null) {
    const count = store.referrals.filter(
      (r) => r.campaign_id === campaign.id && r.status !== 'REJECTED'
    ).length;
    if (count >= campaign.max_referrals) {
      throw new Error('This referral campaign has reached its maximum referrals limit.');
    }
  }
  if (campaign) {
    const referrerCount = store.referrals.filter(
      (r) =>
        r.campaign_id === campaign.id &&
        r.referrer_customer_id === codeRecord.customer_id &&
        r.status !== 'REJECTED'
    ).length;
    if (referrerCount >= campaign.per_customer_limit) {
      throw new Error('This referrer has reached the referral limit for this campaign.');
    }
  }

  const nowIso = new Date().toISOString();
  const tx: ReferralTransaction = {
    id: genPromoUuid(),
    business_id: campaign?.business_id || null,
    campaign_id: campaign?.id || null,
    referrer_customer_id: codeRecord.customer_id,
    referrer_display_name: displayNameFor(codeRecord.customer_id),
    referred_customer_id: params.referredCustomerId,
    referred_display_name: displayNameFor(params.referredCustomerId),
    referral_code: codeRecord.code,
    status: 'PENDING',
    qualification_rule: campaign?.qualification_rule || 'first_stamp',
    qualified_by_reference: null,
    qualified_at: null,
    reward_kind: campaign?.reward_kind || null,
    reward_label: campaign?.reward_label || null,
    reward_coupon_id: null,
    reward_id: null,
    rewarded_at: null,
    rejection_reason: null,
    expires_at: campaign?.ends_at || null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  store.referrals.unshift(tx);
  writeLocalPromotionStore(store);

  emitRefNotif(
    codeRecord.customer_id,
    'referral_recorded',
    'New referral recorded',
    `${tx.referred_display_name} joined using your referral code ${codeRecord.code}. Pending qualification.`,
    tx.id
  );

  return tx;
}

/**
 * Qualifies a pending referral and atomically issues the configured reward once.
 * Never awards cash payouts or multi-level commissions.
 */
export async function qualifyAndRewardReferral(params: {
  actorId: string;
  businessId: string;
  referralId: string;
  qualificationReference: string;
}): Promise<{ referral: ReferralTransaction; issued_coupon: CustomerCoupon | null }> {
  const refNote = params.qualificationReference.trim();
  if (!refNote) throw new Error('Qualification reference is required.');

  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('qualify_and_reward_referral', {
      p_referral_id: params.referralId,
      p_qualification_reference: refNote,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as { referral: ReferralTransaction; issued_coupon: CustomerCoupon | null };
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (!access.isOwner && !access.permissions.includes('referrals.manage')) {
    throw new Error('You do not have permission to qualify or reward referrals.');
  }

  const store = readLocalPromotionStore();
  const tx = store.referrals.find((r) => r.id === params.referralId);
  if (!tx) throw new Error('Referral transaction not found.');
  if (tx.status === 'REWARDED') {
    throw new Error('This referral has already been rewarded.');
  }
  if (tx.status === 'REJECTED' || tx.status === 'EXPIRED') {
    throw new Error(`Cannot qualify a referral with status ${tx.status}.`);
  }

  const nowIso = new Date().toISOString();
  if (tx.status === 'PENDING') {
    assertReferralTransition('PENDING', 'QUALIFIED');
    tx.status = 'QUALIFIED';
    tx.qualified_by_reference = refNote;
    tx.qualified_at = nowIso;
    tx.business_id = tx.business_id || params.businessId;
    emitRefNotif(
      tx.referrer_customer_id,
      'referral_qualified',
      'Referral qualified!',
      `Your referral of ${tx.referred_display_name} has been verified.`,
      tx.id
    );
  }

  let issuedCoupon: CustomerCoupon | null = null;
  const campaign = tx.campaign_id
    ? store.referral_campaigns.find((c) => c.id === tx.campaign_id)
    : null;

  if (
    campaign &&
    (campaign.reward_kind === 'digital_coupon' ||
      campaign.reward_kind === 'promotional_discount') &&
    campaign.reward_promotion_id
  ) {
    const promo = store.promotions.find((p) => p.id === campaign.reward_promotion_id);
    if (promo) {
      issuedCoupon = {
        id: genPromoUuid(),
        coupon_code: generateCouponPublicCode(),
        promotion_id: promo.id,
        promotion_version_id: null,
        business_id: promo.business_id,
        customer_id: tx.referrer_customer_id,
        status: 'CLAIMED',
        promotion_snapshot: {
          promotion_id: promo.id,
          version_id: null,
          version_number: promo.current_version_number,
          title: promo.title,
          description: promo.description,
          promotion_type: promo.promotion_type,
          discount_config: { ...promo.discount_config },
          terms_and_conditions: promo.terms_and_conditions,
          image_url: promo.image_url,
          stacking_config: { ...promo.stacking_config },
          customer_eligibility: promo.customer_eligibility,
          eligible_branch_ids: [...promo.eligible_branch_ids],
          starts_at: promo.starts_at,
          ends_at: promo.ends_at,
          paused_coupon_policy: promo.paused_coupon_policy,
        },
        source: 'referral',
        claimed_at: nowIso,
        expires_at: promo.ends_at,
        redeemed_at: null,
        redeemed_branch_id: null,
        latest_redemption_ref: null,
        cancelled_reason: null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      store.coupons.unshift(issuedCoupon);
      promo.claimed_count += 1;
      tx.reward_coupon_id = issuedCoupon.id;
    }
  }

  assertReferralTransition('QUALIFIED', 'REWARDED');
  tx.status = 'REWARDED';
  tx.rewarded_at = nowIso;
  tx.updated_at = nowIso;
  if (campaign) {
    tx.reward_kind = campaign.reward_kind;
    tx.reward_label = campaign.reward_label;
  }

  writeLocalPromotionStore(store);

  emitRefNotif(
    tx.referrer_customer_id,
    'referral_rewarded',
    'Referral reward earned!',
    `You earned "${tx.reward_label || 'Referral Reward'}" for inviting ${tx.referred_display_name}.`,
    tx.id
  );

  return { referral: tx, issued_coupon: issuedCoupon };
}

export async function rejectReferral(params: {
  actorId: string;
  businessId: string;
  referralId: string;
  reason: string;
}): Promise<ReferralTransaction> {
  const cleanReason = params.reason.trim();
  if (cleanReason.length < 5) {
    throw new Error('A documented rejection reason is required.');
  }

  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('reject_referral', {
      p_referral_id: params.referralId,
      p_reason: cleanReason,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as ReferralTransaction;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (!access.isOwner && !access.permissions.includes('referrals.manage')) {
    throw new Error('You do not have permission to reject referrals.');
  }

  const store = readLocalPromotionStore();
  const tx = store.referrals.find((r) => r.id === params.referralId);
  if (!tx) throw new Error('Referral transaction not found.');
  assertReferralTransition(tx.status, 'REJECTED');
  tx.status = 'REJECTED';
  tx.rejection_reason = cleanReason;
  tx.updated_at = new Date().toISOString();
  writeLocalPromotionStore(store);
  return tx;
}

export async function fetchCustomerReferrals(customerId: string): Promise<{
  code: CustomerReferralCode;
  referrals: ReferralTransaction[];
}> {
  const code = await getOrCreateCustomerReferralCode(customerId);
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_my_referrals');
    if (error) throw new Error(mapAuthError(error));
    return { code, referrals: (data || []) as ReferralTransaction[] };
  }

  const store = readLocalPromotionStore();
  const referrals = store.referrals.filter(
    (r) =>
      r.referrer_customer_id === customerId || r.referred_customer_id === customerId
  );
  return { code, referrals };
}

export async function fetchBusinessReferrals(params: {
  actorId: string;
  businessId: string;
}): Promise<{
  campaigns: ReferralCampaign[];
  referrals: ReferralTransaction[];
}> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const [campRes, refRes] = await Promise.all([
      client
        .from('referral_campaigns')
        .select('*')
        .eq('business_id', params.businessId)
        .order('created_at', { ascending: false }),
      client
        .from('referral_transactions')
        .select('*')
        .eq('business_id', params.businessId)
        .order('created_at', { ascending: false }),
    ]);
    if (campRes.error) throw new Error(mapAuthError(campRes.error));
    if (refRes.error) throw new Error(mapAuthError(refRes.error));
    return {
      campaigns: (campRes.data || []) as ReferralCampaign[],
      referrals: (refRes.data || []) as ReferralTransaction[],
    };
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (
    !access.isOwner &&
    !access.permissions.includes('referrals.view') &&
    !access.permissions.includes('referrals.history') &&
    !access.permissions.includes('referrals.manage')
  ) {
    throw new Error('You do not have permission to view referrals.');
  }

  const store = readLocalPromotionStore();
  return {
    campaigns: store.referral_campaigns.filter((c) => c.business_id === params.businessId),
    referrals: store.referrals.filter(
      (r) => !r.business_id || r.business_id === params.businessId
    ),
  };
}
