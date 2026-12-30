export type BillingDataMode = 'local' | 'supabase';

export type BillingPermissionKey =
  | 'billing.view'
  | 'billing.manage'
  | 'billing.plans.manage'
  | 'billing.payments.review'
  | 'billing.payments.approve'
  | 'billing.subscriptions.manage'
  | 'billing.reports.view'
  | 'billing.audit.view';

export const BILLING_OWNER_PERMISSION_KEYS: BillingPermissionKey[] = [
  'billing.view',
  'billing.manage',
];

export const BILLING_ADMIN_PERMISSION_KEYS: BillingPermissionKey[] = [
  'billing.plans.manage',
  'billing.payments.review',
  'billing.payments.approve',
  'billing.subscriptions.manage',
  'billing.reports.view',
  'billing.audit.view',
];

export type SubscriptionPlanStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type SubscriptionStatus =
  | 'TRIAL'
  | 'ACTIVE'
  | 'PENDING_PAYMENT'
  | 'GRACE_PERIOD'
  | 'EXPIRED'
  | 'SUSPENDED'
  | 'CANCELLED';

export type BillingCycle = 'monthly' | 'annual';

export type PaymentMethodType = 'gcash' | 'maya' | 'bank_transfer' | 'other';

export type PaymentStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED';

export type BillingAuditEventType =
  | 'PLAN_CREATED'
  | 'PLAN_UPDATED'
  | 'PLAN_PUBLISHED'
  | 'PLAN_ARCHIVED'
  | 'TRIAL_ACTIVATED'
  | 'TRIAL_EXTENDED'
  | 'PAYMENT_SUBMITTED'
  | 'PAYMENT_UNDER_REVIEW'
  | 'PAYMENT_APPROVED'
  | 'PAYMENT_REJECTED'
  | 'PAYMENT_CANCELLED'
  | 'SUBSCRIPTION_ACTIVATED'
  | 'SUBSCRIPTION_RENEWED'
  | 'PLAN_CHANGED'
  | 'DOWNGRADE_SCHEDULED'
  | 'DOWNGRADE_APPLIED'
  | 'SUBSCRIPTION_GRACE_PERIOD'
  | 'SUBSCRIPTION_EXPIRED'
  | 'SUBSCRIPTION_SUSPENDED'
  | 'SUBSCRIPTION_REACTIVATED'
  | 'SUBSCRIPTION_CANCELLED'
  | 'ROLLOUT_POLICY_UPDATED'
  | 'COMPENSATING_ADJUSTMENT';

export type BillingRolloutMode = 'grandfathered_advisory' | 'enforce_all';

/** Explicit valid state transitions for subscription lifecycle. */
export const VALID_SUBSCRIPTION_TRANSITIONS: Record<SubscriptionStatus, SubscriptionStatus[]> = {
  TRIAL: ['ACTIVE', 'PENDING_PAYMENT', 'GRACE_PERIOD', 'EXPIRED', 'SUSPENDED', 'CANCELLED'],
  ACTIVE: ['ACTIVE', 'PENDING_PAYMENT', 'GRACE_PERIOD', 'EXPIRED', 'SUSPENDED', 'CANCELLED'],
  PENDING_PAYMENT: ['ACTIVE', 'TRIAL', 'GRACE_PERIOD', 'EXPIRED', 'SUSPENDED', 'CANCELLED'],
  GRACE_PERIOD: ['ACTIVE', 'PENDING_PAYMENT', 'EXPIRED', 'SUSPENDED', 'CANCELLED'],
  EXPIRED: ['ACTIVE', 'PENDING_PAYMENT', 'SUSPENDED', 'CANCELLED'],
  SUSPENDED: ['ACTIVE', 'TRIAL', 'EXPIRED', 'CANCELLED'],
  CANCELLED: ['ACTIVE', 'PENDING_PAYMENT'],
};

/** Explicit valid state transitions for manual payment verification. */
export const VALID_PAYMENT_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  PENDING: ['UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED'],
  UNDER_REVIEW: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: [],
  REJECTED: [],
  CANCELLED: [],
};

export interface SubscriptionPlanFeatures {
  loyalty_cards: boolean;
  digital_stamps: boolean;
  reward_redemption: boolean;
  coupons: boolean;
  promotions: boolean;
  referrals: boolean;
  analytics_access: boolean;
  advanced_reports: boolean;
  report_export: boolean;
  custom_branding: boolean;
}

