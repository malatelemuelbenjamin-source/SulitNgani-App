import { useCallback, useEffect, useState } from 'react';
import { subscribeLocalDb } from '@/src/services/localDb';
import {
  getLoyaltyDataMode,
  type LoyaltyDataMode,
} from '@/src/services/loyalty/loyaltyCampaignRepository';
import {
  fetchLoyaltyCampaigns,
  listLoyaltyCampaignsSync,
} from '@/src/services/loyalty/loyaltyCampaignService';
import type {
  CampaignEvent,
  CampaignVersion,
  LoyaltyCampaignWithBranches,
} from '@/src/types/loyalty';

export function useLoyaltyCampaigns(businessId: string | null | undefined) {
  const dataMode: LoyaltyDataMode = getLoyaltyDataMode();
  const [campaigns, setCampaigns] = useState<LoyaltyCampaignWithBranches[]>(() =>
    businessId && dataMode === 'local' ? listLoyaltyCampaignsSync(businessId).campaigns : []
  );
  const [versions, setVersions] = useState<CampaignVersion[]>(() =>
    businessId && dataMode === 'local' ? listLoyaltyCampaignsSync(businessId).versions : []
  );
  const [events, setEvents] = useState<CampaignEvent[]>(() =>
    businessId && dataMode === 'local' ? listLoyaltyCampaignsSync(businessId).events : []
  );
  const [loading, setLoading] = useState<boolean>(dataMode === 'supabase' && Boolean(businessId));
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!businessId) {
      setCampaigns([]);
      setVersions([]);
      setEvents([]);
      setLoading(false);
      setError(null);
      return;
    }
    setError(null);
    if (dataMode === 'local') {
      const data = listLoyaltyCampaignsSync(businessId);
      setCampaigns(data.campaigns);
      setVersions(data.versions);
      setEvents(data.events);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchLoyaltyCampaigns(businessId);
      setCampaigns(data.campaigns);
      setVersions(data.versions);
      setEvents(data.events);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load loyalty campaigns from the server.'
      );
    } finally {
      setLoading(false);
    }
  }, [businessId, dataMode]);

  useEffect(() => {
    void reload();
    if (dataMode === 'local') {
      return subscribeLocalDb(() => {
        void reload();
      });
    }
    return undefined;
  }, [reload, dataMode]);

  return {
    campaigns,
    versions,
    events,
    loading,
    error,
    dataMode,
    reload,
  };
}
