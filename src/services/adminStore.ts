import type {
  BillingCycle,
  BusinessStatus,
  BusinessStatusHistoryEntry,
  BusinessSubscriptionRecord,
  BusinessVerificationRecord,
  ConfigurablePlan,
  MunicipalityRecord,
  NotificationCategory,
  NotificationRecipientGroup,
  PlatformNotificationBroadcast,
  PlatformSettings,
  ProvinceRecord,
  SubscriptionRecordStatus,
  VerificationStatus,
} from '@/src/types/database';
import { readLocalDb } from '@/src/services/localDb';

const ADMIN_STORE_KEY = 'sulitngani_admin_ext_v1';
const DB_STORAGE_KEY = 'sulitngani_local_db_v1';
const DB_EVENT = 'sulitngani-local-db-updated';

export interface AdminExtStore {
  provinces: ProvinceRecord[];
  municipalities: MunicipalityRecord[];
  verification_requests: BusinessVerificationRecord[];
  status_history: BusinessStatusHistoryEntry[];
  plans: ConfigurablePlan[];
  subscriptions: BusinessSubscriptionRecord[];
  broadcasts: PlatformNotificationBroadcast[];
  settings: PlatformSettings;
}

function genId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function defaultAdminStore(): AdminExtStore {
  const now = new Date().toISOString();
  const provinceId = 'prov-marinduque';

  return {
    provinces: [
      {
        id: provinceId,
        name: 'Marinduque',
        country: 'Philippines',
        is_active: true,
        created_at: now,
      },
    ],
    municipalities: [
      'Boac',
      'Gasan',
      'Buenavista',
      'Mogpog',
      'Santa Cruz',
      'Torrijos',
    ].map((name) => ({
      id: `muni-${name.toLowerCase().replace(/\s+/g, '-')}`,
      province_id: provinceId,
      province_name: 'Marinduque',
      name,
      is_active: true,
      created_at: now,
    })),
    verification_requests: [],
    status_history: [],
    plans: [
      {
        id: 'plan-starter',
        code: 'STARTER',
        name: 'Starter',
        description: 'Essential loyalty foundation for single-branch local businesses.',
        price_monthly: 299,
        price_annual: 2990,
        max_branches: 1,
        max_campaigns: 2,
        max_staff: 2,
        analytics_tier: 'Basic analytics',
        is_active: true,
        is_archived: false,
        created_at: now,
        updated_at: now,
      },
      {
        id: 'plan-business',
        code: 'BUSINESS',
        name: 'Business',
        description: 'Multi-branch capabilities and deeper reporting for growing shops.',
        price_monthly: 599,
        price_annual: 5990,
        max_branches: 3,
        max_campaigns: 5,
        max_staff: 10,
        analytics_tier: 'Advanced analytics',
        is_active: true,
        is_archived: false,
        created_at: now,
        updated_at: now,
      },
      {
        id: 'plan-premium',
        code: 'PREMIUM',
        name: 'Premium',
        description: 'High-capacity loyalty campaigns and promotions across provinces.',
        price_monthly: 999,
        price_annual: 9990,
        max_branches: 10,
        max_campaigns: 10,
        max_staff: 30,
        analytics_tier: 'Advanced promotions & analytics',
        is_active: true,
        is_archived: false,
        created_at: now,
        updated_at: now,
      },
    ],
    subscriptions: [],
    broadcasts: [],
    settings: {
      platform_name: 'SulitNgani',
      tagline: 'Ang Bawat Bili, May Reward!',
      description: 'Digital loyalty cards and customer rewards platform for Filipino local businesses.',
      support_email: '',
      default_country: 'Philippines',
      default_province: 'Marinduque',
      primary_color: '#087F5B',
      accent_color: '#F5B942',
      enable_customer_registration: true,
      enable_business_registration: true,
      require_business_approval: true,
      maintenance_mode: false,
      maintenance_announcement: '',
      timezone: 'Asia/Manila',
      currency: 'PHP',
      default_language: 'en',
      default_plan_code: 'STARTER',
      trial_duration_days: 14,
      subscriptions_enabled: true,
      updated_at: now,
    },
  };
}

