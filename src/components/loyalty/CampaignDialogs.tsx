import { Link } from 'react-router-dom';
import { CreditCard, Plus } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { ConfirmDialog } from '@/src/components/ui/Modal';
import { EmptyState } from '@/src/components/ui/Feedback';

export function CampaignEmptyState({ canCreate }: { canCreate: boolean }) {
  return (
    <EmptyState
      icon={<CreditCard className="w-6 h-6" aria-hidden="true" />}
      title="No loyalty cards yet."
      description="Create your first digital loyalty card and start building rewards for your customers."
      action={
        canCreate ? (
          <Link to="/business/loyalty-cards/create">
            <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />}>
              Create Loyalty Card
            </Button>
          </Link>
        ) : undefined
      }
    />
  );
}

export function CampaignPublishDialog({
  open,
  campaignName,
  branchCount,
  loading,
  onClose,
  onConfirm,
}: {
  open: boolean;
  campaignName: string;
  branchCount: number;
  loading?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={onConfirm}
      loading={loading}
      title={`Publish "${campaignName}"?`}
      description={`This locks in a version snapshot across ${branchCount} active branch${branchCount === 1 ? '' : 'es'} and counts toward your plan's active campaign limit. Material reward or stamp rules cannot be silently changed after publishing.`}
      confirmLabel="Publish Campaign"
    />
  );
}

export function CampaignArchiveDialog({
  open,
  campaignName,
  loading,
  onClose,
  onConfirm,
}: {
  open: boolean;
  campaignName: string;
  loading?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={onConfirm}
      loading={loading}
      destructive
      title={`Archive "${campaignName}"?`}
      description="Archived campaigns become read-only and are excluded from your active campaign quota. History is preserved safely."
      confirmLabel="Archive Campaign"
    />
  );
}
