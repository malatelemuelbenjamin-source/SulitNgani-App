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

import { customerRegistrationSchema } from '../src/lib/validation/schemas.ts';
import {
  createDefaultCardDesign,
  createDefaultRewardConfig,
  createDefaultStampConfig,
} from '../src/config/loyaltyThemes.ts';
import { LOYALTY_STORAGE_KEY } from '../src/services/loyalty/loyaltyCampaignRepository.ts';
import {
  assertCustomerPermission,
  hasCustomerPermission,
  isRoleForbiddenForCustomerSelfAssign,
} from '../src/services/customer/customerPermissionService.ts';
import {
  ensureLocalCustomerProfile,
  getCustomerDeletionRequestSync,
  getCustomerPreferencesSync,
  getCustomerProfileSync,
  submitCustomerDeletionRequest,
  updateCustomerPreferences,
  updateCustomerProfile,
} from '../src/services/customer/customerProfileService.ts';
import {
  getUnreadNotificationCountSync,
  listCustomerNotificationsSync,
  markAllCustomerNotificationsRead,
  markCustomerNotificationRead,
} from '../src/services/customer/customerNotificationService.ts';
import {
  getPublicCampaignByIdSync,
  listPublicCampaignsSync,
  listPublicEligibleBusinessesSync,
} from '../src/services/customer/customerDiscoveryService.ts';
import { enrollCustomerInCampaign } from '../src/services/customer/customerEnrollmentService.ts';
import {
  getCustomerWalletCardByIdSync,
  isCustomerEnrolledInCampaignSync,
  listCustomerWalletCardsSync,
} from '../src/services/customer/customerWalletService.ts';
import { getCustomerDataMode } from '../src/services/customer/customerStorage.ts';

const CUSTOMER_A = 'cust-a-uuid';
const CUSTOMER_B = 'cust-b-uuid';
const OWNER_A = 'owner-a-uuid';
const BIZ_ACTIVE = 'biz-active-uuid';
const BIZ_INACTIVE = 'biz-inactive-uuid';
const BIZ_REJECTED = 'biz-rejected-uuid';
const BRANCH_ACTIVE = 'branch-active-1';
const BRANCH_INACTIVE = 'branch-inactive-1';
const CAMP_PUBLISHED = 'camp-published-1';
const CAMP_DRAFT = 'camp-draft-1';
const CAMP_PAUSED = 'camp-paused-1';
const CAMP_EXPIRED = 'camp-expired-1';
const CAMP_ARCHIVED = 'camp-archived-1';
const CAMP_NO_BRANCH = 'camp-no-branch-1';
const CAMP_INACTIVE_BIZ = 'camp-inactive-biz-1';
const CAMP_REJECTED_BIZ = 'camp-rejected-biz-1';
const VER_PUB_1 = 'ver-pub-1';

