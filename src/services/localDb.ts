import type {
  AppNotification,
  AppRole,
  AuditLog,
  Business,
  BusinessBranch,
  BusinessMember,
  BusinessStatus,
  CardTheme,
  CustomerCardEnrollment,
  LanguagePreference,
  LoyaltyCardProgram,
  Profile,
  Promotion,
  PromotionType,
  ReferralRecord,
  RewardVoucher,
  StampTransaction,
  SubscriptionPlanId,
  ThemePreference,
  UserPreferences,
  UserRoleRecord,
} from '@/src/types/database';
import { toBusinessSlug } from '@/src/lib/utilities/helpers';

const DB_STORAGE_KEY = 'sulitngani_local_db_v1';
const SESSION_STORAGE_KEY = 'sulitngani_local_session_v1';
const DB_EVENT = 'sulitngani-local-db-updated';

interface LocalUserAccount {
  id: string;
  email: string;
  password_hash: string;
  password_salt: string;
  email_confirmed_at: string;
  created_at: string;
}

export interface LocalDatabase {
  users: LocalUserAccount[];
  profiles: Profile[];
  user_roles: UserRoleRecord[];
  businesses: Business[];
  business_members: BusinessMember[];
  branches: BusinessBranch[];
  loyalty_programs: LoyaltyCardProgram[];
  enrollments: CustomerCardEnrollment[];
  stamp_transactions: StampTransaction[];
  reward_vouchers: RewardVoucher[];
  promotions: Promotion[];
  referrals: ReferralRecord[];
  notifications: AppNotification[];
  user_preferences: UserPreferences[];
  audit_logs: AuditLog[];
}

function emptyDb(): LocalDatabase {
  return {
    users: [],
    profiles: [],
    user_roles: [],
    businesses: [],
    business_members: [],
    branches: [],
    loyalty_programs: [],
    enrollments: [],
    stamp_transactions: [],
    reward_vouchers: [],
    promotions: [],
    referrals: [],
    notifications: [],
    user_preferences: [],
    audit_logs: [],
  };
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function randomCode(prefix: string, length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${out}`;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const enc = new TextEncoder();
    const data = enc.encode(`${salt}:${password}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Minimal deterministic fallback if WebCrypto unavailable
  let h = 2166136261;
  const input = `${salt}:${password}`;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function readLocalDb(): LocalDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) return emptyDb();
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    return { ...emptyDb(), ...parsed };
  } catch {
    return emptyDb();
  }
}

function writeLocalDb(db: LocalDatabase): void {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    window.dispatchEvent(new CustomEvent(DB_EVENT));
  } catch {
    throw new Error('Browser storage is full. Please remove large images or export and clear old local data.');
  }
}

