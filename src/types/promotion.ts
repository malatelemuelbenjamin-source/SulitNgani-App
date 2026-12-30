export type PromotionCampaignType =
  | 'percentage_discount'
  | 'fixed_discount'
  | 'free_item'
  | 'buy_one_take_one'
  | 'minimum_purchase'
  | 'special_member'
  | 'limited_time'
  | 'referral_promotion';

export type PromotionStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'ACTIVE'
  | 'PAUSED'
  | 'EXPIRED'
  | 'SOLD_OUT'
  | 'ARCHIVED';

export type CouponStatus =
  | 'AVAILABLE'
  | 'CLAIMED'
  | 'REDEEMED'
  | 'EXPIRED'
  | 'CANCELLED';

export type CouponLedgerTransactionType = 'COUPON_REDEEMED' | 'COUPON_REVERSED';

export type PromotionCustomerEligibility =
  | 'all_customers'
  | 'existing_customers'
  | 'new_customers'
  | 'loyalty_card_holders'
  | 'referral_participants';

export type PromotionStackingMode = 'exclusive' | 'compatible';

export type ReferralQualificationRule =
  | 'new_registration'
  | 'first_purchase'
  | 'first_stamp';

export type ReferralRewardKind =
  | 'digital_coupon'
  | 'loyalty_reward'
  | 'promotional_discount';

export type ReferralStatus =
  | 'PENDING'
  | 'QUALIFIED'
  | 'REWARDED'
  | 'EXPIRED'
  | 'REJECTED';

export type PromotionPermissionKey =
  | 'promotions.view'
  | 'promotions.create'
  | 'promotions.edit'
  | 'promotions.publish'
  | 'promotions.pause'
  | 'coupons.view'
  | 'coupons.redeem'
  | 'coupons.reverse'
  | 'coupons.history'
  | 'referrals.view'
  | 'referrals.manage'
  | 'referrals.history';

export interface DiscountConfig {
  discount_percentage: number | null;
  fixed_discount_amount: number | null;
  minimum_purchase_amount: number | null;
  maximum_discount_amount: number | null;
  free_item_description: string | null;
  applicable_products: string | null;
}

export interface UsageLimitsConfig {
  total_quantity: number | null; // null = unlimited
  per_customer_limit: number;
  per_day_limit: number | null;
  claim_limit: number | null;
  redemption_limit: number | null;
}

export interface StackingConfig {
  mode: PromotionStackingMode;
  max_coupons_per_transaction: number;
}

export interface PromotionSnapshot {
  promotion_id: string;
  version_id: string | null;
  version_number: number;
  title: string;
  description: string;
  promotion_type: PromotionCampaignType;
  discount_config: DiscountConfig;
  terms_and_conditions: string;
  image_url: string | null;
  stacking_config: StackingConfig;
  customer_eligibility: PromotionCustomerEligibility;
  eligible_branch_ids: string[];
  starts_at: string | null;
  ends_at: string | null;
  paused_coupon_policy: 'honor_claimed' | 'hold_until_resumed';
}

