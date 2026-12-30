import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readLocalDb } from '@/src/services/localDb';
import { logBusinessActivity, resolveActorBusinessAccess } from '@/src/services/businessStore';
import {
  formatDiscountLabel,
  roundCurrency,
  validateDiscountConfig,
} from '@/src/services/promotion/discountCalculator';
import {
  genPromoUuid,
  getPromotionDataMode,
  readLocalPromotionStore,
  writeLocalPromotionStore,
} from '@/src/services/promotion/promotionStorage';
import type {
  BusinessPromotionMetrics,
  DiscountConfig,
  PromotionalCampaign,
  PromotionalCampaignVersion,
  PromotionCampaignType,
  PromotionCustomerEligibility,
  PromotionSnapshot,
  PromotionStatus,
  StackingConfig,
  UsageLimitsConfig,
} from '@/src/types/promotion';

const ALLOWED_TRANSITIONS: Record<PromotionStatus, PromotionStatus[]> = {
  DRAFT: ['SCHEDULED', 'ACTIVE', 'ARCHIVED'],
  SCHEDULED: ['ACTIVE', 'PAUSED', 'ARCHIVED'],
  ACTIVE: ['PAUSED', 'EXPIRED', 'SOLD_OUT', 'ARCHIVED'],
  PAUSED: ['ACTIVE', 'EXPIRED', 'ARCHIVED'],
  EXPIRED: ['ARCHIVED'],
  SOLD_OUT: ['ARCHIVED'],
  ARCHIVED: [],
};

export function assertValidPromotionTransition(from: PromotionStatus, to: PromotionStatus): void {
  if (from === to) return;
  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    throw new Error(`Invalid promotion status transition: ${from} -> ${to}.`);
  }
}

export function resolveEffectivePromotionStatus(
  promo: PromotionalCampaign,
  nowMs = Date.now()
): PromotionStatus {
  if (promo.status === 'ARCHIVED' || promo.status === 'DRAFT' || promo.status === 'PAUSED') {
    return promo.status;
  }
  if (promo.ends_at && new Date(promo.ends_at).getTime() <= nowMs) {
    return 'EXPIRED';
  }
  if (
    promo.usage_limits.total_quantity !== null &&
    promo.claimed_count >= promo.usage_limits.total_quantity
  ) {
    return 'SOLD_OUT';
  }
  if (promo.starts_at && new Date(promo.starts_at).getTime() > nowMs) {
    return 'SCHEDULED';
  }
  return promo.status === 'SCHEDULED' ? 'ACTIVE' : promo.status;
}

export interface PromotionInput {
  title: string;
  description: string;
  promotion_type: PromotionCampaignType;
  image_url: string | null;
  terms_and_conditions: string;
  discount_config: DiscountConfig;
  usage_limits: UsageLimitsConfig;
  stacking_config: StackingConfig;
  customer_eligibility: PromotionCustomerEligibility;
  eligible_branch_ids: string[];
  eligible_campaign_ids: string[];
  starts_at: string | null;
  ends_at: string | null;
  start_time: string | null;
  end_time: string | null;
  paused_coupon_policy: 'honor_claimed' | 'hold_until_resumed';
}

export function validatePromotionForPublish(input: PromotionInput): string[] {
  const errors: string[] = [];
  if (!input.title.trim()) errors.push('Promotion title is required.');
  if (!input.description.trim()) errors.push('Promotion description is required.');
  if (!input.terms_and_conditions.trim()) errors.push('Terms and conditions are required.');
  errors.push(...validateDiscountConfig(input.promotion_type, input.discount_config));

  if (input.starts_at && input.ends_at) {
    if (new Date(input.ends_at).getTime() <= new Date(input.starts_at).getTime()) {
      errors.push('End date must be after the start date.');
    }
  }
  if (input.usage_limits.per_customer_limit < 1) {
    errors.push('Per-customer usage limit must be at least 1.');
  }
  if (input.usage_limits.total_quantity !== null && input.usage_limits.total_quantity < 1) {
    errors.push('Total coupon quantity must be at least 1.');
  }
  if (input.usage_limits.per_day_limit !== null && input.usage_limits.per_day_limit < 1) {
    errors.push('Per-day usage limit must be at least 1.');
  }
  if (input.eligible_branch_ids.length === 0) {
    errors.push('Select at least one participating branch.');
  }
  if (input.stacking_config.max_coupons_per_transaction < 1) {
    errors.push('Maximum coupons per transaction must be at least 1.');
  }
  return errors;
}

