import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readLocalDb } from '@/src/services/localDb';
import { resolveActorBusinessAccess } from '@/src/services/businessStore';
import { readLocalCustomerProfiles, readLocalCustomerWallet } from '@/src/services/customer/customerStorage';
import { createCustomerNotification } from '@/src/services/customer/customerNotificationService';
import {
  calculateCouponDiscount,
  formatDiscountLabel,
} from '@/src/services/promotion/discountCalculator';
import { resolveEffectivePromotionStatus } from '@/src/services/promotion/promotionService';
import {
  checkAndRecordPromoRateLimit,
  formatCouponTransactionRef,
  generateCouponClaimToken,
  generateCouponManualCode,
  generateCouponPublicCode,
  genPromoUuid,
  getPromotionDataMode,
  hashPromoSecret,
  normalizeCode,
  readLocalPromotionStore,
  writeLocalPromotionStore,
} from '@/src/services/promotion/promotionStorage';
import type {
  CouponClaimSession,
  CouponRedemptionTransaction,
  CouponStatus,
  CustomerCoupon,
  CustomerCouponView,
  GeneratedCouponClaimSessionResult,
  PromotionLocalStore,
  PromotionSnapshot,
  PublicPromotionView,
  RedeemCouponResult,
  ValidatedCouponClaimView,
} from '@/src/types/promotion';

export const COUPON_CLAIM_VALIDITY_SECONDS = 60;

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

function isCouponExpired(coupon: CustomerCoupon, nowMs = Date.now()): boolean {
  return Boolean(coupon.expires_at && new Date(coupon.expires_at).getTime() <= nowMs);
}

export function resolveEffectiveCouponStatus(
  coupon: CustomerCoupon,
  nowMs = Date.now()
): CouponStatus {
  if (coupon.status === 'REDEEMED' || coupon.status === 'CANCELLED') {
    return coupon.status;
  }
  if (isCouponExpired(coupon, nowMs)) {
    return 'EXPIRED';
  }
  return coupon.status;
}

function emitCouponNotif(
  customerId: string,
  type: 'coupon_claimed' | 'coupon_redeemed' | 'coupon_expired' | 'coupon_reversed',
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
    // Non-blocking notification failure
  }
}

export function evaluateCustomerEligibilityLocal(params: {
  customerId: string;
  businessId: string;
  eligibility: PromotionSnapshot['customer_eligibility'];
  eligibleCampaignIds?: string[];
  store: PromotionLocalStore;
}): { eligible: boolean; reason: string | null } {
  const db = readLocalDb();
  const profile = db.profiles.find((p) => p.id === params.customerId);
  if (profile?.account_status === 'suspended') {
    return { eligible: false, reason: 'Your account is currently suspended.' };
  }

  if (params.eligibility === 'all_customers') {
    return { eligible: true, reason: null };
  }

  const wallet = readLocalCustomerWallet().filter(
    (w) => w.customer_id === params.customerId && w.business_id === params.businessId
  );

  if (params.eligibility === 'loyalty_card_holders') {
    const reqIds = params.eligibleCampaignIds || [];
    const hasCard =
      reqIds.length === 0
        ? wallet.length > 0
        : wallet.some((w) => reqIds.includes(w.campaign_id));
    return hasCard
      ? { eligible: true, reason: null }
      : { eligible: false, reason: 'Available only to customers holding an eligible loyalty card.' };
  }

  if (params.eligibility === 'existing_customers') {
    const hasHistory =
      wallet.length > 0 ||
      params.store.coupons.some(
        (c) => c.customer_id === params.customerId && c.business_id === params.businessId
      );
    return hasHistory
      ? { eligible: true, reason: null }
      : { eligible: false, reason: 'Available to existing customers of this business.' };
  }

  if (params.eligibility === 'new_customers') {
    const hasRedeemed =
      params.store.redemptions.some(
        (t) =>
          t.customer_id === params.customerId &&
          t.business_id === params.businessId &&
          t.transaction_type === 'COUPON_REDEEMED'
      ) ||
      wallet.length > 0;
    return !hasRedeemed
      ? { eligible: true, reason: null }
      : { eligible: false, reason: 'Available to new customers only.' };
  }

  if (params.eligibility === 'referral_participants') {
    const inReferral = params.store.referrals.some(
      (r) =>
        (r.referrer_customer_id === params.customerId ||
          r.referred_customer_id === params.customerId) &&
        (!r.business_id || r.business_id === params.businessId)
    );
    return inReferral
      ? { eligible: true, reason: null }
      : { eligible: false, reason: 'Available exclusively to referral program participants.' };
  }

  return { eligible: true, reason: null };
}

