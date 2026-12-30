import { Link } from 'react-router-dom';
import {
  Archive,
  Copy,
  Edit3,
  Eye,
  PauseCircle,
  PlayCircle,
  Rocket,
} from 'lucide-react';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { formatManilaDate } from '@/src/components/business/BusinessBadges';
import { CampaignStatusBadge } from '@/src/components/loyalty/CampaignStatusBadge';
import {
  LoyaltyCardPreview,
  resolveRewardPreviewSummary,
} from '@/src/components/loyalty/LoyaltyCardPreview';
import type { LoyaltyCampaignWithBranches } from '@/src/types/loyalty';

export function LoyaltyCampaignCard({
  campaign,
  businessName,
  businessLogoUrl,
  branchNameMap,
  permissions,
  onPublish,
  onPause,
  onResume,
  onDuplicate,
  onArchive,
}: {
  campaign: LoyaltyCampaignWithBranches;
  businessName: string;
  businessLogoUrl?: string | null;
  branchNameMap: Record<string, string>;
  permissions: {
    edit: boolean;
    publish: boolean;
    pause: boolean;
    duplicate: boolean;
    archive: boolean;
  };
  onPublish: () => void;
  onPause: () => void;
  onResume: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
}) {
  const status = campaign.effective_status;
  const branchLabels = campaign.branch_ids
    .map((id) => branchNameMap[id])
    .filter(Boolean);

  return (
    <Card className="p-4 flex flex-col justify-between gap-4">
      <div className="space-y-3.5">
        <LoyaltyCardPreview
          compact
          showModeControls={false}
          businessName={businessName}
          businessLogoUrl={businessLogoUrl}
          campaignName={campaign.name}
          design={campaign.design_config}
          stamp={campaign.stamp_config}
          reward={campaign.reward_config}
          startsAt={campaign.starts_at}
          endsAt={campaign.ends_at}
          noExpiration={campaign.no_expiration}
          mode="partial"
        />

        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <Link
              to={`/business/loyalty-cards/${campaign.id}`}
              className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0] hover:text-[#087F5B] dark:hover:text-[#34D399] truncate"
            >
              {campaign.name}
            </Link>
            <CampaignStatusBadge status={status} />
          </div>
          <p className="text-xs text-[#64748B] dark:text-[#94ABA0] line-clamp-2">
            {businessName} · {resolveRewardPreviewSummary(campaign.reward_config)}
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums">
            {campaign.required_stamps} stamps ·{' '}
            {branchLabels.length === 0
              ? 'No branches assigned'
              : branchLabels.length === 1
                ? branchLabels[0]
                : `${branchLabels.length} branches`}
          </p>
          <p className="text-[11px] text-[#64748B]/90 dark:text-[#7E968C] tabular-nums">
            Created {formatManilaDate(campaign.created_at)} · Updated {formatManilaDate(campaign.updated_at)}
          </p>
        </div>
      </div>

      <div className="pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A] flex flex-wrap items-center gap-1.5">
        <Link to={`/business/loyalty-cards/${campaign.id}`}>
          <Button variant="ghost" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}>
            View
          </Button>
        </Link>
        <Link to={`/business/loyalty-cards/${campaign.id}/preview`}>
          <Button variant="ghost" size="sm">
            Preview
          </Button>
        </Link>
        {permissions.edit && (status === 'draft' || status === 'paused' || status === 'published') && (
          <Link to={`/business/loyalty-cards/${campaign.id}/edit`}>
            <Button variant="ghost" size="sm" leftIcon={<Edit3 className="w-3.5 h-3.5" />}>
              Edit
            </Button>
          </Link>
        )}
        {permissions.publish && status === 'draft' && (
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Rocket className="w-3.5 h-3.5" />}
            onClick={onPublish}
          >
            Publish
          </Button>
        )}
        {permissions.pause && status === 'published' && (
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<PauseCircle className="w-3.5 h-3.5" />}
            onClick={onPause}
          >
            Pause
          </Button>
        )}
        {permissions.pause && status === 'paused' && (
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<PlayCircle className="w-3.5 h-3.5" />}
            onClick={onResume}
          >
            Resume
          </Button>
        )}
        {permissions.duplicate && (
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Copy className="w-3.5 h-3.5" />}
            onClick={onDuplicate}
          >
            Duplicate
          </Button>
        )}
        {permissions.archive && status !== 'archived' && (
          <Button
            variant="ghost"
            size="sm"
            className="text-[#DC2626] dark:text-[#F87171]"
            leftIcon={<Archive className="w-3.5 h-3.5" />}
            onClick={onArchive}
          >
            Archive
          </Button>
        )}
      </div>
    </Card>
  );
}