function buildSnapshot(
  promo: PromotionalCampaign,
  versionId: string | null,
  versionNumber: number
): PromotionSnapshot {
  return {
    promotion_id: promo.id,
    version_id: versionId,
    version_number: versionNumber,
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
}

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

export async function fetchBusinessPromotions(params: {
  actorId: string;
  businessId: string;
}): Promise<PromotionalCampaign[]> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client
      .from('promotional_campaigns')
      .select('*')
      .eq('business_id', params.businessId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(mapAuthError(error));
    return (data || []) as PromotionalCampaign[];
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (
    !access.isOwner &&
    !access.permissions.includes('promotions.view') &&
    !access.permissions.includes('manage_promotions')
  ) {
    throw new Error('You do not have permission to view promotions.');
  }

  const store = readLocalPromotionStore();
  return store.promotions
    .filter((p) => p.business_id === params.businessId)
    .map((p) => ({ ...p, status: resolveEffectivePromotionStatus(p) }));
}

export async function fetchBusinessPromotionById(params: {
  actorId: string;
  businessId: string;
  promotionId: string;
}): Promise<{
  promotion: PromotionalCampaign;
  versions: PromotionalCampaignVersion[];
} | null> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const [promoRes, verRes] = await Promise.all([
      client
        .from('promotional_campaigns')
        .select('*')
        .eq('id', params.promotionId)
        .eq('business_id', params.businessId)
        .maybeSingle(),
      client
        .from('promotional_campaign_versions')
        .select('*')
        .eq('promotion_id', params.promotionId)
        .eq('business_id', params.businessId)
        .order('version_number', { ascending: false }),
    ]);
    if (promoRes.error) throw new Error(mapAuthError(promoRes.error));
    if (!promoRes.data) return null;
    return {
      promotion: promoRes.data as PromotionalCampaign,
      versions: (verRes.data || []) as PromotionalCampaignVersion[],
    };
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (
    !access.isOwner &&
    !access.permissions.includes('promotions.view') &&
    !access.permissions.includes('manage_promotions')
  ) {
    throw new Error('You do not have permission to view this promotion.');
  }

  const store = readLocalPromotionStore();
  const promo = store.promotions.find(
    (p) => p.id === params.promotionId && p.business_id === params.businessId
  );
  if (!promo) return null;
  const versions = store.promotion_versions
    .filter((v) => v.promotion_id === promo.id)
    .sort((a, b) => b.version_number - a.version_number);
  return {
    promotion: { ...promo, status: resolveEffectivePromotionStatus(promo) },
    versions,
  };
}

