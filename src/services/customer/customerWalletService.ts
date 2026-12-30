import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readLocalDb } from '@/src/services/localDb';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { resolveEffectiveStatus } from '@/src/services/loyalty/loyaltyValidationService';
import {
  getCustomerDataMode,
  readLocalCustomerWallet,
} from '@/src/services/customer/customerStorage';
import { computeWalletProgressFromLedger } from '@/src/services/stamp/stampProgressService';
import { readLocalStampStore } from '@/src/services/stamp/stampStorage';
import type {
  CustomerWalletCard,
  CustomerWalletCardView,
  CustomerWalletStatus,
  PublicBranchSummary,
} from '@/src/types/customer';
import type {
  LoyaltyCardDesign,
  RewardConfiguration,
  StampConfiguration,
} from '@/src/types/loyalty';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

function deriveWalletStatus(params: {
  enrollmentStatus: string;
  campaignStatus: string;
  effectiveStatus: string;
  businessStatus: string;
}): { status: CustomerWalletStatus; reason: string | null } {
  if (params.enrollmentStatus === 'archived' || params.campaignStatus === 'archived') {
    return { status: 'archived', reason: 'This campaign has been archived by the business.' };
  }
  if (params.businessStatus !== 'active') {
    return { status: 'unavailable', reason: 'This business is currently inactive or suspended.' };
  }
  if (params.effectiveStatus === 'expired') {
    return { status: 'expired', reason: 'This campaign has passed its expiration date.' };
  }
  if (params.campaignStatus === 'paused') {
    return { status: 'unavailable', reason: 'This campaign is temporarily paused.' };
  }
  if (params.campaignStatus !== 'published') {
    return { status: 'unavailable', reason: 'This campaign is currently unavailable.' };
  }
  return { status: 'active', reason: null };
}

/**
 * Joins customer wallet cards against Phase 4 campaigns AND immutable version snapshots
 * so enrolled customers never silently lose their original reward rules.
 * Always reports 0 collected stamps in Phase 5 until Phase 6 stamp issuance is built.
 */
export function listCustomerWalletCardsSync(customerId: string): CustomerWalletCardView[] {
  const wallet = readLocalCustomerWallet()
    .filter((w) => w.customer_id === customerId)
    .sort((a, b) => b.enrolled_at.localeCompare(a.enrolled_at));

  if (wallet.length === 0) return [];

  const db = readLocalDb();
  const loyalty = readLoyaltyLocalStore();
  const stampStore = readLocalStampStore();
  const nowMs = Date.now();

  const views: CustomerWalletCardView[] = [];

  for (const wc of wallet) {
    const campaign = loyalty.campaigns.find((c) => c.id === wc.campaign_id);
    const business = db.businesses.find((b) => b.id === wc.business_id);

    // Prefer immutable snapshot recorded at enrollment to preserve historical reward rules
    const version = wc.campaign_version_id
      ? loyalty.campaign_versions.find(
          (v) => v.id === wc.campaign_version_id && v.campaign_id === wc.campaign_id
        )
      : undefined;

    if (!campaign && !version) continue;

    const snap = version?.configuration_snapshot;
    const designConfig: LoyaltyCardDesign = (snap?.design_config || campaign!.design_config) as LoyaltyCardDesign;
    const stampConfig: StampConfiguration = (snap?.stamp_config || campaign!.stamp_config) as StampConfiguration;
    const rewardConfig: RewardConfiguration = (snap?.reward_config || campaign!.reward_config) as RewardConfiguration;
    const requiredStamps = snap?.required_stamps ?? campaign!.required_stamps;
    const startsAt = snap?.starts_at ?? campaign?.starts_at ?? null;
    const endsAt = snap?.ends_at ?? campaign?.ends_at ?? null;
    const noExpiration = campaign ? campaign.no_expiration : endsAt === null;

    const eff = campaign
      ? resolveEffectiveStatus(campaign, nowMs)
      : endsAt && new Date(endsAt).getTime() < nowMs
        ? 'expired'
        : 'archived';

    const { status, reason } = deriveWalletStatus({
      enrollmentStatus: wc.enrollment_status,
      campaignStatus: campaign?.status || 'archived',
      effectiveStatus: eff,
      businessStatus: business?.status || 'suspended',
    });

    const branchIds = snap?.branch_ids
      ? snap.branch_ids
      : loyalty.campaign_branches
          .filter((cb) => cb.campaign_id === wc.campaign_id && cb.business_id === wc.business_id)
          .map((cb) => cb.branch_id);

    const eligibleBranches: PublicBranchSummary[] = db.branches
      .filter((b) => b.business_id === wc.business_id && branchIds.includes(b.id) && b.is_active)
      .map((b) => ({
        id: b.id,
        business_id: b.business_id,
        branch_name: b.branch_name,
        municipality: b.municipality,
        province: business?.province || 'Marinduque',
        address: b.address,
        phone: b.phone,
        is_active: b.is_active,
      }));

    // Verified strictly from immutable stamp ledger entries
    const progress = computeWalletProgressFromLedger(wc.id, requiredStamps, stampStore);

    views.push({
      wallet_card: wc,
      status,
      status_reason: reason,
      collected_stamps: progress.collected_stamps,
      required_stamps: requiredStamps,
      progress_percentage: progress.progress_percentage,
      business_name: business?.business_name || 'Participating Business',
      business_logo_url: business?.logo_url || null,
      business_municipality: business?.municipality || 'Marinduque',
      business_category: business?.category || 'Local Business',
      campaign_name: snap?.name || campaign?.name || 'Loyalty Card',
      campaign_description: snap?.description || campaign?.description || '',
      design_config: designConfig,
      stamp_config: stampConfig,
      reward_config: rewardConfig,
      no_expiration: noExpiration,
      starts_at: startsAt,
      ends_at: endsAt,
      eligible_branches: eligibleBranches,
      is_version_snapshot: Boolean(version),
      version_number: version?.version_number ?? wc.campaign_version_number ?? null,
      is_completed: progress.is_completed,
    });
  }

  return views;
}

