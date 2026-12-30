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
  CARD_THEME_PRESETS,
  createDefaultCardDesign,
  createDefaultRewardConfig,
  createDefaultStampConfig,
} from '../src/config/loyaltyThemes.ts';
import {
  formatPhp,
  getContrastRatio,
  resolveEffectiveStatus,
  sanitizePlainText,
  validateFullCampaignForPublish,
  validateStep1Info,
  validateStep2Branding,
  validateStep3Stamps,
  validateStep4Reward,
  validateStep5Branches,
} from '../src/services/loyalty/loyaltyValidationService.ts';
import {
  archiveLoyaltyCampaign,
  duplicateLoyaltyCampaign,
  getLoyaltyCampaignByIdSync,
  listLoyaltyCampaignsSync,
  pauseLoyaltyCampaign,
  publishLoyaltyCampaign,
  resumeLoyaltyCampaign,
  saveLoyaltyCampaignDraft,
} from '../src/services/loyalty/loyaltyCampaignService.ts';
import { LOYALTY_STORAGE_KEY } from '../src/services/loyalty/loyaltyCampaignRepository.ts';
import type { LoyaltyCampaignInput } from '../src/types/loyalty.ts';

const OWNER_A = 'owner-a-uuid';
const OWNER_B = 'owner-b-uuid';
const STAFF_VIEWER = 'staff-viewer-uuid';
const BIZ_A = 'biz-a-uuid';
const BIZ_B = 'biz-b-uuid';
const BRANCH_A_ACTIVE = 'branch-a-active-1';
const BRANCH_A_ACTIVE_2 = 'branch-a-active-2';
const BRANCH_A_INACTIVE = 'branch-a-inactive-1';
const BRANCH_B_ACTIVE = 'branch-b-active-1';

function seedLocalState(planCode: 'STARTER' | 'BUSINESS' | 'PREMIUM' = 'BUSINESS', maxCampaigns = 5) {
  localStorage.clear();
  const now = new Date().toISOString();
  const localDb = {
    profiles: [
      { id: OWNER_A, full_name: 'Maria Santos', email: 'maria@example.test', role: 'business_owner', created_at: now },
      { id: OWNER_B, full_name: 'Juan Dela Cruz', email: 'juan@example.test', role: 'business_owner', created_at: now },
      { id: STAFF_VIEWER, full_name: 'Ana Reyes', email: 'ana@example.test', role: 'staff', created_at: now },
    ],
    businesses: [
      {
        id: BIZ_A,
        owner_id: OWNER_A,
        business_name: 'Boac Coffee House',
        business_slug: 'boac-coffee-house',
        category: 'Cafe',
        municipality: 'Boac',
        province: 'Marinduque',
        country: 'Philippines',
        subscription_plan: planCode,
        status: 'active',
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
        subscription_plan: 'BUSINESS',
        status: 'active',
        created_at: now,
        updated_at: now,
      },
    ],
    branches: [
      { id: BRANCH_A_ACTIVE, business_id: BIZ_A, name: 'Boac Main', municipality: 'Boac', address: 'Rizal St', is_active: true, created_at: now },
      { id: BRANCH_A_ACTIVE_2, business_id: BIZ_A, name: 'Mogpog Kiosk', municipality: 'Mogpog', address: 'Plaza', is_active: true, created_at: now },
      { id: BRANCH_A_INACTIVE, business_id: BIZ_A, name: 'Old Stall', municipality: 'Boac', address: 'Market', is_active: false, created_at: now },
      { id: BRANCH_B_ACTIVE, business_id: BIZ_B, name: 'Gasan Main', municipality: 'Gasan', address: 'Poblacion', is_active: true, created_at: now },
    ],
    business_members: [
      { id: 'bm-1', business_id: BIZ_A, user_id: OWNER_A, membership_role: 'owner', created_at: now },
      { id: 'bm-2', business_id: BIZ_B, user_id: OWNER_B, membership_role: 'owner', created_at: now },
      { id: 'bm-3', business_id: BIZ_A, user_id: STAFF_VIEWER, membership_role: 'staff', created_at: now },
    ],
    loyalty_programs: [],
    audit_logs: [],
    notifications: [],
  };
  localStorage.setItem('sulitngani_local_db_v1', JSON.stringify(localDb));

  const adminStore = {
    provinces: [],
    municipalities: [],
    verification_requests: [],
    status_history: [],
    plans: [
      {
        id: 'plan-starter',
        code: 'STARTER',
        name: 'Starter',
        description: 'Starter plan',
        price_monthly: 299,
        price_annual: 2990,
        max_branches: 1,
        max_campaigns: planCode === 'STARTER' ? maxCampaigns : 2,
        max_staff: 2,
        analytics_tier: 'Basic',
        is_active: true,
        is_archived: false,
        created_at: now,
        updated_at: now,
      },
      {
        id: 'plan-business',
        code: 'BUSINESS',
        name: 'Business',
        description: 'Business plan',
        price_monthly: 599,
        price_annual: 5990,
        max_branches: 3,
        max_campaigns: planCode === 'BUSINESS' ? maxCampaigns : 5,
        max_staff: 10,
        analytics_tier: 'Advanced',
        is_active: true,
        is_archived: false,
        created_at: now,
        updated_at: now,
      },
      {
        id: 'plan-premium',
        code: 'PREMIUM',
        name: 'Premium',
        description: 'Premium plan',
        price_monthly: 999,
        price_annual: 9990,
        max_branches: 10,
        max_campaigns: planCode === 'PREMIUM' ? maxCampaigns : 10,
        max_staff: 30,
        analytics_tier: 'Advanced',
        is_active: true,
        is_archived: false,
        created_at: now,
        updated_at: now,
      },
    ],
    subscriptions: [
      {
        id: 'sub-a',
        business_id: BIZ_A,
        plan_id:
          planCode === 'STARTER'
            ? 'plan-starter'
            : planCode === 'PREMIUM'
              ? 'plan-premium'
              : 'plan-business',
        billing_cycle: 'monthly',
        status: 'active',
        start_date: '2026-01-01',
        end_date: '2027-01-01',
        payment_verified: true,
        admin_notes: null,
        updated_by: null,
        updated_at: now,
      },
    ],
    broadcasts: [],
    settings: {
      default_plan_code: 'STARTER',
    },
  };
  localStorage.setItem('sulitngani_admin_ext_v1', JSON.stringify(adminStore));

  const businessStore = {
    staff_records: [
      {
        id: 'sr-viewer',
        business_id: BIZ_A,
        user_id: STAFF_VIEWER,
        full_name: 'Ana Reyes',
        email: 'ana@example.test',
        role: 'viewer',
        status: 'active',
        branch_ids: [BRANCH_A_ACTIVE],
        joined_at: now,
        updated_at: now,
      },
    ],
    invitations: [],
    branch_meta: {},
    branch_hours: {},
    business_settings: {},
    onboarding_drafts: {},
    role_permissions: [],
    activity_logs: [],
  };
  localStorage.setItem('sulitngani_business_ext_v1', JSON.stringify(businessStore));
}