export function subscribeLocalDb(callback: () => void): () => void {
  const handler = () => callback();
  window.addEventListener(DB_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(DB_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function getLocalSessionUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function setLocalSessionUserId(userId: string | null): void {
  try {
    if (userId) {
      localStorage.setItem(SESSION_STORAGE_KEY, userId);
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent(DB_EVENT));
  } catch {
    // ignore storage errors
  }
}

function makeUniqueSlug(db: LocalDatabase, name: string): string {
  const base = toBusinessSlug(name) || 'business';
  let candidate = base;
  let counter = 0;
  while (db.businesses.some((b) => b.business_slug === candidate)) {
    counter += 1;
    candidate = `${base}-${counter}`;
  }
  return candidate;
}

function addAudit(
  db: LocalDatabase,
  actorId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  businessId: string | null = null,
  details: string | null = null
) {
  const profile = db.profiles.find((p) => p.id === actorId);
  db.audit_logs.unshift({
    id: generateId(),
    actor_id: actorId,
    actor_name: profile?.full_name || 'System',
    business_id: businessId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    details,
    created_at: new Date().toISOString(),
  });
}

function addNotification(db: LocalDatabase, userId: string, title: string, message: string) {
  db.notifications.unshift({
    id: generateId(),
    user_id: userId,
    title,
    message,
    read: false,
    created_at: new Date().toISOString(),
  });
}

export function hasSuperAdminAccount(): boolean {
  const db = readLocalDb();
  return db.user_roles.some((r) => r.role === 'super_admin');
}

export function getLocalUserSummary(userId: string) {
  const db = readLocalDb();
  const user = db.users.find((u) => u.id === userId) || null;
  if (!user) return null;
  const profile = db.profiles.find((p) => p.id === userId) || null;
  const roles = db.user_roles.filter((r) => r.user_id === userId).map((r) => r.role);
  let business = db.businesses.find((b) => b.owner_id === userId) || null;
  if (!business) {
    try {
      const rawBizExt = localStorage.getItem('sulitngani_business_ext_v1');
      if (rawBizExt) {
        const parsed = JSON.parse(rawBizExt) as {
          staff_records?: Array<{ business_id: string; user_id: string | null; status: string }>;
        };
        const activeStaff = parsed.staff_records?.find(
          (s) => s.user_id === userId && s.status === 'active'
        );
        if (activeStaff) {
          business = db.businesses.find((b) => b.id === activeStaff.business_id) || null;
        }
      }
    } catch {
      // ignore malformed extension data
    }
    if (!business) {
      const member = db.business_members.find((m) => m.user_id === userId);
      if (member) {
        business = db.businesses.find((b) => b.id === member.business_id) || null;
      }
    }
  }
  const preferences = db.user_preferences.find((p) => p.user_id === userId) || null;
  return { user, profile, roles, business, preferences };
}

export async function localRegisterCustomer(params: {
  fullName: string;
  email: string;
  password: string;
  referralCode?: string;
}): Promise<{ userId: string; roles: AppRole[] }> {
  const db = readLocalDb();
  const normalizedEmail = params.email.trim().toLowerCase();

  if (db.users.some((u) => u.email === normalizedEmail)) {
    throw new Error('An account with this email address already exists. Please sign in instead.');
  }

  const now = new Date().toISOString();
  const userId = generateId();
  const salt = generateId();
  const passwordHash = await hashPassword(params.password, salt);

  db.users.push({
    id: userId,
    email: normalizedEmail,
    password_hash: passwordHash,
    password_salt: salt,
    email_confirmed_at: now,
    created_at: now,
  });

  db.profiles.push({
    id: userId,
    full_name: params.fullName.trim(),
    avatar_url: null,
    email: normalizedEmail,
    referral_code: randomCode('REF', 5),
    created_at: now,
    updated_at: now,
  });

  db.user_roles.push({
    id: generateId(),
    user_id: userId,
    role: 'customer',
    created_at: now,
  });

  db.user_preferences.push({
    user_id: userId,
    theme: 'system',
    language: 'en',
    updated_at: now,
  });

  // Track referral if a matching code was provided
  const cleanRef = params.referralCode?.trim().toUpperCase();
  if (cleanRef) {
    const referrer = db.profiles.find((p) => p.referral_code === cleanRef);
    if (referrer) {
      db.referrals.unshift({
        id: generateId(),
        referrer_id: referrer.id,
        referred_user_id: userId,
        referred_name: params.fullName.trim(),
        referral_code: cleanRef,
        created_at: now,
      });
      addNotification(
        db,
        referrer.id,
        'New referral joined',
        `${params.fullName.trim()} signed up using your referral code ${cleanRef}.`
      );
    }
  }

  addNotification(
    db,
    userId,
    'Welcome to SulitNgani!',
    'Explore participating businesses to join your first digital loyalty card.'
  );
  addAudit(db, userId, 'customer_registered', 'profile', userId, null, normalizedEmail);

  writeLocalDb(db);
  setLocalSessionUserId(userId);
  return { userId, roles: ['customer'] };
}

export async function localRegisterBusiness(params: {
  ownerFullName: string;
  businessName: string;
  category: string;
  municipality: string;
  email: string;
  password: string;
}): Promise<{ userId: string; businessId: string; roles: AppRole[] }> {
  const db = readLocalDb();
  const normalizedEmail = params.email.trim().toLowerCase();

  if (db.users.some((u) => u.email === normalizedEmail)) {
    throw new Error('An account with this email address already exists. Please sign in instead.');
  }

  const now = new Date().toISOString();
  const userId = generateId();
  const businessId = generateId();
  const salt = generateId();
  const passwordHash = await hashPassword(params.password, salt);

  db.users.push({
    id: userId,
    email: normalizedEmail,
    password_hash: passwordHash,
    password_salt: salt,
    email_confirmed_at: now,
    created_at: now,
  });

  db.profiles.push({
    id: userId,
    full_name: params.ownerFullName.trim(),
    avatar_url: null,
    email: normalizedEmail,
    referral_code: randomCode('REF', 5),
    created_at: now,
    updated_at: now,
  });

  db.user_roles.push({
    id: generateId(),
    user_id: userId,
    role: 'business_owner',
    created_at: now,
  });

  db.user_preferences.push({
    user_id: userId,
    theme: 'system',
    language: 'en',
    updated_at: now,
  });

  db.businesses.push({
    id: businessId,
    owner_id: userId,
    business_name: params.businessName.trim(),
    business_slug: makeUniqueSlug(db, params.businessName),
    category: params.category,
    municipality: params.municipality,
    province: 'Marinduque',
    country: 'Philippines',
    logo_url: null,
    description: null,
    status: 'pending',
    subscription_plan: 'starter',
    created_at: now,
    updated_at: now,
  });

  db.business_members.push({
    id: generateId(),
    business_id: businessId,
    user_id: userId,
    membership_role: 'owner',
    created_at: now,
  });

  db.branches.push({
    id: generateId(),
    business_id: businessId,
    branch_name: `${params.businessName.trim()} — Main Branch`,
    municipality: params.municipality,
    address: `${params.municipality}, Marinduque`,
    phone: null,
    is_active: true,
    created_at: now,
  });

  addNotification(
    db,
    userId,
    'Business registration submitted',
    `${params.businessName.trim()} is pending verification. A Super Admin can approve it from the Admin Dashboard.`
  );
  addAudit(
    db,
    userId,
    'business_registered_pending',
    'business',
    businessId,
    businessId,
    `${params.businessName.trim()} (${params.municipality})`
  );

  writeLocalDb(db);
  setLocalSessionUserId(userId);
  return { userId, businessId, roles: ['business_owner'] };
}

/**
 * First-run local Super Admin operator claim.
 * Locked permanently once any super_admin account exists.
 */
export async function localClaimSuperAdmin(params: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{ userId: string }> {
  const db = readLocalDb();
  if (db.user_roles.some((r) => r.role === 'super_admin')) {
    throw new Error('A Super Admin account has already been initialized.');
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  if (db.users.some((u) => u.email === normalizedEmail)) {
    throw new Error('This email address is already registered. Use a different email for Super Admin.');
  }

  const now = new Date().toISOString();
  const userId = generateId();
  const salt = generateId();
  const passwordHash = await hashPassword(params.password, salt);

  db.users.push({
    id: userId,
    email: normalizedEmail,
    password_hash: passwordHash,
    password_salt: salt,
    email_confirmed_at: now,
    created_at: now,
  });

  db.profiles.push({
    id: userId,
    full_name: params.fullName.trim(),
    avatar_url: null,
    email: normalizedEmail,
    created_at: now,
    updated_at: now,
  });

  db.user_roles.push({
    id: generateId(),
    user_id: userId,
    role: 'super_admin',
    created_at: now,
  });

  db.user_preferences.push({
    user_id: userId,
    theme: 'system',
    language: 'en',
    updated_at: now,
  });

  addAudit(db, userId, 'super_admin_initialized', 'role', userId, null, normalizedEmail);
  writeLocalDb(db);
  setLocalSessionUserId(userId);
  return { userId };
}

export async function localLogin(email: string, password: string): Promise<{ userId: string; roles: AppRole[] }> {
  const db = readLocalDb();
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find((u) => u.email === normalizedEmail);
  if (!user) {
    throw new Error('Incorrect email address or password. Please try again.');
  }
  const candidate = await hashPassword(password, user.password_salt);
  if (candidate !== user.password_hash) {
    throw new Error('Incorrect email address or password. Please try again.');
  }

  const profile = db.profiles.find((p) => p.id === user.id);
  if (profile?.account_status === 'suspended') {
    throw new Error('This account has been suspended by a platform administrator.');
  }

  const roles = db.user_roles.filter((r) => r.user_id === user.id).map((r) => r.role);
  setLocalSessionUserId(user.id);
  return { userId: user.id, roles };
}

export function localLogout(): void {
  setLocalSessionUserId(null);
}

export async function localUpdatePassword(userId: string, newPassword: string): Promise<void> {
  const db = readLocalDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error('Account not found.');
  const salt = generateId();
  user.password_salt = salt;
  user.password_hash = await hashPassword(newPassword, salt);
  addAudit(db, userId, 'password_updated', 'profile', userId);
  writeLocalDb(db);
}

export function localUpdateProfile(userId: string, fullName: string): Profile {
  const db = readLocalDb();
  const profile = db.profiles.find((p) => p.id === userId);
  if (!profile) throw new Error('Profile not found.');
  profile.full_name = fullName.trim();
  profile.updated_at = new Date().toISOString();
  addAudit(db, userId, 'profile_updated', 'profile', userId);
  writeLocalDb(db);
  return profile;
}

export function localUpdatePreferences(
  userId: string,
  updates: Partial<{ theme: ThemePreference; language: LanguagePreference }>
): UserPreferences {
  const db = readLocalDb();
  let pref = db.user_preferences.find((p) => p.user_id === userId);
  if (!pref) {
    pref = { user_id: userId, theme: 'system', language: 'en', updated_at: new Date().toISOString() };
    db.user_preferences.push(pref);
  }
  if (updates.theme) pref.theme = updates.theme;
  if (updates.language) pref.language = updates.language;
  pref.updated_at = new Date().toISOString();
  writeLocalDb(db);
  return pref;
}

export function localUpdateBusiness(
  businessId: string,
  actorId: string,
  updates: {
    business_name: string;
    category: string;
    municipality: string;
    description?: string | null;
    logo_url?: string | null;
  }
): Business {
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === businessId);
  if (!biz) throw new Error('Business record not found.');
  if (biz.owner_id !== actorId) {
    throw new Error('You do not have permission to edit this business.');
  }
  biz.business_name = updates.business_name.trim();
  biz.category = updates.category;
  biz.municipality = updates.municipality;
  biz.description = updates.description ? updates.description.trim() : null;
  if (updates.logo_url !== undefined) biz.logo_url = updates.logo_url;
  biz.updated_at = new Date().toISOString();

  addAudit(db, actorId, 'business_profile_updated', 'business', biz.id, biz.id, biz.business_name);
  writeLocalDb(db);
  return biz;
}

export function localUpdateBusinessPlan(
  businessId: string,
  actorId: string,
  plan: SubscriptionPlanId
): Business {
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === businessId);
  if (!biz || biz.owner_id !== actorId) throw new Error('Business not found or unauthorized.');
  biz.subscription_plan = plan;
  biz.updated_at = new Date().toISOString();
  addAudit(db, actorId, 'subscription_plan_changed', 'business', biz.id, biz.id, `Plan set to ${plan}`);
  writeLocalDb(db);
  return biz;
}

// =============================================================================
// Phase 2: Super Admin Operations
// =============================================================================
export function localAdminSetBusinessStatus(
  adminId: string,
  businessId: string,
  status: BusinessStatus
): Business {
  const db = readLocalDb();
  const isAdmin = db.user_roles.some((r) => r.user_id === adminId && r.role === 'super_admin');
  if (!isAdmin) throw new Error('Super Admin authorization required.');

  const biz = db.businesses.find((b) => b.id === businessId);
  if (!biz) throw new Error('Business not found.');
  biz.status = status;
  biz.updated_at = new Date().toISOString();

  const label =
    status === 'active' ? 'approved and activated' : status === 'suspended' ? 'suspended' : 'set to pending';
  addNotification(
    db,
    biz.owner_id,
    `Business ${status === 'active' ? 'approved' : status === 'suspended' ? 'suspended' : 'updated'}`,
    `${biz.business_name} has been ${label} by a platform administrator.`
  );
  addAudit(db, adminId, `business_status_${status}`, 'business', biz.id, biz.id, biz.business_name);
  writeLocalDb(db);
  return biz;
}

// =============================================================================
// Phase 3: Branch Management
// =============================================================================
export function localCreateBranch(
  actorId: string,
  businessId: string,
  input: { branch_name: string; municipality: string; address: string; phone?: string }
): BusinessBranch {
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === businessId && b.owner_id === actorId);
  if (!biz) throw new Error('Business not found or unauthorized.');

  const branch: BusinessBranch = {
    id: generateId(),
    business_id: businessId,
    branch_name: input.branch_name.trim(),
    municipality: input.municipality,
    address: input.address.trim(),
    phone: input.phone?.trim() || null,
    is_active: true,
    created_at: new Date().toISOString(),
  };
  db.branches.push(branch);
  addAudit(db, actorId, 'branch_created', 'branch', branch.id, businessId, branch.branch_name);
  writeLocalDb(db);
  return branch;
}

export function localToggleBranch(actorId: string, branchId: string): BusinessBranch {
  const db = readLocalDb();
  const branch = db.branches.find((b) => b.id === branchId);
  if (!branch) throw new Error('Branch not found.');
  const biz = db.businesses.find((b) => b.id === branch.business_id && b.owner_id === actorId);
  if (!biz) throw new Error('Unauthorized.');
  branch.is_active = !branch.is_active;
  writeLocalDb(db);
  return branch;
}

export function localDeleteBranch(actorId: string, branchId: string): void {
  const db = readLocalDb();
  const branch = db.branches.find((b) => b.id === branchId);
  if (!branch) return;
  const biz = db.businesses.find((b) => b.id === branch.business_id && b.owner_id === actorId);
  if (!biz) throw new Error('Unauthorized.');
  db.branches = db.branches.filter((b) => b.id !== branchId);
  addAudit(db, actorId, 'branch_deleted', 'branch', branchId, biz.id, branch.branch_name);
  writeLocalDb(db);
}

// =============================================================================
// Phase 4: Loyalty Card Designer
// =============================================================================
export function localCreateLoyaltyProgram(
  actorId: string,
  businessId: string,
  input: {
    title: string;
    description: string;
    target_stamps: number;
    reward_title: string;
    reward_description: string;
    card_theme: CardTheme;
    branch_id: string | null;
    expiry_days: number | null;
  }
): LoyaltyCardProgram {
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === businessId && b.owner_id === actorId);
  if (!biz) throw new Error('Business not found or unauthorized.');

  const now = new Date().toISOString();
  const program: LoyaltyCardProgram = {
    id: generateId(),
    business_id: businessId,
    branch_id: input.branch_id,
    title: input.title.trim(),
    description: input.description.trim(),
    target_stamps: Math.min(15, Math.max(3, Number(input.target_stamps) || 10)),
    reward_title: input.reward_title.trim(),
    reward_description: input.reward_description.trim(),
    card_theme: input.card_theme,
    join_code: randomCode('SN', 5),
    expiry_days: input.expiry_days,
    is_active: true,
    created_at: now,
    updated_at: now,
  };
  db.loyalty_programs.unshift(program);
  addAudit(db, actorId, 'loyalty_card_created', 'loyalty_program', program.id, businessId, program.title);
  writeLocalDb(db);
  return program;
}

export function localToggleLoyaltyProgram(actorId: string, programId: string): LoyaltyCardProgram {
  const db = readLocalDb();
  const prog = db.loyalty_programs.find((p) => p.id === programId);
  if (!prog) throw new Error('Loyalty card program not found.');
  const biz = db.businesses.find((b) => b.id === prog.business_id && b.owner_id === actorId);
  if (!biz) throw new Error('Unauthorized.');
  prog.is_active = !prog.is_active;
  prog.updated_at = new Date().toISOString();
  writeLocalDb(db);
  return prog;
}

export function localDeleteLoyaltyProgram(actorId: string, programId: string): void {
  const db = readLocalDb();
  const prog = db.loyalty_programs.find((p) => p.id === programId);
  if (!prog) return;
  const biz = db.businesses.find((b) => b.id === prog.business_id && b.owner_id === actorId);
  if (!biz) throw new Error('Unauthorized.');
  db.loyalty_programs = db.loyalty_programs.filter((p) => p.id !== programId);
  db.enrollments = db.enrollments.filter((e) => e.program_id !== programId);
  addAudit(db, actorId, 'loyalty_card_deleted', 'loyalty_program', programId, biz.id, prog.title);
  writeLocalDb(db);
}

// =============================================================================
// Phase 5: Customer Loyalty Wallet Enrollment
// =============================================================================
export function localJoinLoyaltyProgram(
  customerId: string,
  programId: string
): CustomerCardEnrollment {
  const db = readLocalDb();
  const prog = db.loyalty_programs.find((p) => p.id === programId && p.is_active);
  if (!prog) throw new Error('This loyalty card program is no longer active.');
  const biz = db.businesses.find((b) => b.id === prog.business_id);
  if (!biz) throw new Error('Business not found.');

  const existing = db.enrollments.find(
    (e) => e.customer_id === customerId && e.program_id === programId
  );
  if (existing) return existing;

  const enrollment: CustomerCardEnrollment = {
    id: generateId(),
    customer_id: customerId,
    business_id: biz.id,
    program_id: prog.id,
    current_stamps: 0,
    total_stamps_earned: 0,
    rewards_earned: 0,
    joined_at: new Date().toISOString(),
    last_stamped_at: null,
  };
  db.enrollments.unshift(enrollment);
  addNotification(
    db,
    customerId,
    `Joined ${biz.business_name}`,
    `You added "${prog.title}" to your loyalty wallet.`
  );
  addAudit(db, customerId, 'customer_joined_card', 'enrollment', enrollment.id, biz.id, prog.title);
  writeLocalDb(db);
  return enrollment;
}

export function localJoinByCode(customerId: string, rawCode: string): CustomerCardEnrollment {
  const db = readLocalDb();
  const clean = rawCode.trim().toUpperCase();
  const prog = db.loyalty_programs.find(
    (p) => p.join_code.toUpperCase() === clean && p.is_active
  );
  if (!prog) {
    throw new Error('No active loyalty card found for that join code.');
  }
  return localJoinLoyaltyProgram(customerId, prog.id);
}

// =============================================================================
// Phase 6 & 7: QR Stamping & Automatic Reward Unlock / Redemption
// =============================================================================
export function localIssueStamp(params: {
  actorId: string;
  businessId: string;
  programId: string;
  customerIdentifier: string;
  stampCount: number;
  note?: string;
}): { enrollment: CustomerCardEnrollment; unlockedVouchers: RewardVoucher[]; customerName: string } {
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === params.businessId && b.owner_id === params.actorId);
  if (!biz) throw new Error('Unauthorized business access.');

  const prog = db.loyalty_programs.find(
    (p) => p.id === params.programId && p.business_id === biz.id
  );
  if (!prog) throw new Error('Loyalty card program not found.');

  // Resolve customer from member QR pass string, user ID, or email
  const cleaned = params.customerIdentifier.trim().replace(/^sulitngani:member:/i, '');
  const user = db.users.find(
    (u) => u.id === cleaned || u.email === cleaned.toLowerCase()
  );
  if (!user) {
    throw new Error('Customer not found. Enter a valid customer email or scan their Member QR Pass.');
  }
  const customerProfile = db.profiles.find((p) => p.id === user.id);

  let enrollment = db.enrollments.find(
    (e) => e.customer_id === user.id && e.program_id === prog.id
  );
  const now = new Date().toISOString();

  if (!enrollment) {
    enrollment = {
      id: generateId(),
      customer_id: user.id,
      business_id: biz.id,
      program_id: prog.id,
      current_stamps: 0,
      total_stamps_earned: 0,
      rewards_earned: 0,
      joined_at: now,
      last_stamped_at: null,
    };
    db.enrollments.unshift(enrollment);
  }

  const count = Math.min(10, Math.max(1, Math.floor(params.stampCount)));
  enrollment.current_stamps += count;
  enrollment.total_stamps_earned += count;
  enrollment.last_stamped_at = now;

  db.stamp_transactions.unshift({
    id: generateId(),
    enrollment_id: enrollment.id,
    customer_id: user.id,
    business_id: biz.id,
    program_id: prog.id,
    actor_id: params.actorId,
    type: count > 1 ? 'bonus_stamp' : 'stamp_added',
    stamp_delta: count,
    note: params.note?.trim() || null,
    created_at: now,
  });

  const unlockedVouchers: RewardVoucher[] = [];
  while (enrollment.current_stamps >= prog.target_stamps) {
    enrollment.current_stamps -= prog.target_stamps;
    enrollment.rewards_earned += 1;

    const voucher: RewardVoucher = {
      id: generateId(),
      enrollment_id: enrollment.id,
      customer_id: user.id,
      business_id: biz.id,
      program_id: prog.id,
      reward_title: prog.reward_title,
      redemption_code: randomCode('RWD', 6),
      status: 'unlocked',
      unlocked_at: now,
      redeemed_at: null,
      redeemed_by: null,
    };
    db.reward_vouchers.unshift(voucher);
    unlockedVouchers.push(voucher);

    db.stamp_transactions.unshift({
      id: generateId(),
      enrollment_id: enrollment.id,
      customer_id: user.id,
      business_id: biz.id,
      program_id: prog.id,
      actor_id: params.actorId,
      type: 'reward_unlocked',
      stamp_delta: 0,
      note: `Unlocked reward: ${prog.reward_title} (${voucher.redemption_code})`,
      created_at: now,
    });
  }

  addNotification(
    db,
    user.id,
    unlockedVouchers.length > 0
      ? `Reward unlocked at ${biz.business_name}!`
      : `+${count} stamp${count > 1 ? 's' : ''} from ${biz.business_name}`,
    unlockedVouchers.length > 0
      ? `You earned "${prog.reward_title}". Open My Rewards to show your redemption code.`
      : `You now have ${enrollment.current_stamps}/${prog.target_stamps} stamps on "${prog.title}".`
  );

  addAudit(
    db,
    params.actorId,
    'stamp_issued',
    'enrollment',
    enrollment.id,
    biz.id,
    `+${count} stamp(s) to ${customerProfile?.full_name || user.email} on ${prog.title}`
  );

  writeLocalDb(db);
  return {
    enrollment,
    unlockedVouchers,
    customerName: customerProfile?.full_name || user.email,
  };
}