export async function fetchPublicPromotions(params?: {
  customerId?: string | null;
  municipality?: string;
  category?: string;
  promotionType?: string;
  availableOnly?: boolean;
  expiringSoon?: boolean;
}): Promise<PublicPromotionView[]> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_public_promotions', {
      p_municipality: params?.municipality && params.municipality !== 'all' ? params.municipality : null,
      p_category: params?.category && params.category !== 'all' ? params.category : null,
      p_promotion_type:
        params?.promotionType && params.promotionType !== 'all' ? params.promotionType : null,
      p_available_only: Boolean(params?.availableOnly),
      p_expiring_soon: Boolean(params?.expiringSoon),
    });
    if (error) throw new Error(mapAuthError(error));
    return (data || []) as PublicPromotionView[];
  }

  const db = readLocalDb();
  const store = readLocalPromotionStore();
  const nowMs = Date.now();
  const soonCutoff = nowMs + 7 * 86_400_000;

  const views: PublicPromotionView[] = [];
  for (const promo of store.promotions) {
    if (promo.status === 'DRAFT' || promo.status === 'ARCHIVED') continue;
    const biz = db.businesses.find((b) => b.id === promo.business_id);
    if (!biz || biz.status !== 'active') continue;

    const effective = resolveEffectivePromotionStatus(promo, nowMs);
    if (effective === 'ARCHIVED' || effective === 'DRAFT') continue;

    if (params?.municipality && params.municipality !== 'all') {
      const branchesInMuni = db.branches.some(
        (br) =>
          br.business_id === biz.id &&
          promo.eligible_branch_ids.includes(br.id) &&
          br.municipality === params.municipality
      );
      if (biz.municipality !== params.municipality && !branchesInMuni) continue;
    }
    if (params?.category && params.category !== 'all' && biz.category !== params.category) {
      continue;
    }
    if (
      params?.promotionType &&
      params.promotionType !== 'all' &&
      promo.promotion_type !== params.promotionType
    ) {
      continue;
    }
    if (params?.availableOnly && effective !== 'ACTIVE') continue;
    if (params?.expiringSoon) {
      if (!promo.ends_at) continue;
      const endMs = new Date(promo.ends_at).getTime();
      if (endMs <= nowMs || endMs > soonCutoff) continue;
    }

    const remaining =
      promo.usage_limits.total_quantity !== null
        ? Math.max(0, promo.usage_limits.total_quantity - promo.claimed_count)
        : null;

    const customerClaimedCount = params?.customerId
      ? store.coupons.filter(
          (c) =>
            c.promotion_id === promo.id &&
            c.customer_id === params.customerId &&
            c.status !== 'CANCELLED'
        ).length
      : 0;

    let isClaimable = effective === 'ACTIVE';
    let blockReason: string | null = null;
    if (effective === 'SCHEDULED') blockReason = 'This promotion has not started yet.';
    else if (effective === 'PAUSED') blockReason = 'This promotion is currently paused.';
    else if (effective === 'EXPIRED') blockReason = 'This promotion has expired.';
    else if (effective === 'SOLD_OUT') blockReason = 'All coupons for this promotion have been claimed.';

    if (isClaimable && params?.customerId) {
      if (customerClaimedCount >= promo.usage_limits.per_customer_limit) {
        isClaimable = false;
        blockReason = 'You have already reached the claim limit for this promotion.';
      } else {
        const elig = evaluateCustomerEligibilityLocal({
          customerId: params.customerId,
          businessId: biz.id,
          eligibility: promo.customer_eligibility,
          eligibleCampaignIds: promo.eligible_campaign_ids,
          store,
        });
        if (!elig.eligible) {
          isClaimable = false;
          blockReason = elig.reason;
        }
      }
    }

    const eligibleBranches = db.branches
      .filter((br) => br.business_id === biz.id && br.is_active && promo.eligible_branch_ids.includes(br.id))
      .map((br) => ({
        id: br.id,
        branch_name: br.branch_name,
        municipality: br.municipality,
        province: biz.province || 'Marinduque',
        address: br.address,
      }));

    views.push({
      promotion: promo,
      effective_status: effective,
      business_name: biz.business_name,
      business_logo_url: biz.logo_url,
      business_category: biz.category,
      business_municipality: biz.municipality,
      business_province: biz.province || 'Marinduque',
      eligible_branches: eligibleBranches,
      remaining_quantity: remaining,
      discount_label: formatDiscountLabel(promo.promotion_type, promo.discount_config),
      customer_claimed_count: customerClaimedCount,
      is_claimable: isClaimable,
      claim_block_reason: blockReason,
    });
  }

  return views;
}

