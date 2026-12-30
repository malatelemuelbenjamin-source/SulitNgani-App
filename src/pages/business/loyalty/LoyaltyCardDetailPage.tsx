import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Building2,
  Copy,
  Edit3,
  Eye,
  History,
  Layers,
  PauseCircle,
  PlayCircle,
  Rocket,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, LoadingSpinner } from '@/src/components/ui/Feedback';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { CampaignStatusBadge } from '@/src/components/loyalty/CampaignStatusBadge';
import {
  LoyaltyCardPreview,
  resolveRewardPreviewSummary,
} from '@/src/components/loyalty/LoyaltyCardPreview';
import {
  CampaignArchiveDialog,
  CampaignPublishDialog,
} from '@/src/components/loyalty/CampaignDialogs';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLoyaltyCampaigns } from '@/src/hooks/useLoyaltyCampaigns';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { getLoyaltyAccess } from '@/src/services/loyalty/loyaltyPermissionService';
import {
  archiveLoyaltyCampaign,
  duplicateLoyaltyCampaign,
  pauseLoyaltyCampaign,
  publishLoyaltyCampaign,
  resumeLoyaltyCampaign,
} from '@/src/services/loyalty/loyaltyCampaignService';
import {
  formatManilaDateRange,
  formatPhp,
} from '@/src/services/loyalty/loyaltyValidationService';

