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

import { readLocalDb, exportLocalDbAsJson } from '../src/services/localDb';
import {
  DEFAULT_ROLE_PERMISSIONS,
  readBusinessStore,
  writeBusinessStore,
} from '../src/services/businessStore';
import {
  LOYALTY_STORAGE_KEY,
  readLoyaltyLocalStore,
} from '../src/services/loyalty/loyaltyCampaignRepository';
import {
  readLocalPromotionStore,
  writeLocalPromotionStore,
} from '../src/services/promotion/promotionStorage';
import {
  BILLING_STORAGE_KEY,
  activateFreeTrial,
  adminUpdateSubscriptionStatus,
  approvePaymentSubmission,
  archivePlan,
  buildBillingLedgerCsv,
  calculatePlanCharge,
  checkFeatureEntitlement,
  checkResourceEntitlement,
  computeMonetizationMetrics,
  createDraftPlan,
  evaluateDowngradeCompatibility,
  evaluateSubscriptionLifecycles,
  extendBusinessTrial,
  getBillingAuditEvents,
  getBusinessResourceUsageSnapshot,
  getBusinessSubscription,
  getPlanVersions,
  getPrivatePaymentProof,
  listBusinessBillingHistory,
  markPaymentUnderReview,
  publishPlan,
  readBillingLocalStore,
  rejectPaymentSubmission,
  schedulePlanDowngrade,
  seedDefaultPlanTemplates,
  submitManualPayment,
  updateBillingRolloutSettings,
  updatePlan,
  validatePlanInput,
} from '../src/services/billing';

let passed = 0;
const results: string[] = [];

function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  results.push(`PASS [${passed}] ${name}`);
}

// Seed isolated test environment
function resetFixture() {
  localStorage.clear();
  const db = readLocalDb();
  const now = new Date().toISOString();

  db.profiles = [
    {
      id: 'admin-1',
      full_name: 'Super Admin Test',
      email: 'admin@test.local',
      avatar_url: null,
      account_status: 'active',
      created_at: now,
      updated_at: now,
    },
    {
      id: 'owner-1',
      full_name: 'Owner One',
      email: 'owner1@test.local',
      avatar_url: null,
      account_status: 'active',
      created_at: now,
      updated_at: now,
    },
    {
      id: 'owner-2',
      full_name: 'Owner Two',
      email: 'owner2@test.local',
      avatar_url: null,
      account_status: 'active',
      created_at: now,
      updated_at: now,
    },
    {
      id: 'staff-1',
      full_name: 'Staff One',
      email: 'staff1@test.local',
      avatar_url: null,
      account_status: 'active',
      created_at: now,
      updated_at: now,
    },
  ];

  db.user_roles = [
    { id: 'ur-1', user_id: 'admin-1', role: 'super_admin', created_at: now },
    { id: 'ur-2', user_id: 'owner-1', role: 'business_owner', created_at: now },
    { id: 'ur-3', user_id: 'owner-2', role: 'business_owner', created_at: now },
    { id: 'ur-4', user_id: 'staff-1', role: 'staff', created_at: now },
  ];

  db.businesses = [
    {
      id: 'biz-1',
      owner_id: 'owner-1',
      business_name: 'Boac Brew Cafe',
      business_slug: 'boac-brew-cafe',
      category: 'Cafe & Coffee Shop',
      description: 'Specialty coffee in Boac',
      logo_url: null,
      province: 'Marinduque',
      municipality: 'Boac',
      country: 'Philippines',
      subscription_plan: 'starter',
      status: 'active',
      created_at: now,
      updated_at: now,
    },
    {
      id: 'biz-2',
      owner_id: 'owner-2',
      business_name: 'Gasan Bakery',
      business_slug: 'gasan-bakery',
      category: 'Bakery',
      description: 'Fresh pandesal',
      logo_url: null,
      province: 'Marinduque',
      municipality: 'Gasan',
      country: 'Philippines',
      subscription_plan: 'starter',
      status: 'active',
      created_at: now,
      updated_at: now,
    },
  ];

  db.branches = [
    {
      id: 'br-1',
      business_id: 'biz-1',
      branch_name: 'Boac Main',
      address: 'Rizal St',
      municipality: 'Boac',
      phone: null,
      is_active: true,
      created_at: now,
    },
    {
      id: 'br-2',
      business_id: 'biz-1',
      branch_name: 'Mogpog Satellite',
      address: 'Town Plaza',
      municipality: 'Mogpog',
      phone: null,
      is_active: true,
      created_at: now,
    },
  ];

  db.notifications = [];
  localStorage.setItem('sulitngani_local_db_v1', JSON.stringify(db));

  const bizStore = readBusinessStore();
  bizStore.staff_records = [
    {
      id: 'st-1',
      business_id: 'biz-1',
      user_id: 'staff-1',
      full_name: 'Staff One',
      email: 'staff1@test.local',
      role: 'staff',
      status: 'active',
      assigned_branch_ids: ['br-1'],
      joined_at: now,
      updated_at: now,
    },
  ];
  writeBusinessStore(bizStore);
}

