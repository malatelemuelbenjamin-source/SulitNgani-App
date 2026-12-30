import {
  ALLOWED_LOGO_MIME_TYPES,
  MAX_LOGO_FILE_SIZE_BYTES,
  STORAGE_BUCKETS,
} from '@/src/config/constants';
import { isSupabaseConfigured, mapAuthError, supabase } from '@/src/lib/supabase/client';
import type {
  CampaignBranchAssignment,
  CampaignEvent,
  CampaignVersion,
  LoyaltyCampaign,
} from '@/src/types/loyalty';

export const LOYALTY_STORAGE_KEY = 'sulitngani_loyalty_campaigns_v1';
const DB_EVENT = 'sulitngani-local-db-updated';

export interface LoyaltyLocalStore {
  campaigns: LoyaltyCampaign[];
  campaign_branches: CampaignBranchAssignment[];
  campaign_versions: CampaignVersion[];
  campaign_events: CampaignEvent[];
}

export type LoyaltyDataMode = 'local' | 'supabase';

export function getLoyaltyDataMode(): LoyaltyDataMode {
  return isSupabaseConfigured ? 'supabase' : 'local';
}

function emptyLoyaltyStore(): LoyaltyLocalStore {
  return {
    campaigns: [],
    campaign_branches: [],
    campaign_versions: [],
    campaign_events: [],
  };
}

export function readLoyaltyLocalStore(): LoyaltyLocalStore {
  try {
    const raw = localStorage.getItem(LOYALTY_STORAGE_KEY);
    if (!raw) return emptyLoyaltyStore();
    const parsed = JSON.parse(raw) as Partial<LoyaltyLocalStore>;
    return {
      campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
      campaign_branches: Array.isArray(parsed.campaign_branches) ? parsed.campaign_branches : [],
      campaign_versions: Array.isArray(parsed.campaign_versions) ? parsed.campaign_versions : [],
      campaign_events: Array.isArray(parsed.campaign_events) ? parsed.campaign_events : [],
    };
  } catch {
    return emptyLoyaltyStore();
  }
}

export function writeLoyaltyLocalStore(store: LoyaltyLocalStore): void {
  try {
    localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(store));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(DB_EVENT));
    }
  } catch {
    throw new Error(
      'Browser storage is full. Please remove large images or export and clear old local data.'
    );
  }
}

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

/**
 * Hosted Supabase repository helpers.
 * Strictly NEVER falls back to localStorage on network or database errors.
 */
export async function supabaseFetchBusinessCampaigns(businessId: string): Promise<{
  campaigns: LoyaltyCampaign[];
  branches: CampaignBranchAssignment[];
  versions: CampaignVersion[];
  events: CampaignEvent[];
}> {
  const client = requireSupabase();

  const [campRes, branchRes, verRes, evtRes] = await Promise.all([
    client
      .from('loyalty_campaigns')
      .select('*')
      .eq('business_id', businessId)
      .order('updated_at', { ascending: false }),
    client
      .from('loyalty_campaign_branches')
      .select('*')
      .eq('business_id', businessId),
    client
      .from('loyalty_campaign_versions')
      .select('*')
      .eq('business_id', businessId)
      .order('version_number', { ascending: false }),
    client
      .from('loyalty_campaign_events')
      .select('*')
      .eq('business_id', businessId)
      .order('created_at', { ascending: false }),
  ]);

  if (campRes.error) throw new Error(mapAuthError(campRes.error));
  if (branchRes.error) throw new Error(mapAuthError(branchRes.error));
  if (verRes.error) throw new Error(mapAuthError(verRes.error));
  if (evtRes.error) throw new Error(mapAuthError(evtRes.error));

  return {
    campaigns: (campRes.data || []) as LoyaltyCampaign[],
    branches: (branchRes.data || []) as CampaignBranchAssignment[],
    versions: (verRes.data || []) as CampaignVersion[],
    events: (evtRes.data || []) as CampaignEvent[],
  };
}

export async function supabaseUpsertDraft(
  campaign: LoyaltyCampaign,
  branchIds: string[]
): Promise<void> {
  const client = requireSupabase();
  const { error: campErr } = await client.from('loyalty_campaigns').upsert(campaign);
  if (campErr) throw new Error(mapAuthError(campErr));

  const { error: delErr } = await client
    .from('loyalty_campaign_branches')
    .delete()
    .eq('campaign_id', campaign.id)
    .eq('business_id', campaign.business_id);
  if (delErr) throw new Error(mapAuthError(delErr));

  if (branchIds.length > 0) {
    const rows = branchIds.map((branchId) => ({
      campaign_id: campaign.id,
      business_id: campaign.business_id,
      branch_id: branchId,
    }));
    const { error: insErr } = await client.from('loyalty_campaign_branches').insert(rows);
    if (insErr) throw new Error(mapAuthError(insErr));
  }
}

export async function supabasePublishCampaignRpc(campaignId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('publish_loyalty_campaign', {
    p_campaign_id: campaignId,
  });
  if (error) throw new Error(mapAuthError(error));
}

export async function supabaseUpdateCampaignStatus(
  campaignId: string,
  businessId: string,
  patch: Partial<Pick<LoyaltyCampaign, 'status' | 'paused_at' | 'archived_at' | 'updated_by' | 'updated_at'>>
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('loyalty_campaigns')
    .update(patch)
    .eq('id', campaignId)
    .eq('business_id', businessId);
  if (error) throw new Error(mapAuthError(error));
}

export async function supabaseRecordCampaignEvent(event: CampaignEvent): Promise<void> {
  const client = requireSupabase();
  const { actor_name: _unused, ...dbRow } = event;
  void _unused;
  const { error } = await client.from('loyalty_campaign_events').insert(dbRow);
  if (error) throw new Error(mapAuthError(error));
}

/**
 * Validates and uploads a campaign logo via the existing storage architecture.
 * Uses Supabase Storage bucket in hosted mode; rejects oversized/non-image files
 * and keeps local preview assets small so localStorage is never bloated.
 */
export async function uploadCampaignLogoAsset(
  businessId: string,
  file: File
): Promise<string> {
  if (!ALLOWED_LOGO_MIME_TYPES.includes(file.type as (typeof ALLOWED_LOGO_MIME_TYPES)[number])) {
    throw new Error('Only PNG, JPG, or WebP images are accepted.');
  }
  if (file.size > MAX_LOGO_FILE_SIZE_BYTES) {
    throw new Error('Campaign logo must be 2 MB or smaller.');
  }

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const ext =
      file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const filePath = `${businessId}/campaign-logo-${Date.now()}.${ext}`;
    const { error: uploadError } = await client.storage
      .from(STORAGE_BUCKETS.businessLogos)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType: file.type,
      });
    if (uploadError) throw new Error(mapAuthError(uploadError));
    const { data } = client.storage
      .from(STORAGE_BUCKETS.businessLogos)
      .getPublicUrl(filePath);
    if (!data?.publicUrl) throw new Error('Could not retrieve uploaded logo URL.');
    return data.publicUrl;
  }

  // Local mode: limit embedded preview size sharply to avoid bloating localStorage
  if (file.size > 350 * 1024) {
    throw new Error(
      'In local development mode, please upload a compact logo under 350 KB (2 MB supported once Supabase Storage is connected).'
    );
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}
