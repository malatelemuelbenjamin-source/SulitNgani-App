import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readLocalDb } from '@/src/services/localDb';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { resolveEffectiveStatus } from '@/src/services/loyalty/loyaltyValidationService';
import {
  genCustomerEntityId,
  readLocalCustomerWallet,
  writeLocalCustomerWallet,
} from '@/src/services/customer/customerStorage';
import { assertCustomerPermission } from '@/src/services/customer/customerPermissionService';
import {
  createCustomerNotification,
  listCustomerNotificationsSync,
} from '@/src/services/customer/customerNotificationService';
import { computeWalletProgressFromLedger } from '@/src/services/stamp/stampProgressService';
import { readLocalStampStore } from '@/src/services/stamp/stampStorage';
import {
  genRewardUuid,
  getRewardDataMode,
  readLocalRewardStore,
  writeLocalRewardStore,
} from '@/src/services/reward/rewardStorage';
import type { AppRole } from '@/src/types/database';
import type { CustomerWalletCard } from '@/src/types/customer';
import {
  buildRewardSnapshotFromConfig,
  type LoyaltyReward,
  type LoyaltyRewardView,
  type RewardLocalStore,
  type RewardStatus,
} from '@/src/types/reward';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

export const ALLOWED_REWARD_TRANSITIONS: Record<RewardStatus, RewardStatus[]> = {
  LOCKED: ['AVAILABLE', 'EXPIRED', 'CANCELLED'],
  AVAILABLE: ['CLAIM_IN_PROGRESS', 'EXPIRED', 'CANCELLED'],
  CLAIM_IN_PROGRESS: ['REDEEMED', 'AVAILABLE', 'EXPIRED', 'CANCELLED'],
  REDEEMED: ['AVAILABLE'], // Only via authorized compensating reversal when still valid
  EXPIRED: ['CANCELLED'],
  CANCELLED: [],
};

export function assertValidRewardTransition(from: RewardStatus, to: RewardStatus): void {
  if (from === to) return;
  if (!ALLOWED_REWARD_TRANSITIONS[from]?.includes(to)) {
    throw new Error(`Invalid reward status transition from ${from} to ${to}.`);
  }
}

export function isRewardExpired(reward: LoyaltyReward, nowMs = Date.now()): boolean {
  if (!reward.expires_at) return false;
  return new Date(reward.expires_at).getTime() <= nowMs;
}

function hasActiveClaimSession(rewardId: string, store: RewardLocalStore, nowMs = Date.now()): boolean {
  return store.claim_sessions.some(
    (s) =>
      s.reward_id === rewardId &&
      s.consumed_at === null &&
      s.revoked_at === null &&
      new Date(s.expires_at).getTime() > nowMs
  );
}

/**
 * Ensures a reward record exists for a wallet card enrollment using its immutable
 * campaign version snapshot and keeps status aligned with stamp ledger progress,
 * reward expiration, and active claim sessions.
 */