resetFixture();

// 1. Plan creation
test('Plan creation (draft)', () => {
  const plan = createDraftPlan('admin-1', {
    code: 'TEST_PLAN',
    name: 'Test Tier',
    description: 'Draft test subscription tier for local shops',
    price_monthly_php: 199,
    price_annual_php: 1990,
    trial_duration_days: 14,
    grace_period_days: 7,
    limits: {
      max_branches: 1,
      max_staff: 2,
      max_loyalty_campaigns: 2,
      max_promotions: 1,
      max_referral_campaigns: 0,
    },
    features: {
      loyalty_cards: true,
      digital_stamps: true,
      reward_redemption: true,
      coupons: false,
      promotions: false,
      referrals: false,
      analytics_access: true,
      advanced_reports: false,
      report_export: false,
      custom_branding: false,
    },
  });
  assert.equal(plan.status, 'DRAFT');
  assert.equal(plan.current_version, 0);
  assert.equal(plan.price_monthly_php, 199);
});

// 2. Plan validation
test('Plan validation rejects invalid codes, negative price, and zero branches', () => {
  assert.throws(() =>
    validatePlanInput({
      code: 'bad code!',
      name: 'X',
      description: 'Valid description',
      price_monthly_php: -10,
      price_annual_php: 0,
      trial_duration_days: 14,
      grace_period_days: 7,
      limits: {
        max_branches: 0,
        max_staff: 1,
        max_loyalty_campaigns: 1,
        max_promotions: 0,
        max_referral_campaigns: 0,
      },
      features: {
        loyalty_cards: true,
        digital_stamps: true,
        reward_redemption: true,
        coupons: false,
        promotions: false,
        referrals: false,
        analytics_access: true,
        advanced_reports: false,
        report_export: false,
        custom_branding: false,
      },
    })
  );
  // Unauthorized plan creation blocked
  assert.throws(() =>
    createDraftPlan('owner-1', {
      code: 'HACKED',
      name: 'Hacked',
      description: 'Should fail auth',
      price_monthly_php: 0,
      price_annual_php: 0,
      trial_duration_days: 14,
      grace_period_days: 7,
      limits: { max_branches: 1, max_staff: 1, max_loyalty_campaigns: 1, max_promotions: 0, max_referral_campaigns: 0 },
      features: {
        loyalty_cards: true,
        digital_stamps: true,
        reward_redemption: true,
        coupons: false,
        promotions: false,
        referrals: false,
        analytics_access: true,
        advanced_reports: false,
        report_export: false,
        custom_branding: false,
      },
    })
  );
});