export async function fetchCustomerWalletCards(
  customerId: string
): Promise<CustomerWalletCardView[]> {
  if (getCustomerDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_my_wallet_cards');
    if (error) throw new Error(mapAuthError(error));
    const rows = (data || []) as Array<Record<string, unknown>>;
    return rows.map((r) => {
      const requiredStamps = Math.max(1, Number(r.required_stamps || 10));
      const rawCollected = Number(r.collected_stamps || 0);
      const collectedStamps = Math.max(0, Math.min(requiredStamps, rawCollected));
      const progressPercentage = Math.round((collectedStamps / requiredStamps) * 100);
      const isCompleted = Boolean(r.is_completed ?? collectedStamps >= requiredStamps);
      const eff = resolveEffectiveStatus({
        status: String(r.campaign_status || 'archived') as 'published' | 'paused' | 'archived' | 'expired' | 'draft',
        ends_at: (r.ends_at as string | null) ?? null,
        no_expiration: Boolean(r.no_expiration),
      });
      const { status, reason } = deriveWalletStatus({
        enrollmentStatus: String(r.enrollment_status || 'enrolled'),
        campaignStatus: String(r.campaign_status || 'archived'),
        effectiveStatus: eff,
        businessStatus: String(r.business_status || 'active'),
      });
      return {
        wallet_card: r.wallet_card as CustomerWalletCard,
        status,
        status_reason: reason,
        collected_stamps: collectedStamps,
        required_stamps: requiredStamps,
        progress_percentage: progressPercentage,
        business_name: String(r.business_name || 'Participating Business'),
        business_logo_url: (r.business_logo_url as string | null) ?? null,
        business_municipality: String(r.business_municipality || ''),
        business_category: String(r.business_category || ''),
        campaign_name: String(r.campaign_name || ''),
        campaign_description: String(r.campaign_description || ''),
        design_config: r.design_config as LoyaltyCardDesign,
        stamp_config: r.stamp_config as StampConfiguration,
        reward_config: r.reward_config as RewardConfiguration,
        no_expiration: Boolean(r.no_expiration),
        starts_at: (r.starts_at as string | null) ?? null,
        ends_at: (r.ends_at as string | null) ?? null,
        eligible_branches: (r.eligible_branches as PublicBranchSummary[]) || [],
        is_version_snapshot: Boolean(r.version_number),
        version_number: r.version_number != null ? Number(r.version_number) : null,
        is_completed: isCompleted,
      };
    });
  }
  return listCustomerWalletCardsSync(customerId);
}

export function getCustomerWalletCardByIdSync(
  customerId: string,
  walletCardId: string
): CustomerWalletCardView | null {
  return (
    listCustomerWalletCardsSync(customerId).find((v) => v.wallet_card.id === walletCardId) ||
    null
  );
}

export function isCustomerEnrolledInCampaignSync(
  customerId: string,
  campaignId: string
): CustomerWalletCard | null {
  return (
    readLocalCustomerWallet().find(
      (w) => w.customer_id === customerId && w.campaign_id === campaignId
    ) || null
  );
}