export function localRedeemVoucher(
  actorId: string,
  businessId: string,
  redemptionCodeOrId: string
): RewardVoucher {
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === businessId && b.owner_id === actorId);
  if (!biz) throw new Error('Unauthorized business access.');

  const cleaned = redemptionCodeOrId.trim().toUpperCase();
  const voucher = db.reward_vouchers.find(
    (v) =>
      v.business_id === biz.id &&
      (v.id === redemptionCodeOrId || v.redemption_code.toUpperCase() === cleaned)
  );
  if (!voucher) throw new Error('Reward redemption code not found for this business.');
  if (voucher.status === 'redeemed') throw new Error('This reward voucher has already been redeemed.');

  const now = new Date().toISOString();
  voucher.status = 'redeemed';
  voucher.redeemed_at = now;
  voucher.redeemed_by = actorId;

  db.stamp_transactions.unshift({
    id: generateId(),
    enrollment_id: voucher.enrollment_id,
    customer_id: voucher.customer_id,
    business_id: biz.id,
    program_id: voucher.program_id,
    actor_id: actorId,
    type: 'reward_redeemed',
    stamp_delta: 0,
    note: `Redeemed: ${voucher.reward_title} (${voucher.redemption_code})`,
    created_at: now,
  });

  addNotification(
    db,
    voucher.customer_id,
    'Reward redeemed',
    `"${voucher.reward_title}" at ${biz.business_name} has been redeemed. Enjoy!`
  );
  addAudit(
    db,
    actorId,
    'reward_redeemed',
    'reward_voucher',
    voucher.id,
    biz.id,
    `${voucher.reward_title} (${voucher.redemption_code})`
  );

  writeLocalDb(db);
  return voucher;
}

