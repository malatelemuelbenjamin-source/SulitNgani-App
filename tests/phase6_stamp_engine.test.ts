import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

// Lightweight in-memory localStorage & window event polyfill for Node execution
const storageMap = new Map<string, string>();
const localStorageShim: Storage = {
  get length() {
    return storageMap.size;
  },
  clear() {
    storageMap.clear();
  },
  getItem(key: string) {
    return storageMap.has(key) ? storageMap.get(key)! : null;
  },
  key(index: number) {
    return Array.from(storageMap.keys())[index] ?? null;
  },
  removeItem(key: string) {
    storageMap.delete(key);
  },
  setItem(key: string, value: string) {
    storageMap.set(key, String(value));
  },
};

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageShim,
  configurable: true,
});

if (typeof globalThis.CustomEvent === 'undefined') {
  class SimpleCustomEvent<T = unknown> extends Event {
    detail: T;
    constructor(type: string, params?: CustomEventInit<T>) {
      super(type);
      this.detail = params?.detail as T;
    }
  }
  Object.defineProperty(globalThis, 'CustomEvent', {
    value: SimpleCustomEvent,
    configurable: true,
  });
}

if (typeof globalThis.window === 'undefined') {
  Object.defineProperty(globalThis, 'window', {
    value: {
      location: { origin: 'http://localhost:3000' },
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    configurable: true,
  });
}

import {
  createDefaultCardDesign,
  createDefaultRewardConfig,
  createDefaultStampConfig,
} from '../src/config/loyaltyThemes.ts';
import { LOYALTY_STORAGE_KEY } from '../src/services/loyalty/loyaltyCampaignRepository.ts';
import { enrollCustomerInCampaign } from '../src/services/customer/customerEnrollmentService.ts';
import { listCustomerWalletCardsSync } from '../src/services/customer/customerWalletService.ts';
import { listCustomerNotificationsSync } from '../src/services/customer/customerNotificationService.ts';
import {
  createCustomerQrSession,
  revokeCustomerQrSession,
} from '../src/services/stamp/qrSessionService.ts';
import { validateCustomerQrSession } from '../src/services/stamp/qrScannerService.ts';
import { issueLoyaltyStamp } from '../src/services/stamp/stampTransactionService.ts';
import { reverseLoyaltyStamp } from '../src/services/stamp/stampReversalService.ts';
import {
  fetchBusinessStampHistory,
  fetchCustomerStampHistory,
} from '../src/services/stamp/stampHistoryService.ts';
import {
  STAMP_STORAGE_KEY,
  readLocalStampStore,
  writeLocalStampStore,
} from '../src/services/stamp/stampStorage.ts';
import { exportLocalDbAsJson, getLocalUserSummary } from '../src/services/localDb.ts';
import { getDashboardPathForRoles } from '../src/services/accountService.ts';

const OWNER_A = 'owner-a-uuid';
const OWNER_B = 'owner-b-uuid';
const STAFF_CASHIER_A = 'staff-cashier-a';
const STAFF_MANAGER_A = 'staff-manager-a';
const STAFF_VIEWER_A = 'staff-viewer-a';
const STAFF_OTHER_BRANCH = 'staff-branch-2';
const CUSTOMER_A = 'cust-a-uuid';
const CUSTOMER_B = 'cust-b-uuid';

const BIZ_A = 'biz-a-uuid';
const BIZ_B = 'biz-b-uuid';
const BRANCH_A1 = 'branch-a1-uuid';
const BRANCH_A2 = 'branch-a2-uuid';
const BRANCH_B1 = 'branch-b1-uuid';

const CAMP_A = 'camp-a-uuid';
const CAMP_MIN_PHP = 'camp-min-php-uuid';
const CAMP_PAUSED = 'camp-paused-uuid';
const CAMP_EXPIRED = 'camp-expired-uuid';
const CAMP_ARCHIVED = 'camp-archived-uuid';
const VER_A = 'ver-a-uuid';
const VER_MIN_PHP = 'ver-min-php-uuid';

function seedPhase6Fixture() {
  localStorage.clear();
  const now = new Date().toISOString();
  const lastWeek = new Date(Date.now() - 86_400_000 * 7).toISOString();
  const yesterday = new Date(Date.now() - 86_400_000 * 2).toISOString();

  const localDb = {
    users: [
      {
        id: STAFF_CASHIER_A,
        email: 'cashier@test.ph',
        password_hash: 'h',
        password_salt: 's',
        email_confirmed_at: now,
        created_at: now,
      },
    ],
    profiles: [
      { id: OWNER_A, email: 'ownera@test.ph', full_name: 'Owner A', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: OWNER_B, email: 'ownerb@test.ph', full_name: 'Owner B', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: STAFF_CASHIER_A, email: 'cashier@test.ph', full_name: 'Cashier Ana', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: STAFF_MANAGER_A, email: 'manager@test.ph', full_name: 'Manager Ben', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: STAFF_VIEWER_A, email: 'viewer@test.ph', full_name: 'Viewer Clara', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: STAFF_OTHER_BRANCH, email: 'other@test.ph', full_name: 'Branch2 Dan', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: CUSTOMER_A, email: 'custA@test.ph', full_name: 'Maria Santos', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: CUSTOMER_B, email: 'custB@test.ph', full_name: 'Juan Cruz', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
    ],
    user_roles: [
      { id: 'r1', user_id: OWNER_A, role: 'business_owner', created_at: now },
      { id: 'r2', user_id: OWNER_B, role: 'business_owner', created_at: now },
      { id: 'r3', user_id: STAFF_CASHIER_A, role: 'staff', created_at: now },
      { id: 'r4', user_id: STAFF_MANAGER_A, role: 'staff', created_at: now },
      { id: 'r5', user_id: STAFF_VIEWER_A, role: 'staff', created_at: now },
      { id: 'r6', user_id: STAFF_OTHER_BRANCH, role: 'staff', created_at: now },
      { id: 'r7', user_id: CUSTOMER_A, role: 'customer', created_at: now },
      { id: 'r8', user_id: CUSTOMER_B, role: 'customer', created_at: now },
    ],
    businesses: [
      {
        id: BIZ_A,
        owner_id: OWNER_A,
        business_name: 'Kapehan sa Boac',
        business_slug: 'kapehan-sa-boac',
        category: 'Cafe & Coffee',
        municipality: 'Boac',
        province: 'Marinduque',
        country: 'Philippines',
        logo_url: null,
        description: 'Local coffee shop',
        status: 'active',
        subscription_plan: 'growth',
        created_at: now,
        updated_at: now,
      },
      {
        id: BIZ_B,
        owner_id: OWNER_B,
        business_name: 'Gasan Bakery',
        business_slug: 'gasan-bakery',
        category: 'Bakery',
        municipality: 'Gasan',
        province: 'Marinduque',
        country: 'Philippines',
        logo_url: null,
        description: 'Fresh breads',
        status: 'active',
        subscription_plan: 'free',
        created_at: now,
        updated_at: now,
      },
    ],
    business_members: [],
    branches: [
      { id: BRANCH_A1, business_id: BIZ_A, branch_name: 'Boac Poblacion', municipality: 'Boac', address: 'Rizal St', phone: null, is_active: true, created_at: now },
      { id: BRANCH_A2, business_id: BIZ_A, branch_name: 'Boac Market', municipality: 'Boac', address: 'Market Rd', phone: null, is_active: true, created_at: now },
      { id: BRANCH_B1, business_id: BIZ_B, branch_name: 'Gasan Town', municipality: 'Gasan', address: 'Main Rd', phone: null, is_active: true, created_at: now },
    ],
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
  localStorage.setItem('sulitngani_local_db_v1', JSON.stringify(localDb));

  const businessExt = {
    branch_meta: [],
    business_settings: [],
    onboarding_drafts: [],
    staff_records: [
      {
        id: 'sr-cashier',
        business_id: BIZ_A,
        user_id: STAFF_CASHIER_A,
        full_name: 'Cashier Ana',
        email: 'cashier@test.ph',
        role: 'cashier',
        status: 'active',
        assigned_branch_ids: [BRANCH_A1],
        joined_at: now,
        updated_at: now,
      },
      {
        id: 'sr-manager',
        business_id: BIZ_A,
        user_id: STAFF_MANAGER_A,
        full_name: 'Manager Ben',
        email: 'manager@test.ph',
        role: 'branch_manager',
        status: 'active',
        assigned_branch_ids: [BRANCH_A1],
        joined_at: now,
        updated_at: now,
      },
      {
        id: 'sr-viewer',
        business_id: BIZ_A,
        user_id: STAFF_VIEWER_A,
        full_name: 'Viewer Clara',
        email: 'viewer@test.ph',
        role: 'viewer',
        status: 'active',
        assigned_branch_ids: [BRANCH_A1],
        joined_at: now,
        updated_at: now,
      },
      {
        id: 'sr-b2',
        business_id: BIZ_A,
        user_id: STAFF_OTHER_BRANCH,
        full_name: 'Branch2 Dan',
        email: 'other@test.ph',
        role: 'cashier',
        status: 'active',
        assigned_branch_ids: [BRANCH_A2],
        joined_at: now,
        updated_at: now,
      },
    ],
    staff_invitations: [],
    activity_logs: [],
  };
  localStorage.setItem('sulitngani_business_ext_v1', JSON.stringify(businessExt));

  const adminStore = {
    verification_requests: [
      { id: 'v-a', business_id: BIZ_A, status: 'approved', submitted_at: now, reviewed_at: now },
      { id: 'v-b', business_id: BIZ_B, status: 'approved', submitted_at: now, reviewed_at: now },
    ],
    municipalities: [],
    provinces: [],
    plans: [],
    subscriptions: [],
    broadcasts: [],
    audit_logs: [],
    settings: {},
  };
  localStorage.setItem('sulitngani_admin_v1', JSON.stringify(adminStore));

  const design = createDefaultCardDesign('emerald_classic');
  const stampCfg = createDefaultStampConfig();
  const freeReward = createDefaultRewardConfig();
  freeReward.reward_type = 'free_product';
  freeReward.reward_name = 'Free Iced Coffee';
  freeReward.product_or_service_details = 'Free Iced Coffee';
  freeReward.minimum_purchase_php = 0;

  const minPhpReward = createDefaultRewardConfig();
  minPhpReward.reward_type = 'free_product';
  minPhpReward.reward_name = 'Free Pastry';
  minPhpReward.product_or_service_details = 'Free Pastry';
  minPhpReward.minimum_purchase_php = 150;

  const loyaltyStore = {
    campaigns: [
      {
        id: CAMP_A,
        business_id: BIZ_A,
        name: 'Coffee Club (3 Stamps)',
        description: 'Collect 3 stamps for a free coffee.',
        status: 'published',
        design_config: design,
        stamp_config: stampCfg,
        reward_config: freeReward,
        required_stamps: 3,
        no_expiration: true,
        starts_at: lastWeek,
        ends_at: null,
        published_at: lastWeek,
        created_at: lastWeek,
        updated_at: lastWeek,
      },
      {
        id: CAMP_MIN_PHP,
        business_id: BIZ_A,
        name: 'Pastry Card (Min ₱150)',
        description: 'Minimum ₱150 purchase required per stamp.',
        status: 'published',
        design_config: design,
        stamp_config: stampCfg,
        reward_config: minPhpReward,
        required_stamps: 4,
        no_expiration: true,
        starts_at: lastWeek,
        ends_at: null,
        published_at: lastWeek,
        created_at: lastWeek,
        updated_at: lastWeek,
      },
      {
        id: CAMP_PAUSED,
        business_id: BIZ_A,
        name: 'Paused Promo Card',
        description: '',
        status: 'paused',
        design_config: design,
        stamp_config: stampCfg,
        reward_config: freeReward,
        required_stamps: 5,
        no_expiration: true,
        starts_at: lastWeek,
        ends_at: null,
        published_at: lastWeek,
        created_at: lastWeek,
        updated_at: now,
      },
      {
        id: CAMP_EXPIRED,
        business_id: BIZ_A,
        name: 'Expired Holiday Card',
        description: '',
        status: 'published',
        design_config: design,
        stamp_config: stampCfg,
        reward_config: freeReward,
        required_stamps: 5,
        no_expiration: false,
        starts_at: lastWeek,
        ends_at: yesterday,
        published_at: lastWeek,
        created_at: lastWeek,
        updated_at: now,
      },
      {
        id: CAMP_ARCHIVED,
        business_id: BIZ_A,
        name: 'Archived Old Card',
        description: '',
        status: 'archived',
        design_config: design,
        stamp_config: stampCfg,
        reward_config: freeReward,
        required_stamps: 5,
        no_expiration: true,
        starts_at: lastWeek,
        ends_at: null,
        published_at: lastWeek,
        created_at: lastWeek,
        updated_at: now,
      },
    ],
    campaign_branches: [
      { id: 'cb-1', campaign_id: CAMP_A, business_id: BIZ_A, branch_id: BRANCH_A1 },
      { id: 'cb-2', campaign_id: CAMP_MIN_PHP, business_id: BIZ_A, branch_id: BRANCH_A1 },
      { id: 'cb-3', campaign_id: CAMP_PAUSED, business_id: BIZ_A, branch_id: BRANCH_A1 },
      { id: 'cb-4', campaign_id: CAMP_EXPIRED, business_id: BIZ_A, branch_id: BRANCH_A1 },
      { id: 'cb-5', campaign_id: CAMP_ARCHIVED, business_id: BIZ_A, branch_id: BRANCH_A1 },
    ],
    campaign_versions: [
      {
        id: VER_A,
        campaign_id: CAMP_A,
        business_id: BIZ_A,
        version_number: 1,
        configuration_snapshot: {
          name: 'Coffee Club (3 Stamps)',
          description: 'Collect 3 stamps for a free coffee.',
          design_config: design,
          stamp_config: stampCfg,
          reward_config: freeReward,
          required_stamps: 3,
          no_expiration: true,
          starts_at: lastWeek,
          ends_at: null,
        },
        created_at: lastWeek,
      },
      {
        id: VER_MIN_PHP,
        campaign_id: CAMP_MIN_PHP,
        business_id: BIZ_A,
        version_number: 1,
        configuration_snapshot: {
          name: 'Pastry Card (Min ₱150)',
          description: 'Minimum ₱150 purchase required per stamp.',
          design_config: design,
          stamp_config: stampCfg,
          reward_config: minPhpReward,
          required_stamps: 4,
          no_expiration: true,
          starts_at: lastWeek,
          ends_at: null,
        },
        created_at: lastWeek,
      },
    ],
    lifecycle_events: [],
  };
  localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(loyaltyStore));

  // Minimal customer profiles
  localStorage.setItem(
    'sulitngani_customer_profiles_v1',
    JSON.stringify([
      {
        id: 'cp-a',
        user_id: CUSTOMER_A,
        full_name: 'Maria Santos',
        avatar_url: null,
        municipality_id: null,
        municipality_name: 'Boac',
        province_name: 'Marinduque',
        barangay: null,
        phone: null,
        onboarding_completed: true,
        terms_accepted_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: 'cp-b',
        user_id: CUSTOMER_B,
        full_name: 'Juan Cruz',
        avatar_url: null,
        municipality_id: null,
        municipality_name: 'Gasan',
        province_name: 'Marinduque',
        barangay: null,
        phone: null,
        onboarding_completed: true,
        terms_accepted_at: now,
        created_at: now,
        updated_at: now,
      },
    ])
  );
}

describe('Phase 6 — QR Scanning & Digital Stamp Engine', () => {
  beforeEach(() => {
    seedPhase6Fixture();
  });

  it('creates short-lived single-use opaque QR sessions with hashed storage only and revokes prior session', async () => {
    const { wallet_card } = await enrollCustomerInCampaign({
      customerId: CUSTOMER_A,
      roles: ['customer'],
      campaignId: CAMP_A,
    });

    const first = await createCustomerQrSession({
      customerId: CUSTOMER_A,
      walletCardId: wallet_card.id,
    });
    assert.ok(first.qr_token.startsWith('snq_'));
    assert.match(first.manual_code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    assert.equal(first.validity_seconds, 60);

    // Raw token MUST NEVER be stored in localStorage
    const rawStorage = localStorage.getItem(STAMP_STORAGE_KEY) || '';
    assert.equal(rawStorage.includes(first.qr_token), false);
    assert.equal(rawStorage.includes(first.manual_code), false);

    // Customer B cannot generate QR for Customer A's wallet card
    await assert.rejects(
      () => createCustomerQrSession({ customerId: CUSTOMER_B, walletCardId: wallet_card.id }),
      /not found|do not own|permission/i
    );

    // Generating a second session revokes the first unused session
    const second = await createCustomerQrSession({
      customerId: CUSTOMER_A,
      walletCardId: wallet_card.id,
    });
    assert.notEqual(first.session_id, second.session_id);
    await assert.rejects(
      () =>
        validateCustomerQrSession({
          actorId: STAFF_CASHIER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          codeOrToken: first.qr_token,
          inputType: 'qr',
        }),
      /revoked/i
    );

    // Explicit revoke invalidates the active session too
    await revokeCustomerQrSession({ customerId: CUSTOMER_A, sessionId: second.session_id });
    await assert.rejects(
      () =>
        validateCustomerQrSession({
          actorId: STAFF_CASHIER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          codeOrToken: second.qr_token,
          inputType: 'qr',
        }),
      /revoked/i
    );
  });

  it('rejects expired, invalid, cross-business, cross-branch, and unauthorized staff scans', async () => {
    const { wallet_card } = await enrollCustomerInCampaign({
      customerId: CUSTOMER_A,
      roles: ['customer'],
      campaignId: CAMP_A,
    });
    const session = await createCustomerQrSession({
      customerId: CUSTOMER_A,
      walletCardId: wallet_card.id,
    });

    // Invalid token
    await assert.rejects(
      () =>
        validateCustomerQrSession({
          actorId: STAFF_CASHIER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          codeOrToken: 'snq_deadbeef',
          inputType: 'qr',
        }),
      /invalid|unrecognized/i
    );

    // Cross-business rejected
    await assert.rejects(
      () =>
        validateCustomerQrSession({
          actorId: OWNER_B,
          businessId: BIZ_B,
          branchId: BRANCH_B1,
          codeOrToken: session.qr_token,
          inputType: 'qr',
        }),
      /different business/i
    );

    // Unassigned branch rejected for staff
    await assert.rejects(
      () =>
        validateCustomerQrSession({
          actorId: STAFF_OTHER_BRANCH,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          codeOrToken: session.qr_token,
          inputType: 'qr',
        }),
      /not authorized/i
    );

    // Campaign not assigned to BRANCH_A2 rejected even for owner
    await assert.rejects(
      () =>
        validateCustomerQrSession({
          actorId: OWNER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A2,
          codeOrToken: session.qr_token,
          inputType: 'qr',
        }),
      /not available at the selected branch/i
    );

    // Viewer role has no scanner/issue permission
    await assert.rejects(
      () =>
        validateCustomerQrSession({
          actorId: STAFF_VIEWER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          codeOrToken: session.qr_token,
          inputType: 'qr',
        }),
      /do not have permission/i
    );

    // Manual code works when valid
    const manualPreview = await validateCustomerQrSession({
      actorId: STAFF_CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      codeOrToken: session.manual_code.replace('-', '').toLowerCase(),
      inputType: 'manual',
    });
    assert.equal(manualPreview.customer_display_name, 'Maria Santos');
    assert.equal(manualPreview.current_stamps, 0);
    assert.equal(manualPreview.after_stamps, 1);

    // Expired session rejected
    const store = readLocalStampStore();
    const rec = store.qr_sessions.find((s) => s.id === session.session_id)!;
    rec.expires_at = new Date(Date.now() - 5000).toISOString();
    writeLocalStampStore(store);

    await assert.rejects(
      () =>
        validateCustomerQrSession({
          actorId: STAFF_CASHIER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          codeOrToken: session.qr_token,
          inputType: 'qr',
        }),
      /expired/i
    );
  });

  it('enforces single-use consumption, idempotent replay, duplicate receipt ref protection, and single-stamp completion', async () => {
    const { wallet_card } = await enrollCustomerInCampaign({
      customerId: CUSTOMER_A,
      roles: ['customer'],
      campaignId: CAMP_A,
    });

    // Stamp 1
    const s1 = await createCustomerQrSession({ customerId: CUSTOMER_A, walletCardId: wallet_card.id });
    const r1 = await issueLoyaltyStamp({
      actorId: STAFF_CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      qrTokenOrCode: s1.qr_token,
      inputType: 'qr',
      idempotencyKey: 'idem-key-0001',
      purchaseReference: 'OR-9001',
      purchaseAmount: 180,
    });
    assert.equal(r1.current_stamps, 1);
    assert.equal(r1.idempotent_replay, false);
    assert.equal(r1.transaction.stamp_delta, 1);

    // Idempotency replay returns same transaction without adding another stamp
    const r1Replay = await issueLoyaltyStamp({
      actorId: STAFF_CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      qrTokenOrCode: s1.qr_token,
      inputType: 'qr',
      idempotencyKey: 'idem-key-0001',
    });
    assert.equal(r1Replay.idempotent_replay, true);
    assert.equal(r1Replay.transaction.id, r1.transaction.id);
    assert.equal(r1Replay.current_stamps, 1);

    // Consumed session cannot be reused with a new idempotency key
    await assert.rejects(
      () =>
        issueLoyaltyStamp({
          actorId: STAFF_CASHIER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          qrTokenOrCode: s1.qr_token,
          inputType: 'qr',
          idempotencyKey: 'idem-key-0002',
        }),
      /already been used/i
    );

    // Duplicate receipt reference rejected
    const s2 = await createCustomerQrSession({ customerId: CUSTOMER_A, walletCardId: wallet_card.id });
    await assert.rejects(
      () =>
        issueLoyaltyStamp({
          actorId: STAFF_CASHIER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          qrTokenOrCode: s2.qr_token,
          inputType: 'qr',
          idempotencyKey: 'idem-key-0003',
          purchaseReference: 'or-9001',
        }),
      /already used/i
    );

    // Failed issuance MUST NOT consume QR session
    const r2 = await issueLoyaltyStamp({
      actorId: STAFF_CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      qrTokenOrCode: s2.qr_token,
      inputType: 'qr',
      idempotencyKey: 'idem-key-0004',
      purchaseReference: 'OR-9002',
    });
    assert.equal(r2.current_stamps, 2);

    // Stamp 3 completes the 3-stamp card
    const s3 = await createCustomerQrSession({ customerId: CUSTOMER_A, walletCardId: wallet_card.id });
    const r3 = await issueLoyaltyStamp({
      actorId: STAFF_CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      qrTokenOrCode: s3.qr_token,
      inputType: 'qr',
      idempotencyKey: 'idem-key-0005',
    });
    assert.equal(r3.current_stamps, 3);
    assert.equal(r3.is_completed, true);

    // Completed card blocks further QR creation
    await assert.rejects(
      () => createCustomerQrSession({ customerId: CUSTOMER_A, walletCardId: wallet_card.id }),
      /completed/i
    );

    // Wallet cards reflect real stamp ledger progress
    const cards = listCustomerWalletCardsSync(CUSTOMER_A);
    assert.equal(cards[0].collected_stamps, 3);
    assert.equal(cards[0].progress_percentage, 100);
    assert.equal(cards[0].is_completed, true);

    // Notifications emitted for stamp_added + card_completed
    const notes = listCustomerNotificationsSync(CUSTOMER_A);
    assert.ok(notes.some((n) => n.notification_type === 'stamp_added'));
    assert.ok(notes.some((n) => n.notification_type === 'card_completed'));
  });

  it('validates minimum purchase PHP and rejects paused/expired/archived campaigns', async () => {
    const { wallet_card } = await enrollCustomerInCampaign({
      customerId: CUSTOMER_A,
      roles: ['customer'],
      campaignId: CAMP_MIN_PHP,
    });
    const session = await createCustomerQrSession({
      customerId: CUSTOMER_A,
      walletCardId: wallet_card.id,
    });

    // Missing or below minimum purchase PHP rejected WITHOUT consuming QR
    await assert.rejects(
      () =>
        issueLoyaltyStamp({
          actorId: STAFF_CASHIER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          qrTokenOrCode: session.qr_token,
          inputType: 'qr',
          idempotencyKey: 'idem-min-001',
          purchaseAmount: 100,
        }),
      /at least ₱150/i
    );

    // Valid purchase >= 150 succeeds using the same unconsumed session
    const ok = await issueLoyaltyStamp({
      actorId: STAFF_CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      qrTokenOrCode: session.qr_token,
      inputType: 'qr',
      idempotencyKey: 'idem-min-002',
      purchaseAmount: 150,
    });
    assert.equal(ok.current_stamps, 1);

    // Directly test paused/expired/archived rejection on active wallet card
    const loyalty = JSON.parse(localStorage.getItem(LOYALTY_STORAGE_KEY)!);
    const camp = loyalty.campaigns.find((c: { id: string }) => c.id === CAMP_MIN_PHP);
    camp.status = 'paused';
    localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(loyalty));
    await assert.rejects(
      () => createCustomerQrSession({ customerId: CUSTOMER_A, walletCardId: wallet_card.id }),
      /paused|unavailable/i
    );

    camp.status = 'archived';
    localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(loyalty));
    await assert.rejects(
      () => createCustomerQrSession({ customerId: CUSTOMER_A, walletCardId: wallet_card.id }),
      /archived|unavailable/i
    );

    camp.status = 'published';
    camp.no_expiration = false;
    camp.ends_at = new Date(Date.now() - 86_400_000).toISOString();
    localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(loyalty));
    await assert.rejects(
      () => createCustomerQrSession({ customerId: CUSTOMER_A, walletCardId: wallet_card.id }),
      /expired/i
    );
  });

  it('supports authorized compensating stamp reversal without deleting originals and isolates history', async () => {
    const { wallet_card } = await enrollCustomerInCampaign({
      customerId: CUSTOMER_A,
      roles: ['customer'],
      campaignId: CAMP_A,
    });
    const session = await createCustomerQrSession({
      customerId: CUSTOMER_A,
      walletCardId: wallet_card.id,
    });
    const issued = await issueLoyaltyStamp({
      actorId: STAFF_CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      qrTokenOrCode: session.qr_token,
      inputType: 'qr',
      idempotencyKey: 'idem-rev-001',
    });

    // Cashier CANNOT reverse stamps
    await assert.rejects(
      () =>
        reverseLoyaltyStamp({
          actorId: STAFF_CASHIER_A,
          businessId: BIZ_A,
          originalTransactionId: issued.transaction.id,
          reason: 'Accidental double scan',
        }),
      /do not have permission/i
    );

    // Branch manager CAN reverse stamps
    const rev = await reverseLoyaltyStamp({
      actorId: STAFF_MANAGER_A,
      businessId: BIZ_A,
      originalTransactionId: issued.transaction.id,
      reason: 'Customer cancelled order at counter',
    });
    assert.equal(rev.reversal_transaction.transaction_type, 'STAMP_REVERSED');
    assert.equal(rev.reversal_transaction.stamp_delta, -1);
    assert.equal(rev.current_stamps, 0);

    // Duplicate reversal rejected
    await assert.rejects(
      () =>
        reverseLoyaltyStamp({
          actorId: OWNER_A,
          businessId: BIZ_A,
          originalTransactionId: issued.transaction.id,
          reason: 'Trying to reverse twice',
        }),
      /already been reversed/i
    );

    // Both original and compensating entries remain in immutable history
    const custHistory = await fetchCustomerStampHistory({
      customerId: CUSTOMER_A,
      walletCardId: wallet_card.id,
    });
    assert.equal(custHistory.length, 2);

    // Customer B sees zero history entries from Customer A
    const otherCustHistory = await fetchCustomerStampHistory({ customerId: CUSTOMER_B });
    assert.equal(otherCustHistory.length, 0);

    // Business B cannot read Business A's stamp history
    await assert.rejects(
      () => fetchBusinessStampHistory({ actorId: OWNER_B, businessId: BIZ_A }),
      /active authorized access|do not have permission/i
    );

    // Reversal notification emitted
    const notes = listCustomerNotificationsSync(CUSTOMER_A);
    assert.ok(notes.some((n) => n.notification_type === 'stamp_reversed'));

    // Staff routing & business summary resolution work properly
    assert.equal(getDashboardPathForRoles(['staff']), '/business/scanner');
    const summary = getLocalUserSummary(STAFF_CASHIER_A);
    assert.ok(summary);
    assert.equal(summary.business?.id, BIZ_A);

    // Export omits QR sessions and token hashes completely
    const exported = JSON.parse(exportLocalDbAsJson());
    assert.equal(exported.schema_version, 'sulitngani-local-v7');
    assert.equal('qr_sessions' in exported, false);
    assert.ok(Array.isArray(exported.stamp_ledger_transactions));
    assert.equal(exported.stamp_ledger_transactions.length, 2);
  });
});