export async function claimDigitalCoupon(params: {
  customerId: string;
  promotionId: string;
}): Promise<CustomerCoupon> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('claim_digital_coupon', {
      p_promotion_id: params.promotionId,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as CustomerCoupon;
  }

  const db = readLocalDb();
  const store = readLocalPromotionStore();
  const promo = store.promotions.find((p) => p.id === params.promotionId);
  if (!promo) throw new Error('Promotion not found.');

  const biz = db.businesses.find((b) => b.id === promo.business_id);
  if (!biz || biz.status !== 'active') {
    throw new Error('This business is not currently accepting coupon claims.');
  }

  const nowMs = Date.now();
  const effective = resolveEffectivePromotionStatus(promo, nowMs);
  if (effective === 'DRAFT') throw new Error('This promotion is not published yet.');
  if (effective === 'SCHEDULED') throw new Error('This promotion has not started yet.');
  if (effective === 'PAUSED') throw new Error('This promotion is temporarily paused.');
  if (effective === 'EXPIRED') throw new Error('This promotion has expired and cannot be claimed.');
  if (effective === 'SOLD_OUT') throw new Error('All coupons for this promotion have already been claimed.');
  if (effective === 'ARCHIVED') throw new Error('This promotion is no longer available.');

  const existingActiveCount = store.coupons.filter(
    (c) =>
      c.promotion_id === promo.id &&
      c.customer_id === params.customerId &&
      c.status !== 'CANCELLED'
  ).length;
  if (existingActiveCount >= promo.usage_limits.per_customer_limit) {
    throw new Error(
      promo.usage_limits.per_customer_limit === 1
        ? 'You have already claimed this coupon.'
        : `You have reached the maximum of ${promo.usage_limits.per_customer_limit} claims for this promotion.`
    );
  }

  if (
    promo.usage_limits.claim_limit !== null &&
    promo.claimed_count >= promo.usage_limits.claim_limit
  ) {
    throw new Error('This promotion has reached its claim limit.');
  }

  const eligibility = evaluateCustomerEligibilityLocal({
    customerId: params.customerId,
    businessId: biz.id,
    eligibility: promo.customer_eligibility,
    eligibleCampaignIds: promo.eligible_campaign_ids,
    store,
  });
  if (!eligibility.eligible) {
    throw new Error(eligibility.reason || 'You are not eligible to claim this coupon.');
  }

  const latestVersion = store.promotion_versions
    .filter((v) => v.promotion_id === promo.id)
    .sort((a, b) => b.version_number - a.version_number)[0];

  const snapshot: PromotionSnapshot = latestVersion
    ? {
        ...latestVersion.snapshot,
        discount_config: { ...latestVersion.snapshot.discount_config },
        stacking_config: { ...latestVersion.snapshot.stacking_config },
        eligible_branch_ids: [...latestVersion.snapshot.eligible_branch_ids],
      }
    : {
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
      };

  const nowIso = new Date(nowMs).toISOString();
  const coupon: CustomerCoupon = {
    id: genPromoUuid(),
    coupon_code: generateCouponPublicCode(),
    promotion_id: promo.id,
    promotion_version_id: latestVersion?.id || null,
    business_id: promo.business_id,
    customer_id: params.customerId,
    status: 'CLAIMED',
    promotion_snapshot: snapshot,
    source: 'claim',
    claimed_at: nowIso,
    expires_at: promo.ends_at,
    redeemed_at: null,
    redeemed_branch_id: null,
    latest_redemption_ref: null,
    cancelled_reason: null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  store.coupons.unshift(coupon);
  promo.claimed_count += 1;
  if (
    promo.usage_limits.total_quantity !== null &&
    promo.claimed_count >= promo.usage_limits.total_quantity
  ) {
    promo.status = 'SOLD_OUT';
  }
  promo.updated_at = nowIso;

  writeLocalPromotionStore(store);

  emitCouponNotif(
    params.customerId,
    'coupon_claimed',
    'Coupon claimed!',
    `You claimed "${promo.title}" from ${biz.business_name}. Open your coupon wallet to redeem it.`,
    coupon.id
  );

  return coupon;
}

export async function fetchCustomerCoupons(customerId: string): Promise<CustomerCouponView[]> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_my_coupons');
    if (error) throw new Error(mapAuthError(error));
    return (data || []) as CustomerCouponView[];
  }

  const db = readLocalDb();
  const store = readLocalPromotionStore();
  const nowMs = Date.now();

  return store.coupons
    .filter((c) => c.customer_id === customerId)
    .map((coupon) => {
      const biz = db.businesses.find((b) => b.id === coupon.business_id);
      const promo = store.promotions.find((p) => p.id === coupon.promotion_id);
      const effectiveStatus = resolveEffectiveCouponStatus(coupon, nowMs);

      let isRedeemable = effectiveStatus === 'CLAIMED' || effectiveStatus === 'AVAILABLE';
      let reason: string | null = null;
      if (effectiveStatus === 'REDEEMED') {
        isRedeemable = false;
        reason = 'This coupon has already been redeemed.';
      } else if (effectiveStatus === 'EXPIRED') {
        isRedeemable = false;
        reason = 'This coupon has expired.';
      } else if (effectiveStatus === 'CANCELLED') {
        isRedeemable = false;
        reason = coupon.cancelled_reason || 'This coupon was cancelled.';
      } else if (
        promo &&
        promo.status === 'PAUSED' &&
        coupon.promotion_snapshot.paused_coupon_policy === 'hold_until_resumed'
      ) {
        isRedeemable = false;
        reason = 'This promotion is paused and temporarily holds redemptions until resumed.';
      } else if (!biz || biz.status !== 'active') {
        isRedeemable = false;
        reason = 'This business is currently inactive.';
      }

      const eligibleBranches = db.branches
        .filter(
          (br) =>
            br.business_id === coupon.business_id &&
            br.is_active &&
            coupon.promotion_snapshot.eligible_branch_ids.includes(br.id)
        )
        .map((br) => ({
          id: br.id,
          branch_name: br.branch_name,
          municipality: br.municipality,
          address: br.address,
        }));

      return {
        coupon,
        effective_status: effectiveStatus,
        business_name: biz?.business_name || 'Participating Business',
        business_logo_url: biz?.logo_url || null,
        business_municipality: biz?.municipality || '',
        business_province: biz?.province || 'Marinduque',
        discount_label: formatDiscountLabel(
          coupon.promotion_snapshot.promotion_type,
          coupon.promotion_snapshot.discount_config
        ),
        eligible_branches: eligibleBranches,
        is_redeemable: isRedeemable,
        ineligibility_reason: reason,
      };
    });
}

