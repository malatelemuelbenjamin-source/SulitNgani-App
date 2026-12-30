import assert from 'node:assert/strict';

// Minimal in-memory localStorage mock for Node test execution
const storageMap = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => storageMap.get(k) ?? null,
  setItem: (k: string, v: string) => {
    storageMap.set(k, String(v));
  },
  removeItem: (k: string) => {
    storageMap.delete(k);
  },
  clear: () => storageMap.clear(),
  key: (i: number) => Array.from(storageMap.keys())[i] ?? null,
  get length() {
    return storageMap.size;
  },
};

if (typeof (globalThis as { window?: unknown }).window === 'undefined') {
  (globalThis as unknown as { window: { dispatchEvent: () => boolean } }).window = {
    dispatchEvent: () => true,
  };
}

import { exportLocalDbAsJson, readLocalDb } from '../src/services/localDb';
import {
  DEFAULT_ROLE_PERMISSIONS,
  readBusinessStore,
  writeBusinessStore,
} from '../src/services/businessStore';
import {
  calculateCouponDiscount,
  validateDiscountConfig,
} from '../src/services/promotion/discountCalculator';
import {
  createPromotionDraft,
  fetchBusinessPromotionMetrics,
  publishPromotion,
  transitionPromotionStatus,
  updatePromotionDraft,
  validatePromotionForPublish,
} from '../src/services/promotion/promotionService';
import type { PromotionInput } from '../src/services/promotion/promotionService';
import {
  cancelCouponClaimSession,
  claimDigitalCoupon,
  createCouponClaimSession,
  fetchCustomerCouponHistory,
  fetchCustomerCoupons,
  fetchPublicPromotions,
  redeemDigitalCoupon,
  reverseCouponRedemption,
  validateCouponClaimSession,
} from '../src/services/promotion/couponService';
import {
  applyReferralCode,
  createReferralCampaign,
  fetchBusinessReferrals,
  fetchCustomerReferrals,
  getOrCreateCustomerReferralCode,
  qualifyAndRewardReferral,
  rejectReferral,
} from '../src/services/promotion/referralService';
import {
  PROMOTION_STORAGE_KEY,
  readLocalPromotionStore,
  writeLocalPromotionStore,
} from '../src/services/promotion/promotionStorage';
import { validateCustomerQrSession } from '../src/services/stamp/qrScannerService';
import { validateRewardClaimSession } from '../src/services/reward/rewardClaimService';

const OWNER_ID = '00000000-0000-0000-0000-000000000101';
const CASHIER_ID = '00000000-0000-0000-0000-000000000102';
const VIEWER_ID = '00000000-0000-0000-0000-000000000103';
const MANAGER_ID = '00000000-0000-0000-0000-000000000104';
const CUST_A = '00000000-0000-0000-0000-000000000201';
const CUST_B = '00000000-0000-0000-0000-000000000202';
const CUST_C = '00000000-0000-0000-0000-000000000203';
const BIZ_ID = '00000000-0000-0000-0000-000000000301';
const BIZ_2_ID = '00000000-0000-0000-0000-000000000302';
const BRANCH_BOAC = '00000000-0000-0000-0000-000000000401';
const BRANCH_GASAN = '00000000-0000-0000-0000-000000000402';

