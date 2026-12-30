import { Modal } from '@/src/components/ui/Modal';
import { Button } from '@/src/components/ui/Button';
import { formatManilaDateRange } from '@/src/services/loyalty/loyaltyValidationService';
import { resolveRewardPreviewSummary } from '@/src/components/loyalty/LoyaltyCardPreview';
import type { PublicCampaignSummary } from '@/src/types/customer';

export function EnrollmentConfirmationDialog({
  open,
  campaign,
  loading,
  onClose,
  onConfirm,
}: {
  open: boolean;
  campaign: PublicCampaignSummary | null;
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!campaign) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add card to your wallet?"
      description={`You are enrolling in "${campaign.name}" from ${campaign.business_name}.`}
      maxWidth="sm"
    >
      <div className="space-y-4">
        <div className="rounded-[14px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1B16] p-4 space-y-2 text-xs text-[#475569] dark:text-[#A9BCB3]">
          <div className="flex justify-between gap-3">
            <span>Required stamps</span>
            <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0] tabular-nums">
              {campaign.required_stamps}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span>Reward</span>
            <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0] text-right">
              {resolveRewardPreviewSummary(campaign.reward_config)}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span>Validity</span>
            <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0] text-right">
              {formatManilaDateRange(campaign.starts_at, campaign.ends_at, campaign.no_expiration)}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span>Starting stamps</span>
            <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0] tabular-nums">
              0 / {campaign.required_stamps}
            </span>
          </div>
        </div>

        <p className="text-xs text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
          Your card starts with zero stamps. Stamp collection and reward redemption will be activated in the next phase.
        </p>

        <div className="flex justify-end gap-3 pt-1">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="primary" onClick={onConfirm} loading={loading}>
            Add to My Wallet
          </Button>
        </div>
      </div>
    </Modal>
  );
}
