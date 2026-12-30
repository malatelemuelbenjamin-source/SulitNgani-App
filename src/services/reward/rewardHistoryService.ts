import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readBusinessStore, resolveActorBusinessAccess } from '@/src/services/businessStore';
import { readLocalDb } from '@/src/services/localDb';
import { sanitizePlainText } from '@/src/services/loyalty/loyaltyValidationService';
import {
  assertValidRewardTransition,
} from '@/src/services/reward/rewardEligibilityService';
import {
  genRewardUuid,
  getRewardDataMode,
  readLocalRewardStore,
  writeLocalRewardStore,
} from '@/src/services/reward/rewardStorage';
import type {
  BusinessRedemptionMetrics,
  LoyaltyReward,
  LoyaltyRewardRedemption,
  RewardRedemptionFilters,
} from '@/src/types/reward';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

export interface PaginatedRedemptions {
  items: LoyaltyRewardRedemption[];
  total: number;
  page: number;
  pageSize: number;
}

function getManilaDateKey(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function isRedemptionReversedSync(
  redemptionId: string,
  store = readLocalRewardStore()
): boolean {
  return store.redemptions.some(
    (r) =>
      r.transaction_type === 'REWARD_REVERSED' &&
      r.original_redemption_id === redemptionId
  );
}

export async function fetchBusinessRedemptions(params: {
  actorId: string;
  businessId: string;
  filters?: RewardRedemptionFilters;
}): Promise<PaginatedRedemptions> {
  const filters = params.filters ?? {};
  if (getRewardDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_business_reward_redemptions', {
      p_business_id: params.businessId,
      p_branch_id: filters.branchId && filters.branchId !== 'all' ? filters.branchId : null,
      p_campaign_id: filters.campaignId && filters.campaignId !== 'all' ? filters.campaignId : null,
      p_reward_type: filters.rewardType && filters.rewardType !== 'all' ? filters.rewardType : null,
      p_status: filters.status && filters.status !== 'all' ? filters.status : null,
      p_search: filters.search?.trim() || null,
      p_date_from: filters.dateFrom || null,
      p_date_to: filters.dateTo || null,
      p_page: filters.page ?? 1,
      p_page_size: filters.pageSize ?? 15,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as PaginatedRedemptions;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (!access.isOwner && !access.permissions.includes('rewards.history')) {
    throw new Error('You do not have permission to view reward redemption history.');
  }

  const store = readLocalRewardStore();
  let scoped = store.redemptions.filter((r) => r.business_id === params.businessId);
  if (!access.isOwner && access.staffRecord) {
    scoped = scoped.filter((r) =>
      access.staffRecord!.assigned_branch_ids.includes(r.branch_id)
    );
  }

  const q = (filters.search || '').trim().toLowerCase();
  const filtered = scoped.filter((r) => {
    if (filters.branchId && filters.branchId !== 'all' && r.branch_id !== filters.branchId) {
      return false;
    }
    if (filters.campaignId && filters.campaignId !== 'all' && r.campaign_id !== filters.campaignId) {
      return false;
    }
    if (
      filters.rewardType &&
      filters.rewardType !== 'all' &&
      r.reward_snapshot.reward_type !== filters.rewardType
    ) {
      return false;
    }
    if (filters.status && filters.status !== 'all') {
      const effectiveStatus =
        r.transaction_type === 'REWARD_REVERSED' || isRedemptionReversedSync(r.id, store)
          ? 'REVERSED'
          : 'COMPLETED';
      if (effectiveStatus !== filters.status) return false;
    }
    if (
      filters.transactionType &&
      filters.transactionType !== 'all' &&
      r.transaction_type !== filters.transactionType
    ) {
      return false;
    }
    if (filters.dateFrom) {
      if (new Date(r.created_at).getTime() < new Date(filters.dateFrom).getTime()) return false;
    }
    if (filters.dateTo) {
      if (new Date(r.created_at).getTime() > new Date(filters.dateTo).getTime() + 86_399_999) {
        return false;
      }
    }
    if (q) {
      const hay = `${r.transaction_reference} ${r.customer_display_name} ${r.reward_snapshot.reward_name} ${r.campaign_name} ${r.branch_name} ${r.operator_name} ${r.receipt_reference || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = filtered.sort((a, b) => b.created_at.localeCompare(a.created_at));
  const pageSize = Math.max(1, Math.min(100, filters.pageSize ?? 15));
  const page = Math.max(1, filters.page ?? 1);
  const start = (page - 1) * pageSize;

  return {
    items: sorted.slice(start, start + pageSize),
    total: sorted.length,
    page,
    pageSize,
  };
}

export async function fetchBusinessRedemptionMetrics(params: {
  actorId: string;
  businessId: string;
  branchId?: string;
}): Promise<BusinessRedemptionMetrics> {
  if (getRewardDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_business_redemption_metrics', {
      p_business_id: params.businessId,
      p_branch_id: params.branchId && params.branchId !== 'all' ? params.branchId : null,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as BusinessRedemptionMetrics;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (!access.isOwner && !access.permissions.includes('rewards.view') && !access.permissions.includes('rewards.history')) {
    throw new Error('You do not have permission to view reward redemption metrics.');
  }

  const store = readLocalRewardStore();
  const db = readLocalDb();
  const branchScope =
    params.branchId && params.branchId !== 'all' ? params.branchId : null;

  const allowedBranchIds = access.isOwner
    ? db.branches.filter((b) => b.business_id === params.businessId).map((b) => b.id)
    : access.staffRecord?.assigned_branch_ids || [];

  const bizRedemptions = store.redemptions.filter((r) => {
    if (r.business_id !== params.businessId) return false;
    if (!allowedBranchIds.includes(r.branch_id)) return false;
    if (branchScope && r.branch_id !== branchScope) return false;
    return true;
  });

  const availableRewards = store.rewards.filter(
    (rw) =>
      rw.business_id === params.businessId &&
      (rw.status === 'AVAILABLE' || rw.status === 'CLAIM_IN_PROGRESS')
  ).length;

  const todayKey = getManilaDateKey(new Date().toISOString());
  const monthPrefix = todayKey.slice(0, 7);

  const issuedRedemptions = bizRedemptions.filter((r) => r.transaction_type === 'REWARD_REDEEMED');
  const reversedEntries = bizRedemptions.filter((r) => r.transaction_type === 'REWARD_REVERSED');

  const redemptionsToday = issuedRedemptions.filter(
    (r) => getManilaDateKey(r.created_at) === todayKey
  ).length;
  const redemptionsThisMonth = issuedRedemptions.filter(
    (r) => getManilaDateKey(r.created_at).startsWith(monthPrefix)
  ).length;

  const branchMap = new Map<string, { branch_id: string; branch_name: string; redeemed_count: number; reversed_count: number }>();
  for (const b of db.branches.filter((br) => br.business_id === params.businessId && allowedBranchIds.includes(br.id))) {
    if (branchScope && b.id !== branchScope) continue;
    branchMap.set(b.id, {
      branch_id: b.id,
      branch_name: b.branch_name,
      redeemed_count: 0,
      reversed_count: 0,
    });
  }
  for (const r of bizRedemptions) {
    const entry = branchMap.get(r.branch_id) || {
      branch_id: r.branch_id,
      branch_name: r.branch_name,
      redeemed_count: 0,
      reversed_count: 0,
    };
    if (r.transaction_type === 'REWARD_REDEEMED') entry.redeemed_count += 1;
    else entry.reversed_count += 1;
    branchMap.set(r.branch_id, entry);
  }

  return {
    available_rewards: availableRewards,
    total_redeemed: issuedRedemptions.length,
    redemptions_today: redemptionsToday,
    redemptions_this_month: redemptionsThisMonth,
    reversed_redemptions: reversedEntries.length,
    branch_totals: Array.from(branchMap.values()),
  };
}

export async function fetchCustomerRewardHistory(params: {
  customerId: string;
  rewardId?: string;
}): Promise<LoyaltyRewardRedemption[]> {
  if (getRewardDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_customer_reward_history', {
      p_reward_id: params.rewardId ?? null,
    });
    if (error) throw new Error(mapAuthError(error));
    return (data || []) as LoyaltyRewardRedemption[];
  }

  const store = readLocalRewardStore();
  return store.redemptions
    .filter((r) => {
      if (r.customer_id !== params.customerId) return false;
      if (params.rewardId && r.reward_id !== params.rewardId) return false;
      return true;
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getRedemptionByIdSync(params: {
  actorId: string;
  businessId: string;
  redemptionId: string;
}): LoyaltyRewardRedemption | null {
  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (!access.isOwner && !access.permissions.includes('rewards.history') && !access.permissions.includes('rewards.view')) {
    return null;
  }
  const store = readLocalRewardStore();
  const tx = store.redemptions.find(
    (r) => r.id === params.redemptionId && r.business_id === params.businessId
  );
  if (!tx) return null;
  if (
    !access.isOwner &&
    access.staffRecord &&
    !access.staffRecord.assigned_branch_ids.includes(tx.branch_id)
  ) {
    return null;
  }
  return tx;
}

/**
 * Authorized business cancellation of an unredeemed reward with documented reason.
 */
export async function cancelLoyaltyReward(params: {
  actorId: string;
  businessId: string;
  rewardId: string;
  reason: string;
}): Promise<LoyaltyReward> {
  const cleanReason = sanitizePlainText(params.reason, 300);
  if (cleanReason.length < 5) {
    throw new Error('Please provide a documented cancellation reason (at least 5 characters).');
  }

  if (getRewardDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('cancel_loyalty_reward', {
      p_reward_id: params.rewardId,
      p_reason: cleanReason,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as LoyaltyReward;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (!access.isOwner && !access.permissions.includes('rewards.reverse')) {
    throw new Error('You do not have permission to cancel customer rewards.');
  }

  const store = readLocalRewardStore();
  const reward = store.rewards.find(
    (r) => r.id === params.rewardId && r.business_id === params.businessId
  );
  if (!reward) throw new Error('Reward not found in this business.');
  assertValidRewardTransition(reward.status, 'CANCELLED');

  const nowIso = new Date().toISOString();
  reward.status = 'CANCELLED';
  reward.cancelled_at = nowIso;
  reward.cancellation_reason = cleanReason;
  reward.updated_at = nowIso;

  for (const s of store.claim_sessions) {
    if (s.reward_id === reward.id && !s.consumed_at && !s.revoked_at) {
      s.revoked_at = nowIso;
    }
  }
  writeLocalRewardStore(store);

  const bStore = readBusinessStore();
  bStore.activity_logs.unshift({
    id: genRewardUuid(),
    business_id: params.businessId,
    actor_id: params.actorId,
    actor_name: access.actorName,
    branch_id: null,
    branch_name: null,
    action: 'reward_cancelled',
    target_type: 'loyalty_reward',
    target_id: reward.id,
    description: `Cancelled reward "${reward.reward_snapshot.reward_name}". Reason: ${cleanReason}`,
    created_at: nowIso,
  });
  localStorage.setItem('sulitngani_business_ext_v1', JSON.stringify(bStore));

  return { ...reward };
}