// 3. Plan publishing & explicit template seeding (no fake paid subscriptions)
test('Plan publishing creates immutable version snapshot and seeding creates zero subscriptions', () => {
  const seed = seedDefaultPlanTemplates('admin-1');
  assert.equal(seed.seededCount, 5);
  assert.equal(readBillingLocalStore().subscriptions.length, 0);

  const testPlan = readBillingLocalStore().plans.find((p) => p.code === 'TEST_PLAN')!;
  const pub = publishPlan('admin-1', testPlan.id);
  assert.equal(pub.plan.status, 'PUBLISHED');
  assert.equal(pub.version.version_number, 1);
  assert.equal(getPlanVersions(testPlan.id).length, 1);

  // Archive preserves existing record
  const archived = archivePlan('admin-1', testPlan.id);
  assert.equal(archived.status, 'ARCHIVED');
});

// 4. Trial activation
test('Trial activation grants 14-day FREE_TRIAL to business owner', () => {
  const sub = activateFreeTrial({
    actorId: 'owner-1',
    businessId: 'biz-1',
    nowIso: '2026-12-01T00:00:00.000Z',
  });
  assert.equal(sub.status, 'TRIAL');
  assert.equal(sub.is_trial, true);
  assert.equal(sub.trial_ends_at, '2026-12-15T00:00:00.000Z');
});

// 5. Duplicate trial prevention
test('Duplicate trial activation is strictly blocked', () => {
  assert.throws(() => activateFreeTrial({ actorId: 'owner-1', businessId: 'biz-1' }));
});

// 6. Trial expiration & authorized trial extension
test('Trial extension requires reason and trial expiration sets EXPIRED without deleting data', () => {
  assert.throws(() =>
    extendBusinessTrial({ adminId: 'admin-1', businessId: 'biz-1', extraDays: 7, reason: 'no' })
  );
  const extended = extendBusinessTrial({
    adminId: 'admin-1',
    businessId: 'biz-1',
    extraDays: 5,
    reason: 'Approved onboarding grace extension',
    nowIso: '2026-12-10T00:00:00.000Z',
  });
  assert.equal(extended.trial_ends_at, '2026-12-20T00:00:00.000Z');
  assert.equal(extended.trial_extension_count, 1);

  const evalRes = evaluateSubscriptionLifecycles('2026-12-21T00:00:00.000Z');
  assert.equal(evalRes.expiredCount, 1);
  assert.equal(getBusinessSubscription('biz-1')?.status, 'EXPIRED');
  // Business branches remain intact!
  assert.equal(readLocalDb().branches.filter((b) => b.business_id === 'biz-1').length, 2);
});

// 7. Payment submission (with private proof)
let firstPaymentId = '';
test('Manual payment submission validates fields and stores private proof path', () => {
  const starter = readBillingLocalStore().plans.find((p) => p.code === 'STARTER')!;
  const submission = submitManualPayment({
    actorId: 'owner-1',
    businessId: 'biz-1',
    planId: starter.id,
    billingCycle: 'monthly',
    intent: 'activation',
    paymentMethod: 'gcash',
    paymentMethodLabel: 'GCash',
    paymentReferenceNumber: 'GCASH-900112233',
    paymentDate: '2026-12-22',
    submittedAmountPhp: 299,
    proof: {
      file_name: 'receipt.png',
      mime_type: 'image/png',
      file_size_bytes: 2048,
      private_data_url: 'data:image/png;base64,iVBORw0KGgo=',
    },
    customerNote: 'Paid via GCash app',
  });
  firstPaymentId = submission.id;
  assert.equal(submission.status, 'PENDING');
  assert.equal(submission.expected_amount_php, 299);
  assert.ok(submission.proof?.storage_path.startsWith('private/payment-proofs/biz-1/'));
  // Paid subscription NOT activated yet!
  assert.equal(getBusinessSubscription('biz-1')?.status, 'EXPIRED');
});

// 8. Duplicate payment prevention
test('Duplicate payment reference number is rejected for same payment method', () => {
  const starter = readBillingLocalStore().plans.find((p) => p.code === 'STARTER')!;
  assert.throws(() =>
    submitManualPayment({
      actorId: 'owner-1',
      businessId: 'biz-1',
      planId: starter.id,
      billingCycle: 'monthly',
      intent: 'activation',
      paymentMethod: 'gcash',
      paymentMethodLabel: 'GCash',
      paymentReferenceNumber: 'gcash-900112233', // case-insensitive dup
      paymentDate: '2026-12-22',
      submittedAmountPhp: 299,
    })
  );
});

