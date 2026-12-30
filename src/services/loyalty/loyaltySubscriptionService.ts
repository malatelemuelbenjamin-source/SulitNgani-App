import { CARD_THEME_PRESETS } from '@/src/config/loyaltyThemes';
import { getActivePlanAndLimits } from '@/src/services/businessStore';
import type { LoyaltyCampaignWithBranches } from '@/src/types/loyalty';

export interface LoyaltySubscriptionSummary {
  planName: string;
  planCode: string;
  subscriptionStatus: string;
  maxCampaigns: number;
  maxBranches: number;
  activeCampaignsCount: number;
  totalCampaignsCount: number;
  remainingActiveSlots: number;
  isEligibleToPublish: boolean;
  allowsPremiumThemes: boolean;
  allowsCustomBranding: boolean;
}

/**
 * Reads live subscription plan limits directly from Phase 2 adminStore
 * (no invented prices or hardcoded quotas).
 */
export function getLoyaltySubscriptionSummary(
  businessId: string,
  campaigns: LoyaltyCampaignWithBranches[]
): LoyaltySubscriptionSummary {
  const planInfo = getActivePlanAndLimits(businessId);
  const code = planInfo.plan.code.toUpperCase();
  const status = planInfo.status.toLowerCase();

  // Count non-archived, non-expired published/paused campaigns toward active campaign quota.
  const activeCampaignsCount = campaigns.filter(
    (c) => c.effective_status === 'published' || c.effective_status === 'paused'
  ).length;
  const totalCampaignsCount = campaigns.filter((c) => c.effective_status !== 'archived').length;

  const isEligibleToPublish = status === 'active' || status === 'trial';
  const allowsPremiumThemes = code !== 'STARTER';
  const allowsCustomBranding = code === 'PREMIUM' || code === 'BUSINESS';

  return {
    planName: planInfo.plan.name,
    planCode: code,
    subscriptionStatus: status,
    maxCampaigns: planInfo.plan.max_campaigns,
    maxBranches: planInfo.plan.max_branches,
    activeCampaignsCount,
    totalCampaignsCount,
    remainingActiveSlots: Math.max(0, planInfo.plan.max_campaigns - activeCampaignsCount),
    isEligibleToPublish,
    allowsPremiumThemes,
    allowsCustomBranding,
  };
}

export function isThemePremium(themeId: string): boolean {
  return Boolean(CARD_THEME_PRESETS.find((t) => t.id === themeId)?.isPremium);
}