function seedPhase5Fixture() {
  localStorage.clear();
  const now = new Date().toISOString();
  const yesterday = new Date(Date.now() - 86_400_000 * 2).toISOString();
  const lastWeek = new Date(Date.now() - 86_400_000 * 7).toISOString();
  const nextMonth = new Date(Date.now() + 86_400_000 * 30).toISOString();

  const localDb = {
    profiles: [
      {
        id: CUSTOMER_A,
        full_name: 'Juan Customer',
        email: 'juan.customer@example.test',
        account_status: 'active',
        created_at: now,
      },
      {
        id: CUSTOMER_B,
        full_name: 'Maria Customer',
        email: 'maria.customer@example.test',
        account_status: 'active',
        created_at: now,
      },
      {
        id: OWNER_A,
        full_name: 'Owner Test',
        email: 'owner@example.test',
        account_status: 'active',
        created_at: now,
      },
    ],
    user_roles: [
      { id: 'ur-1', user_id: CUSTOMER_A, role: 'customer', created_at: now },
      { id: 'ur-2', user_id: CUSTOMER_B, role: 'customer', created_at: now },
      { id: 'ur-3', user_id: OWNER_A, role: 'business_owner', created_at: now },
    ],
    businesses: [
      {
        id: BIZ_ACTIVE,
        owner_id: OWNER_A,
        business_name: 'Boac Brews',
        business_slug: 'boac-brews',
        category: 'Cafe',
        municipality: 'Boac',
        province: 'Marinduque',
        country: 'Philippines',
        logo_url: null,
        description: 'Specialty local coffee shop in Boac.',
        email: 'private-owner-email@example.test',
        status: 'active',
        created_at: now,
        updated_at: now,
      },
      {
        id: BIZ_INACTIVE,
        owner_id: OWNER_A,
        business_name: 'Suspended Shop',
        business_slug: 'suspended-shop',
        category: 'Retail',
        municipality: 'Gasan',
        province: 'Marinduque',
        country: 'Philippines',
        logo_url: null,
        description: null,
        status: 'suspended',
        created_at: now,
        updated_at: now,
      },
      {
        id: BIZ_REJECTED,
        owner_id: OWNER_A,
        business_name: 'Rejected Shop',
        business_slug: 'rejected-shop',
        category: 'Food',
        municipality: 'Mogpog',
        province: 'Marinduque',
        country: 'Philippines',
        logo_url: null,
        description: null,
        status: 'active',
        created_at: now,
        updated_at: now,
      },
    ],
    branches: [
      {
        id: BRANCH_ACTIVE,
        business_id: BIZ_ACTIVE,
        branch_name: 'Boac Main Branch',
        municipality: 'Boac',
        address: 'Rizal St, Poblacion',
        phone: '09170001111',
        is_active: true,
        created_at: now,
      },
      {
        id: BRANCH_INACTIVE,
        business_id: BIZ_ACTIVE,
        branch_name: 'Closed Branch',
        municipality: 'Boac',
        address: 'Old Market',
        phone: null,
        is_active: false,
        created_at: now,
      },
    ],
    business_members: [],
    loyalty_programs: [],
    audit_logs: [],
    notifications: [],
  };
  localStorage.setItem('sulitngani_local_db_v1', JSON.stringify(localDb));

  const adminStore = {
    provinces: [{ id: 'prov-mdq', name: 'Marinduque', country: 'Philippines', is_active: true }],
    municipalities: [
      { id: 'mun-boac', province_id: 'prov-mdq', province_name: 'Marinduque', name: 'Boac', is_active: true },
      { id: 'mun-gasan', province_id: 'prov-mdq', province_name: 'Marinduque', name: 'Gasan', is_active: true },
      { id: 'mun-mogpog', province_id: 'prov-mdq', province_name: 'Marinduque', name: 'Mogpog', is_active: true },
    ],
    verification_requests: [
      {
        id: 'ver-rej-1',
        business_id: BIZ_REJECTED,
        status: 'rejected',
        submitted_at: now,
      },
    ],
    status_history: [],
    plans: [],
    subscriptions: [],
    broadcasts: [],
    settings: {
      platform_name: 'SulitNgani',
      maintenance_mode: false,
      default_province: 'Marinduque',
    },
  };
  localStorage.setItem('sulitngani_admin_ext_v1', JSON.stringify(adminStore));

  const design = createDefaultCardDesign();
  const stamp = createDefaultStampConfig();
  const reward = {
    ...createDefaultRewardConfig(),
    reward_name: 'Free Regular Coffee',
    reward_description: 'Valid on dine-in or takeout.',
    terms_and_conditions: 'One reward per completed card.',
  };

  const loyaltyStore = {
    campaigns: [
      {
        id: CAMP_PUBLISHED,
        business_id: BIZ_ACTIVE,
        name: 'Coffee Club Card',
        description: 'Collect stamps on every handcrafted drink.',
        program_type: 'digital_stamp_card',
        status: 'published',
        design_config: design,
        stamp_config: stamp,
        reward_config: reward,
        required_stamps: 10,
        branch_assignment_mode: 'selected',
        no_expiration: false,
        starts_at: lastWeek,
        ends_at: nextMonth,
        published_at: now,
        created_by: OWNER_A,
        updated_by: OWNER_A,
        created_at: now,
        updated_at: now,
      },
      {
        id: CAMP_DRAFT,
        business_id: BIZ_ACTIVE,
        name: 'Secret Draft Card',
        description: 'Must never appear publicly.',
        program_type: 'digital_stamp_card',
        status: 'draft',
        design_config: design,
        stamp_config: stamp,
        reward_config: reward,
        required_stamps: 8,
        branch_assignment_mode: 'selected',
        no_expiration: true,
        starts_at: null,
        ends_at: null,
        published_at: null,
        created_by: OWNER_A,
        updated_by: OWNER_A,
        created_at: now,
        updated_at: now,
      },
      {
        id: CAMP_PAUSED,
        business_id: BIZ_ACTIVE,
        name: 'Paused Tea Card',
        description: 'Temporarily paused.',
        program_type: 'digital_stamp_card',
        status: 'paused',
        design_config: design,
        stamp_config: stamp,
        reward_config: reward,
        required_stamps: 6,
        branch_assignment_mode: 'selected',
        no_expiration: true,
        starts_at: null,
        ends_at: null,
        published_at: lastWeek,
        created_by: OWNER_A,
        updated_by: OWNER_A,
        created_at: now,
        updated_at: now,
      },
      {
        id: CAMP_EXPIRED,
        business_id: BIZ_ACTIVE,
        name: 'Expired Promo Card',
        description: 'Past end date.',
        program_type: 'digital_stamp_card',
        status: 'published',
        design_config: design,
        stamp_config: stamp,
        reward_config: reward,
        required_stamps: 5,
        branch_assignment_mode: 'selected',
        no_expiration: false,
        starts_at: lastWeek,
        ends_at: yesterday,
        published_at: lastWeek,
        created_by: OWNER_A,
        updated_by: OWNER_A,
        created_at: now,
        updated_at: now,
      },
      {
        id: CAMP_ARCHIVED,
        business_id: BIZ_ACTIVE,
        name: 'Archived Legacy Card',
        description: 'Archived.',
        program_type: 'digital_stamp_card',
        status: 'archived',
        design_config: design,
        stamp_config: stamp,
        reward_config: reward,
        required_stamps: 10,
        branch_assignment_mode: 'selected',
        no_expiration: true,
        starts_at: null,
        ends_at: null,
        published_at: lastWeek,
        created_by: OWNER_A,
        updated_by: OWNER_A,
        created_at: now,
        updated_at: now,
      },
      {
        id: CAMP_NO_BRANCH,
        business_id: BIZ_ACTIVE,
        name: 'Unassigned Card',
        description: 'No active branch.',
        program_type: 'digital_stamp_card',
        status: 'published',
        design_config: design,
        stamp_config: stamp,
        reward_config: reward,
        required_stamps: 10,
        branch_assignment_mode: 'selected',
        no_expiration: true,
        starts_at: null,
        ends_at: null,
        published_at: now,
        created_by: OWNER_A,
        updated_by: OWNER_A,
        created_at: now,
        updated_at: now,
      },
      {
        id: CAMP_INACTIVE_BIZ,
        business_id: BIZ_INACTIVE,
        name: 'Suspended Biz Card',
        description: 'Inactive biz.',
        program_type: 'digital_stamp_card',
        status: 'published',
        design_config: design,
        stamp_config: stamp,
        reward_config: reward,
        required_stamps: 10,
        branch_assignment_mode: 'selected',
        no_expiration: true,
        starts_at: null,
        ends_at: null,
        published_at: now,
        created_by: OWNER_A,
        updated_by: OWNER_A,
        created_at: now,
        updated_at: now,
      },
      {
        id: CAMP_REJECTED_BIZ,
        business_id: BIZ_REJECTED,
        name: 'Rejected Biz Card',
        description: 'Rejected verification.',
        program_type: 'digital_stamp_card',
        status: 'published',
        design_config: design,
        stamp_config: stamp,
        reward_config: reward,
        required_stamps: 10,
        branch_assignment_mode: 'selected',
        no_expiration: true,
        starts_at: null,
        ends_at: null,
        published_at: now,
        created_by: OWNER_A,
        updated_by: OWNER_A,
        created_at: now,
        updated_at: now,
      },
    ],
    campaign_branches: [
      { id: 'cb-1', campaign_id: CAMP_PUBLISHED, business_id: BIZ_ACTIVE, branch_id: BRANCH_ACTIVE },
      { id: 'cb-2', campaign_id: CAMP_PAUSED, business_id: BIZ_ACTIVE, branch_id: BRANCH_ACTIVE },
      { id: 'cb-3', campaign_id: CAMP_EXPIRED, business_id: BIZ_ACTIVE, branch_id: BRANCH_ACTIVE },
      { id: 'cb-4', campaign_id: CAMP_ARCHIVED, business_id: BIZ_ACTIVE, branch_id: BRANCH_ACTIVE },
      { id: 'cb-5', campaign_id: CAMP_NO_BRANCH, business_id: BIZ_ACTIVE, branch_id: BRANCH_INACTIVE },
    ],
    campaign_versions: [
      {
        id: VER_PUB_1,
        campaign_id: CAMP_PUBLISHED,
        business_id: BIZ_ACTIVE,
        version_number: 1,
        configuration_snapshot: {
          name: 'Coffee Club Card',
          description: 'Collect stamps on every handcrafted drink.',
          design_config: design,
          stamp_config: stamp,
          reward_config: reward,
          required_stamps: 10,
          starts_at: lastWeek,
          ends_at: nextMonth,
          branch_ids: [BRANCH_ACTIVE],
        },
        created_by: OWNER_A,
        created_at: now,
      },
    ],
    campaign_events: [],
  };
  localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(loyaltyStore));
}