// 9. Unauthorized approval rejection
test('Business owner and staff cannot approve payments', () => {
  assert.throws(() =>
    approvePaymentSubmission({ adminId: 'owner-1', submissionId: firstPaymentId })
  );
  assert.throws(() =>
    approvePaymentSubmission({ adminId: 'staff-1', submissionId: firstPaymentId })
  );
});

// 10. Payment approval & 11. Subscription activation
test('Authorized Super Admin approval atomically activates subscription and creates billing period', () => {
  markPaymentUnderReview('admin-1', firstPaymentId, 'Checking bank statement');
  const res = approvePaymentSubmission({
    adminId: 'admin-1',
    submissionId: firstPaymentId,
    reviewNote: 'Verified GCash reference',
    nowIso: '2026-12-22T01:00:00.000Z',
  });
  assert.equal(res.payment.status, 'APPROVED');
  assert.equal(res.subscription.status, 'ACTIVE');
  assert.equal(res.subscription.agreed_price_php, 299);
  assert.equal(res.billingPeriod.amount_php, 299);
  assert.ok(res.billingPeriod.document_disclaimer.includes('Not an official BIR tax invoice'));
});

// 12. Duplicate activation prevention (idempotency)
test('Duplicate payment approval is strictly blocked and never extends twice', () => {
  const beforeEnd = getBusinessSubscription('biz-1')!.current_period_end;
  assert.throws(() =>
    approvePaymentSubmission({ adminId: 'admin-1', submissionId: firstPaymentId })
  );
  assert.equal(getBusinessSubscription('biz-1')!.current_period_end, beforeEnd);
  assert.equal(listBusinessBillingHistory('biz-1').length, 1);
});

// 13. Payment rejection requires mandatory reason
test('Payment rejection enforces mandatory reason and leaves subscription unchanged', () => {
  const starter = readBillingLocalStore().plans.find((p) => p.code === 'STARTER')!;
  const badPay = submitManualPayment({
    actorId: 'owner-2',
    businessId: 'biz-2',
    planId: starter.id,
    billingCycle: 'monthly',
    intent: 'activation',
    paymentMethod: 'maya',
    paymentMethodLabel: 'Maya',
    paymentReferenceNumber: 'MAYA-BAD-001',
    paymentDate: '2026-12-22',
    submittedAmountPhp: 299,
  });
  assert.throws(() =>
    rejectPaymentSubmission({ adminId: 'admin-1', submissionId: badPay.id, reason: 'no' })
  );
  const rejected = rejectPaymentSubmission({
    adminId: 'admin-1',
    submissionId: badPay.id,
    reason: 'Reference not found in Maya account statement',
  });
  assert.equal(rejected.status, 'REJECTED');
  assert.equal(getBusinessSubscription('biz-2'), null);
});

// 14. Existing subscriber price snapshot preservation
test('Editing a plan does not silently alter existing subscriber agreed price', () => {
  const starter = readBillingLocalStore().plans.find((p) => p.code === 'STARTER')!;
  updatePlan('admin-1', starter.id, {
    code: starter.code,
    name: starter.name,
    description: starter.description,
    price_monthly_php: 399,
    price_annual_php: 3990,
    trial_duration_days: 14,
    grace_period_days: 7,
    limits: starter.limits,
    features: starter.features,
  });
  publishPlan('admin-1', starter.id);
  // Existing subscriber biz-1 keeps PHP 299 agreed snapshot
  assert.equal(getBusinessSubscription('biz-1')?.agreed_price_php, 299);
  // New checkout uses updated v2 price PHP 399
  const charge = calculatePlanCharge({
    businessId: 'biz-2',
    planId: starter.id,
    billingCycle: 'monthly',
    intent: 'activation',
  });
  assert.equal(charge.charge_amount_php, 399);
  assert.equal(charge.plan_version, 2);
});