function seedBaseFixtures() {
  storageMap.clear();
  const db = readLocalDb();
  const now = new Date().toISOString();

  db.profiles.push(
    { id: OWNER_ID, full_name: 'Owner Test', email: 'owner@test.ph', account_status: 'active', avatar_url: null, phone: null, preferred_language: 'en', created_at: now, updated_at: now } as never,
    { id: CASHIER_ID, full_name: 'Cashier Boac', email: 'cashier@test.ph', account_status: 'active', avatar_url: null, phone: null, preferred_language: 'en', created_at: now, updated_at: now } as never,
    { id: VIEWER_ID, full_name: 'Viewer Staff', email: 'viewer@test.ph', account_status: 'active', avatar_url: null, phone: null, preferred_language: 'en', created_at: now, updated_at: now } as never,
    { id: MANAGER_ID, full_name: 'Manager Boac', email: 'manager@test.ph', account_status: 'active', avatar_url: null, phone: null, preferred_language: 'en', created_at: now, updated_at: now } as never,
    { id: CUST_A, full_name: 'Juan Dela Cruz', email: 'juan@test.ph', account_status: 'active', avatar_url: null, phone: null, preferred_language: 'en', created_at: now, updated_at: now } as never,
    { id: CUST_B, full_name: 'Maria Santos', email: 'maria@test.ph', account_status: 'active', avatar_url: null, phone: null, preferred_language: 'en', created_at: now, updated_at: now } as never,
    { id: CUST_C, full_name: 'Pedro Reyes', email: 'pedro@test.ph', account_status: 'active', avatar_url: null, phone: null, preferred_language: 'en', created_at: now, updated_at: now } as never
  );
  db.businesses.push(
    {
      id: BIZ_ID,
      owner_id: OWNER_ID,
      business_name: 'Boac Coffee Co.',
      category: 'Cafe',
      municipality: 'Boac',
      province: 'Marinduque',
      status: 'active',
      logo_url: null,
      subscription_plan: 'growth',
      created_at: now,
      updated_at: now,
    } as never,
    {
      id: BIZ_2_ID,
      owner_id: '00000000-0000-0000-0000-000000000199',
      business_name: 'Gasan Bakery',
      category: 'Bakery',
      municipality: 'Gasan',
      province: 'Marinduque',
      status: 'active',
      logo_url: null,
      subscription_plan: 'free',
      created_at: now,
      updated_at: now,
    } as never
  );
  db.branches.push(
    { id: BRANCH_BOAC, business_id: BIZ_ID, branch_name: 'Boac Main', municipality: 'Boac', address: 'Rizal St', is_active: true, created_at: now, updated_at: now } as never,
    { id: BRANCH_GASAN, business_id: BIZ_ID, branch_name: 'Gasan Town', municipality: 'Gasan', address: 'Poblacion', is_active: true, created_at: now, updated_at: now } as never
  );
  localStorage.setItem('sulitngani_local_db_v1', JSON.stringify(db));

  const bStore = readBusinessStore();
  bStore.staff_records.push(
    {
      id: 'st-cashier',
      business_id: BIZ_ID,
      user_id: CASHIER_ID,
      full_name: 'Cashier Boac',
      email: 'cashier@test.ph',
      role: 'cashier',
      status: 'active',
      assigned_branch_ids: [BRANCH_BOAC],
      permissions: [...DEFAULT_ROLE_PERMISSIONS.cashier],
      created_at: now,
      updated_at: now,
    } as never,
    {
      id: 'st-viewer',
      business_id: BIZ_ID,
      user_id: VIEWER_ID,
      full_name: 'Viewer Staff',
      email: 'viewer@test.ph',
      role: 'viewer',
      status: 'active',
      assigned_branch_ids: [BRANCH_BOAC],
      permissions: [...DEFAULT_ROLE_PERMISSIONS.viewer],
      created_at: now,
      updated_at: now,
    } as never,
    {
      id: 'st-manager',
      business_id: BIZ_ID,
      user_id: MANAGER_ID,
      full_name: 'Manager Boac',
      email: 'manager@test.ph',
      role: 'branch_manager',
      status: 'active',
      assigned_branch_ids: [BRANCH_BOAC],
      permissions: [...DEFAULT_ROLE_PERMISSIONS.branch_manager],
      created_at: now,
      updated_at: now,
    } as never
  );
  writeBusinessStore(bStore);
}

function basePromoInput(overrides?: Partial<PromotionInput>): PromotionInput {
  const tomorrow = new Date(Date.now() + 7 * 86_400_000).toISOString();
  return {
    title: '20% Off Iced Coffee',
    description: 'Enjoy 20% off any iced beverage.',
    promotion_type: 'percentage_discount',
    image_url: null,
    terms_and_conditions: 'Valid once per customer at Boac Main.',
    discount_config: {
      discount_percentage: 20,
      fixed_discount_amount: null,
      minimum_purchase_amount: 200,
      maximum_discount_amount: 100,
      free_item_description: null,
      applicable_products: 'Iced Coffee',
    },
    usage_limits: {
      total_quantity: 2,
      per_customer_limit: 1,
      per_day_limit: 5,
      claim_limit: null,
      redemption_limit: null,
    },
    stacking_config: { mode: 'exclusive', max_coupons_per_transaction: 1 },
    customer_eligibility: 'all_customers',
    eligible_branch_ids: [BRANCH_BOAC],
    eligible_campaign_ids: [],
    starts_at: null,
    ends_at: tomorrow,
    start_time: null,
    end_time: null,
    paused_coupon_policy: 'honor_claimed',
    ...overrides,
  };
}

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`  PASS: ${name}`);
}