export interface PromotionalCampaign {
  id: string;
  business_id: string;
  created_by: string;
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
  eligible_campaign_ids: string[]; // for loyalty_card_holders
  starts_at: string | null;
  ends_at: string | null;
  start_time: string | null; // HH:mm
  end_time: string | null; // HH:mm
  status: PromotionStatus;
  paused_coupon_policy: 'honor_claimed' | 'hold_until_resumed';
  current_version_number: number;
  claimed_count: number;
  redeemed_count: number;
  published_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PromotionalCampaignVersion {
  id: string;
  promotion_id: string;
  business_id: string;
  version_number: number;
  snapshot: PromotionSnapshot;
  created_by: string;
  created_at: string;
}

export interface CustomerCoupon {
  id: string;
  coupon_code: string;
  promotion_id: string;
  promotion_version_id: string | null;
  business_id: string;
  customer_id: string;
  status: CouponStatus;
  promotion_snapshot: PromotionSnapshot;
  source: 'claim' | 'referral' | 'business_issue';
  claimed_at: string;
  expires_at: string | null;
  redeemed_at: string | null;
  redeemed_branch_id: string | null;
  latest_redemption_ref: string | null;
  cancelled_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface CouponClaimSession {
  id: string;
  token_hash: string;
  manual_code_hash: string;
  coupon_id: string;
  promotion_id: string;
  customer_id: string;
  business_id: string;
  expires_at: string;
  consumed_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface CouponRedemptionTransaction {
  id: string;
  business_id: string;
  branch_id: string;
  branch_name: string;
  customer_id: string;
  customer_display_name: string;
  coupon_id: string;
  coupon_code: string;
  promotion_id: string;
  promotion_snapshot: PromotionSnapshot;
  purchase_amount: number | null;
  discount_amount: number;
  final_amount: number | null;
  operator_id: string;
  operator_name: string;
  claim_session_id: string | null;
  transaction_reference: string;
  receipt_reference: string | null;
  transaction_type: CouponLedgerTransactionType;
  original_transaction_id: string | null;
  reversal_reason: string | null;
  transaction_note: string | null;
  idempotency_key: string;
  created_at: string;
}

export interface ReferralCampaign {
  id: string;
  business_id: string;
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
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface CustomerReferralCode {
  id: string;
  customer_id: string;
  code: string; // SULIT-XXXXXX
  created_at: string;
}

export interface ReferralTransaction {
  id: string;
  business_id: string | null;
  campaign_id: string | null;
  referrer_customer_id: string;
  referrer_display_name: string;
  referred_customer_id: string;
  referred_display_name: string;
  referral_code: string;
  status: ReferralStatus;
  qualification_rule: ReferralQualificationRule;
  qualified_by_reference: string | null;
  qualified_at: string | null;
  reward_kind: ReferralRewardKind | null;
  reward_label: string | null;
  reward_coupon_id: string | null;
  reward_id: string | null;
  rewarded_at: string | null;
  rejection_reason: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PromoRateLimitEntry {
  key: string;
  timestamps: number[];
}

export interface PromotionLocalStore {
  promotions: PromotionalCampaign[];
  promotion_versions: PromotionalCampaignVersion[];
  coupons: CustomerCoupon[];
  claim_sessions: CouponClaimSession[];
  redemptions: CouponRedemptionTransaction[];
  referral_campaigns: ReferralCampaign[];
  referral_codes: CustomerReferralCode[];
  referrals: ReferralTransaction[];
  rate_limits: PromoRateLimitEntry[];
}

export interface DiscountCalculationResult {
  eligible: boolean;
  reason: string | null;
  purchase_amount: number | null;
  discount_amount: number;
  final_amount: number | null;
  discount_label: string;
  is_free_item: boolean;
  cap_applied: boolean;
}

export interface PublicPromotionView {
  promotion: PromotionalCampaign;
  effective_status: PromotionStatus;
  business_name: string;
  business_logo_url: string | null;
  business_category: string;
  business_municipality: string;
  business_province: string;
  eligible_branches: Array<{
    id: string;
    branch_name: string;
    municipality: string;
    province: string;
    address: string;
  }>;
  remaining_quantity: number | null;
  discount_label: string;
  customer_claimed_count: number;
  is_claimable: boolean;
  claim_block_reason: string | null;
}

export interface CustomerCouponView {
  coupon: CustomerCoupon;
  effective_status: CouponStatus;
  business_name: string;
  business_logo_url: string | null;
  business_municipality: string;
  business_province: string;
  discount_label: string;
  eligible_branches: Array<{
    id: string;
    branch_name: string;
    municipality: string;
    address: string;
  }>;
  is_redeemable: boolean;
  ineligibility_reason: string | null;
}

export interface GeneratedCouponClaimSessionResult {
  session_id: string;
  qr_token: string; // snc_... (returned once, never persisted raw)
  manual_code: string; // XXXX-XXXX
  expires_at: string;
  validity_seconds: number;
  coupon_id: string;
  coupon_code: string;
  promotion_title: string;
  business_name: string;
  discount_label: string;
}

export interface ValidatedCouponClaimView {
  session_id: string;
  coupon_id: string;
  coupon_code: string;
  promotion_id: string;
  customer_id: string;
  customer_display_name: string;
  business_id: string;
  business_name: string;
  branch_id: string;
  branch_name: string;
  promotion_snapshot: PromotionSnapshot;
  discount_label: string;
  expires_at: string;
  session_expires_at: string;
}

export interface RedeemCouponResult {
  transaction: CouponRedemptionTransaction;
  coupon: CustomerCoupon;
  idempotent_replay: boolean;
}

export interface BusinessPromotionMetrics {
  active_promotions: number;
  scheduled_promotions: number;
  expired_promotions: number;
  paused_promotions: number;
  total_coupons_claimed: number;
  total_coupons_redeemed: number;
  total_coupons_reversed: number;
  remaining_inventory: number | null; // null if any active promo has unlimited qty
  total_discounts_recorded: number;
  successful_referrals: number;
  pending_referrals: number;
  referral_rewards_issued: number;
}
