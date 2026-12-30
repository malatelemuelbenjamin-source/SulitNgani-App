import { Link } from 'react-router-dom';
import { CheckCircle2, History, QrCode } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { formatPhp } from '@/src/services/promotion/discountCalculator';
import type { RedeemCouponResult } from '@/src/types/promotion';

export function CouponRedemptionSuccessScreen({
  result,
  onScanNext,
}: {
  result: RedeemCouponResult;
  onScanNext: () => void;
}) {
  const { transaction } = result;

  return (
    <div className="rounded-[24px] border border-[#6EE7B7] dark:border-[#1E5942] bg-white dark:bg-[#111E19] p-6 sm:p-8 space-y-6 text-center max-w-xl mx-auto">
      <div className="w-14 h-14 rounded-full bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center mx-auto">
        <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
      </div>

      <div className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#087F5B] dark:text-[#34D399]">
          Coupon Successfully Redeemed
        </p>
        <h2 className="text-2xl font-extrabold text-[#14251F] dark:text-[#EDF4F0]">
          {transaction.promotion_snapshot.title}
        </h2>
        <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
          {transaction.customer_display_name} · {transaction.branch_name}
        </p>
      </div>

      <div className="rounded-[16px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] p-4 space-y-2 text-xs text-left">
        <div className="flex justify-between gap-3">
          <span className="text-[#64748B] dark:text-[#94ABA0]">Transaction Reference</span>
          <span className="font-mono font-bold text-[#14251F] dark:text-[#EDF4F0]">
            {transaction.transaction_reference}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-[#64748B] dark:text-[#94ABA0]">Coupon Code</span>
          <span className="font-mono font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            {transaction.coupon_code}
          </span>
        </div>
        {transaction.purchase_amount !== null && (
          <div className="flex justify-between gap-3 tabular-nums">
            <span className="text-[#64748B] dark:text-[#94ABA0]">Purchase Amount</span>
            <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
              {formatPhp(transaction.purchase_amount)}
            </span>
          </div>
        )}
        <div className="flex justify-between gap-3 tabular-nums">
          <span className="text-[#64748B] dark:text-[#94ABA0]">Discount Recorded</span>
          <span className="font-bold text-[#087F5B] dark:text-[#34D399]">
            {transaction.discount_amount > 0 ? `-${formatPhp(transaction.discount_amount)}` : 'Free Item / BOGO'}
          </span>
        </div>
        {transaction.final_amount !== null && (
          <div className="flex justify-between gap-3 pt-2 border-t border-[#E2E8E4] dark:border-[#233830] tabular-nums">
            <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">Final Amount</span>
            <span className="font-extrabold text-[#064E3B] dark:text-[#A7F3D0]">
              {formatPhp(transaction.final_amount)}
            </span>
          </div>
        )}
        <div className="flex justify-between gap-3 pt-1">
          <span className="text-[#64748B] dark:text-[#94ABA0]">Date &amp; Time (Asia/Manila)</span>
          <span className="font-medium text-[#14251F] dark:text-[#EDF4F0] tabular-nums">
            {formatManilaDateTime(transaction.created_at)}
          </span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row justify-center gap-3">
        <Button
          variant="primary"
          size="md"
          onClick={onScanNext}
          leftIcon={<QrCode className="w-4 h-4" />}
        >
          Scan Next Coupon
        </Button>
        <Link to="/business/coupons/redemptions">
          <Button variant="outline" size="md" leftIcon={<History className="w-4 h-4" />}>
            View Redemption History
          </Button>
        </Link>
      </div>
    </div>
  );
}