async function run() {
  console.log('Running SulitNgani Phase 8 Tests (32 Scenarios)...');
  seedBaseFixtures();

  let draftId = '';
  let couponAId = '';
  let couponBId = '';
  let claimTokenA = '';
  let manualCodeA = '';
  let redeemedTxId = '';

  // 1. Create valid draft promotion
  await test('1. Create valid promotion draft', async () => {
    const draft = await createPromotionDraft({
      actorId: OWNER_ID,
      businessId: BIZ_ID,
      input: basePromoInput(),
    });
    assert.equal(draft.status, 'DRAFT');
    draftId = draft.id;
  });

  // 2. Reject invalid percentage (>100)
  await test('2. Reject invalid percentage discount (>100)', () => {
    const errs = validateDiscountConfig('percentage_discount', {
      discount_percentage: 150,
      fixed_discount_amount: null,
      minimum_purchase_amount: null,
      maximum_discount_amount: null,
      free_item_description: null,
      applicable_products: null,
    });
    assert.ok(errs.length > 0);
  });

  // 3. Reject invalid fixed discount (<=0)
  await test('3. Reject negative/zero fixed discount', () => {
    const errs = validateDiscountConfig('fixed_discount', {
      discount_percentage: null,
      fixed_discount_amount: -20,
      minimum_purchase_amount: null,
      maximum_discount_amount: null,
      free_item_description: null,
      applicable_products: null,
    });
    assert.ok(errs.length > 0);
  });

  // 4. Reject incomplete publish (missing branch & terms)
  await test('4. Reject publishing incomplete promotion', () => {
    const errs = validatePromotionForPublish(
      basePromoInput({ terms_and_conditions: '', eligible_branch_ids: [] })
    );
    assert.ok(errs.length >= 2);
  });

  // 5. Reject draft claiming by customer
  await test('5. Reject claiming unpublished draft promotion', async () => {
    await assert.rejects(() =>
      claimDigitalCoupon({ customerId: CUST_A, promotionId: draftId })
    );
  });

  // 6. Publish promotion creates immutable version snapshot
  await test('6. Publish promotion transitions DRAFT -> ACTIVE with version snapshot', async () => {
    const published = await publishPromotion({
      actorId: OWNER_ID,
      businessId: BIZ_ID,
      promotionId: draftId,
    });
    assert.equal(published.status, 'ACTIVE');
    assert.equal(published.current_version_number, 1);
    const store = readLocalPromotionStore();
    assert.equal(
      store.promotion_versions.filter((v) => v.promotion_id === draftId).length,
      1
    );
  });

  // 7. Public discovery lists published promotion with municipality filter
  await test('7. Public discovery filters by municipality', async () => {
    const boac = await fetchPublicPromotions({ customerId: CUST_A, municipality: 'Boac' });
    const gasan = await fetchPublicPromotions({ customerId: CUST_A, municipality: 'Gasan' });
    assert.equal(boac.length, 1);
    assert.equal(gasan.length, 0);
  });

  // 8. Pause promotion blocks new claims
  await test('8. Paused promotion blocks new coupon claims', async () => {
    await transitionPromotionStatus({
      actorId: OWNER_ID,
      businessId: BIZ_ID,
      promotionId: draftId,
      nextStatus: 'PAUSED',
    });
    await assert.rejects(() =>
      claimDigitalCoupon({ customerId: CUST_A, promotionId: draftId })
    );
    await transitionPromotionStatus({
      actorId: OWNER_ID,
      businessId: BIZ_ID,
      promotionId: draftId,
      nextStatus: 'ACTIVE',
    });
  });

  // 9. Customer A claims coupon & snapshot is locked
  await test('9. Customer A claims coupon with locked snapshot', async () => {
    const coupon = await claimDigitalCoupon({ customerId: CUST_A, promotionId: draftId });
    assert.ok(coupon.coupon_code.startsWith('CPN-'));
    assert.equal(coupon.promotion_snapshot.discount_config.discount_percentage, 20);
    couponAId = coupon.id;
  });

  // 10. Duplicate claim rejected (per_customer_limit = 1)
  await test('10. Prevent duplicate coupon claim by same customer', async () => {
    await assert.rejects(() =>
      claimDigitalCoupon({ customerId: CUST_A, promotionId: draftId })
    );
  });

  // 11. Editing published promotion does NOT mutate claimed coupon snapshot
  await test('11. Snapshot immutability preserved after promotion edit', async () => {
    await updatePromotionDraft({
      actorId: OWNER_ID,
      businessId: BIZ_ID,
      promotionId: draftId,
      input: basePromoInput({
        title: 'Updated 5% Off',
        discount_config: {
          discount_percentage: 5,
          fixed_discount_amount: null,
          minimum_purchase_amount: 500,
          maximum_discount_amount: 50,
          free_item_description: null,
          applicable_products: null,
        },
      }),
    });
    const list = await fetchCustomerCoupons(CUST_A);
    assert.equal(list[0].coupon.promotion_snapshot.discount_config.discount_percentage, 20);
    assert.equal(list[0].coupon.promotion_snapshot.title, '20% Off Iced Coffee');
  });

  // 12. Total quantity limit triggers SOLD_OUT
  await test('12. Total quantity limit transitions promotion to SOLD_OUT', async () => {
    const couponB = await claimDigitalCoupon({ customerId: CUST_B, promotionId: draftId });
    couponBId = couponB.id;
    await assert.rejects(() =>
      claimDigitalCoupon({ customerId: CUST_C, promotionId: draftId })
    );
    const promo = readLocalPromotionStore().promotions.find((p) => p.id === draftId);
    assert.equal(promo?.status, 'SOLD_OUT');
  });

  // 13. Expired promotion blocks new claims
  await test('13. Expired promotion blocks claims', async () => {
    const store = readLocalPromotionStore();
    const expiredDraft = await createPromotionDraft({
      actorId: OWNER_ID,
      businessId: BIZ_ID,
      input: basePromoInput({ title: 'Past Promo' }),
    });
    await publishPromotion({
      actorId: OWNER_ID,
      businessId: BIZ_ID,
      promotionId: expiredDraft.id,
    });
    const s = readLocalPromotionStore();
    const target = s.promotions.find((p) => p.id === expiredDraft.id)!;
    target.ends_at = new Date(Date.now() - 60_000).toISOString();
    writeLocalPromotionStore(s);
    await assert.rejects(() =>
      claimDigitalCoupon({ customerId: CUST_C, promotionId: expiredDraft.id })
    );
    void store;
  });

  // 14. Customer isolation: Customer B cannot generate QR for Customer A coupon
  await test('14. Customer B cannot generate claim QR for Customer A coupon', async () => {
    await assert.rejects(() =>
      createCouponClaimSession({ customerId: CUST_B, couponId: couponAId })
    );
  });

  // 15. Generate single-use snc_ claim session & verify hash-only storage
  await test('15. Generate snc_ claim session stored hash-only', async () => {
    const session = await createCouponClaimSession({
      customerId: CUST_A,
      couponId: couponAId,
    });
    assert.ok(session.qr_token.startsWith('snc_'));
    claimTokenA = session.qr_token;
    manualCodeA = session.manual_code;
    const rawStore = localStorage.getItem(PROMOTION_STORAGE_KEY) || '';
    assert.ok(!rawStore.includes(claimTokenA), 'Raw token must NEVER be persisted');
    assert.ok(!rawStore.includes(manualCodeA.replace('-', '')), 'Raw manual code must NEVER be persisted');
  });

  // 16. Cancel claim session revokes token
  await test('16. Cancel claim session invalidates token', async () => {
    const temp = await createCouponClaimSession({
      customerId: CUST_A,
      couponId: couponAId,
    });
    await cancelCouponClaimSession({
      customerId: CUST_A,
      couponId: couponAId,
      sessionId: temp.session_id,
    });
    await assert.rejects(() =>
      validateCouponClaimSession({
        actorId: CASHIER_ID,
        businessId: BIZ_ID,
        branchId: BRANCH_BOAC,
        codeOrToken: temp.qr_token,
        inputType: 'qr',
      })
    );
    // Re-issue active session for subsequent tests
    const fresh = await createCouponClaimSession({
      customerId: CUST_A,
      couponId: couponAId,
    });
    claimTokenA = fresh.qr_token;
    manualCodeA = fresh.manual_code;
  });

  // 17. Reject cross-token snq_ and snr_ in coupon validator
  await test('17. Coupon validator rejects snq_ and snr_ tokens', async () => {
    await assert.rejects(
      () =>
        validateCouponClaimSession({
          actorId: CASHIER_ID,
          businessId: BIZ_ID,
          branchId: BRANCH_BOAC,
          codeOrToken: 'snq_fake_stamp_token',
          inputType: 'qr',
        }),
      /Digital Stamp QR/
    );
    await assert.rejects(
      () =>
        validateCouponClaimSession({
          actorId: CASHIER_ID,
          businessId: BIZ_ID,
          branchId: BRANCH_BOAC,
          codeOrToken: 'snr_fake_reward_token',
          inputType: 'qr',
        }),
      /Reward Claim QR/
    );
  });

  // 18. Reject snc_ token in Stamp and Reward validators
  await test('18. Stamp and Reward validators reject snc_ token', async () => {
    await assert.rejects(() =>
      validateCustomerQrSession({
        actorId: CASHIER_ID,
        businessId: BIZ_ID,
        branchId: BRANCH_BOAC,
        codeOrToken: claimTokenA,
        inputType: 'qr',
      })
    );
    await assert.rejects(() =>
      validateRewardClaimSession({
        actorId: CASHIER_ID,
        businessId: BIZ_ID,
        branchId: BRANCH_BOAC,
        codeOrToken: claimTokenA,
        inputType: 'qr',
      })
    );
  });

  // 19. Reject unauthorized staff role (viewer)
  await test('19. Reject viewer role from validating coupons', async () => {
    await assert.rejects(() =>
      validateCouponClaimSession({
        actorId: VIEWER_ID,
        businessId: BIZ_ID,
        branchId: BRANCH_BOAC,
        codeOrToken: claimTokenA,
        inputType: 'qr',
      })
    );
  });

  // 20. Reject unauthorized branch redemption
  await test('20. Reject redemption at ineligible/unauthorized branch', async () => {
    await assert.rejects(() =>
      validateCouponClaimSession({
        actorId: CASHIER_ID,
        businessId: BIZ_ID,
        branchId: BRANCH_GASAN,
        codeOrToken: claimTokenA,
        inputType: 'qr',
      })
    );
  });

  // 21. Reject expired QR session
  await test('21. Reject expired coupon QR session', async () => {
    const store = readLocalPromotionStore();
    const s = store.claim_sessions.find((x) => x.coupon_id === couponAId && !x.revoked_at)!;
    const origExpiry = s.expires_at;
    s.expires_at = new Date(Date.now() - 10_000).toISOString();
    writeLocalPromotionStore(store);

    await assert.rejects(() =>
      validateCouponClaimSession({
        actorId: CASHIER_ID,
        businessId: BIZ_ID,
        branchId: BRANCH_BOAC,
        codeOrToken: claimTokenA,
        inputType: 'qr',
      })
    );

    s.expires_at = origExpiry;
    writeLocalPromotionStore(store);
  });

  // 22. Minimum purchase enforcement & max discount cap
  await test('22. Discount calculator enforces minimum purchase & max cap', () => {
    const belowMin = calculateCouponDiscount({
      promotionType: 'percentage_discount',
      config: basePromoInput().discount_config,
      purchaseAmount: 100,
    });
    assert.equal(belowMin.eligible, false);

    const capped = calculateCouponDiscount({
      promotionType: 'percentage_discount',
      config: basePromoInput().discount_config,
      purchaseAmount: 1000,
    });
    assert.equal(capped.eligible, true);
    assert.equal(capped.discount_amount, 100);
    assert.equal(capped.final_amount, 900);
    assert.equal(capped.cap_applied, true);
  });

  // 23. Redeem coupon via manual code & verify ledger
  await test('23. Redeem coupon via manual backup code atomically', async () => {
    const res = await redeemDigitalCoupon({
      actorId: CASHIER_ID,
      businessId: BIZ_ID,
      branchId: BRANCH_BOAC,
      claimTokenOrCode: manualCodeA,
      inputType: 'manual',
      idempotencyKey: 'idem-coupon-a-1',
      purchaseAmount: 300,
      receiptReference: 'OR-1001',
    });
    assert.equal(res.coupon.status, 'REDEEMED');
    assert.equal(res.transaction.discount_amount, 60);
    assert.equal(res.transaction.final_amount, 240);
    assert.equal(res.idempotent_replay, false);
    redeemedTxId = res.transaction.id;
  });

  // 24. Idempotent replay returns original transaction without double redemption
  await test('24. Idempotent replay prevents duplicate ledger entry', async () => {
    const replay = await redeemDigitalCoupon({
      actorId: CASHIER_ID,
      businessId: BIZ_ID,
      branchId: BRANCH_BOAC,
      claimTokenOrCode: manualCodeA,
      inputType: 'manual',
      idempotencyKey: 'idem-coupon-a-1',
      purchaseAmount: 300,
    });
    assert.equal(replay.idempotent_replay, true);
    assert.equal(replay.transaction.id, redeemedTxId);
  });

  // 25. Duplicate redemption with different idempotency key is rejected
  await test('25. Reject duplicate redemption of consumed token', async () => {
    await assert.rejects(() =>
      redeemDigitalCoupon({
        actorId: CASHIER_ID,
        businessId: BIZ_ID,
        branchId: BRANCH_BOAC,
        claimTokenOrCode: claimTokenA,
        inputType: 'qr',
        idempotencyKey: 'idem-coupon-a-2',
        purchaseAmount: 300,
      })
    );
  });

  // 26. Unauthorized reversal rejected (cashier lacks coupons.reverse)
  await test('26. Reject coupon reversal by unauthorized role (cashier)', async () => {
    await assert.rejects(() =>
      reverseCouponRedemption({
        actorId: CASHIER_ID,
        businessId: BIZ_ID,
        transactionId: redeemedTxId,
        reason: 'Wrong receipt entered',
      })
    );
  });

  // 27. Reversal requires valid reason (>=5 chars)
  await test('27. Reject coupon reversal without valid reason', async () => {
    await assert.rejects(() =>
      reverseCouponRedemption({
        actorId: MANAGER_ID,
        businessId: BIZ_ID,
        transactionId: redeemedTxId,
        reason: 'no',
      })
    );
  });

  // 28. Authorized reversal creates compensating entry & prevents duplicate reversal
  await test('28. Authorized reversal creates compensating entry once', async () => {
    const rev = await reverseCouponRedemption({
      actorId: MANAGER_ID,
      businessId: BIZ_ID,
      transactionId: redeemedTxId,
      reason: 'Cashier scanned wrong table order',
    });
    assert.equal(rev.transaction_type, 'COUPON_REVERSED');
    await assert.rejects(() =>
      reverseCouponRedemption({
        actorId: MANAGER_ID,
        businessId: BIZ_ID,
        transactionId: redeemedTxId,
        reason: 'Second duplicate reversal attempt',
      })
    );
    const history = await fetchCustomerCouponHistory({ customerId: CUST_A, couponId: couponAId });
    assert.equal(history.length, 2);
  });

  // 29. Referral self-referral & duplicate attribution prevention
  await test('29. Referral code generation blocks self and duplicate referrals', async () => {
    const refCodeA = await getOrCreateCustomerReferralCode(CUST_A);
    assert.ok(refCodeA.code.startsWith('SULIT-'));
    await assert.rejects(() =>
      applyReferralCode({ referredCustomerId: CUST_A, referralCode: refCodeA.code })
    );

    const camp = await createReferralCampaign({
      actorId: OWNER_ID,
      businessId: BIZ_ID,
      input: {
        name: 'Invite Friends Campaign',
        description: 'Earn a bonus coupon',
        starts_at: null,
        ends_at: null,
        eligible_branch_ids: [BRANCH_BOAC],
        reward_kind: 'digital_coupon',
        reward_promotion_id: draftId,
        reward_label: 'Bonus 20% Coupon',
        reward_description: 'Issued once friend qualifies',
        qualification_rule: 'first_stamp',
        max_referrals: 10,
        per_customer_limit: 5,
      },
    });

    const tx = await applyReferralCode({
      referredCustomerId: CUST_B,
      referralCode: refCodeA.code,
      campaignId: camp.id,
    });
    assert.equal(tx.status, 'PENDING');

    // Duplicate attribution rejected
    await assert.rejects(() =>
      applyReferralCode({
        referredCustomerId: CUST_B,
        referralCode: refCodeA.code,
        campaignId: camp.id,
      })
    );

    // Circular referral rejected
    const refCodeB = await getOrCreateCustomerReferralCode(CUST_B);
    await assert.rejects(() =>
      applyReferralCode({
        referredCustomerId: CUST_A,
        referralCode: refCodeB.code,
        campaignId: camp.id,
      })
    );
  });

  // 30. Qualify referral & issue single reward coupon
  await test('30. Qualify referral issues reward coupon atomically once', async () => {
    const { referrals } = await fetchBusinessReferrals({ actorId: OWNER_ID, businessId: BIZ_ID });
    const pending = referrals.find((r) => r.status === 'PENDING')!;
    const res = await qualifyAndRewardReferral({
      actorId: OWNER_ID,
      businessId: BIZ_ID,
      referralId: pending.id,
      qualificationReference: 'STAMP-TX-9912',
    });
    assert.equal(res.referral.status, 'REWARDED');
    assert.ok(res.issued_coupon);
    await assert.rejects(() =>
      qualifyAndRewardReferral({
        actorId: OWNER_ID,
        businessId: BIZ_ID,
        referralId: pending.id,
        qualificationReference: 'STAMP-TX-9912',
      })
    );

    // Reject referral test
    const codeA = await getOrCreateCustomerReferralCode(CUST_A);
    const refC = await applyReferralCode({
      referredCustomerId: CUST_C,
      referralCode: codeA.code,
    });
    const rej = await rejectReferral({
      actorId: OWNER_ID,
      businessId: BIZ_ID,
      referralId: refC.id,
      reason: 'Duplicate household registration',
    });
    assert.equal(rej.status, 'REJECTED');
  });

  // 31. Local DB export omits sensitive claim_sessions and hashes
  await test('31. Export snapshot omits claim_sessions and raw/hashed tokens', () => {
    const serialized = exportLocalDbAsJson();
    const exported = JSON.parse(serialized) as Record<string, unknown>;
    assert.equal(exported.schema_version, 'sulitngani-local-v8');
    assert.ok(!serialized.includes('token_hash'));
    assert.ok(!serialized.includes('manual_code_hash'));
    assert.ok(!serialized.includes('claim_sessions'));
  });

  // 32. Business promotion metrics & customer isolation
  await test('32. Metrics compute accurately and customer referrals remain isolated', async () => {
    const metrics = await fetchBusinessPromotionMetrics({
      actorId: OWNER_ID,
      businessId: BIZ_ID,
    });
    assert.equal(metrics.total_coupons_redeemed, 1);
    assert.equal(metrics.total_coupons_reversed, 1);
    assert.equal(metrics.total_discounts_recorded, 0); // net after reversal
    assert.equal(metrics.referral_rewards_issued, 1);

    const custARefs = await fetchCustomerReferrals(CUST_A);
    assert.ok(custARefs.referrals.length >= 1);
    const couponsB = await fetchCustomerCoupons(CUST_B);
    assert.equal(couponsB.length, 1);
    assert.equal(couponsB[0].coupon.id, couponBId);
  });

  console.log(`\nALL ${passed}/32 PHASE 8 TESTS PASSED!`);
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
