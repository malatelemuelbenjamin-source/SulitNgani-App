export type AppRole = 'super_admin' | 'business_owner' | 'staff' | 'customer';
export type PublicRegistrationRole = 'customer' | 'business_owner';
export type BusinessStatus = 'pending' | 'active' | 'suspended';
export type MembershipRole = 'owner' | 'staff';
export type ThemePreference = 'light' | 'dark' | 'system';
export type LanguagePreference = 'en' | 'fil';
export type CardTheme = 'emerald' | 'forest' | 'gold' | 'slate';
export type SubscriptionPlanId = 'starter' | 'growth' | 'pro';
export type PromotionType = 'discount_percent' | 'free_item' | 'bonus_stamp';
export type RewardVoucherStatus = 'unlocked' | 'redeemed' | 'expired';

export interface Profile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  email?: string;
  referral_code?: string;
  account_status?: 'active' | 'suspended';
  created_at: string;
  updated_at: string;
}

export interface UserRoleRecord {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

export interface Business {
  id: string;
  owner_id: string;
  business_name: string;
  business_slug: string;
  category: string;
  municipality: string;
  province: string;
  country: string;
  logo_url: string | null;
  description: string | null;
  status: BusinessStatus;
  subscription_plan: SubscriptionPlanId;
  created_at: string;
  updated_at: string;
}

export interface BusinessBranch {
  id: string;
  business_id: string;
  branch_name: string;
  municipality: string;
  address: string;
  phone: string | null;
  is_active: boolean;
  created_at: string;
}

export interface BusinessMember {
  id: string;
  business_id: string;
  user_id: string;
  membership_role: MembershipRole;
  created_at: string;
}

export interface LoyaltyCardProgram {
  id: string;
  business_id: string;
  branch_id: string | null;
  title: string;
  description: string;
  target_stamps: number;
  reward_title: string;
  reward_description: string;
  card_theme: CardTheme;
  join_code: string;
  expiry_days: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CustomerCardEnrollment {
  id: string;
  customer_id: string;
  business_id: string;
  program_id: string;
  current_stamps: number;
  total_stamps_earned: number;
  rewards_earned: number;
  joined_at: string;
  last_stamped_at: string | null;
}

export interface StampTransaction {
  id: string;
  enrollment_id: string;
  customer_id: string;
  business_id: string;
  program_id: string;
  actor_id: string;
  type: 'stamp_added' | 'bonus_stamp' | 'reward_unlocked' | 'reward_redeemed';
  stamp_delta: number;
  note: string | null;
  created_at: string;
}

export interface RewardVoucher {
  id: string;
  enrollment_id: string;
  customer_id: string;
  business_id: string;
  program_id: string;
  reward_title: string;
  redemption_code: string;
  status: RewardVoucherStatus;
  unlocked_at: string;
  redeemed_at: string | null;
  redeemed_by: string | null;
}

export interface Promotion {
  id: string;
  business_id: string;
  title: string;
  description: string;
  promo_type: PromotionType;
  coupon_code: string;
  discount_label: string;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ReferralRecord {
  id: string;
  referrer_id: string;
  referred_user_id: string;
  referred_name: string;
  referral_code: string;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  read: boolean;
  created_at: string;
}

export interface UserPreferences {
  user_id: string;
  theme: ThemePreference;
  language: LanguagePreference;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string;
  actor_name?: string;
  business_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  previous_status?: string | null;
  new_status?: string | null;
  reason?: string | null;
  details?: string | null;
  created_at: string;
}

// =============================================================================
// Phase 2: Super Admin & Central Platform Management Types
// =============================================================================
export type VerificationStatus =
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'correction_requested';

export type SubscriptionRecordStatus =
  | 'trial'
  | 'active'
  | 'expired'
  | 'cancelled'
  | 'suspended';

export type BillingCycle = 'monthly' | 'annual';

export type NotificationCategory =
  | 'platform_announcement'
  | 'business_approval'
  | 'business_rejection'
  | 'correction_request'
  | 'subscription_update'
  | 'account_status_update';

export type NotificationRecipientGroup =
  | 'all_users'
  | 'business_owners'
  | 'customers'
  | 'selected_business';

export interface BusinessVerificationRecord {
  id: string;
  business_id: string;
  status: VerificationStatus;
  reviewer_id: string | null;
  reviewer_name: string | null;
  note: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface BusinessStatusHistoryEntry {
  id: string;
  business_id: string;
  actor_id: string;
  actor_name: string;
  previous_status: string;
  new_status: string;
  reason: string | null;
  created_at: string;
}

export interface ProvinceRecord {
  id: string;
  name: string;
  country: string;
  is_active: boolean;
  created_at: string;
}

export interface MunicipalityRecord {
  id: string;
  province_id: string;
  province_name: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface ConfigurablePlan {
  id: string;
  code: string;
  name: string;
  description: string;
  price_monthly: number;
  price_annual: number;
  max_branches: number;
  max_campaigns: number;
  max_staff: number;
  analytics_tier: string;
  is_active: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface BusinessSubscriptionRecord {
  id: string;
  business_id: string;
  plan_id: string;
  plan_name: string;
  billing_cycle: BillingCycle;
  status: SubscriptionRecordStatus;
  start_date: string;
  end_date: string | null;
  admin_notes: string | null;
  payment_verified: boolean;
  updated_at: string;
  updated_by: string;
}

export interface PlatformNotificationBroadcast {
  id: string;
  category: NotificationCategory;
  recipient_group: NotificationRecipientGroup;
  target_business_id: string | null;
  recipient_count: number;
  title: string;
  message: string;
  sender_id: string;
  sender_name: string;
  created_at: string;
}

export interface PlatformSettings {
  platform_name: string;
  tagline: string;
  description: string;
  support_email: string;
  default_country: string;
  default_province: string;
  primary_color: string;
  accent_color: string;
  enable_customer_registration: boolean;
  enable_business_registration: boolean;
  require_business_approval: boolean;
  maintenance_mode: boolean;
  maintenance_announcement: string;
  timezone: string;
  currency: string;
  default_language: LanguagePreference;
  default_plan_code: string;
  trial_duration_days: number;
  subscriptions_enabled: boolean;
  updated_at: string;
}

// =============================================================================
// Phase 3: Business Management, Multi-Branch & Staff System Types
// =============================================================================
export type BranchType = 'main' | 'regular' | 'satellite' | 'kiosk' | 'other';
export type BranchOperationalStatus = 'active' | 'inactive';

export type DayOfWeek =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export interface OperatingHourEntry {
  day_of_week: DayOfWeek;
  opening_time: string;
  closing_time: string;
  is_closed: boolean;
  is_24_hours: boolean;
}

export interface BranchMetadata {
  branch_id: string;
  business_id: string;
  branch_code: string;
  branch_type: BranchType;
  province: string;
  barangay: string;
  landmark: string | null;
  logo_url: string | null;
  description: string | null;
  latitude: number | null;
  longitude: number | null;
  is_main_branch: boolean;
  status: BranchOperationalStatus;
  operating_hours: OperatingHourEntry[];
  updated_at: string;
}

export type BusinessStaffRole =
  | 'business_owner'
  | 'branch_manager'
  | 'cashier'
  | 'staff'
  | 'viewer';

export type StaffAccountStatus = 'invited' | 'active' | 'inactive' | 'suspended';

export interface BusinessStaffRecord {
  id: string;
  business_id: string;
  user_id: string | null;
  full_name: string;
  email: string;
  role: BusinessStaffRole;
  status: StaffAccountStatus;
  assigned_branch_ids: string[];
  joined_at: string;
  updated_at: string;
}

export type InvitationStatus = 'pending' | 'accepted' | 'expired' | 'revoked';

export interface StaffInvitationRecord {
  id: string;
  business_id: string;
  full_name: string;
  email: string;
  invited_by: string;
  invited_by_name: string;
  role: Exclude<BusinessStaffRole, 'business_owner'>;
  branch_id: string | null;
  token_hash: string;
  expires_at: string;
  status: InvitationStatus;
  accepted_by_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export type BusinessPermissionKey =
  | 'view_business_profile'
  | 'edit_business_profile'
  | 'view_branches'
  | 'create_branches'
  | 'edit_branches'
  | 'manage_staff'
  | 'invite_staff'
  | 'assign_staff_branches'
  | 'view_activity_logs'
  | 'view_subscription'
  | 'manage_settings'
  | 'create_loyalty_cards'
  | 'edit_loyalty_cards'
  | 'issue_stamps'
  | 'redeem_rewards'
  | 'manage_promotions'
  | 'view_customer_records'
  | 'view_analytics'
  | 'loyalty.view'
  | 'loyalty.create'
  | 'loyalty.edit'
  | 'loyalty.publish'
  | 'loyalty.pause'
  | 'loyalty.archive'
  | 'loyalty.duplicate'
  | 'loyalty.assign_branches'
  | 'scanner.access'
  | 'scanner.validate'
  | 'stamps.issue'
  | 'stamps.history.view'
  | 'stamps.reverse'
  | 'stamps.audit.view'
  | 'rewards.view'
  | 'rewards.verify'
  | 'rewards.redeem'
  | 'rewards.history'
  | 'rewards.reverse'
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
  | 'referrals.history'
  | 'analytics.view'
  | 'analytics.customers'
  | 'analytics.loyalty'
  | 'analytics.promotions'
  | 'analytics.referrals'
  | 'analytics.branches'
  | 'analytics.export'
  | 'analytics.reports'
  | 'billing.view'
  | 'billing.manage'
  | 'billing.plans.manage'
  | 'billing.payments.review'
  | 'billing.payments.approve'
  | 'billing.subscriptions.manage'
  | 'billing.reports.view'
  | 'billing.audit.view';

export interface BusinessExtendedProfile {
  business_id: string;
  email: string;
  contact_number: string;
  facebook_url: string;
  website_url: string;
  barangay: string;
  street_address: string;
  landmark: string;
  default_branch_id: string | null;
  primary_color: string;
  secondary_color: string;
  timezone: string;
  currency: string;
  notify_approvals: boolean;
  notify_staff: boolean;
  notify_subscriptions: boolean;
  operating_hours: OperatingHourEntry[];
  updated_at: string;
}

export interface BusinessOnboardingDraft {
  business_id: string;
  current_step: number;
  completed: boolean;
  submitted_at: string | null;
  business_name: string;
  category: string;
  description: string;
  logo_url: string | null;
  province: string;
  municipality: string;
  barangay: string;
  street_address: string;
  landmark: string;
  email: string;
  contact_number: string;
  facebook_url: string;
  website_url: string;
  operating_hours: OperatingHourEntry[];
  main_branch_name: string;
  main_branch_address: string;
  main_branch_phone: string;
  main_branch_hours: OperatingHourEntry[];
  updated_at: string;
}

export interface BusinessActivityLog {
  id: string;
  business_id: string;
  actor_id: string;
  actor_name: string;
  branch_id: string | null;
  branch_name: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  description: string;
  created_at: string;
}