// 15. Subscription renewal extends from current_period_end
test('Subscription renewal preserves prior billing period and extends active end date', () => {
  const starter = readBillingLocalStore().plans.find((p) => p.code === 'STARTER')!;
  const beforeEnd = getBusinessSubscription('biz-1')!.current_period_end;
  const renewPay = submitManualPayment({
    actorId: 'owner-1',
    businessId: 'biz-1',
    planId: starter.id,
    billingCycle: 'monthly',
    intent: 'renewal',
    paymentMethod: 'bank_transfer',
    paymentMethodLabel: 'Bank Transfer',
    paymentReferenceNumber: 'BDO-RENEW-777',
    paymentDate: '2026-12-23',
    submittedAmountPhp: 399,
  });
  const res = approvePaymentSubmission({
    adminId: 'admin-1',
    submissionId: renewPay.id,
    nowIso: '2026-12-23T01:00:00.000Z',
  });
  assert.equal(res.billingPeriod.period_start, beforeEnd);
  assert.equal(listBusinessBillingHistory('biz-1').length, 2);
});

// 16. Plan upgrade
test('Plan upgrade switches plan upon admin approval with manual flat-rate policy', () => {
  const growth = readBillingLocalStore().plans.find((p) => p.code === 'GROWTH')!;
  const upPay = submitManualPayment({
    actorId: 'owner-1',
    businessId: 'biz-1',
    planId: growth.id,
    billingCycle: 'monthly',
    intent: 'upgrade',
    paymentMethod: 'gcash',
    paymentMethodLabel: 'GCash',
    paymentReferenceNumber: 'GCASH-UPG-599',
    paymentDate: '2026-12-24',
    submittedAmountPhp: 599,
  });
  const res = approvePaymentSubmission({
    adminId: 'admin-1',
    submissionId: upPay.id,
    nowIso: '2026-12-24T01:00:00.000Z',
  });
  assert.equal(res.subscription.plan_code, 'GROWTH');
  assert.equal(res.subscription.agreed_price_php, 599);
  assert.equal(checkFeatureEntitlement('biz-1', 'coupons').allowed, true);
});

// 17. Plan downgrade compatibility check (biz-1 has 2 branches, STARTER allows 1)
test('Downgrade compatibility flags excess branches without deleting data', () => {
  const starter = readBillingLocalStore().plans.find((p) => p.code === 'STARTER')!;
  const compat = evaluateDowngradeCompatibility('biz-1', starter);
  assert.equal(compat.compatible, false);
  assert.ok(compat.incompatible_resources.some((r) => r.key === 'branches' && r.excess === 1));
  const sched = schedulePlanDowngrade({
    actorId: 'owner-1',
    businessId: 'biz-1',
    targetPlanId: starter.id,
    billingCycle: 'monthly',
  });
  assert.equal(sched.subscription.scheduled_change?.target_plan_code, 'STARTER');
  assert.equal(readLocalDb().branches.filter((b) => b.business_id === 'biz-1').length, 2);
});

// 18. Feature entitlement checks & rollout policy
test('Rollout policy grandfathered_advisory vs enforce_all controls unassigned businesses', () => {
  // biz-2 has no subscription yet
  assert.equal(checkFeatureEntitlement('biz-2', 'coupons').allowed, true);
  assert.equal(checkFeatureEntitlement('biz-2', 'coupons').enforced, false);

  updateBillingRolloutSettings('admin-1', { rollout_mode: 'enforce_all' });
  assert.equal(checkFeatureEntitlement('biz-2', 'coupons').allowed, false);
  assert.equal(checkFeatureEntitlement('biz-2', 'coupons').enforced, true);
});

