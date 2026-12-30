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
import { listCustomerNotificationsSync } from '../src/services/customer/customerNotificationService.ts';
import { createCustomerQrSession } from '../src/services/stamp/qrSessionService.ts';
import { validateCustomerQrSession } from '../src/services/stamp/qrScannerService.ts';
import { issueLoyaltyStamp } from '../src/services/stamp/stampTransactionService.ts';
import { computeWalletProgressFromLedger } from '../src/services/stamp/stampProgressService.ts';
import {
  fetchCustomerRewards,
  startNextLoyaltyCycle,
} from '../src/services/reward/rewardEligibilityService.ts';
import {
  cancelRewardClaimSession,
  createRewardClaimSession,
  validateRewardClaimSession,
} from '../src/services/reward/rewardClaimService.ts';
import { redeemCustomerReward } from '../src/services/reward/rewardRedemptionService.ts';
import { reverseRewardRedemption } from '../src/services/reward/rewardReversalService.ts';
import {
  cancelLoyaltyReward,
  fetchBusinessRedemptionMetrics,
  fetchBusinessRedemptions,
  fetchCustomerRewardHistory,
} from '../src/services/reward/rewardHistoryService.ts';
import {
  REWARD_STORAGE_KEY,
  readLocalRewardStore,
  writeLocalRewardStore,
} from '../src/services/reward/rewardStorage.ts';
import { exportLocalDbAsJson } from '../src/services/localDb.ts';

const OWNER_A = 'owner-a-p7';
const OWNER_B = 'owner-b-p7';
const CASHIER_A = 'cashier-a-p7';
const MANAGER_A = 'manager-a-p7';
const STAFF_PLAIN_A = 'staff-plain-a-p7';
const VIEWER_A = 'viewer-a-p7';
const STAFF_B2 = 'staff-b2-p7';
const CUSTOMER_A = 'cust-a-p7';
const CUSTOMER_B = 'cust-b-p7';

const BIZ_A = 'biz-a-p7';
const BIZ_B = 'biz-b-p7';
const BRANCH_A1 = 'branch-a1-p7';
const BRANCH_A2 = 'branch-a2-p7';
const BRANCH_B1 = 'branch-b1-p7';

const CAMP_3 = 'camp-3-p7';
const CAMP_NO_REPEAT = 'camp-norepeat-p7';
const VER_3 = 'ver-3-p7';
const VER_NO_REPEAT = 'ver-norepeat-p7';

