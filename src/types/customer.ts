import type {
  LoyaltyCardDesign,
  RewardConfiguration,
  StampConfiguration,
} from '@/src/types/loyalty';

export type CustomerPermissionKey =
  | 'customer.dashboard.view'
  | 'customer.profile.view'
  | 'customer.profile.edit'
  | 'customer.wallet.view'
  | 'customer.wallet.enroll'
  | 'customer.campaigns.view'
  | 'customer.notifications.view'
  | 'customer.notifications.manage';

export type CustomerWalletStatus = 'active' | 'expired' | 'unavailable' | 'archived';

export type CustomerEnrollmentStatus = 'enrolled' | 'archived';

export type CustomerNotificationType =
  | 'card_added'
  | 'campaign_updated'
  | 'campaign_paused'
  | 'campaign_expired'
  | 'campaign_archived'
  | 'profile_updated'
  | 'account_deletion_requested'
  | 'stamp_added'
  | 'stamp_reversed'
  | 'card_completed'
  | 'reward_unlocked'
  | 'reward_redeemed'
  | 'reward_reversed'
  | 'reward_expired'
  | 'coupon_claimed'
  | 'coupon_redeemed'
  | 'coupon_expiring'
  | 'coupon_expired'
  | 'coupon_reversed'
  | 'referral_recorded'
  | 'referral_qualified'
  | 'referral_rewarded'
  | 'referral_expired';

export interface CustomerProfile {
  id: string;
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  municipality_id: string | null;
  municipality_name: string;
  province_name: string;
  barangay: string | null;
  phone: string | null;
  onboarding_completed: boolean;
  terms_accepted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerNotificationSettings {
  card_updates: boolean;
  campaign_status: boolean;
  account_security: boolean;
}

export interface CustomerPreferences {
  id: string;
  customer_id: string;
  notification_preferences: CustomerNotificationSettings;
  preferred_municipality_id: string | null;
  preferred_municipality_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerWalletCard {
  id: string;
  customer_id: string;
  campaign_id: string;
  business_id: string;
  campaign_version_id: string | null;
  campaign_version_number: number | null;
  enrollment_status: CustomerEnrollmentStatus;
  cycle_number?: number;
  previous_wallet_card_id?: string | null;
  enrolled_at: string;
  created_at: string;
  updated_at: string;
}

export interface PublicBranchSummary {
  id: string;
  business_id: string;
  branch_name: string;
  municipality: string;
  province: string;
  address: string;
  phone: string | null;
  is_active: boolean;
}

export interface PublicBusinessSummary {
  id: string;
  business_name: string;
  business_slug: string;
  category: string;
  municipality: string;
  province: string;
  country: string;
  logo_url: string | null;
  description: string | null;
  branches: PublicBranchSummary[];
}

export interface PublicCampaignSummary {
  id: string;
  business_id: string;
  business_name: string;
  business_logo_url: string | null;
  business_category: string;
  business_municipality: string;
  business_province: string;
  name: string;
  description: string;
  program_type: 'digital_stamp_card';
  status: 'draft' | 'published' | 'paused' | 'archived' | 'expired';
  effective_status: 'draft' | 'published' | 'paused' | 'archived' | 'expired';
  design_config: LoyaltyCardDesign;
  stamp_config: StampConfiguration;
  reward_config: RewardConfiguration;
  required_stamps: number;
  no_expiration: boolean;
  starts_at: string | null;
  ends_at: string | null;
  published_at: string | null;
  updated_at: string;
  latest_version_id: string | null;
  latest_version_number: number | null;
  eligible_branches: PublicBranchSummary[];
  is_eligible_for_enrollment: boolean;
  ineligibility_reason: string | null;
}

export interface CustomerWalletCardView {
  wallet_card: CustomerWalletCard;
  status: CustomerWalletStatus;
  status_reason: string | null;
  collected_stamps: number; // Always derived from verified stamp records (0 in Phase 5)
  required_stamps: number;
  progress_percentage: number;
  business_name: string;
  business_logo_url: string | null;
  business_municipality: string;
  business_category: string;
  campaign_name: string;
  campaign_description: string;
  design_config: LoyaltyCardDesign;
  stamp_config: StampConfiguration;
  reward_config: RewardConfiguration;
  no_expiration: boolean;
  starts_at: string | null;
  ends_at: string | null;
  eligible_branches: PublicBranchSummary[];
  is_version_snapshot: boolean;
  version_number: number | null;
  is_completed?: boolean;
}

export interface CustomerEnrollmentResult {
  wallet_card: CustomerWalletCard;
  already_enrolled: boolean;
}

export interface CustomerNotification {
  id: string;
  customer_id: string;
  notification_type: CustomerNotificationType;
  title: string;
  message: string;
  related_entity_id: string | null;
  read_at: string | null;
  created_at: string;
}

export interface CustomerDeletionRequest {
  id: string;
  user_id: string;
  reason: string;
  status: 'requested' | 'under_review' | 'cancelled';
  requested_at: string;
}