describe('SulitNgani Phase 5 — Customer Accounts & Digital Loyalty Wallet', () => {
  beforeEach(() => {
    seedPhase5Fixture();
  });

  it('1. validates customer registration schema including required municipality and optional barangay/phone', () => {
    const valid = customerRegistrationSchema.safeParse({
      fullName: 'Juan Dela Cruz',
      email: 'juan@example.test',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      municipality: 'Boac',
      barangay: 'Malusak',
      phone: '09171234567',
      acceptTerms: true,
    });
    assert.equal(valid.success, true);

    const missingMun = customerRegistrationSchema.safeParse({
      fullName: 'Juan Dela Cruz',
      email: 'juan@example.test',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      municipality: '',
      acceptTerms: true,
    });
    assert.equal(missingMun.success, false);
  });

  it('2. creates and updates customer profile, completes onboarding, and stores preferences', async () => {
    assert.equal(getCustomerDataMode(), 'local');
    const created = ensureLocalCustomerProfile({
      userId: CUSTOMER_A,
      fullName: 'Juan Customer',
      municipalityName: 'Boac',
      onboardingCompleted: false,
    });
    assert.equal(created.onboarding_completed, false);
    assert.equal(created.municipality_name, 'Boac');

    const updated = await updateCustomerProfile({
      userId: CUSTOMER_A,
      fullName: 'Juan M. Customer',
      municipalityName: 'Gasan',
      barangay: 'Poblacion',
      phone: '+63 917 555 0100',
      onboardingCompleted: true,
    });
    assert.equal(updated.full_name, 'Juan M. Customer');
    assert.equal(updated.municipality_name, 'Gasan');
    assert.equal(updated.onboarding_completed, true);
    assert.equal(getCustomerProfileSync(CUSTOMER_A)?.barangay, 'Poblacion');

    await updateCustomerPreferences({
      userId: CUSTOMER_A,
      notificationPreferences: {
        card_updates: false,
        campaign_status: true,
        account_security: true,
      },
    });
    const prefs = getCustomerPreferencesSync(CUSTOMER_A);
    assert.equal(prefs.notification_preferences.card_updates, false);
    assert.equal(prefs.notification_preferences.campaign_status, true);
  });

  it('3. exposes only public-safe active eligible businesses and published non-expired campaigns in discovery', () => {
    const businesses = listPublicEligibleBusinessesSync();
    assert.equal(businesses.length, 1);
    assert.equal(businesses[0].id, BIZ_ACTIVE);
    assert.equal('email' in (businesses[0] as unknown as Record<string, unknown>), false);
    assert.equal('owner_id' in (businesses[0] as unknown as Record<string, unknown>), false);

    const campaigns = listPublicCampaignsSync();
    // Only CAMP_PUBLISHED and CAMP_NO_BRANCH are effectiveStatus=published for active verified biz; draft/paused/expired/archived/inactive/rejected excluded
    const ids = campaigns.map((c) => c.id);
    assert.ok(ids.includes(CAMP_PUBLISHED));
    assert.ok(!ids.includes(CAMP_DRAFT));
    assert.ok(!ids.includes(CAMP_PAUSED));
    assert.ok(!ids.includes(CAMP_EXPIRED));
    assert.ok(!ids.includes(CAMP_ARCHIVED));
    assert.ok(!ids.includes(CAMP_INACTIVE_BIZ));
    assert.ok(!ids.includes(CAMP_REJECTED_BIZ));

    // Draft campaigns are never exposed even when queried directly by ID
    assert.equal(getPublicCampaignByIdSync(CAMP_DRAFT), null);
  });

  it('4. enrolls customer atomically with 0 stamps and prevents duplicate enrollment', async () => {
    ensureLocalCustomerProfile({ userId: CUSTOMER_A, fullName: 'Juan Customer' });

    const res = await enrollCustomerInCampaign({
      customerId: CUSTOMER_A,
      roles: ['customer'],
      campaignId: CAMP_PUBLISHED,
    });
    assert.equal(res.already_enrolled, false);
    assert.equal(res.wallet_card.campaign_version_id, VER_PUB_1);
    assert.equal(res.wallet_card.campaign_version_number, 1);

    const wallet = listCustomerWalletCardsSync(CUSTOMER_A);
    assert.equal(wallet.length, 1);
    assert.equal(wallet[0].collected_stamps, 0);
    assert.equal(wallet[0].progress_percentage, 0);
    assert.equal(wallet[0].is_version_snapshot, true);
    assert.ok(isCustomerEnrolledInCampaignSync(CUSTOMER_A, CAMP_PUBLISHED));

    await assert.rejects(
      () =>
        enrollCustomerInCampaign({
          customerId: CUSTOMER_A,
          roles: ['customer'],
          campaignId: CAMP_PUBLISHED,
        }),
      /already have this loyalty card/i
    );
  });

  it('5. rejects enrollment in draft, paused, expired, archived, unassigned-branch, inactive, and rejected campaigns', async () => {
    await assert.rejects(
      () => enrollCustomerInCampaign({ customerId: CUSTOMER_A, roles: ['customer'], campaignId: CAMP_DRAFT }),
      /draft/i
    );
    await assert.rejects(
      () => enrollCustomerInCampaign({ customerId: CUSTOMER_A, roles: ['customer'], campaignId: CAMP_PAUSED }),
      /paused/i
    );
    await assert.rejects(
      () => enrollCustomerInCampaign({ customerId: CUSTOMER_A, roles: ['customer'], campaignId: CAMP_EXPIRED }),
      /expired/i
    );
    await assert.rejects(
      () => enrollCustomerInCampaign({ customerId: CUSTOMER_A, roles: ['customer'], campaignId: CAMP_ARCHIVED }),
      /archived/i
    );
    await assert.rejects(
      () => enrollCustomerInCampaign({ customerId: CUSTOMER_A, roles: ['customer'], campaignId: CAMP_NO_BRANCH }),
      /active participating branches/i
    );
    await assert.rejects(
      () => enrollCustomerInCampaign({ customerId: CUSTOMER_A, roles: ['customer'], campaignId: CAMP_INACTIVE_BIZ }),
      /not currently active/i
    );
    await assert.rejects(
      () => enrollCustomerInCampaign({ customerId: CUSTOMER_A, roles: ['customer'], campaignId: CAMP_REJECTED_BIZ }),
      /verification review/i
    );
  });

  it('6. enforces strict cross-customer wallet isolation', async () => {
    const enrolledA = await enrollCustomerInCampaign({
      customerId: CUSTOMER_A,
      roles: ['customer'],
      campaignId: CAMP_PUBLISHED,
    });
    assert.equal(listCustomerWalletCardsSync(CUSTOMER_A).length, 1);
    assert.equal(listCustomerWalletCardsSync(CUSTOMER_B).length, 0);
    assert.equal(getCustomerWalletCardByIdSync(CUSTOMER_B, enrolledA.wallet_card.id), null);
    assert.equal(isCustomerEnrolledInCampaignSync(CUSTOMER_B, CAMP_PUBLISHED), null);
  });

  it('7. preserves immutable campaign version snapshot rules after enrollment even if source campaign changes', async () => {
    const enrolled = await enrollCustomerInCampaign({
      customerId: CUSTOMER_A,
      roles: ['customer'],
      campaignId: CAMP_PUBLISHED,
    });

    // Simulate a later campaign rename/rule edit in the live campaign table
    const loyaltyRaw = JSON.parse(localStorage.getItem(LOYALTY_STORAGE_KEY)!);
    loyaltyRaw.campaigns[0].name = 'Renamed Future Campaign';
    loyaltyRaw.campaigns[0].required_stamps = 20;
    localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(loyaltyRaw));

    const view = getCustomerWalletCardByIdSync(CUSTOMER_A, enrolled.wallet_card.id);
    assert.ok(view);
    assert.equal(view.campaign_name, 'Coffee Club Card');
    assert.equal(view.required_stamps, 10);
    assert.equal(view.is_version_snapshot, true);
    assert.equal(view.version_number, 1);
  });

  it('8. manages customer notifications accurately with unread counts and read-all isolation', async () => {
    await enrollCustomerInCampaign({
      customerId: CUSTOMER_A,
      roles: ['customer'],
      campaignId: CAMP_PUBLISHED,
    });
    await updateCustomerProfile({
      userId: CUSTOMER_A,
      fullName: 'Juan Updated',
      municipalityName: 'Boac',
    });
    await enrollCustomerInCampaign({
      customerId: CUSTOMER_B,
      roles: ['customer'],
      campaignId: CAMP_PUBLISHED,
    });

    assert.equal(getUnreadNotificationCountSync(CUSTOMER_A), 2);
    assert.equal(getUnreadNotificationCountSync(CUSTOMER_B), 1);

    const listA = listCustomerNotificationsSync(CUSTOMER_A);
    await markCustomerNotificationRead(CUSTOMER_A, listA[0].id);
    assert.equal(getUnreadNotificationCountSync(CUSTOMER_A), 1);
    assert.equal(getUnreadNotificationCountSync(CUSTOMER_B), 1);

    await markAllCustomerNotificationsRead(CUSTOMER_A);
    assert.equal(getUnreadNotificationCountSync(CUSTOMER_A), 0);
    assert.equal(getUnreadNotificationCountSync(CUSTOMER_B), 1);
  });

  it('9. blocks unauthorized roles from customer enrollment and forbids privileged role self-assignment', async () => {
    assert.equal(hasCustomerPermission(['business_owner'], 'customer.wallet.enroll'), false);
    assert.equal(hasCustomerPermission(['staff'], 'customer.wallet.view'), false);
    assert.equal(hasCustomerPermission(['customer'], 'customer.wallet.enroll'), true);
    assert.throws(() => assertCustomerPermission(['staff'], 'customer.wallet.enroll'));

    await assert.rejects(
      () =>
        enrollCustomerInCampaign({
          customerId: OWNER_A,
          roles: ['business_owner'],
          campaignId: CAMP_PUBLISHED,
        }),
      /authorization/i
    );

    assert.equal(isRoleForbiddenForCustomerSelfAssign('super_admin'), true);
    assert.equal(isRoleForbiddenForCustomerSelfAssign('staff'), true);
    assert.equal(isRoleForbiddenForCustomerSelfAssign('customer'), false);
  });

  it('10. logs honest account deletion requests without falsely erasing records and blocks duplicate pending requests', async () => {
    ensureLocalCustomerProfile({ userId: CUSTOMER_A, fullName: 'Juan Customer' });
    const req = await submitCustomerDeletionRequest({
      userId: CUSTOMER_A,
      reason: 'Moving away from the area and closing account.',
    });
    assert.equal(req.status, 'requested');
    assert.ok(getCustomerDeletionRequestSync(CUSTOMER_A));
    // Profile remains intact until reviewed
    assert.ok(getCustomerProfileSync(CUSTOMER_A));

    await assert.rejects(
      () =>
        submitCustomerDeletionRequest({
          userId: CUSTOMER_A,
          reason: 'Submitting a second duplicate request.',
        }),
      /already have a pending/i
    );
  });
});