/**
 * Generates a single-use 60s Coupon Claim QR session (prefix: snc_).
 * Strictly separate from snq_ (Stamp) and snr_ (Reward). Hash-only persistent storage.
 */
export async function createCouponClaimSession(params: {
  customerId: string;
  couponId: string;
}): Promise<GeneratedCouponClaimSessionResult> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('create_coupon_claim_session', {
      p_coupon_id: params.couponId,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as GeneratedCouponClaimSessionResult;
  }

  const db = readLocalDb();
  const store = readLocalPromotionStore();
  checkAndRecordPromoRateLimit(store, `cpn-gen:${params.customerId}`, 12, 60_000);

  const coupon = store.coupons.find(
    (c) => c.id === params.couponId && c.customer_id === params.customerId
  );
  if (!coupon) throw new Error('Coupon not found or does not belong to your account.');

  const effective = resolveEffectiveCouponStatus(coupon);
  if (effective === 'REDEEMED') throw new Error('This coupon has already been redeemed.');
  if (effective === 'EXPIRED') throw new Error('This coupon has expired.');
  if (effective === 'CANCELLED') throw new Error('This coupon has been cancelled.');

  const promo = store.promotions.find((p) => p.id === coupon.promotion_id);
  if (
    promo &&
    promo.status === 'PAUSED' &&
    coupon.promotion_snapshot.paused_coupon_policy === 'hold_until_resumed'
  ) {
    throw new Error('This promotion is paused and temporarily holds redemptions until resumed.');
  }

  const biz = db.businesses.find((b) => b.id === coupon.business_id);
  if (!biz || biz.status !== 'active') {
    throw new Error('This business is currently inactive.');
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const expiresAtIso = new Date(nowMs + COUPON_CLAIM_VALIDITY_SECONDS * 1000).toISOString();

  // Revoke any previous active claim session for this coupon
  for (const s of store.claim_sessions) {
    if (s.coupon_id === coupon.id && s.consumed_at === null && s.revoked_at === null) {
      s.revoked_at = nowIso;
    }
  }

  const rawToken = generateCouponClaimToken();
  const manualCode = generateCouponManualCode();
  const [tokenHash, manualCodeHash] = await Promise.all([
    hashPromoSecret(rawToken),
    hashPromoSecret(normalizeCode(manualCode)),
  ]);

  const session: CouponClaimSession = {
    id: genPromoUuid(),
    token_hash: tokenHash,
    manual_code_hash: manualCodeHash,
    coupon_id: coupon.id,
    promotion_id: coupon.promotion_id,
    customer_id: params.customerId,
    business_id: coupon.business_id,
    expires_at: expiresAtIso,
    consumed_at: null,
    revoked_at: null,
    created_at: nowIso,
  };

  store.claim_sessions.unshift(session);
  writeLocalPromotionStore(store);

  return {
    session_id: session.id,
    qr_token: rawToken,
    manual_code: manualCode,
    expires_at: expiresAtIso,
    validity_seconds: COUPON_CLAIM_VALIDITY_SECONDS,
    coupon_id: coupon.id,
    coupon_code: coupon.coupon_code,
    promotion_title: coupon.promotion_snapshot.title,
    business_name: biz.business_name,
    discount_label: formatDiscountLabel(
      coupon.promotion_snapshot.promotion_type,
      coupon.promotion_snapshot.discount_config
    ),
  };
}

export async function cancelCouponClaimSession(params: {
  customerId: string;
  couponId: string;
  sessionId?: string;
}): Promise<void> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { error } = await client.rpc('cancel_coupon_claim_session', {
      p_coupon_id: params.couponId,
      p_session_id: params.sessionId || null,
    });
    if (error) throw new Error(mapAuthError(error));
    return;
  }

  const store = readLocalPromotionStore();
  const nowIso = new Date().toISOString();
  for (const s of store.claim_sessions) {
    if (
      s.coupon_id === params.couponId &&
      s.customer_id === params.customerId &&
      (!params.sessionId || s.id === params.sessionId) &&
      s.consumed_at === null &&
      s.revoked_at === null
    ) {
      s.revoked_at = nowIso;
    }
  }
  writeLocalPromotionStore(store);
}

