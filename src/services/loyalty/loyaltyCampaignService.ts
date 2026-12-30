import { readLocalDb } from '@/src/services/localDb';
import { readAdminStore } from '@/src/services/adminStore';
import {
  getLoyaltyDataMode,
  readLoyaltyLocalStore,
  supabaseFetchBusinessCampaigns,
  supabasePublishCampaignRpc,
  supabaseRecordCampaignEvent,
  supabaseUpdateCampaignStatus,
  supabaseUpsertDraft,
  writeLoyaltyLocalStore,
} from '@/src/services/loyalty/loyaltyCampaignRepository';
import { assertLoyaltyPermission } from '@/src/services/loyalty/loyaltyPermissionService';
import {
  getLoyaltySubscriptionSummary,
  isThemePremium,
} from '@/src/services/loyalty/loyaltySubscriptionService';
import {
  hasMaterialRuleChanges,
  resolveEffectiveStatus,
  sanitizePlainText,
  validateFullCampaignForPublish,
  validateStep1Info,
  validateStep2Branding,
  validateStep3Stamps,
} from '@/src/services/loyalty/loyaltyValidationService';
import type {
  CampaignEvent,
  CampaignEventType,
  CampaignVersion,
  LoyaltyCampaign,
  LoyaltyCampaignInput,
  LoyaltyCampaignStatus,
  LoyaltyCampaignWithBranches,
} from '@/src/types/loyalty';

const DB_STORAGE_KEY = 'sulitngani_local_db_v1';
const DB_EVENT = 'sulitngani-local-db-updated';

function genId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function appendLocalAuditAndNotification(params: {
  businessId: string;
  actorId: string;
  actorName: string;
  campaignId: string;
  action: string;
  description: string;
  notifyTitle?: string;
  notifyMessage?: string;
}) {
  try {
    const db = readLocalDb();
    const now = new Date().toISOString();
    db.audit_logs.unshift({
      id: genId(),
      actor_id: params.actorId,
      actor_name: params.actorName,
      business_id: params.businessId,
      action: params.action,
      entity_type: 'loyalty_campaign',
      entity_id: params.campaignId,
      details: params.description,
      created_at: now,
    });
    if (params.notifyTitle && params.notifyMessage) {
      const biz = db.businesses.find((b) => b.id === params.businessId);
      if (biz) {
        db.notifications.unshift({
          id: genId(),
          user_id: biz.owner_id,
          title: params.notifyTitle,
          message: params.notifyMessage,
          read: false,
          created_at: now,
        });
      }
    }
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(DB_EVENT));
    }
  } catch {
    // Non-fatal mirror error when running in limited environments
  }
}

function enrichCampaigns(
  campaigns: LoyaltyCampaign[],
  branches: Array<{ campaign_id: string; branch_id: string }>
): LoyaltyCampaignWithBranches[] {
  const nowMs = Date.now();
  return campaigns.map((c) => ({
    ...c,
    branch_ids: branches.filter((b) => b.campaign_id === c.id).map((b) => b.branch_id),
    effective_status: resolveEffectiveStatus(c, nowMs),
  }));
}

function recordLocalEvent(
  store: ReturnType<typeof readLoyaltyLocalStore>,
  params: {
    campaignId: string;
    businessId: string;
    actorId: string;
    actorName: string;
    eventType: CampaignEventType;
    previousStatus: LoyaltyCampaignStatus | null;
    newStatus: LoyaltyCampaignStatus | null;
    metadata?: Record<string, unknown>;
  }
) {
  const evt: CampaignEvent = {
    id: genId(),
    campaign_id: params.campaignId,
    business_id: params.businessId,
    actor_id: params.actorId,
    actor_name: params.actorName,
    event_type: params.eventType,
    previous_status: params.previousStatus,
    new_status: params.newStatus,
    metadata: params.metadata || {},
    created_at: new Date().toISOString(),
  };
  store.campaign_events.unshift(evt);
  return evt;
}