export function ensureAndSyncRewardRecordLocal(params: {
  walletCardId: string;
  store?: RewardLocalStore;
  emitNotifications?: boolean;
}): { reward: LoyaltyReward | null; unlockedNow: boolean; expiredNow: boolean } {
  const wallet = readLocalCustomerWallet().find((w) => w.id === params.walletCardId);
  if (!wallet) return { reward: null, unlockedNow: false, expiredNow: false };

  const store = params.store ?? readLocalRewardStore();
  const loyalty = readLoyaltyLocalStore();
  const stampStore = readLocalStampStore();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const campaign = loyalty.campaigns.find((c) => c.id === wallet.campaign_id);
  const version = wallet.campaign_version_id
    ? loyalty.campaign_versions.find(
        (v) => v.id === wallet.campaign_version_id && v.campaign_id === wallet.campaign_id
      )
    : undefined;

  if (!campaign && !version) {
    return { reward: null, unlockedNow: false, expiredNow: false };
  }

  const snap = version?.configuration_snapshot;
  const requiredStamps = snap?.required_stamps ?? campaign!.required_stamps;
  const rewardCfg = snap?.reward_config ?? campaign!.reward_config;
  const eligibleBranchIds = snap?.branch_ids
    ? snap.branch_ids
    : loyalty.campaign_branches
        .filter((cb) => cb.campaign_id === wallet.campaign_id && cb.business_id === wallet.business_id)
        .map((cb) => cb.branch_id);

  const progress = computeWalletProgressFromLedger(wallet.id, requiredStamps, stampStore);
  let reward = store.rewards.find((r) => r.wallet_card_id === wallet.id) || null;
  let dirty = false;
  let unlockedNow = false;
  let expiredNow = false;

  if (!reward) {
    const snapshot = buildRewardSnapshotFromConfig({
      rewardConfig: rewardCfg,
      requiredStamps,
      campaignName: snap?.name || campaign?.name || 'Loyalty Card',
      campaignVersionId: version?.id ?? wallet.campaign_version_id,
      campaignVersionNumber: version?.version_number ?? wallet.campaign_version_number,
      eligibleBranchIds,
    });
    const isComplete = progress.is_completed;
    const expiresAt =
      isComplete && snapshot.validity_days > 0
        ? new Date(nowMs + snapshot.validity_days * 86_400_000).toISOString()
        : !isComplete && campaign && !campaign.no_expiration && campaign.ends_at
          ? campaign.ends_at
          : null;

    reward = {
      id: genRewardUuid(),
      business_id: wallet.business_id,
      customer_id: wallet.customer_id,
      wallet_card_id: wallet.id,
      campaign_id: wallet.campaign_id,
      campaign_version_id: snapshot.campaign_version_id,
      cycle_number: wallet.cycle_number ?? 1,
      status: isComplete ? 'AVAILABLE' : 'LOCKED',
      required_stamps: requiredStamps,
      reward_type: snapshot.reward_type,
      reward_snapshot: snapshot,
      unlocked_at: isComplete ? nowIso : null,
      expires_at: expiresAt,
      redeemed_at: null,
      redeemed_branch_id: null,
      cancelled_at: null,
      cancellation_reason: null,
      created_at: nowIso,
      updated_at: nowIso,
    };
    store.rewards.unshift(reward);
    dirty = true;
    if (isComplete) unlockedNow = true;
  } else {
    // Never overwrite reward_snapshot of an existing record (immutable earned rule snapshot)
    if (reward.status === 'LOCKED' && progress.is_completed) {
      assertValidRewardTransition('LOCKED', 'AVAILABLE');
      reward.status = 'AVAILABLE';
      reward.unlocked_at = nowIso;
      if (reward.reward_snapshot.validity_days > 0) {
        reward.expires_at = new Date(
          nowMs + reward.reward_snapshot.validity_days * 86_400_000
        ).toISOString();
      } else {
        reward.expires_at = null;
      }
      reward.updated_at = nowIso;
      dirty = true;
      unlockedNow = true;
    }

    // Return abandoned claim session cleanly to AVAILABLE if still valid
    if (
      reward.status === 'CLAIM_IN_PROGRESS' &&
      !hasActiveClaimSession(reward.id, store, nowMs)
    ) {
      if (isRewardExpired(reward, nowMs)) {
        assertValidRewardTransition('CLAIM_IN_PROGRESS', 'EXPIRED');
        reward.status = 'EXPIRED';
        reward.updated_at = nowIso;
        dirty = true;
        expiredNow = true;
      } else {
        assertValidRewardTransition('CLAIM_IN_PROGRESS', 'AVAILABLE');
        reward.status = 'AVAILABLE';
        reward.updated_at = nowIso;
        dirty = true;
      }
    }

    // Expire AVAILABLE rewards whose validity window elapsed
    if (reward.status === 'AVAILABLE' && isRewardExpired(reward, nowMs)) {
      assertValidRewardTransition('AVAILABLE', 'EXPIRED');
      reward.status = 'EXPIRED';
      reward.updated_at = nowIso;
      dirty = true;
      expiredNow = true;
    }
  }

  if (dirty && !params.store) {
    writeLocalRewardStore(store);
  }

  if (params.emitNotifications && reward) {
    const bizName =
      readLocalDb().businesses.find((b) => b.id === reward!.business_id)?.business_name ||
      'Participating Business';

    if (unlockedNow) {
      const existing = listCustomerNotificationsSync(reward.customer_id).some(
        (n) => n.notification_type === 'reward_unlocked' && n.related_entity_id === reward!.id
      );
      if (!existing) {
        void createCustomerNotification({
          customerId: reward.customer_id,
          type: 'reward_unlocked',
          title: 'Congratulations! Your reward is ready to claim.',
          message: `You unlocked "${reward.reward_snapshot.reward_name}" from ${bizName}. Open My Rewards to generate your claim QR code.`,
          relatedEntityId: reward.id,
        });
      }
    }
    if (expiredNow) {
      const existing = listCustomerNotificationsSync(reward.customer_id).some(
        (n) => n.notification_type === 'reward_expired' && n.related_entity_id === reward!.id
      );
      if (!existing) {
        void createCustomerNotification({
          customerId: reward.customer_id,
          type: 'reward_expired',
          title: 'Reward expired',
          message: `Your reward "${reward.reward_snapshot.reward_name}" from ${bizName} has passed its validity period.`,
          relatedEntityId: reward.id,
        });
      }
    }
  }

  return { reward, unlockedNow, expiredNow };
}

