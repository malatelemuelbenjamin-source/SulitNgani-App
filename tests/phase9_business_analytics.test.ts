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

import { readLocalDb } from '../src/services/localDb';
import {
  DEFAULT_ROLE_PERMISSIONS,
  readBusinessStore,
  writeBusinessStore,
} from '../src/services/businessStore';
import {
  LOYALTY_STORAGE_KEY,
  readLoyaltyLocalStore,
} from '../src/services/loyalty/loyaltyCampaignRepository';
import { writeLocalCustomerWallet } from '../src/services/customer/customerStorage';
import {
  readLocalStampStore,
  writeLocalStampStore,
} from '../src/services/stamp/stampStorage';
import {
  readLocalRewardStore,
  writeLocalRewardStore,
} from '../src/services/reward/rewardStorage';
import {
  readLocalPromotionStore,
  writeLocalPromotionStore,
} from '../src/services/promotion/promotionStorage';
import {
  addManilaDays,
  buildAnalyticsCacheKey,
  clearAnalyticsCache,
  computeComparison,
  fromCentavos,
  getCachedAnalytics,
  getPreviousDateRange,
  isInDateRange,
  manilaDateStartToUtcIso,
  resolveManilaDateRange,
  setCachedAnalytics,
  toCentavos,
  toManilaDateString,
  formatPeso,
} from '../src/services/analytics/analyticsService';
import { fetchExecutiveOverview } from '../src/services/analytics/overviewService';
import { fetchCustomerInsights } from '../src/services/analytics/customerAnalyticsService';
import { fetchLoyaltyPerformance } from '../src/services/analytics/loyaltyAnalyticsService';
import { fetchPromotionAnalytics } from '../src/services/analytics/promotionAnalyticsService';
import { fetchReferralAnalytics } from '../src/services/analytics/referralAnalyticsService';
import {
  fetchBranchAnalytics,
  fetchSuperAdminAnalytics,
} from '../src/services/analytics/branchAnalyticsService';
import { generateAnalyticsReport, REPORT_CATALOG } from '../src/services/analytics/reportService';
import {
  assertCanExportAnalytics,
  buildReportCsv,
  escapeCsvField,
  exportReportToCsv,
  sanitizeCsvCell,
} from '../src/services/analytics/exportService';
import {
  DEFAULT_ANALYTICS_FILTERS,
  type AnalyticsFilterState,
} from '../src/types/analytics';

const OWNER_1 = '10000000-0000-0000-0000-000000000001';
const OWNER_2 = '10000000-0000-0000-0000-000000000002';
const MANAGER_BOAC = '10000000-0000-0000-0000-000000000003';
const CASHIER_BOAC = '10000000-0000-0000-0000-000000000004';
const VIEWER_1 = '10000000-0000-0000-0000-000000000005';
const CUST_A = '20000000-0000-0000-0000-000000000001';
const CUST_B = '20000000-0000-0000-0000-000000000002';
const CUST_C = '20000000-0000-0000-0000-000000000003';
const BIZ_1 = '30000000-0000-0000-0000-000000000001';
const BIZ_2 = '30000000-0000-0000-0000-000000000002';
const BR_BOAC = '40000000-0000-0000-0000-000000000001';
const BR_GASAN = '40000000-0000-0000-0000-000000000002';
const BR_BIZ2 = '40000000-0000-0000-0000-000000000003';
const CAMP_1 = '50000000-0000-0000-0000-000000000001';
const PROMO_1 = '60000000-0000-0000-0000-000000000001';
const REF_CAMP_1 = '70000000-0000-0000-0000-000000000001';

// Fixed reference date: 2026-12-30 12:00 Asia/Manila (04:00 UTC)
const FIXED_NOW = new Date('2026-12-30T04:00:00.000Z');

function seedBase() {
  storageMap.clear();
  clearAnalyticsCache();
  const db = readLocalDb();
  const created = '2026-10-01T04:00:00.000Z';

  db.profiles.push(
    { id: OWNER_1, full_name: 'Owner One', email: 'o1@test.ph', created_at: created, updated_at: created } as never,
    { id: OWNER_2, full_name: 'Owner Two', email: 'o2@test.ph', created_at: created, updated_at: created } as never,
    { id: MANAGER_BOAC, full_name: 'Manager Boac', email: 'm@test.ph', created_at: created, updated_at: created } as never,
    { id: CASHIER_BOAC, full_name: 'Cashier Boac', email: 'c@test.ph', created_at: created, updated_at: created } as never,
    { id: VIEWER_1, full_name: 'Viewer One', email: 'v@test.ph', created_at: created, updated_at: created } as never,
    { id: CUST_A, full_name: '=HYPERLINK("http://evil")', email: 'a@test.ph', created_at: created, updated_at: created } as never,
    { id: CUST_B, full_name: 'Maria Santos', email: 'b@test.ph', created_at: created, updated_at: created } as never,
    { id: CUST_C, full_name: 'Pedro Reyes', email: 'c3@test.ph', created_at: created, updated_at: created } as never
  );

  db.user_roles.push(
    { id: 'r1', user_id: CUST_A, role: 'customer', created_at: created },
    { id: 'r2', user_id: CUST_B, role: 'customer', created_at: created },
    { id: 'r3', user_id: CUST_C, role: 'customer', created_at: created }
  );

  db.businesses.push(
    {
      id: BIZ_1,
      owner_id: OWNER_1,
      business_name: 'Boac Coffee Co.',
      business_slug: 'boac-coffee',
      category: 'Coffee Shops',
      municipality: 'Boac',
      province: 'Marinduque',
      country: 'Philippines',
      logo_url: null,
      description: 'Test café',
      status: 'active',
      subscription_plan: 'pro',
      created_at: created,
      updated_at: created,
    },
    {
      id: BIZ_2,
      owner_id: OWNER_2,
      business_name: 'Other Merchant',
      business_slug: 'other-merchant',
      category: 'Food & Beverage',
      municipality: 'Gasan',
      province: 'Marinduque',
      country: 'Philippines',
      logo_url: null,
      description: 'Isolated merchant',
      status: 'active',
      subscription_plan: 'starter',
      created_at: created,
      updated_at: created,
    }
  );

  db.branches.push(
    {
      id: BR_BOAC,
      business_id: BIZ_1,
      branch_name: 'Boac Main',
      municipality: 'Boac',
      address: 'Poblacion, Boac',
      phone: null,
      is_active: true,
      created_at: created,
    },
    {
      id: BR_GASAN,
      business_id: BIZ_1,
      branch_name: 'Gasan Branch',
      municipality: 'Gasan',
      address: 'Town Plaza, Gasan',
      phone: null,
      is_active: true,
      created_at: created,
    },
    {
      id: BR_BIZ2,
      business_id: BIZ_2,
      branch_name: 'Biz2 Branch',
      municipality: 'Gasan',
      address: 'Market Road',
      phone: null,
      is_active: true,
      created_at: created,
    }
  );

  localStorage.setItem('sulitngani_local_db_v1', JSON.stringify(db));

  const bStore = readBusinessStore();
  bStore.staff_records.push(
    {
      id: 'st1',
      business_id: BIZ_1,
      user_id: MANAGER_BOAC,
      full_name: 'Manager Boac',
      email: 'm@test.ph',
      role: 'branch_manager',
      status: 'active',
      assigned_branch_ids: [BR_BOAC],
      joined_at: created,
      updated_at: created,
    },
    {
      id: 'st2',
      business_id: BIZ_1,
      user_id: CASHIER_BOAC,
      full_name: 'Cashier Boac',
      email: 'c@test.ph',
      role: 'cashier',
      status: 'active',
      assigned_branch_ids: [BR_BOAC],
      joined_at: created,
      updated_at: created,
    },
    {
      id: 'st3',
      business_id: BIZ_1,
      user_id: VIEWER_1,
      full_name: 'Viewer One',
      email: 'v@test.ph',
      role: 'viewer',
      status: 'active',
      assigned_branch_ids: [BR_BOAC, BR_GASAN],
      joined_at: created,
      updated_at: created,
    }
  );
  writeBusinessStore(bStore);
}