/**
 * Validates a Coupon Claim QR token (snc_) or manual backup code without consuming it.
 * Strictly rejects snq_ (Stamp QR) and snr_ (Reward QR).
 */
export async function validateCouponClaimSession(params: {
  actorId: string;
  businessId: string;
  branchId: string;
  codeOrToken: string;
  inputType: 'qr' | 'manual';
}): Promise<ValidatedCouponClaimView> {
  const rawInput = params.codeOrToken.trim();
  if (!rawInput) {
    throw new Error(
      params.inputType === 'manual'
        ? 'Please enter the customer coupon claim code.'
        : 'Scanned QR code appears empty.'
    );
  }
  if (rawInput.toLowerCase().startsWith('snq_')) {
    throw new Error(
      'This is a Digital Stamp QR code, not a Coupon QR code. Switch scanner mode to "Issue Digital Stamp".'
    );
  }
  if (rawInput.toLowerCase().startsWith('snr_')) {
    throw new Error(
      'This is a Reward Claim QR code, not a Coupon QR code. Switch scanner mode to "Redeem Loyalty Reward".'
    );
  }

  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('validate_coupon_claim_session', {
      p_token_or_code: params.inputType === 'manual' ? normalizeCode(rawInput) : rawInput,
      p_input_type: params.inputType,
      p_branch_id: params.branchId,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as ValidatedCouponClaimView;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (access.businessStatus !== 'active') {
    throw new Error('Your business must be active before redeeming coupons.');
  }
  if (!access.isOwner && !access.permissions.includes('coupons.redeem')) {
    throw new Error('You do not have permission to verify or redeem digital coupons.');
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
    throw new Error('You are not authorized to redeem coupons at this branch.');
  }

  const store = readLocalPromotionStore();
  const lookupHash = await hashPromoSecret(
    params.inputType === 'manual' ? normalizeCode(rawInput) : rawInput
  );

  const session = store.claim_sessions.find((s) =>
    params.inputType === 'manual'
      ? s.manual_code_hash === lookupHash
      : s.token_hash === lookupHash
  );
  if (!session) {
    throw new Error('Invalid coupon QR code or manual backup code.');
  }
  if (session.revoked_at) {
    throw new Error('This coupon claim session has been refreshed or cancelled. Ask the customer to show the latest QR.');
  }
  if (session.consumed_at) {
    throw new Error('This coupon claim session has already been used.');
  }
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    throw new Error('This coupon claim QR code has expired. Ask the customer to refresh it.');
  }
  if (session.business_id !== params.businessId) {
    throw new Error('This coupon belongs to a different business.');
  }

  const coupon = store.coupons.find((c) => c.id === session.coupon_id);
  if (!coupon) throw new Error('Coupon record not found.');
  const effective = resolveEffectiveCouponStatus(coupon);
  if (effective === 'REDEEMED') throw new Error('This coupon has already been redeemed.');
  if (effective === 'EXPIRED') throw new Error('This coupon has expired.');
  if (effective === 'CANCELLED') throw new Error('This coupon has been cancelled.');

  if (!coupon.promotion_snapshot.eligible_branch_ids.includes(branch.id)) {
    throw new Error('This coupon is not valid at the selected branch.');
  }

  const promo = store.promotions.find((p) => p.id === coupon.promotion_id);
  if (
    promo &&
    promo.status === 'PAUSED' &&
    coupon.promotion_snapshot.paused_coupon_policy === 'hold_until_resumed'
  ) {
    throw new Error('This promotion is paused and temporarily holds redemptions until resumed.');
  }

  const biz = db.businesses.find((b) => b.id === params.businessId);
  const custProfiles = readLocalCustomerProfiles();
  const custName =
    custProfiles.find((p) => p.user_id === coupon.customer_id)?.full_name ||
    db.profiles.find((p) => p.id === coupon.customer_id)?.full_name ||
    'Customer';

  return {
    session_id: session.id,
    coupon_id: coupon.id,
    coupon_code: coupon.coupon_code,
    promotion_id: coupon.promotion_id,
    customer_id: coupon.customer_id,
    customer_display_name: custName,
    business_id: coupon.business_id,
    business_name: biz?.business_name || 'Your Business',
    branch_id: branch.id,
    branch_name: branch.branch_name,
    promotion_snapshot: coupon.promotion_snapshot,
    discount_label: formatDiscountLabel(
      coupon.promotion_snapshot.promotion_type,
      coupon.promotion_snapshot.discount_config
    ),
    expires_at: coupon.expires_at || '',
    session_expires_at: session.expires_at,
  };
}

/**
 * Atomically redeems a verified digital coupon with idempotency protection
 * and writes an immutable COUPON_REDEEMED entry to the ledger.
 */
export async function redeemDigitalCoupon(params: {
  actorId: string;
  businessId: string;
  branchId: string;
  claimTokenOrCode: string;
  inputType: 'qr' | 'manual';
  idempotencyKey: string;
  purchaseAmount: number | null;
  receiptReference?: string | null;
  transactionNote?: string | null;
}): Promise<RedeemCouponResult> {
  if (!params.idempotencyKey.trim()) {
    throw new Error('Idempotency key is required.');
  }

  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('redeem_digital_coupon', {
      p_token_or_code:
        params.inputType === 'manual'
          ? normalizeCode(params.claimTokenOrCode)
          : params.claimTokenOrCode.trim(),
      p_input_type: params.inputType,
      p_branch_id: params.branchId,
      p_idempotency_key: params.idempotencyKey.trim(),
      p_purchase_amount: params.purchaseAmount,
      p_receipt_reference: params.receiptReference || null,
      p_transaction_note: params.transactionNote || null,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as RedeemCouponResult;
  }

  // Idempotent replay check before validating session consumption
  const store = readLocalPromotionStore();
  const existingTx = store.redemptions.find(
    (t) =>
      t.idempotency_key === params.idempotencyKey.trim() &&
      t.business_id === params.businessId &&
      t.transaction_type === 'COUPON_REDEEMED'
  );
  if (existingTx) {
    const coupon = store.coupons.find((c) => c.id === existingTx.coupon_id)!;
    return {
      transaction: existingTx,
      coupon,
      idempotent_replay: true,
    };
  }

  // Re-validate session, permissions, branch, and coupon state
  const validated = await validateCouponClaimSession({
    actorId: params.actorId,
    businessId: params.businessId,
    branchId: params.branchId,
    codeOrToken: params.claimTokenOrCode,
    inputType: params.inputType,
  });

  // Check discount calculation & minimum purchase
  const calc = calculateCouponDiscount({
    promotionType: validated.promotion_snapshot.promotion_type,
    config: validated.promotion_snapshot.discount_config,
    purchaseAmount: params.purchaseAmount,
  });
  if (!calc.eligible) {
    throw new Error(calc.reason || 'Purchase does not meet coupon requirements.');
  }

  // Re-read store right before mutation for duplicate/concurrency safety
  const freshStore = readLocalPromotionStore();
  const coupon = freshStore.coupons.find((c) => c.id === validated.coupon_id);
  const session = freshStore.claim_sessions.find((s) => s.id === validated.session_id);
  if (!coupon || !session) throw new Error('Coupon or claim session not found.');
  if (session.consumed_at) {
    throw new Error('This coupon claim session has already been redeemed.');
  }
  if (coupon.status === 'REDEEMED') {
    throw new Error('This coupon has already been redeemed.');
  }

  const promo = freshStore.promotions.find((p) => p.id === coupon.promotion_id);
  if (promo && promo.usage_limits.redemption_limit !== null) {
    if (promo.redeemed_count >= promo.usage_limits.redemption_limit) {
      throw new Error('This promotion has reached its total redemption limit.');
    }
  }
  if (promo && promo.usage_limits.per_day_limit !== null) {
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(
      new Date()
    );
    const todayCount = freshStore.redemptions.filter((t) => {
      if (t.promotion_id !== promo.id || t.transaction_type !== 'COUPON_REDEEMED') return false;
      const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(
        new Date(t.created_at)
      );
      return d === todayStr;
    }).length;
    if (todayCount >= promo.usage_limits.per_day_limit) {
      throw new Error('This promotion has reached its daily redemption limit.');
    }
  }

  const nowIso = new Date().toISOString();
  const txId = genPromoUuid();
  const txRef = formatCouponTransactionRef(txId);
  const db = readLocalDb();
  const operatorName = db.profiles.find((p) => p.id === params.actorId)?.full_name || 'Staff';

  const tx: CouponRedemptionTransaction = {
    id: txId,
    business_id: params.businessId,
    branch_id: params.branchId,
    branch_name: validated.branch_name,
    customer_id: coupon.customer_id,
    customer_display_name: validated.customer_display_name,
    coupon_id: coupon.id,
    coupon_code: coupon.coupon_code,
    promotion_id: coupon.promotion_id,
    promotion_snapshot: {
      ...coupon.promotion_snapshot,
      discount_config: { ...coupon.promotion_snapshot.discount_config },
      stacking_config: { ...coupon.promotion_snapshot.stacking_config },
      eligible_branch_ids: [...coupon.promotion_snapshot.eligible_branch_ids],
    },
    purchase_amount: calc.purchase_amount,
    discount_amount: calc.discount_amount,
    final_amount: calc.final_amount,
    operator_id: params.actorId,
    operator_name: operatorName,
    claim_session_id: session.id,
    transaction_reference: txRef,
    receipt_reference: params.receiptReference?.trim() || null,
    transaction_type: 'COUPON_REDEEMED',
    original_transaction_id: null,
    reversal_reason: null,
    transaction_note: params.transactionNote?.trim() || null,
    idempotency_key: params.idempotencyKey.trim(),
    created_at: nowIso,
  };

  session.consumed_at = nowIso;
  coupon.status = 'REDEEMED';
  coupon.redeemed_at = nowIso;
  coupon.redeemed_branch_id = params.branchId;
  coupon.latest_redemption_ref = txRef;
  coupon.updated_at = nowIso;
  if (promo) {
    promo.redeemed_count += 1;
    promo.updated_at = nowIso;
  }

  freshStore.redemptions.unshift(tx);
  writeLocalPromotionStore(freshStore);

  emitCouponNotif(
    coupon.customer_id,
    'coupon_redeemed',
    'Coupon redeemed!',
    `Your coupon "${coupon.promotion_snapshot.title}" was redeemed at ${validated.branch_name} (${txRef}).`,
    tx.id
  );

  return {
    transaction: tx,
    coupon,
    idempotent_replay: false,
  };
}

/**
 * Authorized compensating reversal for an erroneous coupon redemption.
 * Never deletes the original transaction and prevents duplicate reversals.
 */
export async function reverseCouponRedemption(params: {
  actorId: string;
  businessId: string;
  transactionId: string;
  reason: string;
}): Promise<CouponRedemptionTransaction> {
  const cleanReason = params.reason.trim();
  if (cleanReason.length < 5) {
    throw new Error('Please provide a clear reversal reason (at least 5 characters).');
  }

  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('reverse_coupon_redemption', {
      p_transaction_id: params.transactionId,
      p_reason: cleanReason,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as CouponRedemptionTransaction;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (!access.isOwner && !access.permissions.includes('coupons.reverse')) {
    throw new Error('You do not have permission to reverse coupon redemptions.');
  }

  const store = readLocalPromotionStore();
  const original = store.redemptions.find(
    (t) => t.id === params.transactionId && t.business_id === params.businessId
  );
  if (!original || original.transaction_type !== 'COUPON_REDEEMED') {
    throw new Error('Original coupon redemption transaction not found.');
  }
  if (
    !access.isOwner &&
    access.staffRecord &&
    !access.staffRecord.assigned_branch_ids.includes(original.branch_id)
  ) {
    throw new Error('You are not authorized to reverse transactions from this branch.');
  }
  const alreadyReversed = store.redemptions.some(
    (t) =>
      t.original_transaction_id === original.id && t.transaction_type === 'COUPON_REVERSED'
  );
  if (alreadyReversed) {
    throw new Error('This coupon redemption has already been reversed.');
  }

  const nowIso = new Date().toISOString();
  const revId = genPromoUuid();
  const revRef = formatCouponTransactionRef(revId);
  const db = readLocalDb();
  const operatorName = db.profiles.find((p) => p.id === params.actorId)?.full_name || 'Manager';

  const reversal: CouponRedemptionTransaction = {
    ...original,
    id: revId,
    operator_id: params.actorId,
    operator_name: operatorName,
    claim_session_id: null,
    transaction_reference: revRef,
    transaction_type: 'COUPON_REVERSED',
    original_transaction_id: original.id,
    reversal_reason: cleanReason,
    idempotency_key: `rev:${original.id}`,
    created_at: nowIso,
  };

  store.redemptions.unshift(reversal);

  const coupon = store.coupons.find((c) => c.id === original.coupon_id);
  if (coupon && coupon.status === 'REDEEMED') {
    if (isCouponExpired(coupon)) {
      coupon.status = 'EXPIRED';
    } else {
      coupon.status = 'CLAIMED';
      coupon.redeemed_at = null;
      coupon.redeemed_branch_id = null;
    }
    coupon.updated_at = nowIso;
  }

  const promo = store.promotions.find((p) => p.id === original.promotion_id);
  if (promo && promo.redeemed_count > 0) {
    promo.redeemed_count -= 1;
    promo.updated_at = nowIso;
  }

  writeLocalPromotionStore(store);

  emitCouponNotif(
    original.customer_id,
    'coupon_reversed',
    'Coupon redemption reversed',
    `Redemption ${original.transaction_reference} for "${original.promotion_snapshot.title}" was reversed. Reason: ${cleanReason}`,
    reversal.id
  );

  return reversal;
}

export async function fetchBusinessCouponRedemptions(params: {
  actorId: string;
  businessId: string;
  branchId?: string;
  promotionId?: string;
}): Promise<CouponRedemptionTransaction[]> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client
      .from('coupon_redemption_transactions')
      .select('*')
      .eq('business_id', params.businessId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(mapAuthError(error));
    return (data || []) as CouponRedemptionTransaction[];
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (
    !access.isOwner &&
    !access.permissions.includes('coupons.history') &&
    !access.permissions.includes('coupons.view')
  ) {
    throw new Error('You do not have permission to view coupon redemption history.');
  }

  const store = readLocalPromotionStore();
  return store.redemptions.filter((t) => {
    if (t.business_id !== params.businessId) return false;
    if (params.branchId && params.branchId !== 'all' && t.branch_id !== params.branchId) return false;
    if (params.promotionId && params.promotionId !== 'all' && t.promotion_id !== params.promotionId) return false;
    if (
      !access.isOwner &&
      access.staffRecord &&
      !access.staffRecord.assigned_branch_ids.includes(t.branch_id)
    ) {
      return false;
    }
    return true;
  });
}

export async function fetchBusinessCoupons(params: {
  actorId: string;
  businessId: string;
}): Promise<CustomerCoupon[]> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client
      .from('customer_coupons')
      .select('*')
      .eq('business_id', params.businessId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(mapAuthError(error));
    return (data || []) as CustomerCoupon[];
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (
    !access.isOwner &&
    !access.permissions.includes('coupons.view') &&
    !access.permissions.includes('promotions.view')
  ) {
    throw new Error('You do not have permission to view coupons.');
  }

  const store = readLocalPromotionStore();
  return store.coupons
    .filter((c) => c.business_id === params.businessId)
    .map((c) => ({ ...c, status: resolveEffectiveCouponStatus(c) }));
}

export async function fetchCustomerCouponHistory(params: {
  customerId: string;
  couponId?: string;
}): Promise<CouponRedemptionTransaction[]> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_customer_coupon_history', {
      p_coupon_id: params.couponId || null,
    });
    if (error) throw new Error(mapAuthError(error));
    return (data || []) as CouponRedemptionTransaction[];
  }

  const store = readLocalPromotionStore();
  return store.redemptions.filter(
    (t) =>
      t.customer_id === params.customerId &&
      (!params.couponId || t.coupon_id === params.couponId)
  );
}
