import { Link } from 'react-router-dom';
import { CheckCircle2, FileText, Gift, QrCode } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import type { RedeemRewardResult } from '@/src/types/reward';

export function RedemptionSuccessScreen({
  result,
  onScanNext,
}: {
  result: RedeemRewardResult;
  onScanNext: () => void;
}) {
  const { redemption, idempotent_replay } = result;

  return (
    <div className="rounded-[24px] border border-[#6EE7B7] dark:border-[#1E5942] bg-white dark:bg-[#111E19] p-6 sm:p-8 text-center space-y-6">
      <div className="w-16 h-16 rounded-full bg-[#D1FAE5] dark:bg-[#133829] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center mx-auto">
        <CheckCircle2 className="w-9 h-9" aria-hidden="true" />
      </div>

      <div className="space-y-1.5">
        <h2 className="text-2xl font-extrabold text-[#14251F] dark:text-[#EDF4F0]">
          {idempotent_replay ? 'Redemption Already Recorded' : 'Reward Successfully Redeemed!'}
        </h2>
        <p className="text-sm text-[#475569] dark:text-[#A9BCB3]">
          {idempotent_replay
            ? 'This confirmation returned the existing immutable redemption receipt.'
            : `${redemption.customer_display_name} can now enjoy their reward.`}
        </p>
      </div>

      <div className="rounded-[18px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0B1512] p-5 text-left space-y-2.5 text-sm max-w-md mx-auto">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8E4] dark:border-[#233830]">
          <span className="text-xs text-[#64748B] dark:text-[#94ABA0]">Reference</span>
          <span className="font-mono font-bold text-[#064E3B] dark:text-[#6EE7B7] tabular-nums">
            {redemption.transaction_reference}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#64748B] dark:text-[#94ABA0]">Reward</span>
          <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0] text-right inline-flex items-center gap-1">
            <Gift className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
            {redemption.reward_snapshot.reward_name}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#64748B] dark:text-[#94ABA0]">Customer</span>
          <span className="font-medium text-[#14251F] dark:text-[#EDF4F0]">
            {redemption.customer_display_name}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#64748B] dark:text-[#94ABA0]">Branch</span>
          <span className="font-medium text-[#14251F] dark:text-[#EDF4F0]">
            {redemption.branch_name}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#64748B] dark:text-[#94ABA0]">Processed by</span>
          <span className="font-medium text-[#14251F] dark:text-[#EDF4F0]">
            {redemption.operator_name}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#64748B] dark:text-[#94ABA0]">Timestamp</span>
          <span className="text-xs font-medium text-[#14251F] dark:text-[#EDF4F0] tabular-nums">
            {formatManilaDateTime(redemption.created_at)}
          </span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={onScanNext}
          leftIcon={<QrCode className="w-4 h-4" />}
          className="w-full sm:w-auto min-h-[44px]"
        >
          Scan Another Code
        </Button>
        <Link to={`/business/rewards/redemptions/${redemption.id}`} className="w-full sm:w-auto">
          <Button
            type="button"
            variant="outline"
            size="md"
            fullWidth
            leftIcon={<FileText className="w-4 h-4" />}
            className="min-h-[44px]"
          >
            View Receipt
          </Button>
        </Link>
      </div>
    </div>
  );
}