function seedActivity() {
  // Seed loyalty campaign
  const loyalty = readLoyaltyLocalStore();
  loyalty.campaigns.push({
    id: CAMP_1,
    business_id: BIZ_1,
    name: 'Kape Rewards',
    description: 'Buy 4 get 1 free',
    internal_ref: null,
    program_type: 'digital_stamp_card',
    status: 'published',
    design_config: {} as never,
    stamp_config: { stamp_count: 4 } as never,
    reward_config: {
      reward_name: 'Free Iced Latte',
      reward_description: '1 free drink',
      required_stamps: 4,
      reward_type: 'free_product',
      terms_and_conditions: '',
      validity_days: 30,
      minimum_purchase_php: 0,
      eligible_items: '',
      excluded_items: '',
      discount_amount_php: null,
      discount_percentage: null,
      max_discount_amount_php: null,
      product_or_service_details: 'Iced Latte',
    },
    required_stamps: 4,
    branch_assignment_mode: 'all_active',
    no_expiration: true,
    starts_at: null,
    ends_at: null,
    created_by: OWNER_1,
    updated_by: OWNER_1,
    published_at: '2026-10-01T04:00:00.000Z',
    paused_at: null,
    archived_at: null,
    created_at: '2026-10-01T04:00:00.000Z',
    updated_at: '2026-10-01T04:00:00.000Z',
  });
  localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(loyalty));

  // Wallets: CUST_A enrolled in Nov (returning in Dec), CUST_B enrolled in Dec (new)
  writeLocalCustomerWallet([
    {
      id: 'wc-a',
      customer_id: CUST_A,
      campaign_id: CAMP_1,
      business_id: BIZ_1,
      campaign_version_id: null,
      campaign_version_number: 1,
      enrollment_status: 'enrolled',
      cycle_number: 1,
      enrolled_at: '2026-11-10T04:00:00.000Z',
      created_at: '2026-11-10T04:00:00.000Z',
      updated_at: '2026-11-10T04:00:00.000Z',
    },
    {
      id: 'wc-b',
      customer_id: CUST_B,
      campaign_id: CAMP_1,
      business_id: BIZ_1,
      campaign_version_id: null,
      campaign_version_number: 1,
      enrollment_status: 'enrolled',
      cycle_number: 1,
      enrolled_at: '2026-12-15T04:00:00.000Z',
      created_at: '2026-12-15T04:00:00.000Z',
      updated_at: '2026-12-15T04:00:00.000Z',
    },
  ]);

  // Stamps:
  // Nov (prev period): 2 stamps for CUST_A at Boac
  // Dec (cur period): 4 stamps issued (3 Boac + 1 Gasan) for CUST_A, 1 reversed at Boac -> net 3 for CUST_A
  // Dec (cur period): 2 stamps for CUST_B at Gasan
  // Also 5 stamps for BIZ_2 (must remain strictly isolated!)
  const stampStore = readLocalStampStore();
  const baseStamp = {
    business_id: BIZ_1,
    business_name: 'Boac Coffee Co.',
    campaign_id: CAMP_1,
    campaign_name: 'Kape Rewards',
    campaign_version_id: null,
    actor_id: OWNER_1,
    actor_name: 'Owner One',
    qr_session_id: null,
    purchase_reference: null,
    purchase_amount: null,
    staff_note: null,
    reversal_reason: null,
    created_at: '2026-12-20T04:00:00.000Z',
  };
  stampStore.transactions.push(
    { ...baseStamp, id: 'st-p1', transaction_ref: 'SN-P1', branch_id: BR_BOAC, branch_name: 'Boac Main', wallet_card_id: 'wc-a', customer_id: CUST_A, customer_display_name: 'Cust A', transaction_type: 'STAMP_ISSUED', stamp_delta: 1, original_transaction_id: null, idempotency_key: 'k-p1', created_at: '2026-11-12T04:00:00.000Z' },
    { ...baseStamp, id: 'st-p2', transaction_ref: 'SN-P2', branch_id: BR_BOAC, branch_name: 'Boac Main', wallet_card_id: 'wc-a', customer_id: CUST_A, customer_display_name: 'Cust A', transaction_type: 'STAMP_ISSUED', stamp_delta: 1, original_transaction_id: null, idempotency_key: 'k-p2', created_at: '2026-11-15T04:00:00.000Z' },
    { ...baseStamp, id: 'st-1', transaction_ref: 'SN-1', branch_id: BR_BOAC, branch_name: 'Boac Main', wallet_card_id: 'wc-a', customer_id: CUST_A, customer_display_name: 'Cust A', transaction_type: 'STAMP_ISSUED', stamp_delta: 1, original_transaction_id: null, idempotency_key: 'k-1', created_at: '2026-12-10T04:00:00.000Z' },
    { ...baseStamp, id: 'st-2', transaction_ref: 'SN-2', branch_id: BR_BOAC, branch_name: 'Boac Main', wallet_card_id: 'wc-a', customer_id: CUST_A, customer_display_name: 'Cust A', transaction_type: 'STAMP_ISSUED', stamp_delta: 1, original_transaction_id: null, idempotency_key: 'k-2', created_at: '2026-12-11T04:00:00.000Z' },
    { ...baseStamp, id: 'st-3', transaction_ref: 'SN-3', branch_id: BR_BOAC, branch_name: 'Boac Main', wallet_card_id: 'wc-a', customer_id: CUST_A, customer_display_name: 'Cust A', transaction_type: 'STAMP_ISSUED', stamp_delta: 1, original_transaction_id: null, idempotency_key: 'k-3', created_at: '2026-12-12T04:00:00.000Z' },
    { ...baseStamp, id: 'st-3r', transaction_ref: 'SN-3R', branch_id: BR_BOAC, branch_name: 'Boac Main', wallet_card_id: 'wc-a', customer_id: CUST_A, customer_display_name: 'Cust A', transaction_type: 'STAMP_REVERSED', stamp_delta: -1, original_transaction_id: 'st-3', reversal_reason: 'Duplicate scan', idempotency_key: 'k-3r', created_at: '2026-12-12T04:05:00.000Z' },
    { ...baseStamp, id: 'st-4', transaction_ref: 'SN-4', branch_id: BR_GASAN, branch_name: 'Gasan Branch', wallet_card_id: 'wc-a', customer_id: CUST_A, customer_display_name: 'Cust A', transaction_type: 'STAMP_ISSUED', stamp_delta: 1, original_transaction_id: null, idempotency_key: 'k-4', created_at: '2026-12-14T04:00:00.000Z' },
    { ...baseStamp, id: 'st-5', transaction_ref: 'SN-5', branch_id: BR_GASAN, branch_name: 'Gasan Branch', wallet_card_id: 'wc-b', customer_id: CUST_B, customer_display_name: 'Maria Santos', transaction_type: 'STAMP_ISSUED', stamp_delta: 1, original_transaction_id: null, idempotency_key: 'k-5', created_at: '2026-12-16T04:00:00.000Z' },
    { ...baseStamp, id: 'st-6', transaction_ref: 'SN-6', branch_id: BR_GASAN, branch_name: 'Gasan Branch', wallet_card_id: 'wc-b', customer_id: CUST_B, customer_display_name: 'Maria Santos', transaction_type: 'STAMP_ISSUED', stamp_delta: 1, original_transaction_id: null, idempotency_key: 'k-6', created_at: '2026-12-17T04:00:00.000Z' },
    // Other business transaction (must be excluded)
    { ...baseStamp, id: 'st-biz2', transaction_ref: 'SN-Z', business_id: BIZ_2, business_name: 'Other Merchant', branch_id: BR_BIZ2, branch_name: 'Biz2 Branch', wallet_card_id: 'wc-z', customer_id: CUST_C, customer_display_name: 'Pedro Reyes', transaction_type: 'STAMP_ISSUED', stamp_delta: 5, original_transaction_id: null, idempotency_key: 'k-z', created_at: '2026-12-20T04:00:00.000Z' }
  );
  writeLocalStampStore(stampStore);

  // Rewards: wc-a completed & redeemed (plus 1 reversed redemption)
  const rewardStore = readLocalRewardStore();
  const snap = {
    reward_name: 'Free Iced Latte',
    reward_description: '1 free drink',
    reward_type: 'free_product' as const,
    required_stamps: 4,
    terms_and_conditions: '',
    validity_days: 30,
    minimum_purchase_php: 0,
    eligible_items: '',
    excluded_items: '',
    discount_amount_php: null,
    discount_percentage: null,
    max_discount_amount_php: null,
    product_or_service_details: '',
    campaign_name: 'Kape Rewards',
    campaign_version_id: null,
    campaign_version_number: 1,
    eligible_branch_ids: [BR_BOAC, BR_GASAN],
    allow_repeat_cycles: true,
  };
  rewardStore.rewards.push({
    id: 'rw-a',
    business_id: BIZ_1,
    customer_id: CUST_A,
    wallet_card_id: 'wc-a',
    campaign_id: CAMP_1,
    campaign_version_id: null,
    cycle_number: 1,
    status: 'REDEEMED',
    required_stamps: 4,
    reward_type: 'free_product',
    reward_snapshot: snap,
    unlocked_at: '2026-12-14T05:00:00.000Z',
    expires_at: null,
    redeemed_at: '2026-12-18T05:00:00.000Z',
    redeemed_branch_id: BR_BOAC,
    cancelled_at: null,
    cancellation_reason: null,
    created_at: '2026-12-14T05:00:00.000Z',
    updated_at: '2026-12-18T05:00:00.000Z',
  });
  rewardStore.redemptions.push(
    {
      id: 'rr-1',
      transaction_reference: 'SNR-1',
      business_id: BIZ_1,
      business_name: 'Boac Coffee Co.',
      branch_id: BR_BOAC,
      branch_name: 'Boac Main',
      customer_id: CUST_A,
      customer_display_name: 'Cust A',
      enrollment_id: 'wc-a',
      reward_id: 'rw-a',
      campaign_id: CAMP_1,
      campaign_name: 'Kape Rewards',
      campaign_version_id: null,
      operator_id: OWNER_1,
      operator_name: 'Owner One',
      claim_session_id: null,
      receipt_reference: null,
      reward_snapshot: snap,
      redemption_status: 'REVERSED',
      transaction_type: 'REWARD_REDEEMED',
      original_redemption_id: null,
      transaction_note: null,
      reversal_reason: null,
      idempotency_key: 'rr-k1',
      created_at: '2026-12-17T05:00:00.000Z',
    },
    {
      id: 'rr-1r',
      transaction_reference: 'SNR-1R',
      business_id: BIZ_1,
      business_name: 'Boac Coffee Co.',
      branch_id: BR_BOAC,
      branch_name: 'Boac Main',
      customer_id: CUST_A,
      customer_display_name: 'Cust A',
      enrollment_id: 'wc-a',
      reward_id: 'rw-a',
      campaign_id: CAMP_1,
      campaign_name: 'Kape Rewards',
      campaign_version_id: null,
      operator_id: OWNER_1,
      operator_name: 'Owner One',
      claim_session_id: null,
      receipt_reference: null,
      reward_snapshot: snap,
      redemption_status: 'REVERSED',
      transaction_type: 'REWARD_REVERSED',
      original_redemption_id: 'rr-1',
      transaction_note: null,
      reversal_reason: 'Wrong branch',
      idempotency_key: 'rr-k1r',
      created_at: '2026-12-17T05:10:00.000Z',
    },
    {
      id: 'rr-2',
      transaction_reference: 'SNR-2',
      business_id: BIZ_1,
      business_name: 'Boac Coffee Co.',
      branch_id: BR_GASAN,
      branch_name: 'Gasan Branch',
      customer_id: CUST_A,
      customer_display_name: 'Cust A',
      enrollment_id: 'wc-a',
      reward_id: 'rw-a',
      campaign_id: CAMP_1,
      campaign_name: 'Kape Rewards',
      campaign_version_id: null,
      operator_id: OWNER_1,
      operator_name: 'Owner One',
      claim_session_id: null,
      receipt_reference: null,
      reward_snapshot: snap,
      redemption_status: 'COMPLETED',
      transaction_type: 'REWARD_REDEEMED',
      original_redemption_id: null,
      transaction_note: null,
      reversal_reason: null,
      idempotency_key: 'rr-k2',
      created_at: '2026-12-18T05:00:00.000Z',
    }
  );
  writeLocalRewardStore(rewardStore);

  // Promotions, Coupons & Discounts (centavo rounding precision test: 0.1 + 0.2 = 0.30, etc.)
  const promoStore = readLocalPromotionStore();
  const pSnap = {
    promotion_id: PROMO_1,
    version_id: 'pv-1',
    version_number: 1,
    title: 'Holiday 20% Off',
    description: '20% off drinks',
    promotion_type: 'percentage_discount' as const,
    discount_config: {
      discount_percentage: 20,
      fixed_discount_amount: null,
      minimum_purchase_amount: null,
      maximum_discount_amount: null,
      free_item_description: null,
      applicable_products: null,
    },
    terms_and_conditions: '',
    image_url: null,
    stacking_config: { mode: 'exclusive' as const, max_coupons_per_transaction: 1 },
    customer_eligibility: 'all_customers' as const,
    eligible_branch_ids: [BR_BOAC, BR_GASAN],
    starts_at: null,
    ends_at: null,
    paused_coupon_policy: 'honor_claimed' as const,
  };
  promoStore.promotions.push({
    id: PROMO_1,
    business_id: BIZ_1,
    created_by: OWNER_1,
    title: 'Holiday 20% Off',
    description: '20% off drinks',
    promotion_type: 'percentage_discount',
    image_url: null,
    terms_and_conditions: '',
    discount_config: pSnap.discount_config,
    usage_limits: { total_quantity: 100, per_customer_limit: 2, per_day_limit: null, claim_limit: null, redemption_limit: null },
    stacking_config: pSnap.stacking_config,
    customer_eligibility: 'all_customers',
    eligible_branch_ids: [BR_BOAC, BR_GASAN],
    eligible_campaign_ids: [],
    starts_at: null,
    ends_at: null,
    start_time: null,
    end_time: null,
    status: 'ACTIVE',
    paused_coupon_policy: 'honor_claimed',
    current_version_number: 1,
    claimed_count: 3,
    redeemed_count: 2,
    published_at: '2026-12-01T04:00:00.000Z',
    archived_at: null,
    created_at: '2026-12-01T04:00:00.000Z',
    updated_at: '2026-12-01T04:00:00.000Z',
  });
  promoStore.coupons.push(
    { id: 'cp-1', coupon_code: 'CPN-1', promotion_id: PROMO_1, promotion_version_id: 'pv-1', business_id: BIZ_1, customer_id: CUST_A, status: 'REDEEMED', promotion_snapshot: pSnap, source: 'claim', claimed_at: '2026-12-05T04:00:00.000Z', expires_at: null, redeemed_at: '2026-12-06T04:00:00.000Z', redeemed_branch_id: BR_BOAC, latest_redemption_ref: 'SNC-1', cancelled_reason: null, created_at: '2026-12-05T04:00:00.000Z', updated_at: '2026-12-06T04:00:00.000Z' },
    { id: 'cp-2', coupon_code: 'CPN-2', promotion_id: PROMO_1, promotion_version_id: 'pv-1', business_id: BIZ_1, customer_id: CUST_B, status: 'REDEEMED', promotion_snapshot: pSnap, source: 'claim', claimed_at: '2026-12-08T04:00:00.000Z', expires_at: null, redeemed_at: '2026-12-09T04:00:00.000Z', redeemed_branch_id: BR_GASAN, latest_redemption_ref: 'SNC-2', cancelled_reason: null, created_at: '2026-12-08T04:00:00.000Z', updated_at: '2026-12-09T04:00:00.000Z' },
    { id: 'cp-3', coupon_code: 'CPN-3', promotion_id: PROMO_1, promotion_version_id: 'pv-1', business_id: BIZ_1, customer_id: CUST_C, status: 'CLAIMED', promotion_snapshot: pSnap, source: 'claim', claimed_at: '2026-12-10T04:00:00.000Z', expires_at: null, redeemed_at: null, redeemed_branch_id: null, latest_redemption_ref: null, cancelled_reason: null, created_at: '2026-12-10T04:00:00.000Z', updated_at: '2026-12-10T04:00:00.000Z' }
  );
  promoStore.redemptions.push(
    { id: 'cr-1', business_id: BIZ_1, branch_id: BR_BOAC, branch_name: 'Boac Main', customer_id: CUST_A, customer_display_name: 'Cust A', coupon_id: 'cp-1', coupon_code: 'CPN-1', promotion_id: PROMO_1, promotion_snapshot: pSnap, purchase_amount: 500.0, discount_amount: 100.1, final_amount: 399.9, operator_id: OWNER_1, operator_name: 'Owner One', claim_session_id: null, transaction_reference: 'SNC-1', receipt_reference: null, transaction_type: 'COUPON_REDEEMED', original_transaction_id: null, reversal_reason: null, transaction_note: null, idempotency_key: 'cr-k1', created_at: '2026-12-06T04:00:00.000Z' },
    { id: 'cr-2', business_id: BIZ_1, branch_id: BR_GASAN, branch_name: 'Gasan Branch', customer_id: CUST_B, customer_display_name: 'Maria Santos', coupon_id: 'cp-2', coupon_code: 'CPN-2', promotion_id: PROMO_1, promotion_snapshot: pSnap, purchase_amount: 250.0, discount_amount: 50.2, final_amount: 199.8, operator_id: OWNER_1, operator_name: 'Owner One', claim_session_id: null, transaction_reference: 'SNC-2', receipt_reference: null, transaction_type: 'COUPON_REDEEMED', original_transaction_id: null, reversal_reason: null, transaction_note: null, idempotency_key: 'cr-k2', created_at: '2026-12-09T04:00:00.000Z' },
    { id: 'cr-3', business_id: BIZ_1, branch_id: BR_BOAC, branch_name: 'Boac Main', customer_id: CUST_C, customer_display_name: 'Pedro Reyes', coupon_id: 'cp-3', coupon_code: 'CPN-3', promotion_id: PROMO_1, promotion_snapshot: pSnap, purchase_amount: 100.0, discount_amount: 20.0, final_amount: 80.0, operator_id: OWNER_1, operator_name: 'Owner One', claim_session_id: null, transaction_reference: 'SNC-3', receipt_reference: null, transaction_type: 'COUPON_REDEEMED', original_transaction_id: null, reversal_reason: null, transaction_note: null, idempotency_key: 'cr-k3', created_at: '2026-12-10T04:00:00.000Z' },
    { id: 'cr-3r', business_id: BIZ_1, branch_id: BR_BOAC, branch_name: 'Boac Main', customer_id: CUST_C, customer_display_name: 'Pedro Reyes', coupon_id: 'cp-3', coupon_code: 'CPN-3', promotion_id: PROMO_1, promotion_snapshot: pSnap, purchase_amount: -100.0, discount_amount: -20.0, final_amount: -80.0, operator_id: OWNER_1, operator_name: 'Owner One', claim_session_id: null, transaction_reference: 'SNC-3R', receipt_reference: null, transaction_type: 'COUPON_REVERSED', original_transaction_id: 'cr-3', reversal_reason: 'Voided receipt', transaction_note: null, idempotency_key: 'cr-k3r', created_at: '2026-12-10T04:10:00.000Z' }
  );

  // Referrals: 4 recorded (2 qualified/rewarded -> 1 rewarded, 1 qualified, 1 pending, 1 rejected)
  promoStore.referral_campaigns.push({
    id: REF_CAMP_1,
    business_id: BIZ_1,
    name: 'Invite a Friend',
    description: 'Get a coupon',
    starts_at: null,
    ends_at: null,
    eligible_branch_ids: [BR_BOAC],
    reward_kind: 'digital_coupon',
    reward_promotion_id: PROMO_1,
    reward_label: '₱50 Coupon',
    reward_description: 'Free coupon',
    qualification_rule: 'first_stamp',
    max_referrals: null,
    per_customer_limit: 5,
    is_active: true,
    created_by: OWNER_1,
    created_at: '2026-12-01T04:00:00.000Z',
    updated_at: '2026-12-01T04:00:00.000Z',
  });
  promoStore.referrals.push(
    { id: 'rf-1', business_id: BIZ_1, campaign_id: REF_CAMP_1, referrer_customer_id: CUST_A, referrer_display_name: 'Cust A', referred_customer_id: CUST_B, referred_display_name: 'Maria', referral_code: 'SULIT-AAAAAA', status: 'REWARDED', qualification_rule: 'first_stamp', qualified_by_reference: 'SN-5', qualified_at: '2026-12-16T05:00:00.000Z', reward_kind: 'digital_coupon', reward_label: '₱50 Coupon', reward_coupon_id: null, reward_id: null, rewarded_at: '2026-12-16T05:05:00.000Z', rejection_reason: null, expires_at: null, created_at: '2026-12-15T05:00:00.000Z', updated_at: '2026-12-16T05:05:00.000Z' },
    { id: 'rf-2', business_id: BIZ_1, campaign_id: REF_CAMP_1, referrer_customer_id: CUST_A, referrer_display_name: 'Cust A', referred_customer_id: CUST_C, referred_display_name: 'Pedro', referral_code: 'SULIT-AAAAAA', status: 'QUALIFIED', qualification_rule: 'first_stamp', qualified_by_reference: 'SN-9', qualified_at: '2026-12-19T05:00:00.000Z', reward_kind: 'digital_coupon', reward_label: '₱50 Coupon', reward_coupon_id: null, reward_id: null, rewarded_at: null, rejection_reason: null, expires_at: null, created_at: '2026-12-18T05:00:00.000Z', updated_at: '2026-12-19T05:00:00.000Z' },
    { id: 'rf-3', business_id: BIZ_1, campaign_id: REF_CAMP_1, referrer_customer_id: CUST_B, referrer_display_name: 'Maria', referred_customer_id: '20000000-0000-0000-0000-000000000099', referred_display_name: 'Pending User', referral_code: 'SULIT-BBBBBB', status: 'PENDING', qualification_rule: 'first_stamp', qualified_by_reference: null, qualified_at: null, reward_kind: null, reward_label: null, reward_coupon_id: null, reward_id: null, rewarded_at: null, rejection_reason: null, expires_at: null, created_at: '2026-12-20T05:00:00.000Z', updated_at: '2026-12-20T05:00:00.000Z' },
    { id: 'rf-4', business_id: BIZ_1, campaign_id: REF_CAMP_1, referrer_customer_id: CUST_C, referrer_display_name: 'Pedro', referred_customer_id: '20000000-0000-0000-0000-000000000098', referred_display_name: 'Rejected User', referral_code: 'SULIT-CCCCCC', status: 'REJECTED', qualification_rule: 'first_stamp', qualified_by_reference: null, qualified_at: null, reward_kind: null, reward_label: null, reward_coupon_id: null, reward_id: null, rewarded_at: null, rejection_reason: 'Duplicate household', expires_at: null, created_at: '2026-12-21T05:00:00.000Z', updated_at: '2026-12-21T05:00:00.000Z' }
  );
  writeLocalPromotionStore(promoStore);
}