export function readAdminStore(): AdminExtStore {
  const defaults = defaultAdminStore();
  try {
    const raw = localStorage.getItem(ADMIN_STORE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AdminExtStore>;
    return {
      ...defaults,
      ...parsed,
      settings: { ...defaults.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return defaults;
  }
}

function writeAdminStore(store: AdminExtStore): void {
  localStorage.setItem(ADMIN_STORE_KEY, JSON.stringify(store));
  window.dispatchEvent(new CustomEvent(DB_EVENT));
}

function mutateMainDb(mutator: (db: ReturnType<typeof readLocalDb>) => void): void {
  const db = readLocalDb();
  mutator(db);
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  window.dispatchEvent(new CustomEvent(DB_EVENT));
}

function assertSuperAdmin(adminId: string): string {
  const db = readLocalDb();
  const isAdmin = db.user_roles.some((r) => r.user_id === adminId && r.role === 'super_admin');
  if (!isAdmin) {
    throw new Error('Super Admin authorization is required for this action.');
  }
  const prof = db.profiles.find((p) => p.id === adminId);
  return prof?.full_name || 'Super Admin';
}

function pushNotificationToMain(userId: string, title: string, message: string): void {
  mutateMainDb((db) => {
    db.notifications.unshift({
      id: genId(),
      user_id: userId,
      title,
      message,
      read: false,
      created_at: new Date().toISOString(),
    });
  });
}

function pushAdminAudit(params: {
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string | null;
  businessId?: string | null;
  previousStatus?: string | null;
  newStatus?: string | null;
  reason?: string | null;
  details?: string | null;
}) {
  mutateMainDb((db) => {
    db.audit_logs.unshift({
      id: genId(),
      actor_id: params.actorId,
      actor_name: params.actorName,
      business_id: params.businessId ?? null,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId,
      previous_status: params.previousStatus ?? null,
      new_status: params.newStatus ?? null,
      reason: params.reason ?? null,
      details: params.details ?? null,
      created_at: new Date().toISOString(),
    });
  });
}

// =============================================================================
// Business Verification & Status Actions
// =============================================================================
export function getLatestVerificationForBusiness(
  store: AdminExtStore,
  businessId: string,
  businessStatus: BusinessStatus,
  createdAt: string
): BusinessVerificationRecord {
  const existing = store.verification_requests.find((r) => r.business_id === businessId);
  if (existing) return existing;
  return {
    id: `derived-${businessId}`,
    business_id: businessId,
    status:
      businessStatus === 'active'
        ? 'approved'
        : businessStatus === 'suspended'
          ? 'rejected'
          : 'pending_review',
    reviewer_id: null,
    reviewer_name: null,
    note: null,
    submitted_at: createdAt,
    reviewed_at: null,
  };
}

export function adminUpdateBusinessVerification(params: {
  adminId: string;
  businessId: string;
  decision: VerificationStatus | 'suspend' | 'reactivate';
  reason?: string;
}): void {
  const actorName = assertSuperAdmin(params.adminId);
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === params.businessId);
  if (!biz) throw new Error('Business record not found.');

  const now = new Date().toISOString();
  const previousStatus = biz.status;
  let nextBusinessStatus: BusinessStatus = biz.status;
  let verificationStatus: VerificationStatus = 'pending_review';
  let action = 'business_status_updated';
  let notifTitle = 'Business status updated';
  let notifMsg = '';

  const cleanReason = params.reason?.trim() || null;

  if (params.decision === 'approved' || params.decision === 'reactivate') {
    nextBusinessStatus = 'active';
    verificationStatus = 'approved';
    action = params.decision === 'reactivate' ? 'business_reactivated' : 'business_approved';
    notifTitle = 'Platform Verified: Business approved';
    notifMsg = `${biz.business_name} has been approved and is now active on SulitNgani.`;
  } else if (params.decision === 'rejected') {
    nextBusinessStatus = 'pending';
    verificationStatus = 'rejected';
    action = 'business_rejected';
    notifTitle = 'Business verification update';
    notifMsg = `${biz.business_name} application was rejected.${cleanReason ? ` Reason: ${cleanReason}` : ''}`;
  } else if (params.decision === 'correction_requested') {
    nextBusinessStatus = 'pending';
    verificationStatus = 'correction_requested';
    action = 'business_correction_requested';
    notifTitle = 'Profile corrections requested';
    notifMsg = `Please review and update ${biz.business_name}.${cleanReason ? ` Note: ${cleanReason}` : ''}`;
  } else if (params.decision === 'suspend') {
    nextBusinessStatus = 'suspended';
    verificationStatus = 'rejected';
    action = 'business_suspended';
    notifTitle = 'Business suspended';
    notifMsg = `${biz.business_name} has been suspended.${cleanReason ? ` Reason: ${cleanReason}` : ''}`;
  }

  mutateMainDb((draft) => {
    const target = draft.businesses.find((b) => b.id === biz.id);
    if (target) {
      target.status = nextBusinessStatus;
      target.updated_at = now;
    }
  });

  const store = readAdminStore();
  const existingIdx = store.verification_requests.findIndex((r) => r.business_id === biz.id);
  const record: BusinessVerificationRecord = {
    id: existingIdx >= 0 ? store.verification_requests[existingIdx].id : genId(),
    business_id: biz.id,
    status: verificationStatus,
    reviewer_id: params.adminId,
    reviewer_name: actorName,
    note: cleanReason,
    submitted_at:
      existingIdx >= 0 ? store.verification_requests[existingIdx].submitted_at : biz.created_at,
    reviewed_at: now,
  };
  if (existingIdx >= 0) {
    store.verification_requests[existingIdx] = record;
  } else {
    store.verification_requests.unshift(record);
  }

  store.status_history.unshift({
    id: genId(),
    business_id: biz.id,
    actor_id: params.adminId,
    actor_name: actorName,
    previous_status: previousStatus,
    new_status: `${nextBusinessStatus} (${verificationStatus.replace(/_/g, ' ')})`,
    reason: cleanReason,
    created_at: now,
  });
  writeAdminStore(store);

  pushNotificationToMain(biz.owner_id, notifTitle, notifMsg);
  pushAdminAudit({
    actorId: params.adminId,
    actorName,
    action,
    entityType: 'business',
    entityId: biz.id,
    businessId: biz.id,
    previousStatus,
    newStatus: nextBusinessStatus,
    reason: cleanReason,
    details: `${biz.business_name}${cleanReason ? ` — ${cleanReason}` : ''}`,
  });
}

// =============================================================================
// User Account Status Management (protects last active Super Admin)
// =============================================================================
export function adminSetUserAccountStatus(params: {
  adminId: string;
  targetUserId: string;
  status: 'active' | 'suspended';
  reason?: string;
}): void {
  const actorName = assertSuperAdmin(params.adminId);
  const db = readLocalDb();
  const profile = db.profiles.find((p) => p.id === params.targetUserId);
  if (!profile) throw new Error('User profile not found.');

  if (params.status === 'suspended') {
    const isTargetSuperAdmin = db.user_roles.some(
      (r) => r.user_id === params.targetUserId && r.role === 'super_admin'
    );
    if (isTargetSuperAdmin) {
      const activeAdmins = db.user_roles
        .filter((r) => r.role === 'super_admin')
        .filter((r) => {
          const p = db.profiles.find((item) => item.id === r.user_id);
          return (p?.account_status || 'active') === 'active';
        });
      if (activeAdmins.length <= 1) {
        throw new Error('Cannot suspend the last active Super Admin account.');
      }
    }
  }

  const prevStatus = profile.account_status || 'active';
  mutateMainDb((draft) => {
    const target = draft.profiles.find((p) => p.id === params.targetUserId);
    if (target) {
      target.account_status = params.status;
      target.updated_at = new Date().toISOString();
    }
  });

  const cleanReason = params.reason?.trim() || null;
  pushNotificationToMain(
    params.targetUserId,
    params.status === 'suspended' ? 'Account suspended' : 'Account reactivated',
    params.status === 'suspended'
      ? `Your account has been suspended.${cleanReason ? ` Reason: ${cleanReason}` : ''}`
      : 'Your account access has been restored.'
  );
  pushAdminAudit({
    actorId: params.adminId,
    actorName,
    action: params.status === 'suspended' ? 'user_suspended' : 'user_reactivated',
    entityType: 'user',
    entityId: params.targetUserId,
    previousStatus: prevStatus,
    newStatus: params.status,
    reason: cleanReason,
    details: profile.full_name,
  });
}

// =============================================================================
// Provinces & Municipalities Management
// =============================================================================
export function adminAddProvince(adminId: string, name: string, country = 'Philippines'): ProvinceRecord {
  const actorName = assertSuperAdmin(adminId);
  const store = readAdminStore();
  const cleanName = name.trim();
  if (cleanName.length < 2) throw new Error('Province name is required.');
  if (store.provinces.some((p) => p.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new Error('This province already exists.');
  }
  const prov: ProvinceRecord = {
    id: genId(),
    name: cleanName,
    country: country.trim() || 'Philippines',
    is_active: true,
    created_at: new Date().toISOString(),
  };
  store.provinces.push(prov);
  writeAdminStore(store);
  pushAdminAudit({
    actorId: adminId,
    actorName,
    action: 'province_added',
    entityType: 'province',
    entityId: prov.id,
    details: cleanName,
  });
  return prov;
}

export function adminAddMunicipality(
  adminId: string,
  provinceId: string,
  name: string
): MunicipalityRecord {
  const actorName = assertSuperAdmin(adminId);
  const store = readAdminStore();
  const prov = store.provinces.find((p) => p.id === provinceId);
  if (!prov) throw new Error('Province not found.');
  const cleanName = name.trim();
  if (cleanName.length < 2) throw new Error('Municipality name is required.');
  if (
    store.municipalities.some(
      (m) => m.province_id === provinceId && m.name.toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    throw new Error('A municipality with this name already exists in the selected province.');
  }
  const muni: MunicipalityRecord = {
    id: genId(),
    province_id: provinceId,
    province_name: prov.name,
    name: cleanName,
    is_active: true,
    created_at: new Date().toISOString(),
  };
  store.municipalities.push(muni);
  writeAdminStore(store);
  pushAdminAudit({
    actorId: adminId,
    actorName,
    action: 'municipality_added',
    entityType: 'municipality',
    entityId: muni.id,
    details: `${cleanName}, ${prov.name}`,
  });
  return muni;
}

export function adminUpdateMunicipality(
  adminId: string,
  municipalityId: string,
  updates: { name?: string; is_active?: boolean }
): void {
  const actorName = assertSuperAdmin(adminId);
  const store = readAdminStore();
  const muni = store.municipalities.find((m) => m.id === municipalityId);
  if (!muni) throw new Error('Municipality not found.');

  if (updates.name !== undefined) {
    const clean = updates.name.trim();
    if (clean.length < 2) throw new Error('Municipality name is required.');
    const duplicate = store.municipalities.some(
      (m) =>
        m.id !== municipalityId &&
        m.province_id === muni.province_id &&
        m.name.toLowerCase() === clean.toLowerCase()
    );
    if (duplicate) throw new Error('Another municipality already uses that name.');
    muni.name = clean;
  }
  if (updates.is_active !== undefined) {
    muni.is_active = updates.is_active;
  }
  writeAdminStore(store);
  pushAdminAudit({
    actorId: adminId,
    actorName,
    action: 'municipality_updated',
    entityType: 'municipality',
    entityId: muni.id,
    details: `${muni.name} (${muni.is_active ? 'enabled' : 'disabled'})`,
  });
}

// =============================================================================
// Configurable Subscription Plans
// =============================================================================
export function adminSavePlan(
  adminId: string,
  input: Omit<ConfigurablePlan, 'id' | 'created_at' | 'updated_at'> & { id?: string }
): ConfigurablePlan {
  const actorName = assertSuperAdmin(adminId);
  const store = readAdminStore();
  const now = new Date().toISOString();
  const cleanCode = input.code.trim().toUpperCase();
  if (!cleanCode || input.name.trim().length < 2) {
    throw new Error('Plan name and code are required.');
  }

  if (input.id) {
    const idx = store.plans.findIndex((p) => p.id === input.id);
    if (idx < 0) throw new Error('Plan not found.');
    const updated: ConfigurablePlan = {
      ...store.plans[idx],
      ...input,
      code: cleanCode,
      updated_at: now,
    };
    store.plans[idx] = updated;
    writeAdminStore(store);
    pushAdminAudit({
      actorId: adminId,
      actorName,
      action: 'plan_updated',
      entityType: 'subscription_plan',
      entityId: updated.id,
      details: `${updated.name} (PHP ${updated.price_monthly}/mo)`,
    });
    return updated;
  }

  if (store.plans.some((p) => p.code.toUpperCase() === cleanCode)) {
    throw new Error('A plan with this code already exists.');
  }
  const created: ConfigurablePlan = {
    ...input,
    id: genId(),
    code: cleanCode,
    created_at: now,
    updated_at: now,
  };
  store.plans.push(created);
  writeAdminStore(store);
  pushAdminAudit({
    actorId: adminId,
    actorName,
    action: 'plan_created',
    entityType: 'subscription_plan',
    entityId: created.id,
    details: `${created.name} (PHP ${created.price_monthly}/mo)`,
  });
  return created;
}

// =============================================================================
// Manual Subscription Management
// =============================================================================
export function adminAssignOrUpdateSubscription(params: {
  adminId: string;
  businessId: string;
  planId: string;
  billingCycle: BillingCycle;
  status: SubscriptionRecordStatus;
  startDate: string;
  endDate: string | null;
  adminNotes: string;
  paymentVerified: boolean;
  reason: string;
}): BusinessSubscriptionRecord {
  const actorName = assertSuperAdmin(params.adminId);
  const store = readAdminStore();
  const plan = store.plans.find((p) => p.id === params.planId);
  if (!plan) throw new Error('Subscription plan not found.');
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === params.businessId);
  if (!biz) throw new Error('Business not found.');

  const now = new Date().toISOString();
  const idx = store.subscriptions.findIndex((s) => s.business_id === biz.id);
  const previousStatus = idx >= 0 ? store.subscriptions[idx].status : 'none';

  const record: BusinessSubscriptionRecord = {
    id: idx >= 0 ? store.subscriptions[idx].id : genId(),
    business_id: biz.id,
    plan_id: plan.id,
    plan_name: plan.name,
    billing_cycle: params.billingCycle,
    status: params.status,
    start_date: params.startDate,
    end_date: params.endDate || null,
    admin_notes: params.adminNotes.trim() || null,
    payment_verified: params.paymentVerified,
    updated_at: now,
    updated_by: actorName,
  };

  if (idx >= 0) {
    store.subscriptions[idx] = record;
  } else {
    store.subscriptions.unshift(record);
  }
  writeAdminStore(store);

  pushNotificationToMain(
    biz.owner_id,
    'Subscription updated',
    `Your business plan is now ${plan.name} (${params.status}).${params.reason ? ` Note: ${params.reason}` : ''}`
  );
  pushAdminAudit({
    actorId: params.adminId,
    actorName,
    action: 'subscription_updated',
    entityType: 'subscription',
    entityId: record.id,
    businessId: biz.id,
    previousStatus,
    newStatus: params.status,
    reason: params.reason.trim() || null,
    details: `${biz.business_name} → ${plan.name} (${params.billingCycle})`,
  });
  return record;
}

// =============================================================================
// Platform Announcements & In-App Notifications
// =============================================================================
export function adminPublishBroadcast(params: {
  adminId: string;
  category: NotificationCategory;
  recipientGroup: NotificationRecipientGroup;
  targetBusinessId?: string | null;
  title: string;
  message: string;
}): PlatformNotificationBroadcast {
  const actorName = assertSuperAdmin(params.adminId);
  const db = readLocalDb();

  let recipientIds: string[] = [];
  if (params.recipientGroup === 'all_users') {
    recipientIds = db.profiles.map((p) => p.id);
  } else if (params.recipientGroup === 'business_owners') {
    recipientIds = db.user_roles
      .filter((r) => r.role === 'business_owner')
      .map((r) => r.user_id);
  } else if (params.recipientGroup === 'customers') {
    recipientIds = db.user_roles
      .filter((r) => r.role === 'customer')
      .map((r) => r.user_id);
  } else if (params.recipientGroup === 'selected_business' && params.targetBusinessId) {
    const biz = db.businesses.find((b) => b.id === params.targetBusinessId);
    if (biz) recipientIds = [biz.owner_id];
  }

  const uniqueIds = Array.from(new Set(recipientIds));
  const now = new Date().toISOString();

  if (uniqueIds.length > 0) {
    mutateMainDb((draft) => {
      uniqueIds.forEach((uid) => {
        draft.notifications.unshift({
          id: genId(),
          user_id: uid,
          title: params.title.trim(),
          message: params.message.trim(),
          read: false,
          created_at: now,
        });
      });
    });
  }

  const store = readAdminStore();
  const broadcast: PlatformNotificationBroadcast = {
    id: genId(),
    category: params.category,
    recipient_group: params.recipientGroup,
    target_business_id: params.targetBusinessId || null,
    recipient_count: uniqueIds.length,
    title: params.title.trim(),
    message: params.message.trim(),
    sender_id: params.adminId,
    sender_name: actorName,
    created_at: now,
  };
  store.broadcasts.unshift(broadcast);
  writeAdminStore(store);

  pushAdminAudit({
    actorId: params.adminId,
    actorName,
    action: 'notification_broadcast_published',
    entityType: 'notification',
    entityId: broadcast.id,
    businessId: params.targetBusinessId || null,
    details: `${params.title.trim()} (${uniqueIds.length} recipient${uniqueIds.length === 1 ? '' : 's'})`,
  });
  return broadcast;
}

// =============================================================================
// Platform Settings
// =============================================================================
export function adminUpdatePlatformSettings(
  adminId: string,
  updates: Partial<PlatformSettings>
): PlatformSettings {
  const actorName = assertSuperAdmin(adminId);
  const store = readAdminStore();
  store.settings = {
    ...store.settings,
    ...updates,
    updated_at: new Date().toISOString(),
  };
  writeAdminStore(store);
  pushAdminAudit({
    actorId: adminId,
    actorName,
    action: 'platform_settings_updated',
    entityType: 'platform_settings',
    entityId: 'global',
    details: 'Updated platform configuration settings',
  });
  return store.settings;
}