function seedPhase7Fixture() {
  localStorage.clear();
  const now = new Date().toISOString();
  const lastWeek = new Date(Date.now() - 86_400_000 * 7).toISOString();

  const localDb = {
    users: [
      { id: OWNER_A, email: 'ownera@p7.ph', password_hash: 'h', password_salt: 's', email_confirmed_at: now, created_at: now },
      { id: CASHIER_A, email: 'cashier@p7.ph', password_hash: 'h', password_salt: 's', email_confirmed_at: now, created_at: now },
      { id: MANAGER_A, email: 'manager@p7.ph', password_hash: 'h', password_salt: 's', email_confirmed_at: now, created_at: now },
      { id: CUSTOMER_A, email: 'maria@p7.ph', password_hash: 'h', password_salt: 's', email_confirmed_at: now, created_at: now },
      { id: CUSTOMER_B, email: 'juan@p7.ph', password_hash: 'h', password_salt: 's', email_confirmed_at: now, created_at: now },
    ],
    profiles: [
      { id: OWNER_A, email: 'ownera@p7.ph', full_name: 'Owner A', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: OWNER_B, email: 'ownerb@p7.ph', full_name: 'Owner B', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: CASHIER_A, email: 'cashier@p7.ph', full_name: 'Cashier Ana', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: MANAGER_A, email: 'manager@p7.ph', full_name: 'Manager Ben', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: STAFF_PLAIN_A, email: 'staff@p7.ph', full_name: 'Staff Carlo', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: VIEWER_A, email: 'viewer@p7.ph', full_name: 'Viewer Clara', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: STAFF_B2, email: 'b2@p7.ph', full_name: 'Branch2 Dan', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: CUSTOMER_A, email: 'maria@p7.ph', full_name: 'Maria Santos', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
      { id: CUSTOMER_B, email: 'juan@p7.ph', full_name: 'Juan Cruz', avatar_url: null, account_status: 'active', created_at: now, updated_at: now },
    ],
    user_roles: [
      { id: 'r1', user_id: OWNER_A, role: 'business_owner', created_at: now },
      { id: 'r2', user_id: OWNER_B, role: 'business_owner', created_at: now },
      { id: 'r3', user_id: CASHIER_A, role: 'staff', created_at: now },
      { id: 'r4', user_id: MANAGER_A, role: 'staff', created_at: now },
      { id: 'r5', user_id: STAFF_PLAIN_A, role: 'staff', created_at: now },
      { id: 'r6', user_id: VIEWER_A, role: 'staff', created_at: now },
      { id: 'r7', user_id: STAFF_B2, role: 'staff', created_at: now },
      { id: 'r8', user_id: CUSTOMER_A, role: 'customer', created_at: now },
      { id: 'r9', user_id: CUSTOMER_B, role: 'customer', created_at: now },
    ],
    businesses: [
      {
        id: BIZ_A,
        owner_id: OWNER_A,
        business_name: 'Boac Brew House',
        business_slug: 'boac-brew-house',
        category: 'Cafe & Coffee',
        municipality: 'Boac',
        province: 'Marinduque',
        country: 'Philippines',
        logo_url: null,
        description: 'Specialty coffee in Boac',
        status: 'active',
        subscription_plan: 'growth',
        created_at: now,
        updated_at: now,
      },
      {
        id: BIZ_B,
        owner_id: OWNER_B,
        business_name: 'Mogpog Bakeshop',
        business_slug: 'mogpog-bakeshop',
        category: 'Bakery',
        municipality: 'Mogpog',
        province: 'Marinduque',
        country: 'Philippines',
        logo_url: null,
        description: 'Artisan bread',
        status: 'active',
        subscription_plan: 'starter',
        created_at: now,
        updated_at: now,
      },
    ],
    business_members: [],
    branches: [
      { id: BRANCH_A1, business_id: BIZ_A, branch_name: 'Boac Poblacion', municipality: 'Boac', address: 'Rizal St', phone: null, is_active: true, created_at: now },
      { id: BRANCH_A2, business_id: BIZ_A, branch_name: 'Gasan Kiosk', municipality: 'Gasan', address: 'Plaza Rd', phone: null, is_active: true, created_at: now },
      { id: BRANCH_B1, business_id: BIZ_B, branch_name: 'Mogpog Main', municipality: 'Mogpog', address: 'Main Rd', phone: null, is_active: true, created_at: now },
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
      { id: 'sr-cash', business_id: BIZ_A, user_id: CASHIER_A, full_name: 'Cashier Ana', email: 'cashier@p7.ph', role: 'cashier', status: 'active', assigned_branch_ids: [BRANCH_A1], joined_at: now, updated_at: now },
      { id: 'sr-mgr', business_id: BIZ_A, user_id: MANAGER_A, full_name: 'Manager Ben', email: 'manager@p7.ph', role: 'branch_manager', status: 'active', assigned_branch_ids: [BRANCH_A1], joined_at: now, updated_at: now },
      { id: 'sr-stf', business_id: BIZ_A, user_id: STAFF_PLAIN_A, full_name: 'Staff Carlo', email: 'staff@p7.ph', role: 'staff', status: 'active', assigned_branch_ids: [BRANCH_A1], joined_at: now, updated_at: now },
      { id: 'sr-vwr', business_id: BIZ_A, user_id: VIEWER_A, full_name: 'Viewer Clara', email: 'viewer@p7.ph', role: 'viewer', status: 'active', assigned_branch_ids: [BRANCH_A1], joined_at: now, updated_at: now },
      { id: 'sr-b2', business_id: BIZ_A, user_id: STAFF_B2, full_name: 'Branch2 Dan', email: 'b2@p7.ph', role: 'cashier', status: 'active', assigned_branch_ids: [BRANCH_A2], joined_at: now, updated_at: now },
    ],
    staff_invitations: [],
    activity_logs: [],
  };
  localStorage.setItem('sulitngani_business_ext_v1', JSON.stringify(businessExt));

  localStorage.setItem(
    'sulitngani_admin_v1',
    JSON.stringify({
      verification_requests: [
        { id: 'va', business_id: BIZ_A, status: 'approved', submitted_at: now, reviewed_at: now },
        { id: 'vb', business_id: BIZ_B, status: 'approved', submitted_at: now, reviewed_at: now },
      ],
      municipalities: [],
      provinces: [],
      plans: [],
      subscriptions: [],
      broadcasts: [],
      audit_logs: [],
      settings: {},
    })
  );

  const design = createDefaultCardDesign('emerald_classic');
  const stampCfg = createDefaultStampConfig();

  const repeatReward = createDefaultRewardConfig();
  repeatReward.reward_type = 'free_product';
  repeatReward.reward_name = 'Free Iced Latte';
  repeatReward.reward_description = 'Any 16oz iced latte';
  repeatReward.product_or_service_details = '16oz Iced Latte';
  repeatReward.validity_days = 30;
  repeatReward.allow_repeat_cycles = true;

  const noRepeatReward = createDefaultRewardConfig();
  noRepeatReward.reward_type = 'free_product';
  noRepeatReward.reward_name = 'One-Time Welcome Pastry';
  noRepeatReward.validity_days = 14;
  noRepeatReward.allow_repeat_cycles = false;

  const loyaltyStore = {
    campaigns: [
      {
        id: CAMP_3,
        business_id: BIZ_A,
        name: 'Latte Club',
        description: 'Collect 2 stamps for a free latte.',
        status: 'published',
        design_config: design,
        stamp_config: stampCfg,
        reward_config: repeatReward,
        required_stamps: 2,
        no_expiration: true,
        starts_at: lastWeek,
        ends_at: null,
        published_at: lastWeek,
        created_at: lastWeek,
        updated_at: lastWeek,
      },
      {
        id: CAMP_NO_REPEAT,
        business_id: BIZ_A,
        name: 'One-Time Pastry',
        description: 'Single cycle campaign.',
        status: 'published',
        design_config: design,
        stamp_config: stampCfg,
        reward_config: noRepeatReward,
        required_stamps: 2,
        no_expiration: true,
        starts_at: lastWeek,
        ends_at: null,
        published_at: lastWeek,
        created_at: lastWeek,
        updated_at: lastWeek,
      },
    ],
    campaign_branches: [
      { id: 'cb1', campaign_id: CAMP_3, business_id: BIZ_A, branch_id: BRANCH_A1 },
      { id: 'cb2', campaign_id: CAMP_NO_REPEAT, business_id: BIZ_A, branch_id: BRANCH_A1 },
    ],
    campaign_versions: [
      {
        id: VER_3,
        campaign_id: CAMP_3,
        business_id: BIZ_A,
        version_number: 1,
        configuration_snapshot: {
          name: 'Latte Club',
          description: 'Collect 2 stamps for a free latte.',
          design_config: design,
          stamp_config: stampCfg,
          reward_config: repeatReward,
          required_stamps: 2,
          no_expiration: true,
          starts_at: lastWeek,
          ends_at: null,
        },
        created_at: lastWeek,
      },
      {
        id: VER_NO_REPEAT,
        campaign_id: CAMP_NO_REPEAT,
        business_id: BIZ_A,
        version_number: 1,
        configuration_snapshot: {
          name: 'One-Time Pastry',
          description: 'Single cycle campaign.',
          design_config: design,
          stamp_config: stampCfg,
          reward_config: noRepeatReward,
          required_stamps: 2,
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

async function earnStampsToComplete(customerId: string, campaignId: string, count = 2) {
  const { wallet_card } = await enrollCustomerInCampaign({
    customerId,
    roles: ['customer'],
    campaignId,
  });
  for (let i = 1; i <= count; i++) {
    const s = await createCustomerQrSession({
      customerId,
      walletCardId: wallet_card.id,
    });
    await issueLoyaltyStamp({
      actorId: CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      qrTokenOrCode: s.qr_token,
      inputType: 'qr',
      idempotencyKey: `stamp-${wallet_card.id}-${i}`,
    });
  }
  const rewards = await fetchCustomerRewards(customerId);
  const reward = rewards.find((r) => r.wallet_card_id === wallet_card.id)!;
  return { wallet_card, reward };
}

describe('Phase 7 — Reward Redemption & Card Completion Engine (20 Scenarios)', () => {
  beforeEach(() => {
    seedPhase7Fixture();
  });

  it('01. Reward unlocks automatically upon reaching required stamps and emits reward_unlocked', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    assert.ok(reward);
    assert.equal(reward.status, 'AVAILABLE');
    assert.equal(reward.reward_snapshot.reward_name, 'Free Iced Latte');
    const notes = listCustomerNotificationsSync(CUSTOMER_A);
    assert.equal(notes.filter((n) => n.notification_type === 'reward_unlocked').length, 1);
  });

  it('02. Locked reward cannot be claimed before required stamps are collected', async () => {
    const { wallet_card } = await enrollCustomerInCampaign({
      customerId: CUSTOMER_A,
      roles: ['customer'],
      campaignId: CAMP_3,
    });
    const [reward] = await fetchCustomerRewards(CUSTOMER_A);
    assert.equal(reward.wallet_card_id, wallet_card.id);
    assert.equal(reward.status, 'LOCKED');
    await assert.rejects(
      () => createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id }),
      /more stamp|locked/i
    );
  });

  it('03. Creates short-lived snr_ claim QR with hash-only storage and rejects raw token persistence', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const session = await createRewardClaimSession({
      customerId: CUSTOMER_A,
      rewardId: reward.id,
    });
    assert.ok(session.claim_token.startsWith('snr_'));
    assert.match(session.manual_code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    assert.equal(session.validity_seconds, 60);
    assert.equal(session.reward_status, 'CLAIM_IN_PROGRESS');

    const rawStore = localStorage.getItem(REWARD_STORAGE_KEY) || '';
    assert.equal(rawStore.includes(session.claim_token), false);
    assert.equal(rawStore.includes(session.manual_code), false);
  });

  it('04. Customer cannot generate claim session for another customer’s reward', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    await assert.rejects(
      () => createRewardClaimSession({ customerId: CUSTOMER_B, rewardId: reward.id }),
      /not found|does not belong/i
    );
  });

  it('05. Refreshing claim QR revokes previous active session', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const s1 = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });
    const s2 = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });
    assert.notEqual(s1.session_id, s2.session_id);

    await assert.rejects(
      () =>
        validateRewardClaimSession({
          actorId: CASHIER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          codeOrToken: s1.claim_token,
          inputType: 'qr',
        }),
      /refreshed|cancelled/i
    );
  });

  it('06. Cancelling claim session returns reward cleanly to AVAILABLE without destroying it', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const s1 = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });
    await cancelRewardClaimSession({
      customerId: CUSTOMER_A,
      rewardId: reward.id,
      sessionId: s1.session_id,
    });
    const after = (await fetchCustomerRewards(CUSTOMER_A)).find((r) => r.id === reward.id)!;
    assert.equal(after.status, 'AVAILABLE');
  });

  it('07. Strict QR separation: reward scanner rejects snq_ and stamp scanner rejects snr_', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const claim = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });

    // Stamp scanner rejects snr_
    await assert.rejects(
      () =>
        validateCustomerQrSession({
          actorId: CASHIER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          codeOrToken: claim.claim_token,
          inputType: 'qr',
        }),
      /Reward Claim QR code/i
    );

    // Reward scanner rejects snq_
    await assert.rejects(
      () =>
        validateRewardClaimSession({
          actorId: CASHIER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          codeOrToken: 'snq_fake_stamp_token',
          inputType: 'qr',
        }),
      /Digital Stamp QR code/i
    );
  });

  it('08. Validates manual backup claim code (case/hyphen insensitive)', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const claim = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });

    const preview = await validateRewardClaimSession({
      actorId: CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      codeOrToken: claim.manual_code.replace('-', '').toLowerCase(),
      inputType: 'manual',
    });
    assert.equal(preview.reward_id, reward.id);
    assert.equal(preview.reward_name, 'Free Iced Latte');
  });

  it('09. Rejects expired claim session', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const claim = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });
    const store = readLocalRewardStore();
    const rec = store.claim_sessions.find((s) => s.id === claim.session_id)!;
    rec.expires_at = new Date(Date.now() - 5000).toISOString();
    writeLocalRewardStore(store);

    await assert.rejects(
      () =>
        validateRewardClaimSession({
          actorId: CASHIER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          codeOrToken: claim.claim_token,
          inputType: 'qr',
        }),
      /expired/i
    );
  });

  it('10. Rejects expired reward even with an active claim session', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const claim = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });
    const store = readLocalRewardStore();
    const rw = store.rewards.find((r) => r.id === reward.id)!;
    rw.expires_at = new Date(Date.now() - 60_000).toISOString();
    writeLocalRewardStore(store);

    await assert.rejects(
      () =>
        redeemCustomerReward({
          actorId: CASHIER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          claimTokenOrCode: claim.claim_token,
          inputType: 'qr',
          idempotencyKey: 'idem-exp-0001',
        }),
      /expired/i
    );
  });

  it('11. Enforces cross-business and unauthorized branch isolation', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const claim = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });

    // Owner B cannot validate Business A reward
    await assert.rejects(
      () =>
        validateRewardClaimSession({
          actorId: OWNER_B,
          businessId: BIZ_B,
          branchId: BRANCH_B1,
          codeOrToken: claim.claim_token,
          inputType: 'qr',
        }),
      /different business/i
    );

    // Staff assigned to BRANCH_A2 cannot redeem at BRANCH_A1
    await assert.rejects(
      () =>
        validateRewardClaimSession({
          actorId: STAFF_B2,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          codeOrToken: claim.claim_token,
          inputType: 'qr',
        }),
      /not authorized/i
    );

    // Campaign ineligible at BRANCH_A2 even for owner
    await assert.rejects(
      () =>
        validateRewardClaimSession({
          actorId: OWNER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A2,
          codeOrToken: claim.claim_token,
          inputType: 'qr',
        }),
      /cannot be redeemed at the selected branch/i
    );
  });

  it('12. Enforces viewer read-only and cashier/staff permission boundaries', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const claim = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });

    await assert.rejects(
      () =>
        redeemCustomerReward({
          actorId: VIEWER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          claimTokenOrCode: claim.claim_token,
          inputType: 'qr',
          idempotencyKey: 'idem-viewer-001',
        }),
      /do not have permission/i
    );

    // Staff (plain) can redeem but cannot view full business history
    const ok = await redeemCustomerReward({
      actorId: STAFF_PLAIN_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      claimTokenOrCode: claim.claim_token,
      inputType: 'qr',
      idempotencyKey: 'idem-staff-001',
    });
    assert.equal(ok.redemption.redemption_status, 'COMPLETED');

    await assert.rejects(
      () => fetchBusinessRedemptions({ actorId: STAFF_PLAIN_A, businessId: BIZ_A }),
      /do not have permission/i
    );
  });

  it('13. Redeems reward atomically, supports idempotent replay, and blocks double redemption', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const claim = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });

    const r1 = await redeemCustomerReward({
      actorId: CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      claimTokenOrCode: claim.claim_token,
      inputType: 'qr',
      idempotencyKey: 'idem-redeem-001',
      receiptReference: 'OR-7788',
      transactionNote: 'Served iced latte',
    });
    assert.equal(r1.idempotent_replay, false);
    assert.equal(r1.reward.status, 'REDEEMED');
    assert.ok(r1.redemption.transaction_reference.startsWith('SNR-'));

    // Idempotent replay returns exact same receipt
    const replay = await redeemCustomerReward({
      actorId: CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      claimTokenOrCode: claim.claim_token,
      inputType: 'qr',
      idempotencyKey: 'idem-redeem-001',
    });
    assert.equal(replay.idempotent_replay, true);
    assert.equal(replay.redemption.id, r1.redemption.id);

    // Reusing consumed token with a new key fails
    await assert.rejects(
      () =>
        redeemCustomerReward({
          actorId: CASHIER_A,
          businessId: BIZ_A,
          branchId: BRANCH_A1,
          claimTokenOrCode: claim.claim_token,
          inputType: 'qr',
          idempotencyKey: 'idem-redeem-002',
        }),
      /already been redeemed/i
    );

    const notes = listCustomerNotificationsSync(CUSTOMER_A);
    assert.ok(notes.some((n) => n.notification_type === 'reward_redeemed'));
  });

  it('14. Preserves immutable reward_snapshot even if campaign is edited later', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const loyalty = JSON.parse(localStorage.getItem(LOYALTY_STORAGE_KEY)!);
    const camp = loyalty.campaigns.find((c: { id: string }) => c.id === CAMP_3);
    camp.reward_config.reward_name = 'Changed To Small Espresso';
    localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(loyalty));

    const claim = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });
    const res = await redeemCustomerReward({
      actorId: CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      claimTokenOrCode: claim.claim_token,
      inputType: 'qr',
      idempotencyKey: 'idem-snap-001',
    });
    assert.equal(res.redemption.reward_snapshot.reward_name, 'Free Iced Latte');
  });

  it('15. Cashier cannot reverse redemption; Branch Manager can reverse with reason', async () => {
    const { wallet_card, reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const claim = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });
    const redeemed = await redeemCustomerReward({
      actorId: CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      claimTokenOrCode: claim.claim_token,
      inputType: 'qr',
      idempotencyKey: 'idem-rev-001',
    });

    await assert.rejects(
      () =>
        reverseRewardRedemption({
          actorId: CASHIER_A,
          businessId: BIZ_A,
          originalRedemptionId: redeemed.redemption.id,
          reason: 'Accidental redemption scan',
        }),
      /do not have permission/i
    );

    const rev = await reverseRewardRedemption({
      actorId: MANAGER_A,
      businessId: BIZ_A,
      originalRedemptionId: redeemed.redemption.id,
      reason: 'Item out of stock after scan',
    });
    assert.equal(rev.reversal.transaction_type, 'REWARD_REVERSED');
    assert.equal(rev.reward.status, 'AVAILABLE');

    // Stamps are NEVER altered/restored by reward reversal
    const prog = computeWalletProgressFromLedger(wallet_card.id, 2);
    assert.equal(prog.collected_stamps, 2);

    // Duplicate reversal rejected
    await assert.rejects(
      () =>
        reverseRewardRedemption({
          actorId: OWNER_A,
          businessId: BIZ_A,
          originalRedemptionId: redeemed.redemption.id,
          reason: 'Attempting second reversal',
        }),
      /already been reversed/i
    );

    const notes = listCustomerNotificationsSync(CUSTOMER_A);
    assert.ok(notes.some((n) => n.notification_type === 'reward_reversed'));
  });

  it('16. Authorized business cancellation blocks claiming an unredeemed reward', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    await assert.rejects(
      () =>
        cancelLoyaltyReward({
          actorId: CASHIER_A,
          businessId: BIZ_A,
          rewardId: reward.id,
          reason: 'Unauthorized cancel attempt',
        }),
      /do not have permission/i
    );

    const cancelled = await cancelLoyaltyReward({
      actorId: OWNER_A,
      businessId: BIZ_A,
      rewardId: reward.id,
      reason: 'Suspected duplicate receipt fraud review',
    });
    assert.equal(cancelled.status, 'CANCELLED');

    await assert.rejects(
      () => createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id }),
      /cancelled/i
    );
  });

  it('17. Repeat cycle creates Cycle 2 card at 0 stamps while preserving Cycle 1 history', async () => {
    const { wallet_card: cycle1, reward: r1 } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const claim = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: r1.id });
    await redeemCustomerReward({
      actorId: CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      claimTokenOrCode: claim.claim_token,
      inputType: 'qr',
      idempotencyKey: 'idem-cycle-001',
    });

    const next = await startNextLoyaltyCycle({
      customerId: CUSTOMER_A,
      roles: ['customer'],
      rewardId: r1.id,
    });
    assert.equal(next.cycle_number, 2);
    assert.notEqual(next.wallet_card.id, cycle1.id);
    assert.equal(next.wallet_card.previous_wallet_card_id, cycle1.id);

    const rewards = await fetchCustomerRewards(CUSTOMER_A);
    const c1Reward = rewards.find((r) => r.wallet_card_id === cycle1.id)!;
    const c2Reward = rewards.find((r) => r.wallet_card_id === next.wallet_card.id)!;
    assert.equal(c1Reward.status, 'REDEEMED');
    assert.equal(c2Reward.status, 'LOCKED');
    assert.equal(c2Reward.collected_stamps, 0);
  });

  it('18. Campaigns with allow_repeat_cycles=false block starting a second cycle', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_NO_REPEAT, 2);
    const claim = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });
    await redeemCustomerReward({
      actorId: CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      claimTokenOrCode: claim.claim_token,
      inputType: 'qr',
      idempotencyKey: 'idem-norepeat-001',
    });

    await assert.rejects(
      () =>
        startNextLoyaltyCycle({
          customerId: CUSTOMER_A,
          roles: ['customer'],
          rewardId: reward.id,
        }),
      /does not allow repeat/i
    );
  });

  it('19. Real business redemption metrics, branch totals, and customer history isolation', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const claim = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });
    await redeemCustomerReward({
      actorId: CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      claimTokenOrCode: claim.claim_token,
      inputType: 'qr',
      idempotencyKey: 'idem-metrics-001',
    });

    const metrics = await fetchBusinessRedemptionMetrics({
      actorId: OWNER_A,
      businessId: BIZ_A,
    });
    assert.equal(metrics.total_redeemed, 1);
    assert.equal(metrics.redemptions_today, 1);
    assert.equal(metrics.redemptions_this_month, 1);
    assert.equal(metrics.available_rewards, 0);
    assert.equal(metrics.reversed_redemptions, 0);

    const aHistory = await fetchCustomerRewardHistory({ customerId: CUSTOMER_A });
    const bHistory = await fetchCustomerRewardHistory({ customerId: CUSTOMER_B });
    assert.equal(aHistory.length, 1);
    assert.equal(bHistory.length, 0);
  });

  it('20. Local DB export uses schema sulitngani-local-v7 and omits claim_sessions/hashes', async () => {
    const { reward } = await earnStampsToComplete(CUSTOMER_A, CAMP_3, 2);
    const claim = await createRewardClaimSession({ customerId: CUSTOMER_A, rewardId: reward.id });
    await redeemCustomerReward({
      actorId: CASHIER_A,
      businessId: BIZ_A,
      branchId: BRANCH_A1,
      claimTokenOrCode: claim.claim_token,
      inputType: 'qr',
      idempotencyKey: 'idem-export-001',
    });

    const rawJson = exportLocalDbAsJson();
    const exported = JSON.parse(rawJson);
    assert.equal(exported.schema_version, 'sulitngani-local-v7');
    assert.equal('claim_sessions' in exported, false);
    assert.equal(rawJson.includes(claim.claim_token), false);
    assert.equal(rawJson.includes(claim.manual_code), false);
    assert.ok(Array.isArray(exported.loyalty_rewards));
    assert.ok(Array.isArray(exported.reward_redemption_ledger));
    assert.equal(exported.loyalty_rewards.length, 1);
    assert.equal(exported.reward_redemption_ledger.length, 1);
  });
});