export async function createPromotionDraft(params: {
  actorId: string;
  businessId: string;
  input: PromotionInput;
}): Promise<PromotionalCampaign> {
  const discountErrors = validateDiscountConfig(
    params.input.promotion_type,
    params.input.discount_config
  );
  if (discountErrors.length > 0) {
    throw new Error(discountErrors[0]);
  }
  if (!params.input.title.trim()) {
    throw new Error('Promotion title is required.');
  }

  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('create_promotional_campaign_draft', {
      p_business_id: params.businessId,
      p_payload: params.input,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as PromotionalCampaign;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (
    !access.isOwner &&
    !access.permissions.includes('promotions.create') &&
    !access.permissions.includes('manage_promotions')
  ) {
    throw new Error('You do not have permission to create promotions.');
  }

  const now = new Date().toISOString();
  const promo: PromotionalCampaign = {
    id: genPromoUuid(),
    business_id: params.businessId,
    created_by: params.actorId,
    title: params.input.title.trim(),
    description: params.input.description.trim(),
    promotion_type: params.input.promotion_type,
    image_url: params.input.image_url?.trim() || null,
    terms_and_conditions: params.input.terms_and_conditions.trim(),
    discount_config: { ...params.input.discount_config },
    usage_limits: { ...params.input.usage_limits },
    stacking_config: { ...params.input.stacking_config },
    customer_eligibility: params.input.customer_eligibility,
    eligible_branch_ids: [...params.input.eligible_branch_ids],
    eligible_campaign_ids: [...params.input.eligible_campaign_ids],
    starts_at: params.input.starts_at,
    ends_at: params.input.ends_at,
    start_time: params.input.start_time,
    end_time: params.input.end_time,
    status: 'DRAFT',
    paused_coupon_policy: params.input.paused_coupon_policy || 'honor_claimed',
    current_version_number: 1,
    claimed_count: 0,
    redeemed_count: 0,
    published_at: null,
    archived_at: null,
    created_at: now,
    updated_at: now,
  };

  const store = readLocalPromotionStore();
  store.promotions.unshift(promo);
  writeLocalPromotionStore(store);

  const db = readLocalDb();
  const actorName = db.profiles.find((p) => p.id === params.actorId)?.full_name || 'Owner';
  logBusinessActivity({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName,
    action: 'promotion_draft_created',
    targetType: 'promotion',
    targetId: promo.id,
    description: `Created draft promotion "${promo.title}" (${formatDiscountLabel(promo.promotion_type, promo.discount_config)}).`,
  });

  return promo;
}

export async function updatePromotionDraft(params: {
  actorId: string;
  businessId: string;
  promotionId: string;
  input: PromotionInput;
}): Promise<PromotionalCampaign> {
  const discountErrors = validateDiscountConfig(
    params.input.promotion_type,
    params.input.discount_config
  );
  if (discountErrors.length > 0) throw new Error(discountErrors[0]);

  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('update_promotional_campaign_draft', {
      p_promotion_id: params.promotionId,
      p_payload: params.input,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as PromotionalCampaign;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (
    !access.isOwner &&
    !access.permissions.includes('promotions.edit') &&
    !access.permissions.includes('manage_promotions')
  ) {
    throw new Error('You do not have permission to edit promotions.');
  }

  const store = readLocalPromotionStore();
  const promo = store.promotions.find(
    (p) => p.id === params.promotionId && p.business_id === params.businessId
  );
  if (!promo) throw new Error('Promotion not found.');
  if (promo.status === 'ARCHIVED') {
    throw new Error('Archived promotions cannot be edited.');
  }

  promo.title = params.input.title.trim();
  promo.description = params.input.description.trim();
  promo.promotion_type = params.input.promotion_type;
  promo.image_url = params.input.image_url?.trim() || null;
  promo.terms_and_conditions = params.input.terms_and_conditions.trim();
  promo.discount_config = { ...params.input.discount_config };
  promo.usage_limits = { ...params.input.usage_limits };
  promo.stacking_config = { ...params.input.stacking_config };
  promo.customer_eligibility = params.input.customer_eligibility;
  promo.eligible_branch_ids = [...params.input.eligible_branch_ids];
  promo.eligible_campaign_ids = [...params.input.eligible_campaign_ids];
  promo.starts_at = params.input.starts_at;
  promo.ends_at = params.input.ends_at;
  promo.start_time = params.input.start_time;
  promo.end_time = params.input.end_time;
  promo.paused_coupon_policy = params.input.paused_coupon_policy || 'honor_claimed';
  promo.updated_at = new Date().toISOString();

  // If already published, create a new immutable version without mutating prior issued coupons
  if (promo.published_at) {
    promo.current_version_number += 1;
    const versionId = genPromoUuid();
    store.promotion_versions.unshift({
      id: versionId,
      promotion_id: promo.id,
      business_id: promo.business_id,
      version_number: promo.current_version_number,
      snapshot: buildSnapshot(promo, versionId, promo.current_version_number),
      created_by: params.actorId,
      created_at: promo.updated_at,
    });
  }

  writeLocalPromotionStore(store);
  return promo;
}

export async function publishPromotion(params: {
  actorId: string;
  businessId: string;
  promotionId: string;
}): Promise<PromotionalCampaign> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('publish_promotional_campaign', {
      p_promotion_id: params.promotionId,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as PromotionalCampaign;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (access.businessStatus !== 'active') {
    throw new Error('Your business must be active before publishing promotions.');
  }
  if (
    !access.isOwner &&
    !access.permissions.includes('promotions.publish') &&
    !access.permissions.includes('manage_promotions')
  ) {
    throw new Error('You do not have permission to publish promotions.');
  }

  const store = readLocalPromotionStore();
  const promo = store.promotions.find(
    (p) => p.id === params.promotionId && p.business_id === params.businessId
  );
  if (!promo) throw new Error('Promotion not found.');

  const errors = validatePromotionForPublish(promo);
  if (errors.length > 0) throw new Error(errors[0]);

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const targetStatus: PromotionStatus =
    promo.starts_at && new Date(promo.starts_at).getTime() > nowMs ? 'SCHEDULED' : 'ACTIVE';

  if (promo.ends_at && new Date(promo.ends_at).getTime() <= nowMs) {
    throw new Error('Cannot publish a promotion whose end date has already passed.');
  }

  assertValidPromotionTransition(promo.status, targetStatus);
  promo.status = targetStatus;
  promo.published_at = promo.published_at || nowIso;
  promo.updated_at = nowIso;

  const versionId = genPromoUuid();
  const existingVerCount = store.promotion_versions.filter(
    (v) => v.promotion_id === promo.id
  ).length;
  const nextVersion = existingVerCount === 0 ? promo.current_version_number : promo.current_version_number + 1;
  promo.current_version_number = nextVersion;

  store.promotion_versions.unshift({
    id: versionId,
    promotion_id: promo.id,
    business_id: promo.business_id,
    version_number: nextVersion,
    snapshot: buildSnapshot(promo, versionId, nextVersion),
    created_by: params.actorId,
    created_at: nowIso,
  });

  writeLocalPromotionStore(store);

  const db = readLocalDb();
  const actorName = db.profiles.find((p) => p.id === params.actorId)?.full_name || 'Owner';
  logBusinessActivity({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName,
    action: 'promotion_published',
    targetType: 'promotion',
    targetId: promo.id,
    description: `Published promotion "${promo.title}" as ${targetStatus}.`,
  });

  return promo;
}

export async function transitionPromotionStatus(params: {
  actorId: string;
  businessId: string;
  promotionId: string;
  nextStatus: 'PAUSED' | 'ACTIVE' | 'ARCHIVED';
}): Promise<PromotionalCampaign> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('transition_promotional_campaign_status', {
      p_promotion_id: params.promotionId,
      p_next_status: params.nextStatus,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as PromotionalCampaign;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (
    !access.isOwner &&
    !access.permissions.includes('promotions.pause') &&
    !access.permissions.includes('manage_promotions')
  ) {
    throw new Error('You do not have permission to change promotion status.');
  }

  const store = readLocalPromotionStore();
  const promo = store.promotions.find(
    (p) => p.id === params.promotionId && p.business_id === params.businessId
  );
  if (!promo) throw new Error('Promotion not found.');

  const effective = resolveEffectivePromotionStatus(promo);
  assertValidPromotionTransition(effective, params.nextStatus);

  const nowIso = new Date().toISOString();
  promo.status = params.nextStatus;
  if (params.nextStatus === 'ARCHIVED') {
    promo.archived_at = nowIso;
  }
  promo.updated_at = nowIso;
  writeLocalPromotionStore(store);

  const db = readLocalDb();
  const actorName = db.profiles.find((p) => p.id === params.actorId)?.full_name || 'Owner';
  logBusinessActivity({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName,
    action: `promotion_${params.nextStatus.toLowerCase()}`,
    targetType: 'promotion',
    targetId: promo.id,
    description: `Changed promotion "${promo.title}" status to ${params.nextStatus}.`,
  });

  return promo;
}

export async function fetchBusinessPromotionMetrics(params: {
  actorId: string;
  businessId: string;
  branchId?: string;
}): Promise<BusinessPromotionMetrics> {
  if (getPromotionDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_business_promotion_metrics', {
      p_business_id: params.businessId,
      p_branch_id: params.branchId && params.branchId !== 'all' ? params.branchId : null,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as BusinessPromotionMetrics;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (
    !access.isOwner &&
    !access.permissions.includes('promotions.view') &&
    !access.permissions.includes('coupons.view') &&
    !access.permissions.includes('manage_promotions')
  ) {
    throw new Error('You do not have permission to view promotion metrics.');
  }

  const store = readLocalPromotionStore();
  const nowMs = Date.now();
  const promos = store.promotions.filter((p) => p.business_id === params.businessId);
  const statuses = promos.map((p) => resolveEffectivePromotionStatus(p, nowMs));

  const coupons = store.coupons.filter((c) => c.business_id === params.businessId);
  const txs = store.redemptions.filter(
    (t) =>
      t.business_id === params.businessId &&
      (!params.branchId || params.branchId === 'all' || t.branch_id === params.branchId)
  );
  const redeemedTxs = txs.filter((t) => t.transaction_type === 'COUPON_REDEEMED');
  const reversedTxs = txs.filter((t) => t.transaction_type === 'COUPON_REVERSED');
  const reversedOriginalIds = new Set(
    reversedTxs.map((r) => r.original_transaction_id).filter(Boolean)
  );
  const netDiscounts = redeemedTxs
    .filter((t) => !reversedOriginalIds.has(t.id))
    .reduce((sum, t) => sum + (t.discount_amount || 0), 0);

  let remainingInventory: number | null = 0;
  for (const p of promos) {
    const eff = resolveEffectivePromotionStatus(p, nowMs);
    if (eff !== 'ACTIVE' && eff !== 'SCHEDULED') continue;
    if (p.usage_limits.total_quantity === null) {
      remainingInventory = null;
      break;
    }
    remainingInventory += Math.max(0, p.usage_limits.total_quantity - p.claimed_count);
  }

  const refs = store.referrals.filter((r) => r.business_id === params.businessId);

  return {
    active_promotions: statuses.filter((s) => s === 'ACTIVE').length,
    scheduled_promotions: statuses.filter((s) => s === 'SCHEDULED').length,
    expired_promotions: statuses.filter((s) => s === 'EXPIRED').length,
    paused_promotions: statuses.filter((s) => s === 'PAUSED').length,
    total_coupons_claimed: coupons.length,
    total_coupons_redeemed: redeemedTxs.length,
    total_coupons_reversed: reversedTxs.length,
    remaining_inventory: remainingInventory,
    total_discounts_recorded: roundCurrency(netDiscounts),
    successful_referrals: refs.filter((r) => r.status === 'QUALIFIED' || r.status === 'REWARDED').length,
    pending_referrals: refs.filter((r) => r.status === 'PENDING').length,
    referral_rewards_issued: refs.filter((r) => r.status === 'REWARDED').length,
  };
}
