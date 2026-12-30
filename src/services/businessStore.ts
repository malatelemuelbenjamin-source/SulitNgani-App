import type {
  BranchMetadata,
  BranchOperationalStatus,
  BranchType,
  BusinessActivityLog,
  BusinessExtendedProfile,
  BusinessOnboardingDraft,
  BusinessPermissionKey,
  BusinessStaffRecord,
  BusinessStaffRole,
  ConfigurablePlan,
  DayOfWeek,
  OperatingHourEntry,
  StaffAccountStatus,
  StaffInvitationRecord,
} from '@/src/types/database';
import { readLocalDb } from '@/src/services/localDb';
import { readAdminStore } from '@/src/services/adminStore';

export const BUSINESS_EXT_STORAGE_KEY = 'sulitngani_business_ext_v1';
const DB_STORAGE_KEY = 'sulitngani_local_db_v1';
const DB_EVENT = 'sulitngani-local-db-updated';

export const DAYS_OF_WEEK: Array<{ key: DayOfWeek; label: string }> = [
  { key: 'monday', label: 'Monday' },
  { key: 'tuesday', label: 'Tuesday' },
  { key: 'wednesday', label: 'Wednesday' },
  { key: 'thursday', label: 'Thursday' },
  { key: 'friday', label: 'Friday' },
  { key: 'saturday', label: 'Saturday' },
  { key: 'sunday', label: 'Sunday' },
];

