import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readAdminStore } from '@/src/services/adminStore';
import { readLocalDb } from '@/src/services/localDb';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { resolveEffectiveStatus } from '@/src/services/loyalty/loyaltyValidationService';
import { getCustomerDataMode } from '@/src/services/customer/customerStorage';
import type {
  PublicBranchSummary,
  PublicBusinessSummary,
  PublicCampaignSummary,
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

function isBusinessEligibleForPublicDiscovery(businessId: string, bizStatus: string): boolean {
  if (bizStatus !== 'active') return false;
  const admin = readAdminStore();
  const verReq = admin.verification_requests
    .filter((r) => r.business_id === businessId)
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))[0];
  if (verReq && (verReq.status === 'rejected' || verReq.status === 'correction_requested')) {
    return false;
  }
  return true;
}

/**
 * Returns ONLY public-safe verified active businesses (never private email,
 * owner_id, internal notes, staff records, subscriptions, or analytics).
 */
export function listPublicEligibleBusinessesSync(): PublicBusinessSummary[] {
  const db = readLocalDb();
  const loyalty = readLoyaltyLocalStore();
  const nowMs = Date.now();

  return db.businesses
    .filter((biz) => {
      if (!isBusinessEligibleForPublicDiscovery(biz.id, biz.status)) return false;
      // Show active eligible businesses that have at least one published non-expired campaign
      return loyalty.campaigns.some((c) => {
        if (c.business_id !== biz.id) return false;
        return resolveEffectiveStatus(c, nowMs) === 'published';
      });
    })
    .map((biz) => {
      const branches: PublicBranchSummary[] = db.branches
        .filter((b) => b.business_id === biz.id && b.is_active)
        .map((b) => ({
          id: b.id,
          business_id: b.business_id,
          branch_name: b.branch_name,
          municipality: b.municipality,
          province: biz.province,
          address: b.address,
          phone: b.phone,
          is_active: b.is_active,
        }));

      return {
        id: biz.id,
        business_name: biz.business_name,
        business_slug: biz.business_slug,
        category: biz.category,
        municipality: biz.municipality,
        province: biz.province,
        country: biz.country,
        logo_url: biz.logo_url,
        description: biz.description,
        branches,
      };
    })
    .sort((a, b) => a.business_name.localeCompare(b.business_name));
}

export function listPublicCampaignsSync(options?: {
  businessId?: string;
  includeIneligibleById?: string;
}): PublicCampaignSummary[] {
  const db = readLocalDb();
  const loyalty = readLoyaltyLocalStore();
  const nowMs = Date.now();

  const results: PublicCampaignSummary[] = [];

  for (const camp of loyalty.campaigns) {
    if (options?.businessId && camp.business_id !== options.businessId) continue;

    const eff = resolveEffectiveStatus(camp, nowMs);
    const isTarget = options?.includeIneligibleById === camp.id;
    // Never expose draft campaigns to customers under any circumstance.
    if (eff === 'draft') continue;
    // For directory discovery only return published non-expired campaigns.
    if (!isTarget && eff !== 'published') continue;

    const biz = db.businesses.find((b) => b.id === camp.business_id);
    if (!biz) continue;

    const bizEligible = isBusinessEligibleForPublicDiscovery(biz.id, biz.status);
    if (!isTarget && !bizEligible) continue;

    const assignedBranchIds = loyalty.campaign_branches
      .filter((cb) => cb.campaign_id === camp.id && cb.business_id === biz.id)
      .map((cb) => cb.branch_id);

    const eligibleBranches: PublicBranchSummary[] = db.branches
      .filter(
        (b) =>
          b.business_id === biz.id &&
          b.is_active &&
          assignedBranchIds.includes(b.id)
      )
      .map((b) => ({
        id: b.id,
        business_id: b.business_id,
        branch_name: b.branch_name,
        municipality: b.municipality,
        province: biz.province,
        address: b.address,
        phone: b.phone,
        is_active: b.is_active,
      }));

    const latestVersion = loyalty.campaign_versions
      .filter((v) => v.campaign_id === camp.id && v.business_id === biz.id)
      .sort((a, b) => b.version_number - a.version_number)[0];

    let ineligibilityReason: string | null = null;
    if (!bizEligible) {
      ineligibilityReason = 'This business is currently not eligible for new enrollments.';
    } else if (eff === 'paused') {
      ineligibilityReason = 'This campaign is temporarily paused by the business.';
    } else if (eff === 'expired') {
      ineligibilityReason = 'This campaign has expired and no longer accepts enrollments.';
    } else if (eff === 'archived') {
      ineligibilityReason = 'This campaign has been archived and is unavailable.';
    } else if (eligibleBranches.length === 0) {
      ineligibilityReason = 'No active participating branches are currently assigned.';
    }

    results.push({
      id: camp.id,
      business_id: biz.id,
      business_name: biz.business_name,
      business_logo_url: biz.logo_url,
      business_category: biz.category,
      business_municipality: biz.municipality,
      business_province: biz.province,
      name: camp.name,
      description: camp.description,
      program_type: camp.program_type,
      status: camp.status,
      effective_status: eff,
      design_config: camp.design_config,
      stamp_config: camp.stamp_config,
      reward_config: camp.reward_config,
      required_stamps: camp.required_stamps,
      no_expiration: camp.no_expiration,
      starts_at: camp.starts_at,
      ends_at: camp.ends_at,
      published_at: camp.published_at,
      updated_at: camp.updated_at,
      latest_version_id: latestVersion?.id ?? null,
      latest_version_number: latestVersion?.version_number ?? null,
      eligible_branches: eligibleBranches,
      is_eligible_for_enrollment: ineligibilityReason === null,
      ineligibility_reason: ineligibilityReason,
    });
  }

  return results.sort((a, b) =>
    (b.published_at || b.updated_at).localeCompare(a.published_at || a.updated_at)
  );
}