function buildValidInput(overrides?: Partial<LoyaltyCampaignInput>): LoyaltyCampaignInput {
  const design = createDefaultCardDesign();
  const stamp = createDefaultStampConfig();
  const reward = {
    ...createDefaultRewardConfig(stamp.stamp_count),
    reward_name: 'Free Iced Barako',
    reward_description: 'One regular iced coffee',
    product_or_service_details: '16oz Iced Barako Coffee',
    validity_days: 30,
  };
  return {
    name: 'Morning Brew Rewards',
    description: 'Collect stamps on every morning coffee purchase.',
    internal_ref: 'BREW-2026',
    program_type: 'digital_stamp_card',
    design_config: design,
    stamp_config: stamp,
    reward_config: reward,
    branch_assignment_mode: 'selected',
    branch_ids: [BRANCH_A_ACTIVE],
    no_expiration: true,
    starts_at: null,
    ends_at: null,
    ...overrides,
  };
}

describe('Phase 4 — Validation & Helpers', () => {
  it('sanitizes markup characters and formats PHP currency cleanly', () => {
    assert.equal(sanitizePlainText('  <script>Brew</script>  ', 50), 'scriptBrew/script');
    assert.match(formatPhp(150), /150\.00/);
  });

  it('computes WCAG contrast ratios accurately', () => {
    assert.ok(getContrastRatio('#FFFFFF', '#000000') >= 20);
    assert.ok(getContrastRatio('#CCCCCC', '#FFFFFF') < 2);
  });

  it('derives expired status consistently for past end dates', () => {
    const expired = resolveEffectiveStatus(
      {
        status: 'published',
        no_expiration: false,
        ends_at: '2020-01-01T00:00:00.000Z',
      },
      Date.parse('2026-12-30T00:00:00.000Z')
    );
    assert.equal(expired, 'expired');

    const draftPast = resolveEffectiveStatus(
      {
        status: 'draft',
        no_expiration: false,
        ends_at: '2020-01-01T00:00:00.000Z',
      },
      Date.parse('2026-12-30T00:00:00.000Z')
    );
    assert.equal(draftPast, 'draft');
  });

  it('rejects invalid dates, duplicate internal refs, invalid HEX, and out-of-range stamps', () => {
    const s1 = validateStep1Info(
      {
        name: 'Summer Card',
        description: 'Test',
        internal_ref: 'DUP-1',
        no_expiration: false,
        starts_at: '2026-06-10T00:00:00.000Z',
        ends_at: '2026-06-01T00:00:00.000Z',
      },
      ['DUP-1']
    );
    assert.equal(s1.valid, false);
    assert.ok(s1.errors.internal_ref);
    assert.ok(s1.errors.ends_at);

    const s2 = validateStep2Branding({ ...createDefaultCardDesign(), background_color: 'green' });
    assert.equal(s2.valid, false);
    assert.ok(s2.errors.background_color);

    const s3Low = validateStep3Stamps({ ...createDefaultStampConfig(), stamp_count: 2 });
    const s3High = validateStep3Stamps({ ...createDefaultStampConfig(), stamp_count: 31 });
    assert.equal(s3Low.valid, false);
    assert.equal(s3High.valid, false);
  });

  it('validates conditional reward fields and inactive branch rejection', () => {
    const fixedBad = validateStep4Reward(
      {
        ...createDefaultRewardConfig(10),
        reward_name: 'Discount Voucher',
        reward_type: 'fixed_discount',
        discount_amount_php: 0,
      },
      10
    );
    assert.equal(fixedBad.valid, false);
    assert.ok(fixedBad.errors.discount_amount_php);

    const pctBad = validateStep4Reward(
      {
        ...createDefaultRewardConfig(10),
        reward_name: 'Big Discount',
        reward_type: 'percentage_discount',
        discount_percentage: 120,
      },
      10
    );
    assert.equal(pctBad.valid, false);
    assert.ok(pctBad.errors.discount_percentage);

    const branchBad = validateStep5Branches([BRANCH_A_INACTIVE], [BRANCH_A_ACTIVE]);
    assert.equal(branchBad.valid, false);
    assert.ok(branchBad.errors.branch_ids);

    const full = validateFullCampaignForPublish(buildValidInput(), [], [BRANCH_A_ACTIVE]);
    assert.equal(full.valid, true);
  });

  it('exposes all 10 required design theme presets', () => {
    assert.equal(CARD_THEME_PRESETS.length, 10);
  });
});

