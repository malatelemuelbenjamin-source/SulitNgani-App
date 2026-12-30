import type { RewardConfiguration, RewardType } from '@/src/types/loyalty';

export type RewardPermissionKey =
  | 'rewards.view'
  | 'rewards.verify'
  | 'rewards.redeem'
  | 'rewards.history'
  | 'rewards.reverse';

export type RewardStatus =
  | 'LOCKED'
  | 'AVAILABLE'
  | 'CLAIM_IN_PROGRESS'
  | 'REDEEMED'
  | 'EXPIRED'
  | 'CANCELLED';

export type RewardTransactionType = 'REWARD_REDEEMED' | 'REWARD_REVERSED';

export type RewardRedemptionStatus = 'COMPLETED' | 'REVERSED';

export interface RewardSnapshot {
  reward_name: string;
  reward_description: string;
  reward_type: RewardType;
  required_stamps: number;
  terms_and_conditions: string;
  validity_days: number;
  minimum_purchase_php: number;
  eligible_items: string;
  excluded_items: string;
  discount_amount_php: number | null;
  discount_percentage: number | null;
  max_discount_amount_php: number | null;
  product_or_service_details: string;
  campaign_name: string;
  campaign_version_id: string | null;
  campaign_version_number: number | null;
  eligible_branch_ids: string[];
  allow_repeat_cycles: boolean;
}

export interface LoyaltyReward {
  id: string;
  business_id: string;
  customer_id: string;
  wallet_card_id: string; // enrollment_id
  campaign_id: string;
  campaign_version_id: string | null;
  cycle_number: number;
  status: RewardStatus;
  required_stamps: number;
  reward_type: RewardType;
  reward_snapshot: RewardSnapshot;
  unlocked_at: string | null;
  expires_at: string | null;
  redeemed_at: string | null;
  redeemed_branch_id: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoyaltyRewardView extends LoyaltyReward {
  business_name: string;
  business_logo_url: string | null;
  business_municipality: string;
  campaign_name: string;
  collected_stamps: number;
  progress_percentage: number;
  eligible_branches: Array<{
    id: string;
    branch_name: string;
    municipality: string;
    address: string;
  }>;
  redeemed_branch_name: string | null;
  can_start_next_cycle: boolean;
  active_cycle_wallet_card_id: string | null;
  is_eligible_for_claim: boolean;
  ineligibility_reason: string | null;
  latest_redemption_ref: string | null;
}

export interface LoyaltyRewardClaimSession {
  id: string;
  token_hash: string;
  manual_code_hash: string;
  reward_id: string;
  wallet_card_id: string;
  customer_id: string;
  business_id: string;
  campaign_id: string;
  expires_at: string;
  consumed_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface GeneratedRewardClaimSessionResult {
  session_id: string;
  claim_token: string; // prefix: snr_
  manual_code: string; // 8-char XXXX-XXXX
  reward_id: string;
  wallet_card_id: string;
  business_id: string;
  business_name: string;
  business_logo_url: string | null;
  reward_name: string;
  campaign_name: string;
  expires_at: string;
  validity_seconds: number;
  reward_status: RewardStatus;
}

export interface ValidatedRewardClaimView {
  session_id: string;
  reward_id: string;
  wallet_card_id: string;
  customer_id: string;
  customer_display_name: string;
  customer_avatar_url: string | null;
  business_id: string;
  business_name: string;
  business_logo_url: string | null;
  branch_id: string;
  branch_name: string;
  campaign_id: string;
  campaign_name: string;
  reward_name: string;
  reward_description: string;
  reward_type: RewardType;
  terms_and_conditions: string;
  reward_status: RewardStatus;
  reward_expires_at: string | null;
  session_expires_at: string;
  collected_stamps: number;
  required_stamps: number;
}

export interface LoyaltyRewardRedemption {
  id: string;
  transaction_reference: string;
  business_id: string;
  business_name: string;
  branch_id: string;
  branch_name: string;
  customer_id: string;
  customer_display_name: string;
  enrollment_id: string;
  reward_id: string;
  campaign_id: string;
  campaign_name: string;
  campaign_version_id: string | null;
  operator_id: string;
  operator_name: string;
  claim_session_id: string | null;
  receipt_reference: string | null;
  reward_snapshot: RewardSnapshot;
  redemption_status: RewardRedemptionStatus;
  transaction_type: RewardTransactionType;
  original_redemption_id: string | null;
  transaction_note: string | null;
  reversal_reason: string | null;
  idempotency_key: string;
  created_at: string;
}

export interface RedeemRewardResult {
  redemption: LoyaltyRewardRedemption;
  reward: LoyaltyReward;
  idempotent_replay: boolean;
}

export interface ReverseRedemptionResult {
  reversal: LoyaltyRewardRedemption;
  original_redemption_id: string;
  reward: LoyaltyReward;
}

export interface RewardRedemptionFilters {
  search?: string;
  branchId?: string;
  campaignId?: string;
  rewardType?: 'all' | RewardType;
  status?: 'all' | RewardRedemptionStatus;
  transactionType?: 'all' | RewardTransactionType;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export interface BusinessRedemptionMetrics {
  available_rewards: number;
  total_redeemed: number;
  redemptions_today: number;
  redemptions_this_month: number;
  reversed_redemptions: number;
  branch_totals: Array<{
    branch_id: string;
    branch_name: string;
    redeemed_count: number;
    reversed_count: number;
  }>;
}

export interface RewardRateLimitEntry {
  key: string;
  timestamps: number[];
}

export interface RewardLocalStore {
  rewards: LoyaltyReward[];
  claim_sessions: LoyaltyRewardClaimSession[];
  redemptions: LoyaltyRewardRedemption[];
  rate_limits: RewardRateLimitEntry[];
}

export function buildRewardSnapshotFromConfig(params: {
  rewardConfig: RewardConfiguration;
  requiredStamps: number;
  campaignName: string;
  campaignVersionId: string | null;
  campaignVersionNumber: number | null;
  eligibleBranchIds: string[];
}): RewardSnapshot {
  const r = params.rewardConfig;
  const allowRepeat =
    typeof (r as RewardConfiguration & { allow_repeat_cycles?: boolean }).allow_repeat_cycles ===
    'boolean'
      ? Boolean((r as RewardConfiguration & { allow_repeat_cycles?: boolean }).allow_repeat_cycles)
      : true;

  return {
    reward_name: r.reward_name || r.product_or_service_details || 'Loyalty Reward',
    reward_description: r.reward_description || '',
    reward_type: r.reward_type,
    required_stamps: params.requiredStamps,
    terms_and_conditions: r.terms_and_conditions || '',
    validity_days: Math.max(0, Number(r.validity_days || 0)),
    minimum_purchase_php: Math.max(0, Number(r.minimum_purchase_php || 0)),
    eligible_items: r.eligible_items || '',
    excluded_items: r.excluded_items || '',
    discount_amount_php: r.discount_amount_php ?? null,
    discount_percentage: r.discount_percentage ?? null,
    max_discount_amount_php: r.max_discount_amount_php ?? null,
    product_or_service_details: r.product_or_service_details || '',
    campaign_name: params.campaignName,
    campaign_version_id: params.campaignVersionId,
    campaign_version_number: params.campaignVersionNumber,
    eligible_branch_ids: [...params.eligibleBranchIds],
    allow_repeat_cycles: allowRepeat,
  };
}