export function evaluateRewardEligibilityLocal(params: {
  reward: LoyaltyReward;
  branchId?: string;
}): { eligible: boolean; reason: string | null } {
  const { reward, branchId } = params;
  const db = readLocalDb();
  const stampStore = readLocalStampStore();

  const customer = db.profiles.find((p) => p.id === reward.customer_id);
  if (!customer || customer.account_status === 'suspended') {
    return { eligible: false, reason: 'Customer account is inactive or suspended.' };
  }

  const business = db.businesses.find((b) => b.id === reward.business_id);
  if (!business || business.status !== 'active') {
    return { eligible: false, reason: 'This business is currently inactive or suspended.' };
  }

  const wallet = readLocalCustomerWallet().find(
    (w) => w.id === reward.wallet_card_id && w.customer_id === reward.customer_id
  );
  if (!wallet || wallet.enrollment_status === 'archived') {
    return { eligible: false, reason: 'Loyalty enrollment is archived or unavailable.' };
  }

  const progress = computeWalletProgressFromLedger(
    wallet.id,
    reward.required_stamps,
    stampStore
  );
  if (!progress.is_completed) {
    return {
      eligible: false,
      reason: `Collect ${reward.required_stamps - progress.collected_stamps} more stamp(s) to unlock this reward.`,
    };
  }

  if (reward.status === 'REDEEMED') {
    return { eligible: false, reason: 'This reward has already been redeemed.' };
  }
  if (reward.status === 'CANCELLED') {
    return {
      eligible: false,
      reason: reward.cancellation_reason
        ? `This reward was cancelled: ${reward.cancellation_reason}`
        : 'This reward has been cancelled.',
    };
  }
  if (reward.status === 'EXPIRED' || isRewardExpired(reward)) {
    return { eligible: false, reason: 'This reward has expired and can no longer be redeemed.' };
  }
  if (reward.status === 'LOCKED') {
    return { eligible: false, reason: 'Reward is still locked until all required stamps are collected.' };
  }

  if (branchId) {
    const branch = db.branches.find(
      (b) => b.id === branchId && b.business_id === reward.business_id && b.is_active
    );
    if (!branch) {
      return { eligible: false, reason: 'Selected branch is inactive or does not belong to this business.' };
    }
    const allowedBranches = reward.reward_snapshot.eligible_branch_ids;
    if (allowedBranches.length > 0 && !allowedBranches.includes(branch.id)) {
      return { eligible: false, reason: 'This reward cannot be redeemed at the selected branch.' };
    }
  }

  return { eligible: true, reason: null };
}

