import React, { useEffect, useState } from 'react';
import { Gift, MapPin, ShieldCheck, Store, X } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { Avatar } from '@/src/components/ui/Feedback';
import type { ValidatedRewardClaimView } from '@/src/types/reward';

export function RedemptionConfirmationDialog({
  claim,
  isSubmitting,
  error,
  onCancel,
  onConfirm,
}: {
  claim: ValidatedRewardClaimView | null;
  isSubmitting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (details: { receiptReference: string; transactionNote: string }) => void;
}) {
  const [receiptRef, setReceiptRef] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    setReceiptRef('');
    setNote('');
  }, [claim?.session_id]);

  if (!claim) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({
      receiptReference: receiptRef.trim(),
      transactionNote: note.trim(),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-redemption-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#052E26]/65 backdrop-blur-[2px] p-4"
    >
      <div className="w-full max-w-lg rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8E4] dark:border-[#233830] px-6 py-4">
          <div className="space-y-0.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#087F5B] dark:text-[#34D399]">
              Confirm Reward Redemption
            </p>
            <h2
              id="confirm-redemption-title"
              className="text-lg font-extrabold text-[#14251F] dark:text-[#EDF4F0]"
            >
              Verify Customer &amp; Reward
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Close confirmation dialog"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#64748B] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {/* Customer summary */}
          <div className="flex items-center gap-3.5 rounded-[16px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0B1512] p-4">
            <Avatar name={claim.customer_display_name} src={claim.customer_avatar_url} size="md" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0] truncate">
                {claim.customer_display_name}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94ABA0] truncate">
                {claim.campaign_name} · {claim.collected_stamps}/{claim.required_stamps} stamps
              </p>
            </div>
          </div>

          {/* Reward details snapshot */}
          <div className="rounded-[18px] border border-[#6EE7B7] dark:border-[#1E5942] bg-[#ECFDF5] dark:bg-[#112A20] p-4 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <Gift className="w-5 h-5 text-[#087F5B] dark:text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="text-sm font-extrabold text-[#064E3B] dark:text-[#A7F3D0]">
                  {claim.reward_name}
                </p>
                {claim.reward_description && (
                  <p className="text-xs text-[#065F46] dark:text-[#6EE7B7]/90">
                    {claim.reward_description}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#A7F3D0] dark:border-[#1E4738] text-xs text-[#065F46] dark:text-[#A7F3D0]">
              <span className="inline-flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {claim.business_name}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {claim.branch_name}
              </span>
            </div>

            {claim.terms_and_conditions && (
              <p className="text-[11px] text-[#065F46]/90 dark:text-[#A7F3D0]/85 pt-1 whitespace-pre-line">
                Conditions: {claim.terms_and_conditions}
              </p>
            )}
          </div>

          {/* Optional receipt metadata */}
          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="redeem-receipt-ref"
                className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]"
              >
                Receipt / POS Reference <span className="text-[#64748B] font-normal">(optional)</span>
              </label>
              <input
                id="redeem-receipt-ref"
                type="text"
                maxLength={64}
                value={receiptRef}
                onChange={(e) => setReceiptRef(e.target.value)}
                disabled={isSubmitting}
                placeholder="e.g. OR-10482"
                className="w-full h-11 rounded-[12px] border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3 text-sm text-[#14251F] dark:text-[#EDF4F0] focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="redeem-staff-note"
                className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]"
              >
                Counter Note <span className="text-[#64748B] font-normal">(optional)</span>
              </label>
              <input
                id="redeem-staff-note"
                type="text"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={isSubmitting}
                placeholder="e.g. Served iced caramel latte"
                className="w-full h-11 rounded-[12px] border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3 text-sm text-[#14251F] dark:text-[#EDF4F0] focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
              />
            </div>
          </div>

          <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0] inline-flex items-start gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
            <span>
              Confirming marks this reward permanently redeemed and consumes the single-use claim token.
            </span>
          </p>

          {error && (
            <div
              role="alert"
              className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#2A1414] px-3.5 py-2.5 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isSubmitting}
              className="flex-1 min-h-[44px]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isSubmitting}
              leftIcon={<Gift className="w-4 h-4" />}
              className="flex-1 min-h-[44px]"
            >
              {isSubmitting ? 'Redeeming...' : 'Confirm Reward Redemption'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