export async function fetchPublicEligibleBusinesses(): Promise<PublicBusinessSummary[]> {
  if (getCustomerDataMode() === 'supabase') {
    const client = requireSupabase();
    const [bizRes, branchRes] = await Promise.all([
      client.from('public_eligible_businesses').select('*').order('business_name'),
      client.from('public_business_branches').select('*'),
    ]);
    if (bizRes.error) throw new Error(mapAuthError(bizRes.error));
    if (branchRes.error) throw new Error(mapAuthError(branchRes.error));

    const branches = (branchRes.data || []) as PublicBranchSummary[];
    return (bizRes.data || []).map((b) => ({
      id: String(b.id),
      business_name: String(b.business_name),
      business_slug: String(b.business_slug),
      category: String(b.category),
      municipality: String(b.municipality),
      province: String(b.province),
      country: String(b.country),
      logo_url: (b.logo_url as string | null) ?? null,
      description: (b.description as string | null) ?? null,
      branches: branches.filter((br) => br.business_id === String(b.id)),
    }));
  }
  return listPublicEligibleBusinessesSync();
}

export async function fetchPublicCampaigns(options?: {
  businessId?: string;
  includeIneligibleById?: string;
}): Promise<PublicCampaignSummary[]> {
  if (getCustomerDataMode() === 'supabase') {
    const client = requireSupabase();
    let query = client.from('public_published_loyalty_campaigns').select('*');
    if (options?.businessId) {
      query = query.eq('business_id', options.businessId);
    }
    const [campRes, branchRes] = await Promise.all([
      query,
      client.from('public_business_branches').select('*'),
    ]);
    if (campRes.error) throw new Error(mapAuthError(campRes.error));
    if (branchRes.error) throw new Error(mapAuthError(branchRes.error));

    const allBranches = (branchRes.data || []) as PublicBranchSummary[];
    const nowMs = Date.now();
    return (campRes.data || []).map((row) => {
      const eff = resolveEffectiveStatus(
        {
          status: row.status,
          ends_at: row.ends_at,
          no_expiration: row.no_expiration,
        },
        nowMs
      );
      const branchIds: string[] = Array.isArray(row.branch_ids) ? row.branch_ids : [];
      const eligibleBranches = allBranches.filter(
        (b) => b.business_id === String(row.business_id) && branchIds.includes(b.id)
      );
      const eligible = eff === 'published' && eligibleBranches.length > 0;
      return {
        id: String(row.id),
        business_id: String(row.business_id),
        business_name: String(row.business_name),
        business_logo_url: (row.business_logo_url as string | null) ?? null,
        business_category: String(row.business_category),
        business_municipality: String(row.business_municipality),
        business_province: String(row.business_province),
        name: String(row.name),
        description: String(row.description || ''),
        program_type: 'digital_stamp_card',
        status: row.status,
        effective_status: eff,
        design_config: row.design_config as LoyaltyCardDesign,
        stamp_config: row.stamp_config as StampConfiguration,
        reward_config: row.reward_config as RewardConfiguration,
        required_stamps: Number(row.required_stamps),
        no_expiration: Boolean(row.no_expiration),
        starts_at: (row.starts_at as string | null) ?? null,
        ends_at: (row.ends_at as string | null) ?? null,
        published_at: (row.published_at as string | null) ?? null,
        updated_at: String(row.updated_at),
        latest_version_id: (row.latest_version_id as string | null) ?? null,
        latest_version_number:
          row.latest_version_number != null ? Number(row.latest_version_number) : null,
        eligible_branches: eligibleBranches,
        is_eligible_for_enrollment: eligible,
        ineligibility_reason: eligible
          ? null
          : eff === 'expired'
            ? 'This campaign has expired.'
            : 'This campaign is not accepting enrollments.',
      };
    });
  }
  return listPublicCampaignsSync(options);
}

export function getPublicBusinessByIdSync(businessId: string): PublicBusinessSummary | null {
  return listPublicEligibleBusinessesSync().find((b) => b.id === businessId) || null;
}

export function getPublicCampaignByIdSync(campaignId: string): PublicCampaignSummary | null {
  return (
    listPublicCampaignsSync({ includeIneligibleById: campaignId }).find(
      (c) => c.id === campaignId
    ) || null
  );
}