// 19. Branch limits, 20. Staff limits, 21. Campaign limits
test('Resource usage tracking accurately counts real branches', () => {
  const loyalty = readLoyaltyLocalStore();
  loyalty.campaigns = [
    {
      id: 'lc-1',
      business_id: 'biz-1',
      name: 'Coffee Stamp Card',
      status: 'published',
    } as typeof loyalty.campaigns[number],
  ];
  localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(loyalty));

  const promo = readLocalPromotionStore();
  promo.promotions = [
    { id: 'pr-1', business_id: 'biz-1', status: 'ACTIVE' } as typeof promo.promotions[number],
  ];
  writeLocalPromotionStore(promo);

  const snap = getBusinessResourceUsageSnapshot('biz-1');
  assert.equal(snap.items.branches.used, 2);
  // GROWTH allows 3 branches -> increment 1 allowed, increment 2 blocked
  assert.equal(checkResourceEntitlement('biz-1', 'branches', { increment: 1 }).allowed, true);
  assert.equal(checkResourceEntitlement('biz-1', 'branches', { increment: 2 }).allowed, false);
});

test('Resource usage tracking accurately enforces staff limits', () => {
  const snap = getBusinessResourceUsageSnapshot('biz-1');
  assert.equal(snap.items.staff.used, 1);
  assert.equal(checkResourceEntitlement('biz-1', 'staff', { increment: 1 }).allowed, true);
  assert.equal(checkResourceEntitlement('biz-1', 'staff', { increment: 20 }).allowed, false);
});

test('Resource usage tracking accurately enforces loyalty campaign limits', () => {
  const snap = getBusinessResourceUsageSnapshot('biz-1');
  assert.equal(snap.items.loyalty_campaigns.used, 1);
  assert.equal(snap.items.promotions.used, 1);
  assert.equal(checkResourceEntitlement('biz-1', 'loyalty_campaigns', { increment: 10 }).allowed, false);
});

// 21. Grace period transition & 22. Expiration restriction
test('Paid plan enters GRACE_PERIOD before expiration without deleting records', () => {
  const growth = readBillingLocalStore().plans.find((p) => p.code === 'GROWTH')!;
  const biz2Pay = submitManualPayment({
    actorId: 'owner-2',
    businessId: 'biz-2',
    planId: growth.id,
    billingCycle: 'monthly',
    intent: 'activation',
    paymentMethod: 'maya',
    paymentMethodLabel: 'Maya',
    paymentReferenceNumber: 'MAYA-BIZ2-OK',
    paymentDate: '2026-12-01',
    submittedAmountPhp: 599,
  });
  approvePaymentSubmission({
    adminId: 'admin-1',
    submissionId: biz2Pay.id,
    nowIso: '2026-12-01T00:00:00.000Z',
  });
  evaluateSubscriptionLifecycles('2027-01-02T00:00:00.000Z');
  assert.equal(getBusinessSubscription('biz-2')?.status, 'GRACE_PERIOD');
  assert.equal(checkFeatureEntitlement('biz-2', 'coupons').allowed, true);
});

test('Expired subscription restricts paid features while preserving records', () => {
  evaluateSubscriptionLifecycles('2027-01-08T00:00:00.000Z');
  assert.equal(getBusinessSubscription('biz-2')?.status, 'EXPIRED');
  assert.equal(checkFeatureEntitlement('biz-2', 'coupons').allowed, false);
});

// 23. Business isolation & 24. Private payment proof access
test('Cross-business isolation blocks reading another business billing proofs', () => {
  assert.throws(() =>
    getPrivatePaymentProof({ actorId: 'owner-2', submissionId: firstPaymentId })
  );
  assert.ok(getPrivatePaymentProof({ actorId: 'owner-1', submissionId: firstPaymentId }));
});

test('Private payment proof restricts staff and grants Super Admin access', () => {
  assert.throws(() =>
    getPrivatePaymentProof({ actorId: 'staff-1', submissionId: firstPaymentId })
  );
  assert.ok(getPrivatePaymentProof({ actorId: 'admin-1', submissionId: firstPaymentId }));
});

// 26. Staff permissions default (no billing access)
test('Staff, cashier, branch manager, and viewer roles have zero billing permissions by default', () => {
  assert.equal(DEFAULT_ROLE_PERMISSIONS.staff.includes('billing.view'), false);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.cashier.includes('billing.view'), false);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.branch_manager.includes('billing.manage'), false);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.viewer.includes('billing.view'), false);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.business_owner.includes('billing.view'), true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.business_owner.includes('billing.manage'), true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.business_owner.includes('billing.payments.approve'), false);
});