export function listCustomerRewardsSync(customerId: string): LoyaltyRewardView[] {
  const wallet = readLocalCustomerWallet().filter((w) => w.customer_id === customerId);
  if (wallet.length === 0) return [];

  const rewardStore = readLocalRewardStore();
  let modified = false;
  for (const w of wallet) {
    const beforeLen = rewardStore.rewards.length;
    const beforeStatus = rewardStore.rewards.find((r) => r.wallet_card_id === w.id)?.status;
    ensureAndSyncRewardRecordLocal({ walletCardId: w.id, store: rewardStore });
    const afterStatus = rewardStore.rewards.find((r) => r.wallet_card_id === w.id)?.status;
    if (rewardStore.rewards.length !== beforeLen || beforeStatus !== afterStatus) {
      modified = true;
    }
  }
  if (modified) {
    writeLocalRewardStore(rewardStore);
  }

  const db = readLocalDb();
  const loyalty = readLoyaltyLocalStore();
  const stampStore = readLocalStampStore();

  return rewardStore.rewards
    .filter((r) => r.customer_id === customerId)
    .sort((a, b) => {
      const rank: Record<RewardStatus, number> = {
        AVAILABLE: 0,
        CLAIM_IN_PROGRESS: 1,
        LOCKED: 2,
        REDEEMED: 3,
        EXPIRED: 4,
        CANCELLED: 5,
      };
      const diff = rank[a.status] - rank[b.status];
      if (diff !== 0) return diff;
      return b.updated_at.localeCompare(a.updated_at);
    })
    .map((r) => {
      const biz = db.businesses.find((b) => b.id === r.business_id);
      const campaign = loyalty.campaigns.find((c) => c.id === r.campaign_id);
      const progress = computeWalletProgressFromLedger(
        r.wallet_card_id,
        r.required_stamps,
        stampStore
      );
      const eligibility = evaluateRewardEligibilityLocal({ reward: r });

      const eligibleBranches = db.branches
        .filter(
          (b) =>
            b.business_id === r.business_id &&
            b.is_active &&
            (r.reward_snapshot.eligible_branch_ids.length === 0 ||
              r.reward_snapshot.eligible_branch_ids.includes(b.id))
        )
        .map((b) => ({
          id: b.id,
          branch_name: b.branch_name,
          municipality: b.municipality,
          address: b.address,
        }));

      const redeemedBranch = r.redeemed_branch_id
        ? db.branches.find((b) => b.id === r.redeemed_branch_id)?.branch_name || null
        : null;

      // Check if customer already has a newer active cycle for this campaign
      const siblingCards = wallet.filter((w) => w.campaign_id === r.campaign_id);
      const activeNewer = siblingCards.find(
        (w) =>
          w.id !== r.wallet_card_id &&
          (w.cycle_number ?? 1) > r.cycle_number &&
          w.enrollment_status === 'enrolled'
      );

      const campaignPublished =
        campaign &&
        campaign.status === 'published' &&
        resolveEffectiveStatus(campaign) === 'published';

      const canStartNextCycle =
        r.status === 'REDEEMED' &&
        r.reward_snapshot.allow_repeat_cycles !== false &&
        Boolean(campaignPublished) &&
        Boolean(biz && biz.status === 'active') &&
        !activeNewer;

      const latestRedemption = rewardStore.redemptions.find(
        (tx) => tx.reward_id === r.id && tx.transaction_type === 'REWARD_REDEEMED'
      );

      return {
        ...r,
        business_name: biz?.business_name || 'Participating Business',
        business_logo_url: biz?.logo_url || null,
        business_municipality: biz?.municipality || 'Marinduque',
        campaign_name: r.reward_snapshot.campaign_name,
        collected_stamps: progress.collected_stamps,
        progress_percentage: progress.progress_percentage,
        eligible_branches: eligibleBranches,
        redeemed_branch_name: redeemedBranch,
        can_start_next_cycle: canStartNextCycle,
        active_cycle_wallet_card_id: activeNewer?.id ?? null,
        is_eligible_for_claim: eligibility.eligible,
        ineligibility_reason: eligibility.reason,
        latest_redemption_ref: latestRedemption?.transaction_reference ?? null,
      };
    });
}

export async function fetchCustomerRewards(customerId: string): Promise<LoyaltyRewardView[]> {
  if (getRewardDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_my_rewards');
    if (error) throw new Error(mapAuthError(error));
    return (data || []) as LoyaltyRewardView[];
  }
  return listCustomerRewardsSync(customerId);
}