// =============================================================================
// Phase 8: Promotions & Coupons
// =============================================================================
export function localCreatePromotion(
  actorId: string,
  businessId: string,
  input: {
    title: string;
    description: string;
    promo_type: PromotionType;
    coupon_code: string;
    discount_label: string;
    expires_at: string | null;
  }
): Promotion {
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === businessId && b.owner_id === actorId);
  if (!biz) throw new Error('Unauthorized.');

  const promo: Promotion = {
    id: generateId(),
    business_id: businessId,
    title: input.title.trim(),
    description: input.description.trim(),
    promo_type: input.promo_type,
    coupon_code: input.coupon_code.trim().toUpperCase() || randomCode('PROMO', 5),
    discount_label: input.discount_label.trim(),
    expires_at: input.expires_at,
    is_active: true,
    created_at: new Date().toISOString(),
  };
  db.promotions.unshift(promo);
  addAudit(db, actorId, 'promotion_created', 'promotion', promo.id, businessId, promo.title);
  writeLocalDb(db);
  return promo;
}

export function localTogglePromotion(actorId: string, promoId: string): void {
  const db = readLocalDb();
  const promo = db.promotions.find((p) => p.id === promoId);
  if (!promo) return;
  const biz = db.businesses.find((b) => b.id === promo.business_id && b.owner_id === actorId);
  if (!biz) throw new Error('Unauthorized.');
  promo.is_active = !promo.is_active;
  writeLocalDb(db);
}