// 27. Immutable audit ledger records all key actions
test('Immutable billing audit ledger captures lifecycle events with no delete/edit API', () => {
  const events = getBillingAuditEvents();
  const types = new Set(events.map((e) => e.event_type));
  assert.ok(types.has('PLAN_CREATED'));
  assert.ok(types.has('PLAN_PUBLISHED'));
  assert.ok(types.has('TRIAL_ACTIVATED'));
  assert.ok(types.has('TRIAL_EXTENDED'));
  assert.ok(types.has('PAYMENT_SUBMITTED'));
  assert.ok(types.has('PAYMENT_APPROVED'));
  assert.ok(types.has('PAYMENT_REJECTED'));
  assert.ok(types.has('SUBSCRIPTION_RENEWED'));
  assert.ok(types.has('DOWNGRADE_SCHEDULED'));
});

// 28. Notification deduplication
test('Repeated lifecycle evaluations do not duplicate notifications', () => {
  const before = readLocalDb().notifications.length;
  evaluateSubscriptionLifecycles('2027-01-08T00:00:00.000Z');
  evaluateSubscriptionLifecycles('2027-01-08T01:00:00.000Z');
  assert.equal(readLocalDb().notifications.length, before);
});

// 29. Revenue calculation accuracy (pending/rejected excluded, centavo exact)
test('Monetization metrics strictly exclude pending and rejected payments from collections', () => {
  const growth = readBillingLocalStore().plans.find((p) => p.code === 'GROWTH')!;
  submitManualPayment({
    actorId: 'owner-2',
    businessId: 'biz-2',
    planId: growth.id,
    billingCycle: 'monthly',
    intent: 'renewal',
    paymentMethod: 'gcash',
    paymentMethodLabel: 'GCash',
    paymentReferenceNumber: 'GCASH-PENDING-999',
    paymentDate: '2027-01-09',
    submittedAmountPhp: 599,
  });

  const m = computeMonetizationMetrics();
  // Approved periods: biz-1 (299 + 399 + 599) + biz-2 (599) = 1896
  assert.equal(m.recorded_collections_php, 1896);
  // Pending amount: 599 (NOT counted in recorded_collections_php!)
  assert.equal(m.pending_payment_amount_php, 599);
  assert.equal(m.rejected_payments_count, 1);
  // Active MRR: biz-1 only (599) because biz-2 expired
  assert.equal(m.monthly_recurring_value_php, 599);
  assert.equal(m.is_local_data, true);
  assert.equal(m.trial_conversion_rate_pct, 100);
});

// 29. Suspend/reactivate & 30. CSV export + Phase 1-9 schema compatibility
test('Suspend and reactivate transition subscription status cleanly with audit', () => {
  const susp = adminUpdateSubscriptionStatus({
    adminId: 'admin-1',
    businessId: 'biz-1',
    action: 'suspend',
    reason: 'Manual compliance hold',
  });
  assert.equal(susp.status, 'SUSPENDED');
  const react = adminUpdateSubscriptionStatus({
    adminId: 'admin-1',
    businessId: 'biz-1',
    action: 'reactivate',
    reason: 'Compliance hold cleared',
  });
  assert.equal(react.status, 'ACTIVE');
});

test('CSV export includes non-tax-invoice disclaimer and preserves Phase 1-9 export schema', () => {
  const csv = buildBillingLedgerCsv();
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('NOT official BIR tax invoices'));

  // Phase 10 uses separate storage key and preserves localDb export schema
  assert.ok(localStorage.getItem(BILLING_STORAGE_KEY));
  const exported = exportLocalDbAsJson();
  assert.ok(exported.includes('sulitngani-local-v8'));
});

for (const line of results) console.log(line);
console.log(`\nPhase 10 Tests: ${passed}/30 PASSED`);