export const BUSINESS_PERMISSION_CATALOG: Array<{
  key: BusinessPermissionKey;
  label: string;
  description: string;
  future?: boolean;
}> = [
  { key: 'view_business_profile', label: 'View business profile', description: 'Read merchant identity, contact, and status details.' },
  { key: 'edit_business_profile', label: 'Edit business profile', description: 'Update business details, logo, and contact fields.' },
  { key: 'view_branches', label: 'View branches', description: 'Access authorized branch listings and operating schedules.' },
  { key: 'create_branches', label: 'Create branches', description: 'Add new branches within subscription plan limits.' },
  { key: 'edit_branches', label: 'Edit branches', description: 'Update branch info, hours, and operational status.' },
  { key: 'manage_staff', label: 'Manage staff', description: 'Activate, deactivate, or update staff membership roles.' },
  { key: 'invite_staff', label: 'Invite staff', description: 'Create and revoke single-use staff invitation tokens.' },
  { key: 'assign_staff_branches', label: 'Assign staff to branches', description: 'Control which branches each staff member can access.' },
  { key: 'view_activity_logs', label: 'View activity logs', description: 'Read the business-specific operational audit history.' },
  { key: 'view_subscription', label: 'View subscription', description: 'Inspect current plan tier, dates, and resource quotas.' },
  { key: 'manage_settings', label: 'Manage settings', description: 'Update brand colors, default branch, and preferences.' },
  { key: 'loyalty.view', label: 'View loyalty campaigns', description: 'Browse digital loyalty cards, designs, and previews.', future: false },
  { key: 'loyalty.create', label: 'Create loyalty campaigns', description: 'Start new draft digital stamp card campaigns.', future: false },
  { key: 'loyalty.edit', label: 'Edit loyalty campaigns', description: 'Modify draft designs, stamp settings, and permitted fields.', future: false },
  { key: 'loyalty.publish', label: 'Publish loyalty campaigns', description: 'Publish validated campaigns within plan limits.', future: false },
  { key: 'loyalty.pause', label: 'Pause / resume campaigns', description: 'Temporarily pause or resume published campaigns.', future: false },
  { key: 'loyalty.archive', label: 'Archive loyalty campaigns', description: 'Archive campaigns to free active plan slots.', future: false },
  { key: 'loyalty.duplicate', label: 'Duplicate loyalty campaigns', description: 'Clone campaigns into new draft versions.', future: false },
  { key: 'loyalty.assign_branches', label: 'Assign campaign branches', description: 'Choose eligible active branches for campaigns.', future: false },
  { key: 'scanner.access', label: 'Access QR scanner', description: 'Open the business QR scanner workspace.', future: false },
  { key: 'scanner.validate', label: 'Validate customer QR codes', description: 'Validate short-lived customer QR sessions and manual codes.', future: false },
  { key: 'stamps.issue', label: 'Issue digital stamps', description: 'Confirm and record verified purchase stamps onto customer cards.', future: false },
  { key: 'stamps.history.view', label: 'View stamp history', description: 'Inspect stamp issuance and reversal transactions for authorized branches.', future: false },
  { key: 'stamps.reverse', label: 'Reverse issued stamps', description: 'Record compensating reversal transactions for mistaken stamps.', future: false },
  { key: 'stamps.audit.view', label: 'View stamp audit trail', description: 'Inspect staff and branch stamp audit events.', future: false },
  { key: 'issue_stamps', label: 'Issue stamps (legacy)', description: 'Legacy alias for Phase 6 QR Scanning & Digital Stamping.', future: false },
  { key: 'rewards.view', label: 'View rewards', description: 'View customer reward eligibility and reward redemption dashboard.', future: false },
  { key: 'rewards.verify', label: 'Verify reward claim QR', description: 'Validate short-lived customer reward claim QR codes and backup codes.', future: false },
  { key: 'rewards.redeem', label: 'Redeem customer rewards', description: 'Confirm and record customer reward redemptions at assigned branches.', future: false },
  { key: 'rewards.history', label: 'View redemption history', description: 'Read immutable reward redemption and reversal records.', future: false },
  { key: 'rewards.reverse', label: 'Reverse reward redemptions', description: 'Record compensating reversals for erroneous redemptions with reason.', future: false },
  { key: 'redeem_rewards', label: 'Redeem rewards (legacy)', description: 'Legacy alias for Phase 7 Reward Redemption.', future: false },
  { key: 'manage_promotions', label: 'Manage promotions (legacy)', description: 'Legacy alias for Phase 8 Coupons, Promotions & Referrals.', future: false },
  { key: 'promotions.view', label: 'View promotions', description: 'View business promotions, coupons, and performance metrics.', future: false },
  { key: 'promotions.create', label: 'Create promotions', description: 'Create new draft promotional campaigns and digital coupons.', future: false },
  { key: 'promotions.edit', label: 'Edit promotions', description: 'Edit draft promotional campaigns before publishing.', future: false },
  { key: 'promotions.publish', label: 'Publish promotions', description: 'Publish promotional campaigns to customer discovery.', future: false },
  { key: 'promotions.pause', label: 'Pause / resume promotions', description: 'Pause, resume, or archive active promotional campaigns.', future: false },
  { key: 'coupons.view', label: 'View digital coupons', description: 'View issued customer coupons and inventory status.', future: false },
  { key: 'coupons.redeem', label: 'Redeem digital coupons', description: 'Verify and redeem customer coupon QR codes at assigned branches.', future: false },
  { key: 'coupons.reverse', label: 'Reverse coupon redemptions', description: 'Record compensating reversals for erroneous coupon redemptions.', future: false },
  { key: 'coupons.history', label: 'View coupon redemption history', description: 'Inspect immutable coupon redemption and reversal transactions.', future: false },
  { key: 'referrals.view', label: 'View referrals', description: 'View business referral campaigns and customer referrals.', future: false },
  { key: 'referrals.manage', label: 'Manage referral campaigns', description: 'Configure referral campaigns, qualify, reject, or reward referrals.', future: false },
  { key: 'referrals.history', label: 'View referral history', description: 'Inspect permanent referral transaction history.', future: false },
  { key: 'view_customer_records', label: 'View customer records', description: 'Reserved for Phase 5 Customer Loyalty Wallet.', future: false },
  { key: 'view_analytics', label: 'View analytics (legacy)', description: 'Legacy alias for Phase 9 Business Analytics & Reports.', future: false },
  { key: 'analytics.view', label: 'View analytics overview', description: 'Access executive analytics overview and summary KPIs.', future: false },
  { key: 'analytics.customers', label: 'View customer insights', description: 'Access customer activity, repeat visits, and retention cohorts.', future: false },
  { key: 'analytics.loyalty', label: 'View loyalty performance', description: 'Access stamp, card completion, reward, and funnel analytics.', future: false },
  { key: 'analytics.promotions', label: 'View promotion analytics', description: 'Access coupon claim/redemption and recorded discount analytics.', future: false },
  { key: 'analytics.referrals', label: 'View referral analytics', description: 'Access referral qualification and reward conversion analytics.', future: false },
  { key: 'analytics.branches', label: 'View branch comparisons', description: 'Compare performance across authorized branches and municipalities.', future: false },
  { key: 'analytics.reports', label: 'Generate analytics reports', description: 'Preview and print structured Phase 9 business reports.', future: false },
  { key: 'analytics.export', label: 'Export analytics CSV', description: 'Download formula-safe CSV exports of analytics reports.', future: false },
  { key: 'billing.view', label: 'View subscription & billing', description: 'View own business subscription status, limits, and billing history.', future: false },
  { key: 'billing.manage', label: 'Manage subscription & payments', description: 'Activate trial, request plan changes, and submit manual payments.', future: false },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<BusinessStaffRole, BusinessPermissionKey[]> = {
  business_owner: BUSINESS_PERMISSION_CATALOG.map((p) => p.key),
  branch_manager: [
    'view_business_profile',
    'view_branches',
    'edit_branches',
    'manage_staff',
    'assign_staff_branches',
    'view_activity_logs',
    'loyalty.view',
    'loyalty.assign_branches',
    'scanner.access',
    'scanner.validate',
    'stamps.issue',
    'stamps.history.view',
    'stamps.reverse',
    'stamps.audit.view',
    'rewards.view',
    'rewards.verify',
    'rewards.redeem',
    'rewards.history',
    'rewards.reverse',
    'promotions.view',
    'coupons.view',
    'coupons.redeem',
    'coupons.reverse',
    'coupons.history',
    'referrals.view',
    'referrals.history',
    'view_customer_records',
    'issue_stamps',
    'redeem_rewards',
    'view_analytics',
    'analytics.view',
    'analytics.customers',
    'analytics.loyalty',
    'analytics.promotions',
    'analytics.referrals',
    'analytics.branches',
    'analytics.reports',
  ],
  cashier: [
    'view_business_profile',
    'view_branches',
    'scanner.access',
    'scanner.validate',
    'stamps.issue',
    'stamps.history.view',
    'rewards.view',
    'rewards.verify',
    'rewards.redeem',
    'rewards.history',
    'promotions.view',
    'coupons.view',
    'coupons.redeem',
    'coupons.history',
    'issue_stamps',
    'redeem_rewards',
  ],
  staff: [
    'view_business_profile',
    'view_branches',
    'scanner.access',
    'scanner.validate',
    'stamps.issue',
    'rewards.view',
    'rewards.verify',
    'rewards.redeem',
    'promotions.view',
    'coupons.view',
    'coupons.redeem',
  ],
  viewer: [
    'view_business_profile',
    'view_branches',
    'loyalty.view',
    'stamps.history.view',
    'stamps.audit.view',
    'rewards.view',
    'rewards.history',
    'promotions.view',
    'coupons.view',
    'coupons.history',
    'referrals.view',
    'referrals.history',
    'view_activity_logs',
    'view_subscription',
    'analytics.view',
  ],
};

export const BUSINESS_STAFF_ROLE_LABELS: Record<BusinessStaffRole, string> = {
  business_owner: 'Business Owner',
  branch_manager: 'Branch Manager',
  cashier: 'Cashier',
  staff: 'Staff',
  viewer: 'Viewer',
};

export const BRANCH_TYPE_LABELS: Record<BranchType, string> = {
  main: 'Main Branch',
  regular: 'Regular Branch',
  satellite: 'Satellite Branch',
  kiosk: 'Kiosk',
  other: 'Other',
};

export interface BusinessExtStore {
  extended_profiles: BusinessExtendedProfile[];
  onboarding_drafts: BusinessOnboardingDraft[];
  branch_metadata: BranchMetadata[];
  staff_records: BusinessStaffRecord[];
  invitations: StaffInvitationRecord[];
  role_permissions: Record<string, Record<BusinessStaffRole, BusinessPermissionKey[]>>;
  activity_logs: BusinessActivityLog[];
}

function emptyStore(): BusinessExtStore {
  return {
    extended_profiles: [],
    onboarding_drafts: [],
    branch_metadata: [],
    staff_records: [],
    invitations: [],
    role_permissions: {},
    activity_logs: [],
  };
}

export function defaultOperatingHours(): OperatingHourEntry[] {
  return DAYS_OF_WEEK.map(({ key }) => ({
    day_of_week: key,
    opening_time: '08:00',
    closing_time: '18:00',
    is_closed: key === 'sunday',
    is_24_hours: false,
  }));
}

function genId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function sha256Hex(value: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function generateSecureToken(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(18);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 16)}`;
}

export function readBusinessStore(): BusinessExtStore {
  try {
    const raw = localStorage.getItem(BUSINESS_EXT_STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<BusinessExtStore>;
    return { ...emptyStore(), ...parsed };
  } catch {
    return emptyStore();
  }
}

export function writeBusinessStore(store: BusinessExtStore): void {
  try {
    localStorage.setItem(BUSINESS_EXT_STORAGE_KEY, JSON.stringify(store));
    window.dispatchEvent(new CustomEvent(DB_EVENT));
  } catch {
    throw new Error('Browser storage is full. Please remove large images or export and clear old local data.');
  }
}

function mutateMainDb(mutator: (db: ReturnType<typeof readLocalDb>) => void): void {
  const db = readLocalDb();
  mutator(db);
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  window.dispatchEvent(new CustomEvent(DB_EVENT));
}

export function getRolePermissionsForBusiness(
  store: BusinessExtStore,
  businessId: string
): Record<BusinessStaffRole, BusinessPermissionKey[]> {
  const saved = store.role_permissions[businessId];
  if (!saved) return DEFAULT_ROLE_PERMISSIONS;
  return {
    ...DEFAULT_ROLE_PERMISSIONS,
    ...saved,
    business_owner: BUSINESS_PERMISSION_CATALOG.map((p) => p.key),
  };
}

/**
 * Resolve the effective business membership, role, and authorization check.
 * Enforces strict multi-tenant data isolation and active staff status.
 */
export function resolveActorBusinessAccess(actorId: string, businessId: string): {
  isOwner: boolean;
  staffRecord: BusinessStaffRecord | null;
  role: BusinessStaffRole;
  actorName: string;
  businessName: string;
  businessStatus: 'pending' | 'active' | 'suspended';
  permissions: BusinessPermissionKey[];
} {
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === businessId);
  if (!biz) {
    throw new Error('Business record not found.');
  }
  const profile = db.profiles.find((p) => p.id === actorId);
  const actorName = profile?.full_name || 'User';

  if (biz.owner_id === actorId) {
    return {
      isOwner: true,
      staffRecord: null,
      role: 'business_owner',
      actorName,
      businessName: biz.business_name,
      businessStatus: biz.status,
      permissions: BUSINESS_PERMISSION_CATALOG.map((p) => p.key),
    };
  }

  const store = readBusinessStore();
  const staff = store.staff_records.find(
    (s) => s.business_id === businessId && s.user_id === actorId
  );
  if (!staff || staff.status !== 'active') {
    throw new Error('You do not have active authorized access to this business.');
  }

  const matrix = getRolePermissionsForBusiness(store, businessId);
  return {
    isOwner: false,
    staffRecord: staff,
    role: staff.role,
    actorName,
    businessName: biz.business_name,
    businessStatus: biz.status,
    permissions: matrix[staff.role] || [],
  };
}

function assertBusinessPermission(
  actorId: string,
  businessId: string,
  permission: BusinessPermissionKey,
  options?: { allowWhenSuspended?: boolean }
) {
  const access = resolveActorBusinessAccess(actorId, businessId);
  if (!options?.allowWhenSuspended && access.businessStatus === 'suspended') {
    throw new Error('This business is currently suspended. Restricted operations are disabled until reactivated by a Super Admin.');
  }
  if (!access.permissions.includes(permission)) {
    throw new Error('Your business role does not have permission to perform this action.');
  }
  return access;
}

/**
 * Resolves the live configurable subscription plan & limits from Phase 2 adminStore.
 * Never uses hardcoded plan limits.
 */
export function getActivePlanAndLimits(businessId: string): {
  plan: ConfigurablePlan;
  status: string;
  startDate: string | null;
  endDate: string | null;
  billingCycle: string;
  paymentVerified: boolean;
  branchesUsed: number;
  staffUsed: number;
  pendingInvitesCount: number;
  campaignsUsed: number;
} {
  const db = readLocalDb();
  const adminStore = readAdminStore();
  const bStore = readBusinessStore();
  const biz = db.businesses.find((b) => b.id === businessId);
  const sub = adminStore.subscriptions.find((s) => s.business_id === businessId);

  let plan: ConfigurablePlan | undefined;
  if (sub) {
    plan = adminStore.plans.find((p) => p.id === sub.plan_id);
  }
  if (!plan && biz) {
    const legacy = biz.subscription_plan.toUpperCase();
    plan =
      adminStore.plans.find((p) => p.code.toUpperCase() === legacy) ||
      adminStore.plans.find(
        (p) => p.code.toUpperCase() === adminStore.settings.default_plan_code.toUpperCase()
      ) ||
      adminStore.plans[0];
  }
  if (!plan) {
    plan = adminStore.plans[0];
  }

  const branchesUsed = db.branches.filter(
    (b) => b.business_id === businessId && b.is_active
  ).length;
  const staffUsed = bStore.staff_records.filter(
    (s) => s.business_id === businessId && (s.status === 'active' || s.status === 'invited')
  ).length;
  const pendingInvitesCount = bStore.invitations.filter(
    (i) => i.business_id === businessId && i.status === 'pending' && new Date(i.expires_at).getTime() > Date.now()
  ).length;
  const campaignsUsed = db.loyalty_programs.filter((p) => p.business_id === businessId).length;

  return {
    plan,
    status: sub?.status || 'trial',
    startDate: sub?.start_date || biz?.created_at || null,
    endDate: sub?.end_date || null,
    billingCycle: sub?.billing_cycle || 'monthly',
    paymentVerified: sub?.payment_verified ?? false,
    branchesUsed,
    staffUsed,
    pendingInvitesCount,
    campaignsUsed,
  };
}

export function logBusinessActivity(params: {
  businessId: string;
  actorId: string;
  actorName: string;
  branchId?: string | null;
  branchName?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  description: string;
}): void {
  const store = readBusinessStore();
  store.activity_logs.unshift({
    id: genId(),
    business_id: params.businessId,
    actor_id: params.actorId,
    actor_name: params.actorName,
    branch_id: params.branchId ?? null,
    branch_name: params.branchName ?? null,
    action: params.action,
    target_type: params.targetType,
    target_id: params.targetId ?? null,
    description: params.description,
    created_at: new Date().toISOString(),
  });
  writeBusinessStore(store);

  // Also mirror to global audit trail for Super Admin visibility
  mutateMainDb((db) => {
    db.audit_logs.unshift({
      id: genId(),
      actor_id: params.actorId,
      actor_name: params.actorName,
      business_id: params.businessId,
      action: params.action,
      entity_type: params.targetType,
      entity_id: params.targetId ?? null,
      details: params.description,
      created_at: new Date().toISOString(),
    });
  });
}

// =============================================================================
// Extended Business Profile & Settings
// =============================================================================
export function getBusinessExtendedProfile(
  store: BusinessExtStore,
  businessId: string
): BusinessExtendedProfile {
  const existing = store.extended_profiles.find((p) => p.business_id === businessId);
  if (existing) return existing;
  return {
    business_id: businessId,
    email: '',
    contact_number: '',
    facebook_url: '',
    website_url: '',
    barangay: '',
    street_address: '',
    landmark: '',
    default_branch_id: null,
    primary_color: '#087F5B',
    secondary_color: '#F5B942',
    timezone: 'Asia/Manila',
    currency: 'PHP',
    notify_approvals: true,
    notify_staff: true,
    notify_subscriptions: true,
    operating_hours: defaultOperatingHours(),
    updated_at: new Date().toISOString(),
  };
}

export function saveBusinessProfileAndExtensions(params: {
  actorId: string;
  businessId: string;
  business_name: string;
  category: string;
  municipality: string;
  province?: string;
  description: string | null;
  logo_url?: string | null;
  ext: Partial<BusinessExtendedProfile>;
}): { triggeredReReview: boolean } {
  const access = assertBusinessPermission(params.actorId, params.businessId, 'edit_business_profile', {
    allowWhenSuspended: false,
  });

  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === params.businessId);
  if (!biz) throw new Error('Business not found.');

  const identityChanged =
    biz.business_name.trim() !== params.business_name.trim() ||
    biz.category !== params.category ||
    biz.municipality !== params.municipality;
  const triggeredReReview = biz.status === 'active' && identityChanged;

  mutateMainDb((draft) => {
    const target = draft.businesses.find((b) => b.id === params.businessId);
    if (!target) return;
    target.business_name = params.business_name.trim();
    target.category = params.category;
    target.municipality = params.municipality;
    if (params.province) target.province = params.province;
    target.description = params.description ? params.description.trim() : null;
    if (params.logo_url !== undefined) target.logo_url = params.logo_url;
    target.updated_at = new Date().toISOString();
  });

  const store = readBusinessStore();
  const currentExt = getBusinessExtendedProfile(store, params.businessId);
  const nextExt: BusinessExtendedProfile = {
    ...currentExt,
    ...params.ext,
    business_id: params.businessId,
    updated_at: new Date().toISOString(),
  };
  const idx = store.extended_profiles.findIndex((p) => p.business_id === params.businessId);
  if (idx >= 0) store.extended_profiles[idx] = nextExt;
  else store.extended_profiles.push(nextExt);
  writeBusinessStore(store);

  if (triggeredReReview) {
    // Flag for Super Admin re-review without letting business owner change verification status directly
    const adminKey = 'sulitngani_admin_ext_v1';
    const adminStore = readAdminStore();
    const existingReq = adminStore.verification_requests.findIndex(
      (r) => r.business_id === params.businessId
    );
    const updatedReq = {
      id: existingReq >= 0 ? adminStore.verification_requests[existingReq].id : genId(),
      business_id: params.businessId,
      status: 'pending_review' as const,
      reviewer_id: null,
      reviewer_name: null,
      note: 'Verified business identity details were updated and flagged for re-review.',
      submitted_at: new Date().toISOString(),
      reviewed_at: null,
    };
    if (existingReq >= 0) adminStore.verification_requests[existingReq] = updatedReq;
    else adminStore.verification_requests.unshift(updatedReq);
    localStorage.setItem(adminKey, JSON.stringify(adminStore));
  }

  logBusinessActivity({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    action: 'business_profile_updated',
    targetType: 'business',
    targetId: params.businessId,
    description: triggeredReReview
      ? `Updated profile for ${params.business_name.trim()} (flagged for admin re-review).`
      : `Updated business profile for ${params.business_name.trim()}.`,
  });

  return { triggeredReReview };
}

export function saveBusinessSettings(params: {
  actorId: string;
  businessId: string;
  business_name?: string;
  description?: string | null;
  ext: Partial<BusinessExtendedProfile>;
}): void {
  const access = assertBusinessPermission(params.actorId, params.businessId, 'manage_settings');

  if (params.business_name !== undefined || params.description !== undefined) {
    mutateMainDb((draft) => {
      const target = draft.businesses.find((b) => b.id === params.businessId);
      if (!target) return;
      if (params.business_name !== undefined && params.business_name.trim().length >= 2) {
        target.business_name = params.business_name.trim();
      }
      if (params.description !== undefined) {
        target.description = params.description?.trim() || null;
      }
      target.updated_at = new Date().toISOString();
    });
  }

  const store = readBusinessStore();
  const currentExt = getBusinessExtendedProfile(store, params.businessId);
  const nextExt: BusinessExtendedProfile = {
    ...currentExt,
    ...params.ext,
    business_id: params.businessId,
    updated_at: new Date().toISOString(),
  };
  const idx = store.extended_profiles.findIndex((p) => p.business_id === params.businessId);
  if (idx >= 0) store.extended_profiles[idx] = nextExt;
  else store.extended_profiles.push(nextExt);
  writeBusinessStore(store);

  logBusinessActivity({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    action: 'business_settings_updated',
    targetType: 'business_settings',
    targetId: params.businessId,
    description: 'Updated business preferences, branding, or contact settings.',
  });
}

// =============================================================================
// Onboarding Draft & Submit Workflow
// =============================================================================
export function getOnboardingDraft(
  store: BusinessExtStore,
  businessId: string
): BusinessOnboardingDraft {
  const existing = store.onboarding_drafts.find((d) => d.business_id === businessId);
  if (existing) return existing;
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === businessId);
  const ext = getBusinessExtendedProfile(store, businessId);
  const mainBranch = db.branches.find((b) => b.business_id === businessId);
  return {
    business_id: businessId,
    current_step: 1,
    completed: false,
    submitted_at: null,
    business_name: biz?.business_name || '',
    category: biz?.category || 'Coffee Shops',
    description: biz?.description || '',
    logo_url: biz?.logo_url || null,
    province: biz?.province || 'Marinduque',
    municipality: biz?.municipality || 'Boac',
    barangay: ext.barangay || '',
    street_address: ext.street_address || '',
    landmark: ext.landmark || '',
    email: ext.email || '',
    contact_number: ext.contact_number || '',
    facebook_url: ext.facebook_url || '',
    website_url: ext.website_url || '',
    operating_hours: ext.operating_hours,
    main_branch_name: mainBranch?.branch_name || `${biz?.business_name || 'Main'} — Main Branch`,
    main_branch_address: mainBranch?.address || '',
    main_branch_phone: mainBranch?.phone || '',
    main_branch_hours: defaultOperatingHours(),
    updated_at: new Date().toISOString(),
  };
}

export function saveOnboardingDraft(
  actorId: string,
  businessId: string,
  draft: Partial<BusinessOnboardingDraft>
): BusinessOnboardingDraft {
  resolveActorBusinessAccess(actorId, businessId);
  const store = readBusinessStore();
  const current = getOnboardingDraft(store, businessId);
  const updated: BusinessOnboardingDraft = {
    ...current,
    ...draft,
    business_id: businessId,
    updated_at: new Date().toISOString(),
  };
  const idx = store.onboarding_drafts.findIndex((d) => d.business_id === businessId);
  if (idx >= 0) store.onboarding_drafts[idx] = updated;
  else store.onboarding_drafts.push(updated);
  writeBusinessStore(store);
  return updated;
}

export function submitBusinessOnboarding(
  actorId: string,
  businessId: string,
  draft: BusinessOnboardingDraft
): void {
  const access = resolveActorBusinessAccess(actorId, businessId);
  if (!access.isOwner) {
    throw new Error('Only the business owner can submit onboarding for verification.');
  }
  if (access.businessStatus === 'suspended') {
    throw new Error('This business is currently suspended and cannot resubmit onboarding.');
  }
  const existingStore = readBusinessStore();
  const existingDraft = existingStore.onboarding_drafts.find((d) => d.business_id === businessId);
  const existingAdminStore = readAdminStore();
  const existingReq = existingAdminStore.verification_requests.find(
    (r) => r.business_id === businessId
  );
  if (existingDraft?.completed && existingReq?.status !== 'correction_requested') {
    throw new Error('Onboarding has already been submitted for this business.');
  }
  const now = new Date().toISOString();

  // Save business core fields
  mutateMainDb((db) => {
    const biz = db.businesses.find((b) => b.id === businessId);
    if (!biz) return;
    biz.business_name = draft.business_name.trim();
    biz.category = draft.category;
    biz.municipality = draft.municipality;
    biz.province = draft.province;
    biz.description = draft.description.trim() || null;
    biz.logo_url = draft.logo_url;
    biz.updated_at = now;

    let mainBranch = db.branches.find((b) => b.business_id === businessId);
    if (!mainBranch) {
      mainBranch = {
        id: genId(),
        business_id: businessId,
        branch_name: draft.main_branch_name.trim() || `${draft.business_name.trim()} — Main Branch`,
        municipality: draft.municipality,
        address: draft.main_branch_address.trim() || `${draft.barangay.trim()}, ${draft.municipality}`,
        phone: draft.main_branch_phone.trim() || draft.contact_number.trim() || null,
        is_active: true,
        created_at: now,
      };
      db.branches.push(mainBranch);
    } else {
      mainBranch.branch_name = draft.main_branch_name.trim() || mainBranch.branch_name;
      mainBranch.municipality = draft.municipality;
      mainBranch.address = draft.main_branch_address.trim() || mainBranch.address;
      mainBranch.phone = draft.main_branch_phone.trim() || mainBranch.phone;
      mainBranch.is_active = true;
    }
  });

  const dbAfter = readLocalDb();
  const mainBranch = dbAfter.branches.find((b) => b.business_id === businessId);

  const store = readBusinessStore();
  // Save extended profile
  const nextExt: BusinessExtendedProfile = {
    ...getBusinessExtendedProfile(store, businessId),
    email: draft.email.trim(),
    contact_number: draft.contact_number.trim(),
    facebook_url: draft.facebook_url.trim(),
    website_url: draft.website_url.trim(),
    barangay: draft.barangay.trim(),
    street_address: draft.street_address.trim(),
    landmark: draft.landmark.trim(),
    default_branch_id: mainBranch?.id || null,
    operating_hours: draft.operating_hours,
    updated_at: now,
  };
  const extIdx = store.extended_profiles.findIndex((p) => p.business_id === businessId);
  if (extIdx >= 0) store.extended_profiles[extIdx] = nextExt;
  else store.extended_profiles.push(nextExt);

  // Save main branch metadata
  if (mainBranch) {
    const meta: BranchMetadata = {
      branch_id: mainBranch.id,
      business_id: businessId,
      branch_code: 'MAIN-01',
      branch_type: 'main',
      province: draft.province,
      barangay: draft.barangay.trim(),
      landmark: draft.landmark.trim() || null,
      logo_url: draft.logo_url,
      description: draft.description.trim() || null,
      latitude: null,
      longitude: null,
      is_main_branch: true,
      status: 'active',
      operating_hours: draft.main_branch_hours,
      updated_at: now,
    };
    const mIdx = store.branch_metadata.findIndex((m) => m.branch_id === mainBranch.id);
    if (mIdx >= 0) store.branch_metadata[mIdx] = meta;
    else store.branch_metadata.push(meta);
  }

  // Mark draft completed
  const completedDraft: BusinessOnboardingDraft = {
    ...draft,
    completed: true,
    submitted_at: now,
    updated_at: now,
  };
  const dIdx = store.onboarding_drafts.findIndex((d) => d.business_id === businessId);
  if (dIdx >= 0) store.onboarding_drafts[dIdx] = completedDraft;
  else store.onboarding_drafts.push(completedDraft);
  writeBusinessStore(store);

  // Put verification request into Pending Review inside Phase 2 admin store
  const adminStore = readAdminStore();
  const rIdx = adminStore.verification_requests.findIndex((r) => r.business_id === businessId);
  const req = {
    id: rIdx >= 0 ? adminStore.verification_requests[rIdx].id : genId(),
    business_id: businessId,
    status: 'pending_review' as const,
    reviewer_id: null,
    reviewer_name: null,
    note: 'Onboarding completed and submitted for Super Admin review.',
    submitted_at: now,
    reviewed_at: null,
  };
  if (rIdx >= 0) adminStore.verification_requests[rIdx] = req;
  else adminStore.verification_requests.unshift(req);
  localStorage.setItem('sulitngani_admin_ext_v1', JSON.stringify(adminStore));

  logBusinessActivity({
    businessId,
    actorId,
    actorName: access.actorName,
    branchId: mainBranch?.id || null,
    branchName: mainBranch?.branch_name || null,
    action: 'onboarding_submitted',
    targetType: 'business',
    targetId: businessId,
    description: `Submitted ${draft.business_name.trim()} onboarding for Super Admin verification.`,
  });
}

// =============================================================================
// Multi-Branch Management
// =============================================================================
export function getBranchMetadata(
  store: BusinessExtStore,
  branchId: string,
  businessId: string,
  isFirstBranch = false
): BranchMetadata {
  const existing = store.branch_metadata.find((m) => m.branch_id === branchId);
  if (existing) return existing;
  const db = readLocalDb();
  const branch = db.branches.find((b) => b.id === branchId);
  const biz = db.businesses.find((b) => b.id === businessId);
  return {
    branch_id: branchId,
    business_id: businessId,
    branch_code: isFirstBranch ? 'MAIN-01' : `BR-${branchId.slice(0, 4).toUpperCase()}`,
    branch_type: isFirstBranch ? 'main' : 'regular',
    province: biz?.province || 'Marinduque',
    barangay: '',
    landmark: null,
    logo_url: null,
    description: null,
    latitude: null,
    longitude: null,
    is_main_branch: isFirstBranch,
    status: branch?.is_active === false ? 'inactive' : 'active',
    operating_hours: defaultOperatingHours(),
    updated_at: branch?.created_at || new Date().toISOString(),
  };
}

export function createBusinessBranch(params: {
  actorId: string;
  businessId: string;
  branch_name: string;
  branch_code: string;
  branch_type: BranchType;
  province: string;
  municipality: string;
  barangay: string;
  address: string;
  contact_number: string;
  landmark?: string;
  logo_url?: string | null;
  description?: string;
  latitude?: number | null;
  longitude?: number | null;
  is_main_branch: boolean;
  status: BranchOperationalStatus;
  operating_hours: OperatingHourEntry[];
}): string {
  const access = assertBusinessPermission(params.actorId, params.businessId, 'create_branches');
  const { plan, branchesUsed } = getActivePlanAndLimits(params.businessId);
  if (params.status === 'active' && plan && branchesUsed >= plan.max_branches) {
    throw new Error(
      `Branch limit reached for the ${plan.name} plan (${branchesUsed}/${plan.max_branches} active branches). Upgrade your plan or deactivate another branch first.`
    );
  }

  const cleanCode = params.branch_code.trim().toUpperCase();
  if (!cleanCode || params.branch_name.trim().length < 2) {
    throw new Error('Branch name and branch code are required.');
  }

  const store = readBusinessStore();
  const db = readLocalDb();
  const existingBranches = db.branches.filter((b) => b.business_id === params.businessId);

  const duplicateCode = existingBranches.some((b, i) => {
    const meta = getBranchMetadata(store, b.id, params.businessId, i === 0);
    return meta.branch_code.toUpperCase() === cleanCode;
  });
  if (duplicateCode) {
    throw new Error(`Branch code "${cleanCode}" is already used by another branch in your business.`);
  }

  const branchId = genId();
  const now = new Date().toISOString();

  mutateMainDb((draft) => {
    draft.branches.push({
      id: branchId,
      business_id: params.businessId,
      branch_name: params.branch_name.trim(),
      municipality: params.municipality,
      address: params.address.trim(),
      phone: params.contact_number.trim() || null,
      is_active: params.status === 'active',
      created_at: now,
    });
  });

  // Enforce single main branch rule
  if (params.is_main_branch) {
    store.branch_metadata.forEach((m) => {
      if (m.business_id === params.businessId && m.is_main_branch) {
        m.is_main_branch = false;
        if (m.branch_type === 'main') m.branch_type = 'regular';
      }
    });
  }

  store.branch_metadata.push({
    branch_id: branchId,
    business_id: params.businessId,
    branch_code: cleanCode,
    branch_type: params.is_main_branch ? 'main' : params.branch_type,
    province: params.province.trim() || 'Marinduque',
    barangay: params.barangay.trim(),
    landmark: params.landmark?.trim() || null,
    logo_url: params.logo_url ?? null,
    description: params.description?.trim() || null,
    latitude: typeof params.latitude === 'number' && !Number.isNaN(params.latitude) ? params.latitude : null,
    longitude: typeof params.longitude === 'number' && !Number.isNaN(params.longitude) ? params.longitude : null,
    is_main_branch: params.is_main_branch || existingBranches.length === 0,
    status: params.status,
    operating_hours: params.operating_hours,
    updated_at: now,
  });
  writeBusinessStore(store);

  logBusinessActivity({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    branchId,
    branchName: params.branch_name.trim(),
    action: 'branch_created',
    targetType: 'branch',
    targetId: branchId,
    description: `Created branch "${params.branch_name.trim()}" (${cleanCode}) in ${params.municipality}.`,
  });

  return branchId;
}

export function updateBusinessBranch(params: {
  actorId: string;
  businessId: string;
  branchId: string;
  branch_name: string;
  branch_code: string;
  branch_type: BranchType;
  province: string;
  municipality: string;
  barangay: string;
  address: string;
  contact_number: string;
  landmark?: string;
  logo_url?: string | null;
  description?: string;
  latitude?: number | null;
  longitude?: number | null;
  is_main_branch: boolean;
  status: BranchOperationalStatus;
  operating_hours: OperatingHourEntry[];
}): void {
  const access = assertBusinessPermission(params.actorId, params.businessId, 'edit_branches');
  if (!access.isOwner && access.staffRecord && !access.staffRecord.assigned_branch_ids.includes(params.branchId)) {
    throw new Error('You can only edit branches assigned to your account.');
  }

  const cleanCode = params.branch_code.trim().toUpperCase();
  const db = readLocalDb();
  const existingBranches = db.branches.filter((b) => b.business_id === params.businessId);
  const currentBranch = existingBranches.find((b) => b.id === params.branchId);
  if (!currentBranch) {
    throw new Error('Branch not found in this business.');
  }
  if (params.status === 'active' && !currentBranch.is_active) {
    const { plan, branchesUsed } = getActivePlanAndLimits(params.businessId);
    if (plan && branchesUsed >= plan.max_branches) {
      throw new Error(
        `Branch limit reached for the ${plan.name} plan (${branchesUsed}/${plan.max_branches} active branches). Upgrade your plan to reactivate this branch.`
      );
    }
  }

  const store = readBusinessStore();
  const duplicateCode = existingBranches.some((b, i) => {
    if (b.id === params.branchId) return false;
    const meta = getBranchMetadata(store, b.id, params.businessId, i === 0);
    return meta.branch_code.toUpperCase() === cleanCode;
  });
  if (duplicateCode) {
    throw new Error(`Branch code "${cleanCode}" is already used by another branch.`);
  }

  const now = new Date().toISOString();
  mutateMainDb((draft) => {
    const target = draft.branches.find((b) => b.id === params.branchId && b.business_id === params.businessId);
    if (!target) return;
    target.branch_name = params.branch_name.trim();
    target.municipality = params.municipality;
    target.address = params.address.trim();
    target.phone = params.contact_number.trim() || null;
    target.is_active = params.status === 'active';
  });

  if (params.is_main_branch) {
    store.branch_metadata.forEach((m) => {
      if (m.business_id === params.businessId && m.branch_id !== params.branchId && m.is_main_branch) {
        m.is_main_branch = false;
        if (m.branch_type === 'main') m.branch_type = 'regular';
      }
    });
  }

  const nextMeta: BranchMetadata = {
    branch_id: params.branchId,
    business_id: params.businessId,
    branch_code: cleanCode,
    branch_type: params.is_main_branch ? 'main' : params.branch_type,
    province: params.province.trim() || 'Marinduque',
    barangay: params.barangay.trim(),
    landmark: params.landmark?.trim() || null,
    logo_url: params.logo_url ?? null,
    description: params.description?.trim() || null,
    latitude: typeof params.latitude === 'number' && !Number.isNaN(params.latitude) ? params.latitude : null,
    longitude: typeof params.longitude === 'number' && !Number.isNaN(params.longitude) ? params.longitude : null,
    is_main_branch: params.is_main_branch,
    status: params.status,
    operating_hours: params.operating_hours,
    updated_at: now,
  };
  const mIdx = store.branch_metadata.findIndex((m) => m.branch_id === params.branchId);
  if (mIdx >= 0) store.branch_metadata[mIdx] = nextMeta;
  else store.branch_metadata.push(nextMeta);
  writeBusinessStore(store);

  logBusinessActivity({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    branchId: params.branchId,
    branchName: params.branch_name.trim(),
    action: 'branch_updated',
    targetType: 'branch',
    targetId: params.branchId,
    description: `Updated branch "${params.branch_name.trim()}" (${cleanCode}).`,
  });
}

export function setBranchStatus(
  actorId: string,
  businessId: string,
  branchId: string,
  status: BranchOperationalStatus
): void {
  const access = assertBusinessPermission(actorId, businessId, 'edit_branches');
  const db = readLocalDb();
  const branch = db.branches.find((b) => b.id === branchId && b.business_id === businessId);
  if (!branch) throw new Error('Branch not found.');
  if (status === 'active' && !branch.is_active) {
    const { plan, branchesUsed } = getActivePlanAndLimits(businessId);
    if (plan && branchesUsed >= plan.max_branches) {
      throw new Error(
        `Branch limit reached for the ${plan.name} plan (${branchesUsed}/${plan.max_branches} active branches). Upgrade your plan or deactivate another branch first.`
      );
    }
  }

  mutateMainDb((draft) => {
    const target = draft.branches.find((b) => b.id === branchId && b.business_id === businessId);
    if (target) target.is_active = status === 'active';
  });

  const store = readBusinessStore();
  const mIdx = store.branch_metadata.findIndex((m) => m.branch_id === branchId);
  if (mIdx >= 0) {
    store.branch_metadata[mIdx].status = status;
    store.branch_metadata[mIdx].updated_at = new Date().toISOString();
  } else {
    store.branch_metadata.push({
      ...getBranchMetadata(store, branchId, businessId),
      status,
      updated_at: new Date().toISOString(),
    });
  }
  writeBusinessStore(store);

  logBusinessActivity({
    businessId,
    actorId,
    actorName: access.actorName,
    branchId,
    branchName: branch.branch_name,
    action: status === 'active' ? 'branch_activated' : 'branch_deactivated',
    targetType: 'branch',
    targetId: branchId,
    description: `${status === 'active' ? 'Activated' : 'Deactivated'} branch "${branch.branch_name}".`,
  });
}

// =============================================================================
// Staff Management & Secure Invitations
// =============================================================================
export async function createStaffInvitation(params: {
  actorId: string;
  businessId: string;
  fullName: string;
  email: string;
  role: Exclude<BusinessStaffRole, 'business_owner'>;
  branchId: string | null;
  expiresInDays?: number;
}): Promise<{ invitation: StaffInvitationRecord; rawToken: string }> {
  const access = assertBusinessPermission(params.actorId, params.businessId, 'invite_staff');
  const { plan, staffUsed, pendingInvitesCount } = getActivePlanAndLimits(params.businessId);
  const effectiveUsed = staffUsed + pendingInvitesCount;
  if (plan && effectiveUsed >= plan.max_staff) {
    throw new Error(
      `Staff limit reached for the ${plan.name} plan (${effectiveUsed}/${plan.max_staff} seats including pending invitations). Upgrade your plan to invite more staff.`
    );
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('Please enter a valid staff email address.');
  }
  if (params.fullName.trim().length < 2) {
    throw new Error('Please enter the staff member’s full name.');
  }

  const store = readBusinessStore();
  const duplicatePending = store.invitations.some(
    (i) =>
      i.business_id === params.businessId &&
      i.email === normalizedEmail &&
      i.status === 'pending' &&
      new Date(i.expires_at).getTime() > Date.now()
  );
  if (duplicatePending) {
    throw new Error('A pending invitation already exists for this email address.');
  }

  const duplicateMember = store.staff_records.some(
    (s) => s.business_id === params.businessId && s.email === normalizedEmail && s.status !== 'inactive'
  );
  if (duplicateMember) {
    throw new Error('This email address is already an active staff member of your business.');
  }

  const rawToken = generateSecureToken();
  const tokenHash = await sha256Hex(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (params.expiresInDays || 7) * 86400000).toISOString();

  const invitation: StaffInvitationRecord = {
    id: genId(),
    business_id: params.businessId,
    full_name: params.fullName.trim(),
    email: normalizedEmail,
    invited_by: params.actorId,
    invited_by_name: access.actorName,
    role: params.role,
    branch_id: params.branchId,
    token_hash: tokenHash,
    expires_at: expiresAt,
    status: 'pending',
    accepted_by_user_id: null,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  };

  store.invitations.unshift(invitation);
  writeBusinessStore(store);

  const db = readLocalDb();
  const branch = params.branchId ? db.branches.find((b) => b.id === params.branchId) : null;

  logBusinessActivity({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    branchId: branch?.id || null,
    branchName: branch?.branch_name || null,
    action: 'staff_invited',
    targetType: 'staff_invitation',
    targetId: invitation.id,
    description: `Created invitation for ${invitation.full_name} (${invitation.email}) as ${BUSINESS_STAFF_ROLE_LABELS[invitation.role]}.`,
  });

  return { invitation, rawToken };
}

export function revokeStaffInvitation(
  actorId: string,
  businessId: string,
  invitationId: string
): void {
  const access = assertBusinessPermission(actorId, businessId, 'invite_staff');
  const store = readBusinessStore();
  const inv = store.invitations.find((i) => i.id === invitationId && i.business_id === businessId);
  if (!inv) throw new Error('Invitation not found.');
  if (inv.status !== 'pending') {
    throw new Error('Only pending invitations can be revoked.');
  }
  inv.status = 'revoked';
  inv.updated_at = new Date().toISOString();
  writeBusinessStore(store);

  logBusinessActivity({
    businessId,
    actorId,
    actorName: access.actorName,
    branchId: inv.branch_id,
    action: 'staff_invitation_revoked',
    targetType: 'staff_invitation',
    targetId: inv.id,
    description: `Revoked pending invitation for ${inv.email}.`,
  });
}

export async function acceptStaffInvitationByToken(params: {
  rawToken: string;
  acceptingUserId: string;
  acceptingEmail: string;
  acceptingName: string;
}): Promise<BusinessStaffRecord> {
  const tokenHash = await sha256Hex(params.rawToken.trim());
  const store = readBusinessStore();
  const inv = store.invitations.find((i) => i.token_hash === tokenHash);
  if (!inv) {
    throw new Error('Invalid or unrecognized invitation token.');
  }
  if (inv.status !== 'pending') {
    throw new Error(`This invitation has already been ${inv.status}.`);
  }
  if (new Date(inv.expires_at).getTime() < Date.now()) {
    inv.status = 'expired';
    inv.updated_at = new Date().toISOString();
    writeBusinessStore(store);
    throw new Error('This invitation token has expired.');
  }
  if (inv.email.toLowerCase() !== params.acceptingEmail.trim().toLowerCase()) {
    throw new Error('This invitation was issued to a different email address.');
  }

  const now = new Date().toISOString();
  inv.status = 'accepted';
  inv.accepted_by_user_id = params.acceptingUserId;
  inv.updated_at = now;

  const staffRecord: BusinessStaffRecord = {
    id: genId(),
    business_id: inv.business_id,
    user_id: params.acceptingUserId,
    full_name: params.acceptingName.trim() || inv.full_name,
    email: inv.email,
    role: inv.role,
    status: 'active',
    assigned_branch_ids: inv.branch_id ? [inv.branch_id] : [],
    joined_at: now,
    updated_at: now,
  };
  store.staff_records.unshift(staffRecord);
  writeBusinessStore(store);

  // Add membership in main DB and notify business owner
  mutateMainDb((db) => {
    db.business_members.push({
      id: genId(),
      business_id: inv.business_id,
      user_id: params.acceptingUserId,
      membership_role: 'staff',
      created_at: now,
    });
    const hasStaffRole = db.user_roles.some(
      (r) => r.user_id === params.acceptingUserId && r.role === 'staff'
    );
    const hasOwnerOrAdmin = db.user_roles.some(
      (r) =>
        r.user_id === params.acceptingUserId &&
        (r.role === 'business_owner' || r.role === 'super_admin')
    );
    if (!hasStaffRole && !hasOwnerOrAdmin) {
      db.user_roles.push({
        id: genId(),
        user_id: params.acceptingUserId,
        role: 'staff',
        created_at: now,
      });
    }
    const biz = db.businesses.find((b) => b.id === inv.business_id);
    if (biz) {
      db.notifications.unshift({
        id: genId(),
        user_id: biz.owner_id,
        title: 'Staff invitation accepted',
        message: `${staffRecord.full_name} accepted the invitation and joined as ${BUSINESS_STAFF_ROLE_LABELS[staffRecord.role]}.`,
        read: false,
        created_at: now,
      });
    }
  });

  logBusinessActivity({
    businessId: inv.business_id,
    actorId: params.acceptingUserId,
    actorName: staffRecord.full_name,
    branchId: inv.branch_id,
    action: 'staff_invitation_accepted',
    targetType: 'staff',
    targetId: staffRecord.id,
    description: `${staffRecord.full_name} joined as ${BUSINESS_STAFF_ROLE_LABELS[staffRecord.role]}.`,
  });

  return staffRecord;
}

export function updateStaffMember(params: {
  actorId: string;
  businessId: string;
  staffId: string;
  role?: Exclude<BusinessStaffRole, 'business_owner'>;
  status?: StaffAccountStatus;
  assigned_branch_ids?: string[];
}): void {
  const access = assertBusinessPermission(params.actorId, params.businessId, 'manage_staff');
  const store = readBusinessStore();
  const staff = store.staff_records.find(
    (s) => s.id === params.staffId && s.business_id === params.businessId
  );
  if (!staff) throw new Error('Staff record not found in your business.');

  const changes: string[] = [];
  if (params.role && params.role !== staff.role) {
    changes.push(`role → ${BUSINESS_STAFF_ROLE_LABELS[params.role]}`);
    staff.role = params.role;
  }
  if (params.status && params.status !== staff.status) {
    const wasInactive = staff.status === 'inactive' || staff.status === 'suspended';
    const becomingActive = params.status === 'active' || params.status === 'invited';
    if (wasInactive && becomingActive) {
      const { plan, staffUsed, pendingInvitesCount } = getActivePlanAndLimits(params.businessId);
      const effectiveUsed = staffUsed + pendingInvitesCount;
      if (plan && effectiveUsed >= plan.max_staff) {
        throw new Error(
          `Staff limit reached for the ${plan.name} plan (${effectiveUsed}/${plan.max_staff} seats including pending invitations). Upgrade your plan before reactivating this staff member.`
        );
      }
    }
    changes.push(`status → ${params.status}`);
    staff.status = params.status;
  }
  if (params.assigned_branch_ids) {
    staff.assigned_branch_ids = params.assigned_branch_ids;
    changes.push(`branches (${params.assigned_branch_ids.length})`);
  }
  staff.updated_at = new Date().toISOString();
  writeBusinessStore(store);

  const action =
    params.status === 'active'
      ? 'staff_activated'
      : params.status === 'inactive' || params.status === 'suspended'
        ? 'staff_deactivated'
        : params.role
          ? 'staff_role_changed'
          : 'staff_branch_assigned';

  logBusinessActivity({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    action,
    targetType: 'staff',
    targetId: staff.id,
    description: `Updated ${staff.full_name}: ${changes.join(', ') || 'saved changes'}.`,
  });
}

export function updateBusinessRolePermissions(params: {
  actorId: string;
  businessId: string;
  role: Exclude<BusinessStaffRole, 'business_owner'>;
  permissions: BusinessPermissionKey[];
}): void {
  const access = assertBusinessPermission(params.actorId, params.businessId, 'manage_settings');
  if (!access.isOwner) {
    throw new Error('Only the business owner can edit role permissions.');
  }
  const store = readBusinessStore();
  const current = getRolePermissionsForBusiness(store, params.businessId);
  store.role_permissions[params.businessId] = {
    ...current,
    [params.role]: params.permissions,
  };
  writeBusinessStore(store);

  logBusinessActivity({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    action: 'role_permissions_updated',
    targetType: 'permissions',
    targetId: params.role,
    description: `Updated permissions for ${BUSINESS_STAFF_ROLE_LABELS[params.role]}.`,
  });
}

export function calculateProfileCompletion(
  business: { business_name: string; category: string; municipality: string; description: string | null; logo_url: string | null } | null,
  ext: BusinessExtendedProfile,
  branchCount: number
): number {
  if (!business) return 0;
  const checks = [
    Boolean(business.business_name.trim()),
    Boolean(business.category.trim()),
    Boolean(business.description && business.description.trim().length > 5),
    Boolean(business.logo_url),
    Boolean(business.municipality),
    Boolean(ext.email.trim()),
    Boolean(ext.contact_number.trim()),
    Boolean(ext.street_address.trim() || ext.barangay.trim()),
    branchCount > 0,
  ];
  const done = checks.filter(Boolean).length;
  return Math.round((done / checks.length) * 100);
}