export function LoyaltyCardDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, business } = useAuth();
  const { authorizedBranches } = useBranchContext();
  const { showToast } = useToast();
  const { campaigns, versions, events, loading, reload } = useLoyaltyCampaigns(business?.id);

  const [publishOpen, setPublishOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const campaign = campaigns.find((c) => c.id === id) || null;
  const campaignVersions = versions
    .filter((v) => v.campaign_id === id)
    .sort((a, b) => b.version_number - a.version_number);
  const campaignEvents = events
    .filter((e) => e.campaign_id === id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  useDocumentMeta({
    title: `${campaign?.name || 'Loyalty Campaign'} | SulitNgani`,
    description: 'Inspect campaign configuration, assigned branches, version snapshots, and lifecycle history.',
    noIndex: true,
  });

  const perms = useMemo(() => {
    if (!user || !business) {
      return { edit: false, publish: false, pause: false, duplicate: false, archive: false };
    }
    try {
      const ctx = getLoyaltyAccess(user.id, business.id);
      return {
        edit: ctx.can('loyalty.edit'),
        publish: ctx.can('loyalty.publish'),
        pause: ctx.can('loyalty.pause'),
        duplicate: ctx.can('loyalty.duplicate'),
        archive: ctx.can('loyalty.archive'),
      };
    } catch {
      return { edit: false, publish: false, pause: false, duplicate: false, archive: false };
    }
  }, [user, business]);

  if (!business) return null;

  if (loading) {
    return (
      <BusinessDashboardLayout
        breadcrumbs={[
          { label: 'Business', to: '/business/dashboard' },
          { label: 'Loyalty Cards', to: '/business/loyalty-cards' },
          { label: 'Loading...' },
        ]}
      >
        <LoadingSpinner label="Loading campaign details..." />
      </BusinessDashboardLayout>
    );
  }

  if (!campaign) {
    return (
      <BusinessDashboardLayout
        breadcrumbs={[
          { label: 'Business', to: '/business/dashboard' },
          { label: 'Loyalty Cards', to: '/business/loyalty-cards' },
          { label: 'Not Found' },
        ]}
      >
        <EmptyState
          icon={<Layers className="w-6 h-6" />}
          title="Campaign not found"
          description="This loyalty campaign does not exist or belongs to another business."
          action={
            <Link to="/business/loyalty-cards">
              <Button variant="primary" size="sm">Back to Loyalty Cards</Button>
            </Link>
          }
        />
      </BusinessDashboardLayout>
    );
  }

  const status = campaign.effective_status;
  const assignedBranches = authorizedBranches.filter((b) => campaign.branch_ids.includes(b.id));

  const runAction = async (fn: () => Promise<void>, okTitle: string) => {
    setBusy(true);
    try {
      await fn();
      showToast({ type: 'success', title: okTitle, description: `"${campaign.name}" updated.` });
      await reload();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Unable to update campaign.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async () => {
    if (!user) return;
    try {
      const copy = await duplicateLoyaltyCampaign({
        actorId: user.id,
        businessId: business.id,
        campaignId: campaign.id,
      });
      showToast({ type: 'success', title: 'Draft created', description: `Created "${copy.name}".` });
      navigate(`/business/loyalty-cards/${copy.id}/edit`);
    } catch (err) {
      showToast({ type: 'error', title: 'Duplicate failed', description: err instanceof Error ? err.message : 'Could not duplicate campaign.' });
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Loyalty Cards', to: '/business/loyalty-cards' },
        { label: campaign.name },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1.5">
            <Link
              to="/business/loyalty-cards"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#087F5B]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Digital Loyalty Cards</span>
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                {campaign.name}
              </h1>
              <CampaignStatusBadge status={status} />
            </div>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              {campaign.description || 'No description provided.'}
            </p>
            {campaign.internal_ref && (
              <p className="text-xs font-mono text-[#64748B]">Ref: {campaign.internal_ref}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <Link to={`/business/loyalty-cards/${campaign.id}/preview`}>
              <Button variant="outline" size="sm" leftIcon={<Eye className="w-4 h-4" />}>
                Full Preview
              </Button>
            </Link>
            {perms.edit && (status === 'draft' || status === 'paused' || status === 'published') && (
              <Link to={`/business/loyalty-cards/${campaign.id}/edit`}>
                <Button variant="outline" size="sm" leftIcon={<Edit3 className="w-4 h-4" />}>
                  Edit
                </Button>
              </Link>
            )}
            {perms.publish && status === 'draft' && (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Rocket className="w-4 h-4" />}
                onClick={() => setPublishOpen(true)}
              >
                Publish
              </Button>
            )}
            {perms.pause && status === 'published' && (
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                leftIcon={<PauseCircle className="w-4 h-4" />}
                onClick={() =>
                  user &&
                  void runAction(
                    () => pauseLoyaltyCampaign({ actorId: user.id, businessId: business.id, campaignId: campaign.id }),
                    'Campaign paused'
                  )
                }
              >
                Pause
              </Button>
            )}
            {perms.pause && status === 'paused' && (
              <Button
                variant="primary"
                size="sm"
                disabled={busy}
                leftIcon={<PlayCircle className="w-4 h-4" />}
                onClick={() =>
                  user &&
                  void runAction(
                    () => resumeLoyaltyCampaign({ actorId: user.id, businessId: business.id, campaignId: campaign.id }),
                    'Campaign resumed'
                  )
                }
              >
                Resume
              </Button>
            )}
            {perms.duplicate && (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<Copy className="w-4 h-4" />}
                onClick={() => void handleDuplicate()}
              >
                Duplicate
              </Button>
            )}
            {perms.archive && status !== 'archived' && (
              <Button
                variant="ghost"
                size="sm"
                className="text-[#DC2626]"
                leftIcon={<Archive className="w-4 h-4" />}
                onClick={() => setArchiveOpen(true)}
              >
                Archive
              </Button>
            )}
          </div>
        </div>

        {/* Preview + Metadata Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5">
            <Card className="p-5 space-y-3">
              <CardTitle>Card Design Preview</CardTitle>
              <LoyaltyCardPreview
                businessName={business.business_name}
                businessLogoUrl={business.logo_url}
                campaignName={campaign.name}
                design={campaign.design_config}
                stamp={campaign.stamp_config}
                reward={campaign.reward_config}
                startsAt={campaign.starts_at}
                endsAt={campaign.ends_at}
                noExpiration={campaign.no_expiration}
              />
            </Card>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <Card className="p-6 space-y-4">
              <CardTitle>Reward &amp; Schedule Configuration</CardTitle>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-[#64748B]">Reward Summary</dt>
                  <dd className="font-semibold">{resolveRewardPreviewSummary(campaign.reward_config)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Reward Type</dt>
                  <dd className="font-semibold capitalize">{campaign.reward_config.reward_type.replace('_', ' ')}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Required Stamps</dt>
                  <dd className="font-semibold tabular-nums">{campaign.required_stamps} stamps</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Minimum Purchase</dt>
                  <dd className="font-semibold tabular-nums">{formatPhp(campaign.reward_config.minimum_purchase_php)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Reward Validity</dt>
                  <dd className="font-semibold tabular-nums">{campaign.reward_config.validity_days} days after unlock</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Schedule (Asia/Manila)</dt>
                  <dd className="font-semibold text-xs">{formatManilaDateRange(campaign.starts_at, campaign.ends_at, campaign.no_expiration)}</dd>
                </div>
              </dl>
              {campaign.reward_config.terms_and_conditions && (
                <div className="pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A] text-xs space-y-1">
                  <p className="font-semibold">Terms &amp; Conditions</p>
                  <p className="text-[#64748B] dark:text-[#94ABA0] whitespace-pre-line">
                    {campaign.reward_config.terms_and_conditions}
                  </p>
                </div>
              )}
            </Card>

            <Card className="p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#087F5B]" />
                <CardTitle>Assigned Branches ({assignedBranches.length})</CardTitle>
              </div>
              {assignedBranches.length === 0 ? (
                <p className="text-xs text-[#64748B]">No branches currently assigned.</p>
              ) : (
                <ul className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A] text-sm">
                  {assignedBranches.map((b) => (
                    <li key={b.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold">{b.branch_name}</p>
                        <p className="text-xs text-[#64748B]">
                          {b.municipality}
                          {b.meta.barangay ? ` · Brgy. ${b.meta.barangay}` : ''}
                        </p>
                      </div>
                      <Link
                        to={`/business/branches/${b.id}`}
                        className="text-xs font-semibold text-[#087F5B] hover:underline"
                      >
                        View Branch
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>

        {/* Version Snapshots & Event Log */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#087F5B]" />
              <CardTitle>Published Version Snapshots</CardTitle>
            </div>
            <CardDescription>Immutable records protecting historical reward rules.</CardDescription>
            {campaignVersions.length === 0 ? (
              <p className="text-xs text-[#64748B] pt-2">No version snapshots yet (created when published).</p>
            ) : (
              <ul className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A] text-xs">
                {campaignVersions.map((v) => (
                  <li key={v.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                        Version {v.version_number}
                      </p>
                      <p className="text-[#64748B] tabular-nums">
                        {v.configuration_snapshot.required_stamps} stamps · {v.configuration_snapshot.branch_ids.length} branch(es)
                      </p>
                    </div>
                    <span className="text-[#64748B] tabular-nums">{formatManilaDateTime(v.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-6 space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#087F5B]" />
              <CardTitle>Campaign Event History</CardTitle>
            </div>
            <CardDescription>Lifecycle events recorded in Asia/Manila time.</CardDescription>
            {campaignEvents.length === 0 ? (
              <p className="text-xs text-[#64748B] pt-2">No events logged yet.</p>
            ) : (
              <ul className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A] text-xs">
                {campaignEvents.slice(0, 10).map((evt) => (
                  <li key={evt.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold capitalize text-[#14251F] dark:text-[#EDF4F0]">
                        {evt.event_type.replace(/_/g, ' ')}
                      </p>
                      <p className="text-[#64748B]">{evt.actor_name}</p>
                    </div>
                    <span className="text-[#64748B] tabular-nums whitespace-nowrap">
                      {formatManilaDateTime(evt.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <CampaignPublishDialog
        open={publishOpen}
        campaignName={campaign.name}
        branchCount={campaign.branch_ids.length}
        loading={busy}
        onClose={() => setPublishOpen(false)}
        onConfirm={() => {
          if (!user) return;
          void runAction(
            async () => {
              await publishLoyaltyCampaign({ actorId: user.id, businessId: business.id, campaignId: campaign.id });
              setPublishOpen(false);
            },
            'Campaign published'
          );
        }}
      />

      <CampaignArchiveDialog
        open={archiveOpen}
        campaignName={campaign.name}
        loading={busy}
        onClose={() => setArchiveOpen(false)}
        onConfirm={() => {
          if (!user) return;
          void runAction(
            async () => {
              await archiveLoyaltyCampaign({ actorId: user.id, businessId: business.id, campaignId: campaign.id });
              setArchiveOpen(false);
            },
            'Campaign archived'
          );
        }}
      />
    </BusinessDashboardLayout>
  );
}
