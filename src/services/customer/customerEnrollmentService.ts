import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readAdminStore } from '@/src/services/adminStore';
import { readLocalDb } from '@/src/services/localDb';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { resolveEffectiveStatus } from '@/src/services/loyalty/loyaltyValidationService';
import {
  genCustomerEntityId,
  getCustomerDataMode,
  readLocalCustomerWallet,
  writeLocalCustomerWallet,
} from '@/src/services/customer/customerStorage';
import { assertCustomerPermission } from '@/src/services/customer/customerPermissionService';
import { createCustomerNotification } from '@/src/services/customer/customerNotificationService';
import type { AppRole } from '@/src/types/database';
import type {
  CustomerEnrollmentResult,
  CustomerWalletCard,
} from '@/src/types/customer';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

/**
 * Atomic customer loyalty card enrollment.
 * Never trusts a client-supplied customer_id in Supabase mode; uses auth.uid().
 * Never issues stamps or rewards during enrollment.
 */
export async function enrollCustomerInCampaign(params: {
  customerId: string;
  roles: AppRole[];
  campaignId: string;
}): Promise<CustomerEnrollmentResult> {
  assertCustomerPermission(params.roles, 'customer.wallet.enroll');

  if (getCustomerDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('enroll_customer_in_loyalty_campaign', {
      p_campaign_id: params.campaignId,
    });
    if (error) throw new Error(mapAuthError(error));
    const res = data as { wallet_card: CustomerWalletCard; already_enrolled?: boolean };
    if (!res?.wallet_card) {
      throw new Error('Enrollment completed, but wallet card could not be loaded.');
    }
    return {
      wallet_card: res.wallet_card,
      already_enrolled: Boolean(res.already_enrolled),
    };
  }

  // Local development mode transactional validation
  const db = readLocalDb();
  const loyalty = readLoyaltyLocalStore();
  const admin = readAdminStore();
  const wallet = readLocalCustomerWallet();

  // Check authenticated customer exists in local DB
  const profile = db.profiles.find((p) => p.id === params.customerId);
  if (!profile) {
    throw new Error('Customer account not found. Please sign in again.');
  }
  if (profile.account_status === 'suspended') {
    throw new Error('Your account is currently suspended and cannot enroll in campaigns.');
  }

  const campaign = loyalty.campaigns.find((c) => c.id === params.campaignId);
  if (!campaign) {
    throw new Error('This loyalty campaign does not exist.');
  }

  const effStatus = resolveEffectiveStatus(campaign);
  if (campaign.status !== 'published' || effStatus !== 'published') {
    if (campaign.status === 'draft') {
      throw new Error('Draft loyalty campaigns are not open for customer enrollment.');
    }
    if (campaign.status === 'paused') {
      throw new Error('This loyalty campaign is currently paused.');
    }
    if (campaign.status === 'archived') {
      throw new Error('This loyalty campaign has been archived and is unavailable.');
    }
    if (effStatus === 'expired') {
      throw new Error('This loyalty campaign has expired.');
    }
    throw new Error('This loyalty campaign is not eligible for enrollment.');
  }

  const business = db.businesses.find((b) => b.id === campaign.business_id);
  if (!business || business.status !== 'active') {
    throw new Error('This business is not currently active or eligible.');
  }

  const verReq = admin.verification_requests
    .filter((r) => r.business_id === business.id)
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))[0];
  if (verReq && (verReq.status === 'rejected' || verReq.status === 'correction_requested')) {
    throw new Error('This business is currently pending verification review.');
  }

  const assignedBranchIds = loyalty.campaign_branches
    .filter((cb) => cb.campaign_id === campaign.id && cb.business_id === business.id)
    .map((cb) => cb.branch_id);

  const activeAssignedBranches = db.branches.filter(
    (b) =>
      b.business_id === business.id &&
      b.is_active &&
      assignedBranchIds.includes(b.id)
  );
  if (activeAssignedBranches.length === 0) {
    throw new Error('No active participating branches are assigned to this campaign.');
  }

  // Duplicate enrollment check (matches DB unique (customer_id, campaign_id))
  const existing = wallet.find(
    (w) => w.customer_id === params.customerId && w.campaign_id === campaign.id
  );
  if (existing) {
    throw new Error('You already have this loyalty card in your wallet.');
  }

  // Reference immutable latest published version snapshot
  const latestVersion = loyalty.campaign_versions
    .filter((v) => v.campaign_id === campaign.id && v.business_id === business.id)
    .sort((a, b) => b.version_number - a.version_number)[0];

  const now = new Date().toISOString();
  const walletCard: CustomerWalletCard = {
    id: genCustomerEntityId(),
    customer_id: params.customerId,
    campaign_id: campaign.id,
    business_id: business.id,
    campaign_version_id: latestVersion?.id ?? null,
    campaign_version_number: latestVersion?.version_number ?? null,
    enrollment_status: 'enrolled',
    enrolled_at: now,
    created_at: now,
    updated_at: now,
  };

  wallet.unshift(walletCard);
  writeLocalCustomerWallet(wallet);

  await createCustomerNotification({
    customerId: params.customerId,
    type: 'card_added',
    title: `Added ${business.business_name}`,
    message: `"${campaign.name}" is now in your loyalty wallet (0/${campaign.required_stamps} stamps).`,
    relatedEntityId: walletCard.id,
  });

  return {
    wallet_card: walletCard,
    already_enrolled: false,
  };
}