export function listLoyaltyCampaignsSync(businessId: string): {
  campaigns: LoyaltyCampaignWithBranches[];
  versions: CampaignVersion[];
  events: CampaignEvent[];
} {
  const store = readLoyaltyLocalStore();
  const campaigns = store.campaigns
    .filter((c) => c.business_id === businessId)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const branches = store.campaign_branches.filter((b) => b.business_id === businessId);
  return {
    campaigns: enrichCampaigns(campaigns, branches),
    versions: store.campaign_versions.filter((v) => v.business_id === businessId),
    events: store.campaign_events.filter((e) => e.business_id === businessId),
  };
}

export async function fetchLoyaltyCampaigns(businessId: string): Promise<{
  campaigns: LoyaltyCampaignWithBranches[];
  versions: CampaignVersion[];
  events: CampaignEvent[];
}> {
  if (getLoyaltyDataMode() === 'supabase') {
    const data = await supabaseFetchBusinessCampaigns(businessId);
    return {
      campaigns: enrichCampaigns(data.campaigns, data.branches),
      versions: data.versions,
      events: data.events,
    };
  }
  return listLoyaltyCampaignsSync(businessId);
}

export function getLoyaltyCampaignByIdSync(
  businessId: string,
  campaignId: string
): {
  campaign: LoyaltyCampaignWithBranches | null;
  versions: CampaignVersion[];
  events: CampaignEvent[];
} {
  const { campaigns, versions, events } = listLoyaltyCampaignsSync(businessId);
  return {
    campaign: campaigns.find((c) => c.id === campaignId) || null,
    versions: versions
      .filter((v) => v.campaign_id === campaignId)
      .sort((a, b) => b.version_number - a.version_number),
    events: events
      .filter((e) => e.campaign_id === campaignId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

export async function saveLoyaltyCampaignDraft(params: {
  actorId: string;
  businessId: string;
  input: LoyaltyCampaignInput;
}): Promise<LoyaltyCampaignWithBranches> {
  const isUpdate = Boolean(params.input.id);
  const access = assertLoyaltyPermission(
    params.actorId,
    params.businessId,
    isUpdate ? 'loyalty.edit' : 'loyalty.create'
  );

  const db = readLocalDb();
  const activeBranchIds = db.branches
    .filter((b) => b.business_id === params.businessId && b.is_active)
    .map((b) => b.id);

  // Guard against cross-tenant branch IDs
  const sanitizedBranchIds = params.input.branch_ids.filter((id) =>
    db.branches.some((b) => b.id === id && b.business_id === params.businessId)
  );

  const store = readLoyaltyLocalStore();
  const existing = params.input.id
    ? store.campaigns.find(
        (c) => c.id === params.input.id && c.business_id === params.businessId
      )
    : undefined;

  if (params.input.id && !existing && getLoyaltyDataMode() === 'local') {
    throw new Error('Campaign not found in your business.');
  }

  // Enforce lifecycle edit constraints for published/archived/expired campaigns
  if (existing) {
    const eff = resolveEffectiveStatus(existing);
    if (eff === 'archived' || eff === 'expired') {
      throw new Error(
        `Cannot edit an ${eff} campaign. Duplicate it into a new draft instead.`
      );
    }
    if (eff === 'published' && hasMaterialRuleChanges(existing, params.input)) {
      throw new Error(
        'Stamp requirements, reward value, and eligibility cannot be silently changed on a published campaign. Duplicate it into a new draft to change reward rules.'
      );
    }
  }

  const existingRefs = store.campaigns
    .filter((c) => c.business_id === params.businessId && c.id !== existing?.id)
    .map((c) => c.internal_ref)
    .filter((r): r is string => Boolean(r));

  const step1 = validateStep1Info(params.input, existingRefs);
  if (!step1.valid) {
    throw new Error(Object.values(step1.errors)[0]);
  }
  const step2 = validateStep2Branding(params.input.design_config);
  if (!step2.valid) {
    throw new Error(Object.values(step2.errors)[0]);
  }
  const step3 = validateStep3Stamps(params.input.stamp_config);
  if (!step3.valid) {
    throw new Error(Object.values(step3.errors)[0]);
  }

  // Optional branch assignment validation: only active branches if changing assignment on published/paused
  if (
    existing &&
    (existing.status === 'published' || existing.status === 'paused') &&
    sanitizedBranchIds.some((id) => !activeBranchIds.includes(id))
  ) {
    throw new Error('Only active branches may be assigned to published or paused campaigns.');
  }

  const now = new Date().toISOString();
  const id = existing?.id || genId();

  const nextCampaign: LoyaltyCampaign = {
    id,
    business_id: params.businessId,
    name: sanitizePlainText(params.input.name, 80),
    description: sanitizePlainText(params.input.description, 400),
    internal_ref: params.input.internal_ref?.trim().toUpperCase() || null,
    program_type: 'digital_stamp_card',
    status: existing ? existing.status : 'draft',
    design_config: {
      ...params.input.design_config,
      card_title: sanitizePlainText(params.input.design_config.card_title, 80),
      card_subtitle: sanitizePlainText(params.input.design_config.card_subtitle, 120),
      reward_label: sanitizePlainText(params.input.design_config.reward_label, 40),
    },
    stamp_config: { ...params.input.stamp_config },
    reward_config: {
      ...params.input.reward_config,
      reward_name: sanitizePlainText(params.input.reward_config.reward_name, 100),
      reward_description: sanitizePlainText(params.input.reward_config.reward_description, 300),
      required_stamps: params.input.stamp_config.stamp_count,
      terms_and_conditions: sanitizePlainText(params.input.reward_config.terms_and_conditions, 1000),
      eligible_items: sanitizePlainText(params.input.reward_config.eligible_items, 300),
      excluded_items: sanitizePlainText(params.input.reward_config.excluded_items, 300),
      product_or_service_details: sanitizePlainText(
        params.input.reward_config.product_or_service_details,
        300
      ),
    },
    required_stamps: params.input.stamp_config.stamp_count,
    branch_assignment_mode: params.input.branch_assignment_mode,
    no_expiration: params.input.no_expiration,
    starts_at: params.input.starts_at || null,
    ends_at: params.input.no_expiration ? null : params.input.ends_at || null,
    created_by: existing?.created_by || params.actorId,
    updated_by: params.actorId,
    published_at: existing?.published_at || null,
    paused_at: existing?.paused_at || null,
    archived_at: existing?.archived_at || null,
    created_at: existing?.created_at || now,
    updated_at: now,
  };

  if (getLoyaltyDataMode() === 'supabase') {
    await supabaseUpsertDraft(nextCampaign, sanitizedBranchIds);
    await supabaseRecordCampaignEvent({
      id: genId(),
      campaign_id: id,
      business_id: params.businessId,
      actor_id: params.actorId,
      actor_name: access.actorName,
      event_type: existing
        ? existing.status === 'draft'
          ? 'draft_updated'
          : 'campaign_updated'
        : 'campaign_created',
      previous_status: existing?.status || null,
      new_status: nextCampaign.status,
      metadata: { name: nextCampaign.name, branch_count: sanitizedBranchIds.length },
      created_at: now,
    });
    return {
      ...nextCampaign,
      branch_ids: sanitizedBranchIds,
      effective_status: resolveEffectiveStatus(nextCampaign),
    };
  }

  // Persist local mode
  if (existing) {
    const idx = store.campaigns.findIndex((c) => c.id === id);
    store.campaigns[idx] = nextCampaign;
  } else {
    store.campaigns.unshift(nextCampaign);
  }

  const prevBranchIds = store.campaign_branches
    .filter((b) => b.campaign_id === id && b.business_id === params.businessId)
    .map((b) => b.branch_id)
    .sort();

  store.campaign_branches = store.campaign_branches.filter(
    (b) => !(b.campaign_id === id && b.business_id === params.businessId)
  );
  for (const branchId of sanitizedBranchIds) {
    store.campaign_branches.push({
      id: genId(),
      campaign_id: id,
      business_id: params.businessId,
      branch_id: branchId,
      created_at: now,
    });
  }

  const branchesChanged =
    prevBranchIds.join(',') !== [...sanitizedBranchIds].sort().join(',');

  recordLocalEvent(store, {
    campaignId: id,
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    eventType: existing
      ? existing.status === 'draft'
        ? 'draft_updated'
        : 'campaign_updated'
      : 'campaign_created',
    previousStatus: existing?.status || null,
    newStatus: nextCampaign.status,
    metadata: { name: nextCampaign.name, branch_count: sanitizedBranchIds.length },
  });

  if (existing && branchesChanged) {
    recordLocalEvent(store, {
      campaignId: id,
      businessId: params.businessId,
      actorId: params.actorId,
      actorName: access.actorName,
      eventType: 'branches_updated',
      previousStatus: nextCampaign.status,
      newStatus: nextCampaign.status,
      metadata: { branch_ids: sanitizedBranchIds },
    });
  }

  // Snapshot a new version when a paused campaign's rules are edited
  if (existing && existing.status === 'paused' && hasMaterialRuleChanges(existing, params.input)) {
    const prevMax = store.campaign_versions
      .filter((v) => v.campaign_id === id)
      .reduce((max, v) => Math.max(max, v.version_number), 0);
    store.campaign_versions.unshift({
      id: genId(),
      campaign_id: id,
      business_id: params.businessId,
      version_number: prevMax + 1,
      configuration_snapshot: {
        name: nextCampaign.name,
        description: nextCampaign.description,
        design_config: nextCampaign.design_config,
        stamp_config: nextCampaign.stamp_config,
        reward_config: nextCampaign.reward_config,
        required_stamps: nextCampaign.required_stamps,
        starts_at: nextCampaign.starts_at,
        ends_at: nextCampaign.ends_at,
        branch_ids: sanitizedBranchIds,
      },
      created_by: params.actorId,
      created_at: now,
    });
  }

  writeLoyaltyLocalStore(store);

  appendLocalAuditAndNotification({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    campaignId: id,
    action: existing ? 'loyalty_campaign_updated' : 'loyalty_campaign_created',
    description: `${existing ? 'Updated' : 'Created draft'} loyalty campaign "${nextCampaign.name}".`,
  });

  return {
    ...nextCampaign,
    branch_ids: sanitizedBranchIds,
    effective_status: resolveEffectiveStatus(nextCampaign),
  };
}

export async function publishLoyaltyCampaign(params: {
  actorId: string;
  businessId: string;
  campaignId: string;
}): Promise<LoyaltyCampaignWithBranches> {
  const access = assertLoyaltyPermission(
    params.actorId,
    params.businessId,
    'loyalty.publish'
  );

  // Verify business is active and meets platform verification requirements
  const adminStore = readAdminStore();
  const verReq = adminStore.verification_requests.find(
    (r) => r.business_id === params.businessId
  );
  if (access.businessStatus !== 'active') {
    throw new Error(
      'Your business must be verified and active before publishing loyalty campaigns.'
    );
  }
  if (verReq && (verReq.status === 'rejected' || verReq.status === 'correction_requested')) {
    throw new Error(
      'Resolve pending verification requests with Super Admin before publishing.'
    );
  }

  if (getLoyaltyDataMode() === 'supabase') {
    await supabasePublishCampaignRpc(params.campaignId);
    const updated = await fetchLoyaltyCampaigns(params.businessId);
    const found = updated.campaigns.find((c) => c.id === params.campaignId);
    if (!found) throw new Error('Published campaign could not be reloaded.');
    return found;
  }

  const store = readLoyaltyLocalStore();
  const campaign = store.campaigns.find(
    (c) => c.id === params.campaignId && c.business_id === params.businessId
  );
  if (!campaign) throw new Error('Campaign not found in your business.');
  if (campaign.status === 'published') {
    throw new Error('This campaign is already published.');
  }
  if (campaign.status !== 'draft') {
    throw new Error(`Only draft campaigns can be published (current status: ${campaign.status}).`);
  }

  const db = readLocalDb();
  const activeBranchIds = db.branches
    .filter((b) => b.business_id === params.businessId && b.is_active)
    .map((b) => b.id);
  const branchIds = store.campaign_branches
    .filter((b) => b.campaign_id === campaign.id && b.business_id === params.businessId)
    .map((b) => b.branch_id);

  // Enforce subscription eligibility & campaign quota
  const allEnriched = listLoyaltyCampaignsSync(params.businessId).campaigns;
  const sub = getLoyaltySubscriptionSummary(params.businessId, allEnriched);
  if (!sub.isEligibleToPublish) {
    throw new Error(
      `Your subscription status (${sub.subscriptionStatus}) is not eligible to publish campaigns.`
    );
  }
  if (sub.activeCampaignsCount >= sub.maxCampaigns) {
    throw new Error(
      `Campaign limit reached for the ${sub.planName} plan (${sub.activeCampaignsCount}/${sub.maxCampaigns} active campaigns). Archive a campaign or request a plan upgrade.`
    );
  }
  if (isThemePremium(campaign.design_config.theme_id) && !sub.allowsPremiumThemes) {
    throw new Error(
      `The selected theme requires a Business or Premium plan. Switch to a standard theme on ${sub.planName} or request a plan upgrade.`
    );
  }

  const existingRefs = store.campaigns
    .filter((c) => c.business_id === params.businessId && c.id !== campaign.id)
    .map((c) => c.internal_ref)
    .filter((r): r is string => Boolean(r));

  const validation = validateFullCampaignForPublish(
    {
      ...campaign,
      branch_ids: branchIds,
    },
    existingRefs,
    activeBranchIds
  );
  if (!validation.valid) {
    throw new Error(Object.values(validation.errors)[0]);
  }

  const now = new Date().toISOString();
  const prevStatus = campaign.status;
  campaign.status = 'published';
  campaign.published_at = now;
  campaign.updated_at = now;
  campaign.updated_by = params.actorId;

  const prevMax = store.campaign_versions
    .filter((v) => v.campaign_id === campaign.id)
    .reduce((max, v) => Math.max(max, v.version_number), 0);

  store.campaign_versions.unshift({
    id: genId(),
    campaign_id: campaign.id,
    business_id: params.businessId,
    version_number: prevMax + 1,
    configuration_snapshot: {
      name: campaign.name,
      description: campaign.description,
      design_config: campaign.design_config,
      stamp_config: campaign.stamp_config,
      reward_config: campaign.reward_config,
      required_stamps: campaign.required_stamps,
      starts_at: campaign.starts_at,
      ends_at: campaign.ends_at,
      branch_ids: branchIds,
    },
    created_by: params.actorId,
    created_at: now,
  });

  recordLocalEvent(store, {
    campaignId: campaign.id,
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    eventType: 'campaign_published',
    previousStatus: prevStatus,
    newStatus: 'published',
    metadata: { version: prevMax + 1, branch_count: branchIds.length },
  });

  writeLoyaltyLocalStore(store);

  appendLocalAuditAndNotification({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    campaignId: campaign.id,
    action: 'loyalty_campaign_published',
    description: `Published loyalty campaign "${campaign.name}" across ${branchIds.length} active branch(es).`,
    notifyTitle: 'Loyalty campaign published',
    notifyMessage: `"${campaign.name}" is now published (${sub.activeCampaignsCount + 1}/${sub.maxCampaigns} active campaign slots used).`,
  });

  return {
    ...campaign,
    branch_ids: branchIds,
    effective_status: resolveEffectiveStatus(campaign),
  };
}

export async function pauseLoyaltyCampaign(params: {
  actorId: string;
  businessId: string;
  campaignId: string;
}): Promise<void> {
  const access = assertLoyaltyPermission(
    params.actorId,
    params.businessId,
    'loyalty.pause'
  );
  const now = new Date().toISOString();

  if (getLoyaltyDataMode() === 'supabase') {
    await supabaseUpdateCampaignStatus(params.campaignId, params.businessId, {
      status: 'paused',
      paused_at: now,
      updated_by: params.actorId,
      updated_at: now,
    });
    await supabaseRecordCampaignEvent({
      id: genId(),
      campaign_id: params.campaignId,
      business_id: params.businessId,
      actor_id: params.actorId,
      actor_name: access.actorName,
      event_type: 'campaign_paused',
      previous_status: 'published',
      new_status: 'paused',
      metadata: {},
      created_at: now,
    });
    return;
  }

  const store = readLoyaltyLocalStore();
  const campaign = store.campaigns.find(
    (c) => c.id === params.campaignId && c.business_id === params.businessId
  );
  if (!campaign) throw new Error('Campaign not found.');
  if (resolveEffectiveStatus(campaign) !== 'published') {
    throw new Error('Only currently published campaigns can be paused.');
  }

  campaign.status = 'paused';
  campaign.paused_at = now;
  campaign.updated_at = now;
  campaign.updated_by = params.actorId;

  recordLocalEvent(store, {
    campaignId: campaign.id,
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    eventType: 'campaign_paused',
    previousStatus: 'published',
    newStatus: 'paused',
  });
  writeLoyaltyLocalStore(store);

  appendLocalAuditAndNotification({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    campaignId: campaign.id,
    action: 'loyalty_campaign_paused',
    description: `Paused loyalty campaign "${campaign.name}".`,
    notifyTitle: 'Loyalty campaign paused',
    notifyMessage: `"${campaign.name}" has been paused.`,
  });
}

export async function resumeLoyaltyCampaign(params: {
  actorId: string;
  businessId: string;
  campaignId: string;
}): Promise<void> {
  const access = assertLoyaltyPermission(
    params.actorId,
    params.businessId,
    'loyalty.pause'
  );
  const now = new Date().toISOString();

  if (getLoyaltyDataMode() === 'supabase') {
    await supabaseUpdateCampaignStatus(params.campaignId, params.businessId, {
      status: 'published',
      paused_at: null,
      updated_by: params.actorId,
      updated_at: now,
    });
    await supabaseRecordCampaignEvent({
      id: genId(),
      campaign_id: params.campaignId,
      business_id: params.businessId,
      actor_id: params.actorId,
      actor_name: access.actorName,
      event_type: 'campaign_resumed',
      previous_status: 'paused',
      new_status: 'published',
      metadata: {},
      created_at: now,
    });
    return;
  }

  const store = readLoyaltyLocalStore();
  const campaign = store.campaigns.find(
    (c) => c.id === params.campaignId && c.business_id === params.businessId
  );
  if (!campaign) throw new Error('Campaign not found.');
  if (resolveEffectiveStatus(campaign) !== 'paused') {
    throw new Error('Only paused, non-expired campaigns can be resumed.');
  }

  campaign.status = 'published';
  campaign.paused_at = null;
  campaign.updated_at = now;
  campaign.updated_by = params.actorId;

  recordLocalEvent(store, {
    campaignId: campaign.id,
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    eventType: 'campaign_resumed',
    previousStatus: 'paused',
    newStatus: 'published',
  });
  writeLoyaltyLocalStore(store);

  appendLocalAuditAndNotification({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    campaignId: campaign.id,
    action: 'loyalty_campaign_resumed',
    description: `Resumed loyalty campaign "${campaign.name}".`,
  });
}

export async function archiveLoyaltyCampaign(params: {
  actorId: string;
  businessId: string;
  campaignId: string;
}): Promise<void> {
  const access = assertLoyaltyPermission(
    params.actorId,
    params.businessId,
    'loyalty.archive',
    { allowWhenSuspended: true }
  );
  const now = new Date().toISOString();

  if (getLoyaltyDataMode() === 'supabase') {
    await supabaseUpdateCampaignStatus(params.campaignId, params.businessId, {
      status: 'archived',
      archived_at: now,
      updated_by: params.actorId,
      updated_at: now,
    });
    await supabaseRecordCampaignEvent({
      id: genId(),
      campaign_id: params.campaignId,
      business_id: params.businessId,
      actor_id: params.actorId,
      actor_name: access.actorName,
      event_type: 'campaign_archived',
      previous_status: null,
      new_status: 'archived',
      metadata: {},
      created_at: now,
    });
    return;
  }

  const store = readLoyaltyLocalStore();
  const campaign = store.campaigns.find(
    (c) => c.id === params.campaignId && c.business_id === params.businessId
  );
  if (!campaign) throw new Error('Campaign not found.');
  if (campaign.status === 'archived') {
    throw new Error('This campaign is already archived.');
  }
  const prevStatus = campaign.status;
  campaign.status = 'archived';
  campaign.archived_at = now;
  campaign.updated_at = now;
  campaign.updated_by = params.actorId;

  recordLocalEvent(store, {
    campaignId: campaign.id,
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    eventType: 'campaign_archived',
    previousStatus: prevStatus,
    newStatus: 'archived',
  });
  writeLoyaltyLocalStore(store);

  appendLocalAuditAndNotification({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    campaignId: campaign.id,
    action: 'loyalty_campaign_archived',
    description: `Archived loyalty campaign "${campaign.name}".`,
  });
}

export async function duplicateLoyaltyCampaign(params: {
  actorId: string;
  businessId: string;
  campaignId: string;
}): Promise<LoyaltyCampaignWithBranches> {
  const access = assertLoyaltyPermission(
    params.actorId,
    params.businessId,
    'loyalty.duplicate'
  );

  const store = readLoyaltyLocalStore();
  const source = store.campaigns.find(
    (c) => c.id === params.campaignId && c.business_id === params.businessId
  );
  if (!source) throw new Error('Source campaign not found in your business.');

  const db = readLocalDb();
  const activeBranchIds = new Set(
    db.branches
      .filter((b) => b.business_id === params.businessId && b.is_active)
      .map((b) => b.id)
  );
  const eligibleBranchIds = store.campaign_branches
    .filter(
      (b) =>
        b.campaign_id === source.id &&
        b.business_id === params.businessId &&
        activeBranchIds.has(b.branch_id)
    )
    .map((b) => b.branch_id);

  const now = new Date().toISOString();
  const newId = genId();
  const copyName = `${source.name.slice(0, 72)} (Copy)`;

  const duplicated: LoyaltyCampaign = {
    ...source,
    id: newId,
    name: copyName,
    internal_ref: null, // Reset unique internal reference
    status: 'draft',
    published_at: null,
    paused_at: null,
    archived_at: null,
    created_by: params.actorId,
    updated_by: params.actorId,
    created_at: now,
    updated_at: now,
    design_config: { ...source.design_config },
    stamp_config: { ...source.stamp_config },
    reward_config: { ...source.reward_config },
  };

  if (getLoyaltyDataMode() === 'supabase') {
    await supabaseUpsertDraft(duplicated, eligibleBranchIds);
    await supabaseRecordCampaignEvent({
      id: genId(),
      campaign_id: newId,
      business_id: params.businessId,
      actor_id: params.actorId,
      actor_name: access.actorName,
      event_type: 'campaign_duplicated',
      previous_status: null,
      new_status: 'draft',
      metadata: { source_campaign_id: source.id },
      created_at: now,
    });
    return {
      ...duplicated,
      branch_ids: eligibleBranchIds,
      effective_status: 'draft',
    };
  }

  store.campaigns.unshift(duplicated);
  for (const branchId of eligibleBranchIds) {
    store.campaign_branches.push({
      id: genId(),
      campaign_id: newId,
      business_id: params.businessId,
      branch_id: branchId,
      created_at: now,
    });
  }
  recordLocalEvent(store, {
    campaignId: newId,
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    eventType: 'campaign_duplicated',
    previousStatus: null,
    newStatus: 'draft',
    metadata: { source_campaign_id: source.id, source_name: source.name },
  });
  writeLoyaltyLocalStore(store);

  appendLocalAuditAndNotification({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: access.actorName,
    campaignId: newId,
    action: 'loyalty_campaign_duplicated',
    description: `Duplicated "${source.name}" into new draft "${copyName}".`,
  });

  return {
    ...duplicated,
    branch_ids: eligibleBranchIds,
    effective_status: 'draft',
  };
}