export function getCustomerRewardByIdSync(
  customerId: string,
  rewardId: string
): LoyaltyRewardView | null {
  return listCustomerRewardsSync(customerId).find((r) => r.id === rewardId) || null;
}

/**
 * Starts a brand-new loyalty card cycle AFTER a completed reward has been redeemed.
 * Preserves the completed cycle, stamps, reward, and redemption ledger permanently.
 */
export async function startNextLoyaltyCycle(params: {
  customerId: string;
  roles: AppRole[];
  rewardId: string;
}): Promise<{ wallet_card: CustomerWalletCard; cycle_number: number }> {
  assertCustomerPermission(params.roles, 'customer.wallet.enroll');

  if (getRewardDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('start_next_loyalty_cycle', {
      p_reward_id: params.rewardId,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as { wallet_card: CustomerWalletCard; cycle_number: number };
  }

  const rewardStore = readLocalRewardStore();
  const reward = rewardStore.rewards.find(
    (r) => r.id === params.rewardId && r.customer_id === params.customerId
  );
  if (!reward) {
    throw new Error('Reward record not found in your account.');
  }
  if (reward.status !== 'REDEEMED') {
    throw new Error('Complete and redeem your current reward before starting a new cycle.');
  }
  if (reward.reward_snapshot.allow_repeat_cycles === false) {
    throw new Error('This campaign does not allow repeat loyalty cycles.');
  }

  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === reward.business_id);
  if (!biz || biz.status !== 'active') {
    throw new Error('This business is currently inactive.');
  }

  const loyalty = readLoyaltyLocalStore();
  const campaign = loyalty.campaigns.find(
    (c) => c.id === reward.campaign_id && c.business_id === reward.business_id
  );
  if (!campaign || campaign.status !== 'published' || resolveEffectiveStatus(campaign) !== 'published') {
    throw new Error('This loyalty campaign is no longer active for new cycles.');
  }

  const wallet = readLocalCustomerWallet();
  const existingCycles = wallet.filter(
    (w) => w.customer_id === params.customerId && w.campaign_id === reward.campaign_id
  );

  // Prevent duplicate active incomplete cycles
  const activeIncomplete = existingCycles.find((w) => {
    const rRec = rewardStore.rewards.find((r) => r.wallet_card_id === w.id);
    return !rRec || (rRec.status !== 'REDEEMED' && rRec.status !== 'EXPIRED' && rRec.status !== 'CANCELLED');
  });
  if (activeIncomplete) {
    throw new Error('You already have an active cycle for this loyalty card.');
  }

  const maxCycle = existingCycles.reduce((m, w) => Math.max(m, w.cycle_number ?? 1), 1);
  const nextCycle = maxCycle + 1;

  const latestVersion = loyalty.campaign_versions
    .filter((v) => v.campaign_id === campaign.id && v.business_id === biz.id)
    .sort((a, b) => b.version_number - a.version_number)[0];

  const now = new Date().toISOString();
  const newCard: CustomerWalletCard = {
    id: genCustomerEntityId(),
    customer_id: params.customerId,
    campaign_id: campaign.id,
    business_id: biz.id,
    campaign_version_id: latestVersion?.id ?? null,
    campaign_version_number: latestVersion?.version_number ?? null,
    enrollment_status: 'enrolled',
    cycle_number: nextCycle,
    previous_wallet_card_id: reward.wallet_card_id,
    enrolled_at: now,
    created_at: now,
    updated_at: now,
  };

  wallet.unshift(newCard);
  writeLocalCustomerWallet(wallet);

  // Seed locked reward row for the new cycle
  ensureAndSyncRewardRecordLocal({ walletCardId: newCard.id });

  await createCustomerNotification({
    customerId: params.customerId,
    type: 'card_added',
    title: `Cycle ${nextCycle} started at ${biz.business_name}`,
    message: `Your new "${campaign.name}" card starts fresh at 0/${latestVersion?.configuration_snapshot?.required_stamps ?? campaign.required_stamps} stamps. Previous cycle history is preserved.`,
    relatedEntityId: newCard.id,
  });

  return { wallet_card: newCard, cycle_number: nextCycle };
}