describe('Phase 4 — Campaign Lifecycle, Limits, RBAC & Isolation', () => {
  beforeEach(() => {
    seedLocalState('BUSINESS', 2);
  });

  it('creates, updates, persists, and strips cross-tenant branch IDs on drafts', async () => {
    const created = await saveLoyaltyCampaignDraft({
      actorId: OWNER_A,
      businessId: BIZ_A,
      input: buildValidInput({ branch_ids: [BRANCH_A_ACTIVE, BRANCH_B_ACTIVE] }),
    });

    assert.equal(created.status, 'draft');
    assert.deepEqual(created.branch_ids, [BRANCH_A_ACTIVE]);
    assert.ok(localStorage.getItem(LOYALTY_STORAGE_KEY));

    const updated = await saveLoyaltyCampaignDraft({
      actorId: OWNER_A,
      businessId: BIZ_A,
      input: buildValidInput({ id: created.id, name: 'Morning Brew VIP' }),
    });
    assert.equal(updated.name, 'Morning Brew VIP');

    const loaded = getLoyaltyCampaignByIdSync(BIZ_A, created.id);
    assert.equal(loaded.campaign?.name, 'Morning Brew VIP');
    assert.equal(listLoyaltyCampaignsSync(BIZ_B).campaigns.length, 0);
  });

  it('publishes, blocks duplicate publish, locks material rules, pauses, resumes, duplicates, and archives', async () => {
    const draft = await saveLoyaltyCampaignDraft({
      actorId: OWNER_A,
      businessId: BIZ_A,
      input: buildValidInput(),
    });

    const published = await publishLoyaltyCampaign({
      actorId: OWNER_A,
      businessId: BIZ_A,
      campaignId: draft.id,
    });
    assert.equal(published.status, 'published');
    assert.ok(published.published_at);

    const detailAfterPublish = getLoyaltyCampaignByIdSync(BIZ_A, draft.id);
    assert.equal(detailAfterPublish.versions.length, 1);

    // Duplicate publish blocked
    await assert.rejects(
      publishLoyaltyCampaign({ actorId: OWNER_A, businessId: BIZ_A, campaignId: draft.id }),
      /already published/i
    );

    // Material rule mutation blocked on published campaign
    await assert.rejects(
      saveLoyaltyCampaignDraft({
        actorId: OWNER_A,
        businessId: BIZ_A,
        input: buildValidInput({
          id: draft.id,
          stamp_config: { ...createDefaultStampConfig(), stamp_count: 15 },
        }),
      }),
      /silently changed/i
    );

    // Non-material design update allowed
    const restyled = await saveLoyaltyCampaignDraft({
      actorId: OWNER_A,
      businessId: BIZ_A,
      input: buildValidInput({
        id: draft.id,
        description: 'Updated description without changing reward rules.',
      }),
    });
    assert.equal(restyled.description, 'Updated description without changing reward rules.');

    // Pause and resume
    await pauseLoyaltyCampaign({ actorId: OWNER_A, businessId: BIZ_A, campaignId: draft.id });
    assert.equal(getLoyaltyCampaignByIdSync(BIZ_A, draft.id).campaign?.status, 'paused');

    await resumeLoyaltyCampaign({ actorId: OWNER_A, businessId: BIZ_A, campaignId: draft.id });
    assert.equal(getLoyaltyCampaignByIdSync(BIZ_A, draft.id).campaign?.status, 'published');

    // Duplicate resets unique ref, timestamps, and strips inactive branches
    const copy = await duplicateLoyaltyCampaign({
      actorId: OWNER_A,
      businessId: BIZ_A,
      campaignId: draft.id,
    });
    assert.equal(copy.status, 'draft');
    assert.equal(copy.internal_ref, null);
    assert.equal(copy.published_at, null);
    assert.deepEqual(copy.branch_ids, [BRANCH_A_ACTIVE]);

    // Archive and block editing archived campaign
    await archiveLoyaltyCampaign({ actorId: OWNER_A, businessId: BIZ_A, campaignId: draft.id });
    assert.equal(getLoyaltyCampaignByIdSync(BIZ_A, draft.id).campaign?.status, 'archived');

    await assert.rejects(
      saveLoyaltyCampaignDraft({
        actorId: OWNER_A,
        businessId: BIZ_A,
        input: buildValidInput({ id: draft.id }),
      }),
      /archived/i
    );
  });

  it('enforces subscription active campaign limits and starter premium theme gate', async () => {
    seedLocalState('STARTER', 1);

    // Premium theme rejected on Starter publish
    const premiumDraft = await saveLoyaltyCampaignDraft({
      actorId: OWNER_A,
      businessId: BIZ_A,
      input: buildValidInput({
        internal_ref: 'PREM-1',
        design_config: { ...createDefaultCardDesign(), theme_id: 'premium_gold' },
      }),
    });
    await assert.rejects(
      publishLoyaltyCampaign({ actorId: OWNER_A, businessId: BIZ_A, campaignId: premiumDraft.id }),
      /Business or Premium plan/i
    );

    // Publish 1 standard campaign successfully
    const c1 = await saveLoyaltyCampaignDraft({
      actorId: OWNER_A,
      businessId: BIZ_A,
      input: buildValidInput({ internal_ref: 'STD-1' }),
    });
    await publishLoyaltyCampaign({ actorId: OWNER_A, businessId: BIZ_A, campaignId: c1.id });

    // Second campaign exceeds max_campaigns=1
    const c2 = await saveLoyaltyCampaignDraft({
      actorId: OWNER_A,
      businessId: BIZ_A,
      input: buildValidInput({ internal_ref: 'STD-2' }),
    });
    await assert.rejects(
      publishLoyaltyCampaign({ actorId: OWNER_A, businessId: BIZ_A, campaignId: c2.id }),
      /Campaign limit reached/i
    );
  });

  it('blocks unauthorized staff and cross-business campaign manipulation', async () => {
    const draft = await saveLoyaltyCampaignDraft({
      actorId: OWNER_A,
      businessId: BIZ_A,
      input: buildValidInput({ branch_ids: [BRANCH_A_ACTIVE, BRANCH_A_ACTIVE_2] }),
    });

    // Viewer staff cannot create or publish
    await assert.rejects(
      saveLoyaltyCampaignDraft({
        actorId: STAFF_VIEWER,
        businessId: BIZ_A,
        input: buildValidInput({ internal_ref: 'NO-PERM' }),
      }),
      /permission/i
    );

    await assert.rejects(
      publishLoyaltyCampaign({
        actorId: STAFF_VIEWER,
        businessId: BIZ_A,
        campaignId: draft.id,
      }),
      /permission/i
    );

    // Owner B cannot publish Owner A's campaign
    await assert.rejects(
      publishLoyaltyCampaign({
        actorId: OWNER_B,
        businessId: BIZ_A,
        campaignId: draft.id,
      }),
      /authorized access/i
    );
  });
});