export interface SubscriptionPlanLimits {
  max_branches: number;
  max_staff: number;
  max_loyalty_campaigns: number;
  max_promotions: number;
  max_referral_campaigns: number;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  tagline: string;
  status: SubscriptionPlanStatus;
  is_trial_plan: boolean;
  is_custom_pricing: boolean;
  is_featured: boolean;
  sort_order: number;
  currency: 'PHP';
  price_monthly_php: number;
  price_annual_php: number;
  trial_duration_days: number;
  grace_period_days: number;
  limits: SubscriptionPlanLimits;
  features: SubscriptionPlanFeatures;
  current_version: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

/** Immutable pricing & entitlement snapshot created when a plan is published. */
export interface SubscriptionPlanVersion {
  id: string;
  plan_id: string;
  version_number: number;
  plan_code: string;
  plan_name: string;
  currency: 'PHP';
  is_custom_pricing: boolean;
  is_trial_plan: boolean;
  price_monthly_php: number;
  price_annual_php: number;
  trial_duration_days: number;
  grace_period_days: number;
  limits: SubscriptionPlanLimits;
  features: SubscriptionPlanFeatures;
  published_by: string;
  published_at: string;
}

export interface SubscriptionEntitlements {
  business_id: string;
  plan_id: string;
  plan_code: string;
  plan_name: string;
  plan_version: number;
  status: SubscriptionStatus;
  limits: SubscriptionPlanLimits;
  features: SubscriptionPlanFeatures;
  updated_at: string;
}

export interface ScheduledPlanChange {
  target_plan_id: string;
  target_plan_code: string;
  target_plan_name: string;
  target_plan_version: number;
  target_billing_cycle: BillingCycle;
  target_price_php: number;
  effective_at: string;
  requested_by: string;
  requested_at: string;
}

export interface BusinessSubscription {
  id: string;
  business_id: string;
  plan_id: string;
  plan_code: string;
  plan_name: string;
  plan_version: number;
  /** Agreed price snapshot locked at activation/renewal — never silently altered by plan edits. */
  agreed_price_php: number;
  currency: 'PHP';
  billing_cycle: BillingCycle;
  status: SubscriptionStatus;
  is_trial: boolean;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  trial_extension_count: number;
  current_period_start: string;
  current_period_end: string;
  grace_period_ends_at: string | null;
  grace_period_days: number;
  limits_snapshot: SubscriptionPlanLimits;
  features_snapshot: SubscriptionPlanFeatures;
  scheduled_change: ScheduledPlanChange | null;
  cancelled_at: string | null;
  suspended_at: string | null;
  status_reason: string | null;
  last_payment_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentProofMetadata {
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  /** Stored only inside private local-mode engine; never exposed publicly. */
  private_data_url?: string;
  uploaded_at: string;
}

export interface SubscriptionPaymentSubmission {
  id: string;
  reference_code: string; // e.g. SBP-20261230-XXXX
  business_id: string;
  business_name_snapshot: string;
  subscription_id: string | null;
  plan_id: string;
  plan_code: string;
  plan_name: string;
  plan_version: number;
  billing_cycle: BillingCycle;
  intent: 'activation' | 'renewal' | 'upgrade';
  period_start_preview: string;
  period_end_preview: string;
  currency: 'PHP';
  expected_amount_php: number;
  submitted_amount_php: number;
  payment_method: PaymentMethodType;
  payment_method_label: string;
  payment_reference_number: string;
  payment_date: string; // YYYY-MM-DD
  proof: PaymentProofMetadata | null;
  customer_note: string | null;
  status: PaymentStatus;
  submitted_by: string;
  submitted_by_name: string;
  submitted_at: string;
  reviewed_by: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  rejection_reason: string | null;
  approval_idempotency_key: string | null;
  updated_at: string;
}

/** Immutable billing history period record (NOT an official tax invoice). */
export interface SubscriptionBillingPeriod {
  id: string;
  billing_reference: string; // e.g. SBN-20261230-XXXX
  business_id: string;
  business_name_snapshot: string;
  subscription_id: string;
  payment_submission_id: string;
  plan_id: string;
  plan_code: string;
  plan_name: string;
  plan_version: number;
  billing_cycle: BillingCycle;
  intent: 'activation' | 'renewal' | 'upgrade';
  currency: 'PHP';
  amount_php: number;
  payment_method: PaymentMethodType;
  payment_method_label: string;
  payment_reference_number: string;
  payment_status: 'APPROVED';
  period_start: string;
  period_end: string;
  approved_at: string;
  reviewed_by: string;
  reviewed_by_name: string;
  is_local_data: boolean;
  /** Explicitly documents this is a payment confirmation record, not an official BIR tax invoice. */
  document_disclaimer: string;
  created_at: string;
}

/** Immutable append-only billing audit event ledger. */
export interface SubscriptionAuditEvent {
  id: string;
  actor_id: string;
  actor_name: string;
  actor_role: 'business_owner' | 'super_admin' | 'system';
  business_id: string | null;
  subscription_id: string | null;
  payment_submission_id: string | null;
  event_type: BillingAuditEventType;
  previous_state: string | null;
  new_state: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface CustomPaymentMethodOption {
  id: string;
  type: PaymentMethodType;
  label: string;
  account_name: string;
  account_number: string;
  instructions: string;
  enabled: boolean;
}

export interface BillingRolloutSettings {
  rollout_mode: BillingRolloutMode;
  default_trial_days: number;
  default_grace_period_days: number;
  expiry_warning_days: number;
  payment_methods: CustomPaymentMethodOption[];
  updated_by: string | null;
  updated_at: string;
}

export interface BillingNotificationDedupEntry {
  key: string;
  user_id: string;
  business_id: string;
  event_type: string;
  created_at: string;
}

export interface BillingLocalStore {
  plans: SubscriptionPlan[];
  plan_versions: SubscriptionPlanVersion[];
  subscriptions: BusinessSubscription[];
  entitlements: SubscriptionEntitlements[];
  payment_submissions: SubscriptionPaymentSubmission[];
  billing_periods: SubscriptionBillingPeriod[];
  audit_events: SubscriptionAuditEvent[];
  trial_claims: Array<{ business_id: string; claimed_at: string; plan_code: string }>;
  notification_dedup: BillingNotificationDedupEntry[];
  settings: BillingRolloutSettings;
  plans_seeded_at: string | null;
}

export type EntitlementResourceKey =
  | 'branches'
  | 'staff'
  | 'loyalty_campaigns'
  | 'promotions'
  | 'referral_campaigns';

export type EntitlementFeatureKey = keyof SubscriptionPlanFeatures;

export interface ResourceUsageItem {
  key: EntitlementResourceKey;
  label: string;
  used: number;
  limit: number;
  remaining: number;
  percent: number;
  atLimit: boolean;
  overLimit: boolean;
}

export interface ResourceUsageSnapshot {
  business_id: string;
  plan_name: string;
  plan_code: string;
  status: SubscriptionStatus | 'NONE';
  rollout_mode: BillingRolloutMode;
  items: Record<EntitlementResourceKey, ResourceUsageItem>;
  ordered: ResourceUsageItem[];
  features: SubscriptionPlanFeatures;
  checked_at: string;
}

export interface DowngradeCompatibilityReport {
  target_plan_id: string;
  target_plan_name: string;
  compatible: boolean;
  incompatible_resources: Array<{
    key: EntitlementResourceKey;
    label: string;
    current_used: number;
    target_limit: number;
    excess: number;
    guidance: string;
  }>;
  disabled_features: Array<{
    key: EntitlementFeatureKey;
    label: string;
  }>;
}

export interface EntitlementCheckResult {
  allowed: boolean;
  enforced: boolean;
  reason: string | null;
  current_used?: number;
  limit?: number;
  status: SubscriptionStatus | 'NONE';
  rollout_mode: BillingRolloutMode;
  upgrade_recommended: boolean;
}

export interface MonetizationMetrics {
  total_subscriptions: number;
  active_subscriptions: number;
  trial_businesses: number;
  grace_period_subscriptions: number;
  expired_subscriptions: number;
  suspended_subscriptions: number;
  cancelled_subscriptions: number;
  pending_payments_count: number;
  under_review_payments_count: number;
  approved_payments_count: number;
  rejected_payments_count: number;
  /** Sum of APPROVED billing periods only (centavo-exact). */
  recorded_collections_php: number;
  /** Monthly recurring subscription value from ACTIVE paid subscriptions only (annual / 12). */
  monthly_recurring_value_php: number;
  /** Pending + under-review payment submission amounts (never counted as collected). */
  pending_payment_amount_php: number;
  /** Trial businesses that later obtained at least one approved paid subscription / total trial-claimed businesses. */
  trial_conversion_rate_pct: number | null;
  /** Renewed billing periods / eligible prior paid periods. */
  renewal_rate_pct: number | null;
  plan_distribution: Array<{
    plan_id: string;
    plan_code: string;
    plan_name: string;
    count: number;
    active_count: number;
    trial_count: number;
    mrr_php: number;
  }>;
  is_local_data: boolean;
  calculated_at: string;
}

export interface ChargeCalculationResult {
  plan_id: string;
  plan_name: string;
  plan_code: string;
  plan_version: number;
  billing_cycle: BillingCycle;
  intent: 'activation' | 'renewal' | 'upgrade';
  currency: 'PHP';
  charge_amount_php: number;
  policy_note: string;
  period_start: string;
  period_end: string;
}