export function localDeletePromotion(actorId: string, promoId: string): void {
  const db = readLocalDb();
  const promo = db.promotions.find((p) => p.id === promoId);
  if (!promo) return;
  const biz = db.businesses.find((b) => b.id === promo.business_id && b.owner_id === actorId);
  if (!biz) throw new Error('Unauthorized.');
  db.promotions = db.promotions.filter((p) => p.id !== promoId);
  writeLocalDb(db);
}

// =============================================================================
// Notifications & Maintenance
// =============================================================================
export function localMarkAllNotificationsRead(userId: string): void {
  const db = readLocalDb();
  db.notifications.forEach((n) => {
    if (n.user_id === userId) n.read = true;
  });
  writeLocalDb(db);
}

export function exportLocalDbAsJson(): string {
  const db = readLocalDb();
  let adminExtensions: Record<string, unknown> | null = null;
  let businessExtensions: Record<string, unknown> | null = null;
  let loyaltyExtensions: Record<string, unknown> | null = null;
  try {
    const rawAdmin = localStorage.getItem('sulitngani_admin_ext_v1');
    if (rawAdmin) adminExtensions = JSON.parse(rawAdmin) as Record<string, unknown>;
    const rawBiz = localStorage.getItem('sulitngani_business_ext_v1');
    if (rawBiz) {
      const parsed = JSON.parse(rawBiz) as Record<string, unknown>;
      if (Array.isArray(parsed.invitations)) {
        parsed.invitations = parsed.invitations.map((inv: Record<string, unknown>) => {
          const { token_hash: _stripped, ...rest } = inv;
          void _stripped;
          return rest;
        });
      }
      businessExtensions = parsed;
    }
    const rawLoyalty = localStorage.getItem('sulitngani_loyalty_campaigns_v1');
    if (rawLoyalty) loyaltyExtensions = JSON.parse(rawLoyalty) as Record<string, unknown>;
  } catch {
    adminExtensions = null;
  }
  let customerExtensions: Record<string, unknown> | null = null;
  try {
    const parseArr = (k: string) => {
      const raw = localStorage.getItem(k);
      return raw ? (JSON.parse(raw) as unknown) : [];
    };
    customerExtensions = {
      customer_profiles: parseArr('sulitngani_customer_profiles_v1'),
      customer_wallet_cards: parseArr('sulitngani_customer_wallet_v1'),
      customer_notifications: parseArr('sulitngani_customer_notifications_v1'),
      customer_preferences: parseArr('sulitngani_customer_preferences_v1'),
      customer_deletion_requests: parseArr('sulitngani_customer_deletion_requests_v1'),
    };
  } catch {
    customerExtensions = null;
  }
  let stampTransactions: unknown[] = [];
  try {
    const rawStamp = localStorage.getItem('sulitngani_stamp_engine_v1');
    if (rawStamp) {
      const parsed = JSON.parse(rawStamp) as { transactions?: unknown[] };
      // Never export QR sessions or token hashes
      stampTransactions = Array.isArray(parsed.transactions) ? parsed.transactions : [];
    }
  } catch {
    stampTransactions = [];
  }
  let loyaltyRewards: unknown[] = [];
  let rewardRedemptions: unknown[] = [];
  try {
    const rawReward = localStorage.getItem('sulitngani_reward_engine_v1');
    if (rawReward) {
      const parsed = JSON.parse(rawReward) as { rewards?: unknown[]; redemptions?: unknown[] };
      // Never export claim_sessions or claim token/manual code hashes
      loyaltyRewards = Array.isArray(parsed.rewards) ? parsed.rewards : [];
      rewardRedemptions = Array.isArray(parsed.redemptions) ? parsed.redemptions : [];
    }
  } catch {
    loyaltyRewards = [];
    rewardRedemptions = [];
  }
  let promoExport: Record<string, unknown> | null = null;
  try {
    const rawPromo = localStorage.getItem('sulitngani_promo_engine_v1');
    if (rawPromo) {
      const parsed = JSON.parse(rawPromo) as Record<string, unknown>;
      // Never export coupon claim_sessions or raw/hashed secrets
      promoExport = {
        promotions: Array.isArray(parsed.promotions) ? parsed.promotions : [],
        customer_coupons: Array.isArray(parsed.coupons) ? parsed.coupons : [],
        coupon_redemption_ledger: Array.isArray(parsed.redemptions) ? parsed.redemptions : [],
        referral_campaigns: Array.isArray(parsed.referral_campaigns) ? parsed.referral_campaigns : [],
        referral_transactions: Array.isArray(parsed.referrals) ? parsed.referrals : [],
      };
    }
  } catch {
    promoExport = null;
  }
  // Strip password hashes and salts from backup exports
  const safeExport = {
    exported_at: new Date().toISOString(),
    schema_version: 'sulitngani-local-v8',
    profiles: db.profiles,
    user_roles: db.user_roles,
    businesses: db.businesses,
    business_members: db.business_members,
    branches: db.branches,
    loyalty_programs: db.loyalty_programs,
    enrollments: db.enrollments,
    stamp_transactions: db.stamp_transactions,
    reward_vouchers: db.reward_vouchers,
    promotions: db.promotions,
    referrals: db.referrals,
    audit_logs: db.audit_logs,
    admin_extensions: adminExtensions,
    business_extensions: businessExtensions,
    loyalty_extensions: loyaltyExtensions,
    customer_extensions: customerExtensions,
    stamp_ledger_transactions: stampTransactions,
    loyalty_rewards: loyaltyRewards,
    reward_redemption_ledger: rewardRedemptions,
    promotion_extensions: promoExport,
  };
  return JSON.stringify(safeExport, null, 2);
}

export function resetLocalDb(): void {
  localStorage.removeItem(DB_STORAGE_KEY);
  localStorage.removeItem(SESSION_STORAGE_KEY);
  localStorage.removeItem('sulitngani_admin_ext_v1');
  localStorage.removeItem('sulitngani_business_ext_v1');
  localStorage.removeItem('sulitngani_loyalty_campaigns_v1');
  localStorage.removeItem('sulitngani_customer_profiles_v1');
  localStorage.removeItem('sulitngani_customer_wallet_v1');
  localStorage.removeItem('sulitngani_customer_notifications_v1');
  localStorage.removeItem('sulitngani_customer_preferences_v1');
  localStorage.removeItem('sulitngani_customer_deletion_requests_v1');
  localStorage.removeItem('sulitngani_stamp_engine_v1');
  localStorage.removeItem('sulitngani_reward_engine_v1');
  localStorage.removeItem('sulitngani_promo_engine_v1');
  window.dispatchEvent(new CustomEvent(DB_EVENT));
}