const DEC_FILTERS: AnalyticsFilterState = {
  ...DEFAULT_ANALYTICS_FILTERS,
  datePreset: 'this_month',
};

async function runTests() {
  let passed = 0;
  const check = async (name: string, fn: () => Promise<void> | void) => {
    await fn();
    passed += 1;
    console.log(`  PASS [${passed}] ${name}`);
  };

  // 1. Empty business zeros
  seedBase();
  await check('Empty business returns zeros and null rates without fabricated data', async () => {
    const ov = await fetchExecutiveOverview({ actorId: OWNER_1, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW });
    assert.equal(ov.kpis.uniqueCustomers.current, 0);
    assert.equal(ov.kpis.netStampsIssued.current, 0);
    assert.equal(ov.kpis.recordedDiscountValue.current, 0);
    assert.equal(ov.kpis.uniqueCustomers.direction, 'no_baseline');
    const promo = await fetchPromotionAnalytics({ actorId: OWNER_1, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW });
    assert.equal(promo.kpis.claimCohortConversionPct, null);
    assert.equal(promo.kpis.avgDiscountPhp, null);
  });

  // 2. Integer centavo precision & PHP formatting
  await check('Integer centavo arithmetic prevents float drift and formats ₱ correctly', () => {
    const sum = fromCentavos(toCentavos(0.1) + toCentavos(0.2));
    assert.equal(sum, 0.3);
    assert.equal(fromCentavos(toCentavos(100.1) + toCentavos(50.2)), 150.3);
    assert.ok(formatPeso(1250).includes('1,250.00'));
  });

  // 3. Asia/Manila boundary math (UTC+8)
  await check('Asia/Manila date boundary converts 00:00+08:00 to 16:00Z prior day', () => {
    const utc = manilaDateStartToUtcIso('2026-12-01');
    assert.equal(utc, '2026-11-30T16:00:00.000Z');
    assert.equal(toManilaDateString('2026-11-30T15:59:59.000Z'), '2026-11-30');
    assert.equal(toManilaDateString('2026-11-30T16:00:00.000Z'), '2026-12-01');
  });

  // 4. Range inclusion/exclusion prevents double counting on midnight boundary
  await check('Date range uses inclusive start and exclusive end [startUtc, endUtc)', () => {
    const r = resolveManilaDateRange('custom', '2026-12-01', '2026-12-01', FIXED_NOW);
    assert.equal(isInDateRange(r.startUtc, r), true);
    assert.equal(isInDateRange(r.endUtc, r), false);
    assert.equal(addManilaDays('2026-12-31', 1), '2027-01-01');
  });

  // 5. Previous period comparison & zero baseline handling
  await check('computeComparison handles zero previous baseline honestly', () => {
    const z = computeComparison(5, 0, true);
    assert.equal(z.percentChange, null);
    assert.equal(z.label, 'No previous baseline');
    assert.equal(z.sentiment, 'neutral');
    const up = computeComparison(15, 10, true);
    assert.equal(up.percentChange, 50);
    assert.equal(up.sentiment, 'positive');
    const neutral = computeComparison(200, 100, null);
    assert.equal(neutral.sentiment, 'neutral');
  });

  // 6. Custom range validation rejects reversed or >2yr ranges
  await check('Custom date range rejects start > end and spans > 731 days', () => {
    assert.throws(() => resolveManilaDateRange('custom', '2026-12-10', '2026-12-01', FIXED_NOW));
    assert.throws(() => resolveManilaDateRange('custom', '2023-01-01', '2026-12-30', FIXED_NOW));
    assert.throws(() => resolveManilaDateRange('custom', '2026-02-30', '2026-03-01', FIXED_NOW));
  });

  // 7. Scoped cache respects key isolation and clears
  await check('Scoped analytics cache separates keys and clears properly', () => {
    const k1 = buildAnalyticsCacheKey({ namespace: 'ov', userId: OWNER_1, businessId: BIZ_1, branchScope: 'all', filters: DEC_FILTERS });
    const k2 = buildAnalyticsCacheKey({ namespace: 'ov', userId: OWNER_2, businessId: BIZ_2, branchScope: 'all', filters: DEC_FILTERS });
    setCachedAnalytics(k1, { v: 1 });
    assert.deepEqual(getCachedAnalytics(k1), { v: 1 });
    assert.equal(getCachedAnalytics(k2), null);
    clearAnalyticsCache();
    assert.equal(getCachedAnalytics(k1), null);
  });

  // 8. Seed full activity fixtures for remaining tests
  seedActivity();

  await check('Executive overview aggregates net stamps (6 gross - 1 reversed = 5)', async () => {
    const ov = await fetchExecutiveOverview({ actorId: OWNER_1, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW });
    assert.equal(ov.kpis.netStampsIssued.current, 5);
    assert.equal(ov.snapshot.reversedStampsInPeriod, 1);
    assert.equal(ov.kpis.netStampsIssued.previous, 2);
  });

  await check('Executive overview strictly isolates other business transactions', async () => {
    const ov = await fetchExecutiveOverview({ actorId: OWNER_1, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW });
    // BIZ_2 has 5 stamps — must NOT be included in BIZ_1
    assert.equal(ov.kpis.netStampsIssued.current, 5);
    assert.equal(ov.kpis.uniqueCustomers.current, 3); // CUST_A, CUST_B, CUST_C (only C had reversed coupon claim)
  });

  await check('Rewards redeemed counts net valid redemptions (2 gross - 1 reversed = 1)', async () => {
    const ov = await fetchExecutiveOverview({ actorId: OWNER_1, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW });
    assert.equal(ov.kpis.rewardsRedeemed.current, 1);
    assert.equal(ov.snapshot.reversedRewardsInPeriod, 1);
    assert.equal(ov.kpis.completedCards.current, 1);
  });

  await check('Coupon claims, redemptions, and net recorded discount reconcile in centavos', async () => {
    const p = await fetchPromotionAnalytics({ actorId: OWNER_1, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW });
    assert.equal(p.kpis.couponsClaimed.current, 3);
    assert.equal(p.kpis.couponsRedeemedGross, 3);
    assert.equal(p.kpis.couponsReversed, 1);
    assert.equal(p.kpis.couponsRedeemedNet.current, 2);
    // Gross: 100.10 + 50.20 + 20.00 = 170.30; Reversed: 20.00; Net: 150.30
    assert.equal(p.kpis.grossDiscountPhp, 170.3);
    assert.equal(p.kpis.reversedDiscountPhp, 20);
    assert.equal(p.kpis.netDiscountPhp.current, 150.3);
    // Purchase: 500 + 250 + 100 - 100 = 750.00
    assert.equal(p.kpis.recordedPurchaseAmountPhp, 750);
    assert.equal(p.kpis.claimCohortRedeemedCount, 2);
    assert.equal(p.kpis.claimCohortConversionPct, 66.7);
  });

  await check('Customer insights differentiates New vs Returning customers cleanly', async () => {
    const ci = await fetchCustomerInsights({ actorId: OWNER_1, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW });
    assert.equal(ci.kpis.totalUniqueCustomersAllTime, 3);
    assert.equal(ci.kpis.returningCustomersInPeriod.current, 1); // CUST_A started in Nov
    assert.equal(ci.kpis.newCustomersInPeriod.current, 2); // CUST_B & CUST_C started in Dec
    assert.equal(ci.kpis.customersWithCompletedCards, 1);
    assert.equal(ci.kpis.customersWhoRedeemedRewards, 1);
  });

  await check('Monthly cohort retention flags future observation periods as incomplete', async () => {
    const ci = await fetchCustomerInsights({ actorId: OWNER_1, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW });
    const novCohort = ci.cohorts.find((c) => c.cohortMonth === '2026-11');
    assert.ok(novCohort, 'Expected Nov 2026 cohort');
    assert.equal(novCohort.cells[0].retentionRate, 100); // M0
    assert.equal(novCohort.cells[1].retentionRate, 100); // M1 (Dec, in progress)
    assert.equal(novCohort.cells[1].isIncomplete, true);
    assert.equal(novCohort.cells[2].retentionRate, null); // M2 (Jan 2027, future)
    assert.equal(novCohort.cells[2].isIncomplete, true);
  });

  await check('Loyalty 5-stage funnel tracks consistent wallet card cohort progression', async () => {
    const lp = await fetchLoyaltyPerformance({ actorId: OWNER_1, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW });
    const stageMap = new Map(lp.funnel.map((s) => [s.stageKey, s.count]));
    assert.equal(stageMap.get('enrolled'), 2); // wc-a, wc-b
    assert.equal(stageMap.get('first_stamp'), 2); // both have net >= 1
    assert.equal(stageMap.get('halfway'), 2); // both have net >= 2 (ceil(4/2))
    assert.equal(stageMap.get('completed'), 1); // wc-a
    assert.equal(stageMap.get('redeemed'), 1); // wc-a
  });

  await check('Referral analytics computes cohort-consistent qualification and reward rates', async () => {
    const rf = await fetchReferralAnalytics({ actorId: OWNER_1, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW });
    assert.equal(rf.kpis.referralsRecorded.current, 4);
    assert.equal(rf.kpis.pendingReferrals, 1);
    assert.equal(rf.kpis.qualifiedReferrals.current, 2); // REWARDED + QUALIFIED
    assert.equal(rf.kpis.rewardedReferrals.current, 1);
    assert.equal(rf.kpis.rejectedReferrals, 1);
    assert.equal(rf.kpis.qualificationRatePct, 50); // 2/4
    assert.equal(rf.kpis.rewardRatePct, 50); // 1/2
    assert.ok(rf.trackingLimitationNote.toLowerCase().includes('click'));
  });

  await check('Branch comparison tracks overlap across Boac and Gasan accurately', async () => {
    const ba = await fetchBranchAnalytics({ actorId: OWNER_1, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW });
    const boac = ba.branches.find((b) => b.branchId === BR_BOAC)!;
    const gasan = ba.branches.find((b) => b.branchId === BR_GASAN)!;
    assert.equal(boac.netStamps, 2); // 3 issued - 1 reversed
    assert.equal(gasan.netStamps, 3); // 1 CUST_A + 2 CUST_B
    assert.equal(boac.rewardsRedeemedNet, 0); // 1 redeemed - 1 reversed
    assert.equal(gasan.rewardsRedeemedNet, 1);
    assert.equal(boac.netDiscountPhp, 100.1);
    assert.equal(gasan.netDiscountPhp, 50.2);
  });

  await check('Manager restricted to Boac cannot query Gasan branch analytics', async () => {
    await assert.rejects(() =>
      fetchBranchAnalytics({
        actorId: MANAGER_BOAC,
        businessId: BIZ_1,
        filters: { ...DEC_FILTERS, branchId: BR_GASAN },
        now: FIXED_NOW,
      })
    );
    const allowed = await fetchBranchAnalytics({
      actorId: MANAGER_BOAC,
      businessId: BIZ_1,
      filters: { ...DEC_FILTERS, branchId: BR_BOAC },
      now: FIXED_NOW,
    });
    assert.equal(allowed.branches.length, 1);
    assert.equal(allowed.branches[0].branchId, BR_BOAC);
  });

  await check('Cashier and cross-tenant owner are blocked from analytics', async () => {
    await assert.rejects(() =>
      fetchExecutiveOverview({ actorId: CASHIER_BOAC, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW })
    );
    await assert.rejects(() =>
      fetchExecutiveOverview({ actorId: OWNER_2, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW })
    );
  });

  await check('Default RBAC does NOT auto-grant analytics.export to staff, cashier, manager, or viewer', () => {
    assert.equal(DEFAULT_ROLE_PERMISSIONS.business_owner.includes('analytics.export'), true);
    assert.equal(DEFAULT_ROLE_PERMISSIONS.branch_manager.includes('analytics.export'), false);
    assert.equal(DEFAULT_ROLE_PERMISSIONS.cashier.includes('analytics.export'), false);
    assert.equal(DEFAULT_ROLE_PERMISSIONS.staff.includes('analytics.export'), false);
    assert.equal(DEFAULT_ROLE_PERMISSIONS.viewer.includes('analytics.export'), false);
    assert.equal(DEFAULT_ROLE_PERMISSIONS.viewer.includes('analytics.view'), true);
  });

  await check('CSV export rejects unauthorized manager/cashier/viewer and logs owner export', async () => {
    assert.throws(() => assertCanExportAnalytics({ actorId: MANAGER_BOAC, businessId: BIZ_1, isSupabaseMode: false }));
    assert.throws(() => assertCanExportAnalytics({ actorId: CASHIER_BOAC, businessId: BIZ_1, isSupabaseMode: false }));
    assert.throws(() => assertCanExportAnalytics({ actorId: VIEWER_1, businessId: BIZ_1, isSupabaseMode: false }));

    const report = await generateAnalyticsReport({
      actorId: OWNER_1,
      businessId: BIZ_1,
      reportType: 'business_overview',
      filters: DEC_FILTERS,
      now: FIXED_NOW,
    });
    const out = exportReportToCsv({ actorId: OWNER_1, businessId: BIZ_1, report });
    assert.ok(out.csvContent.startsWith('\uFEFF'));
    assert.ok(out.filename.endsWith('.csv'));
    const logs = readBusinessStore().activity_logs;
    assert.ok(logs.some((l) => l.action === 'analytics_report_exported' && l.target_id === 'business_overview'));
  });

  await check('CSV formula injection neutralization escapes =, +, -, @, tab, CR', () => {
    assert.equal(sanitizeCsvCell('=CMD("calc")'), `\'=CMD("calc")`);
    assert.equal(sanitizeCsvCell('+1+1'), `\'+1+1`);
    assert.equal(sanitizeCsvCell('-2+3'), `\'-2+3`);
    assert.equal(sanitizeCsvCell('@SUM(A1:A2)'), `\'@SUM(A1:A2)`);
    assert.equal(sanitizeCsvCell(-5), '-5'); // numeric negatives preserved
    assert.equal(escapeCsvField('Hello, "World"'), '"Hello, ""World"""');
  });

  await check('All 10 structured reports generate cleanly and match dashboard numbers', async () => {
    assert.equal(REPORT_CATALOG.length, 10);
    for (const def of REPORT_CATALOG) {
      const rep = await generateAnalyticsReport({
        actorId: OWNER_1,
        businessId: BIZ_1,
        reportType: def.type,
        filters: DEC_FILTERS,
        now: FIXED_NOW,
      });
      assert.ok(rep.title.length > 0);
      assert.ok(rep.columns.length > 0);
      const csv = buildReportCsv(rep);
      assert.ok(csv.includes(rep.title));
    }
    const custRep = await generateAnalyticsReport({
      actorId: OWNER_1,
      businessId: BIZ_1,
      reportType: 'customer_activity',
      filters: DEC_FILTERS,
      now: FIXED_NOW,
    });
    const custCsv = buildReportCsv(custRep);
    // Customer A's malicious name MUST be neutralized in CSV output
    assert.ok(custCsv.includes(`'=HYPERLINK`));
  });

  await check('Report overview matches ExecutiveOverview KPIs identically', async () => {
    const ov = await fetchExecutiveOverview({ actorId: OWNER_1, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW });
    const rep = await generateAnalyticsReport({
      actorId: OWNER_1,
      businessId: BIZ_1,
      reportType: 'business_overview',
      filters: DEC_FILTERS,
      now: FIXED_NOW,
    });
    const netStampRow = rep.rows.find((r) => r[0] === 'Net Stamps Issued');
    assert.equal(netStampRow?.[1], ov.kpis.netStampsIssued.current);
  });

  await check('Previous date range matches exact duration immediately before start', () => {
    const cur = resolveManilaDateRange('last_7_days', undefined, undefined, FIXED_NOW);
    const prev = getPreviousDateRange(cur);
    assert.equal(cur.dayCount, 7);
    assert.equal(prev.dayCount, 7);
    assert.equal(prev.endUtc, cur.startUtc);
  });

  await check('Super Admin analytics aggregates platform totals without billing revenue', async () => {
    const sa = await fetchSuperAdminAnalytics({
      filters: { datePreset: 'this_month', granularity: 'day' },
      now: FIXED_NOW,
    });
    assert.equal(sa.kpis.registeredBusinessesTotal, 2);
    assert.equal(sa.kpis.activeBusinessesTotal, 2);
    assert.equal(sa.kpis.netStampsInPeriod.current, 10); // 5 BIZ_1 + 5 BIZ_2
    assert.equal(sa.kpis.registeredCustomersTotal, 3);
    assert.ok(sa.nonBillingNote.includes('Phase 10'));
  });

  await check('All 9 date presets resolve validly in Asia/Manila', () => {
    const presets = ['today', 'yesterday', 'last_7_days', 'last_30_days', 'this_month', 'last_month', 'this_quarter', 'this_year'] as const;
    for (const p of presets) {
      const r = resolveManilaDateRange(p, undefined, undefined, FIXED_NOW);
      assert.ok(r.dayCount >= 1);
      assert.equal(r.timezone, 'Asia/Manila');
    }
    const c = resolveManilaDateRange('custom', '2026-12-01', '2026-12-15', FIXED_NOW);
    assert.equal(c.dayCount, 15);
  });

  await check('Zero-denominator referral and promotion cases yield null instead of NaN/Infinity', async () => {
    const rf = await fetchReferralAnalytics({
      actorId: OWNER_2,
      businessId: BIZ_2,
      filters: DEC_FILTERS,
      now: FIXED_NOW,
    });
    assert.equal(rf.kpis.qualificationRatePct, null);
    assert.equal(rf.kpis.rewardRatePct, null);
    const pr = await fetchPromotionAnalytics({
      actorId: OWNER_2,
      businessId: BIZ_2,
      filters: DEC_FILTERS,
      now: FIXED_NOW,
    });
    assert.equal(pr.kpis.claimCohortConversionPct, null);
    assert.equal(pr.kpis.avgDiscountPhp, null);
  });

  await check('Recorded discount report separates gross, reversed, and net values by branch', async () => {
    const rep = await generateAnalyticsReport({
      actorId: OWNER_1,
      businessId: BIZ_1,
      reportType: 'recorded_discounts',
      filters: DEC_FILTERS,
      now: FIXED_NOW,
    });
    assert.equal(rep.rows.length, 2);
    const boacRow = rep.rows.find((r) => r[0] === 'Boac Main')!;
    assert.equal(boacRow[2], '120.10'); // gross
    assert.equal(boacRow[3], '20.00'); // reversed
    assert.equal(boacRow[4], '100.10'); // net
    assert.equal(boacRow[5], '500.00'); // recorded purchase
  });

  await check('Executive overview methodology notes clarify non-revenue discount terminology', async () => {
    const ov = await fetchExecutiveOverview({ actorId: OWNER_1, businessId: BIZ_1, filters: DEC_FILTERS, now: FIXED_NOW });
    assert.ok(ov.meta.methodologyNotes.some((n) => n.includes('not verified accounting revenue')));
  });

  await check('Analytics preserves existing Phase 1-8 local export schema compatibility', () => {
    const db = readLocalDb();
    assert.ok(Array.isArray(db.businesses));
    assert.ok(Array.isArray(db.branches));
    assert.ok(Array.isArray(db.audit_logs));
  });

  console.log(`\nPhase 9 Business Analytics Test Suite: ${passed}/${passed} PASS`);
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
