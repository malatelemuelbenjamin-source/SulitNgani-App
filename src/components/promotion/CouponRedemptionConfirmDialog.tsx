import { useMemo, useState } from 'react';
import { AlertCircle, Calculator, CheckCircle2 } from 'lucide-react';
import { Modal } from '@/src/components/ui/Modal';
import { Button } from '@/src/components/ui/Button';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import {
  calculateCouponDiscount,
  formatPhp,
  requiresPurchaseAmount,
} from '@/src/services/promotion/discountCalculator';
import type { ValidatedCouponClaimView } from '@/src/types/promotion';

export function CouponRedemptionConfirmDialog({
  claim,
  isSubmitting,
  error,
  onCancel,
  onConfirm,
}: {
  claim: ValidatedCouponClaimView | null;
  isSubmitting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (payload: {
    purchaseAmount: number | null;
    receiptReference: string;
    transactionNote: string;
  }) => void;
}) {
  const [purchaseInput, setPurchaseInput] = useState('');
  const [receiptRef, setReceiptRef] = useState('');
  const [note, setNote] = useState('');

  const needsPurchase = claim
    ? requiresPurchaseAmount(
        claim.promotion_snapshot.promotion_type,
        claim.promotion_snapshot.discount_config
      )
    : false;

  const parsedPurchase = useMemo(() => {
    const trimmed = purchaseInput.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : NaN;
  }, [purchaseInput]);

  const calculation = useMemo(() => {
    if (!claim) return null;
    return calculateCouponDiscount({
      promotionType: claim.promotion_snapshot.promotion_type,
      config: claim.promotion_snapshot.discount_config,
      purchaseAmount: parsedPurchase,
    });
  }, [claim, parsedPurchase]);

  if (!claim) return null;

  const canConfirm = Boolean(calculation && calculation.eligible && !isSubmitting);

  return (
    <Modal
      open={Boolean(claim)}
      onClose={onCancel}
      title="Confirm Coupon Redemption"
      description="Verify purchase details and coupon eligibility before confirming."
      maxWidth="lg"
    >
      <div className="space-y-4">
        <div className="rounded-[16px] border border-[#F5B942]/60 bg-[#FFFBEB] dark:bg-[#2B1F0A] p-4 space-y-1">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#92400E] dark:text-[#F5B942]">
            {claim.discount_label}
          </p>
          <p className="text-base font-extrabold text-[#14251F] dark:text-[#EDF4F0]">
            {claim.promotion_snapshot.title}
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#A9BCB3]">
            Customer: <strong className="text-[#14251F] dark:text-[#EDF4F0]">{claim.customer_display_name}</strong> · Branch: {claim.branch_name}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-[12px] border border-[#E2E8E4] dark:border-[#233830] p-3">
            <p className="text-[#64748B] dark:text-[#94ABA0]">Coupon Code</p>
            <p className="font-mono font-bold text-[#14251F] dark:text-[#EDF4F0]">{claim.coupon_code}</p>
          </div>
          <div className="rounded-[12px] border border-[#E2E8E4] dark:border-[#233830] p-3">
            <p className="text-[#64748B] dark:text-[#94ABA0]">Session Expires</p>
            <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0] tabular-nums">
              {formatManilaDateTime(claim.session_expires_at)}
            </p>
          </div>
        </div>

        {/* Purchase amount input & live discount calculation */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0] mb-1">
              Verified Purchase Amount (PHP){needsPurchase ? ' *' : ' (optional)'}
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={purchaseInput}
              onChange={(e) => setPurchaseInput(e.target.value)}
              placeholder="e.g. 1000"
              className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-sm tabular-nums"
            />
          </div>

          {calculation && (
            <div
              className={`rounded-[14px] border p-4 space-y-1.5 text-xs ${
                calculation.eligible
                  ? 'border-[#6EE7B7] bg-[#ECFDF5] dark:border-[#1E5942] dark:bg-[#112A20]'
                  : 'border-[#FCD34D] bg-[#FFFBEB] dark:border-[#78350F] dark:bg-[#2A1F0C]'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-[#14251F] dark:text-[#EDF4F0]">
                <Calculator className="w-4 h-4 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
                <span>Discount Calculation Preview</span>
              </div>
              {!calculation.eligible ? (
                <p className="text-[#92400E] dark:text-[#FCD34D] font-medium">
                  {calculation.reason}
                </p>
              ) : calculation.is_free_item ? (
                <p className="text-[#064E3B] dark:text-[#6EE7B7] font-medium">
                  Eligible offer: {calculation.discount_label}. Verify item release directly at the counter.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums">
                  <div>
                    <p className="text-[#64748B] dark:text-[#94ABA0]">Purchase</p>
                    <p className="font-bold text-[#14251F] dark:text-[#EDF4F0]">
                      {calculation.purchase_amount !== null ? formatPhp(calculation.purchase_amount) : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B] dark:text-[#94ABA0]">
                      Discount{calculation.cap_applied ? ' (capped)' : ''}
                    </p>
                    <p className="font-bold text-[#087F5B] dark:text-[#34D399]">
                      -{formatPhp(calculation.discount_amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B] dark:text-[#94ABA0]">Final Amount</p>
                    <p className="font-extrabold text-[#064E3B] dark:text-[#A7F3D0]">
                      {calculation.final_amount !== null ? formatPhp(calculation.final_amount) : '—'}
                    </p>
                  </div>
                </div>
              )}
              <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0] pt-1">
                Note: SulitNgani records this promotional discount only and does not process purchase payments.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0] mb-1">
                Receipt Reference (optional)
              </label>
              <input
                type="text"
                value={receiptRef}
                onChange={(e) => setReceiptRef(e.target.value)}
                placeholder="OR-12345"
                className="w-full h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0] mb-1">
                Transaction Note (optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Staff verification note"
                className="w-full h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-xs"
              />
            </div>
          </div>
        </div>

        {claim.promotion_snapshot.terms_and_conditions && (
          <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
            <strong>Terms:</strong> {claim.promotion_snapshot.terms_and_conditions}
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#2A1414] p-3 text-xs text-[#991B1B] dark:text-[#FCA5A5] flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
          <Button variant="outline" size="md" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            loading={isSubmitting}
            disabled={!canConfirm}
            leftIcon={<CheckCircle2 className="w-4 h-4" />}
            onClick={() =>
              onConfirm({
                purchaseAmount: parsedPurchase !== null && Number.isFinite(parsedPurchase) ? parsedPurchase : null,
                receiptReference: receiptRef,
                transactionNote: note,
              })
            }
          >
            Confirm Coupon Redemption
          </Button>
        </div>
      </div>
    </Modal>
  );
}
