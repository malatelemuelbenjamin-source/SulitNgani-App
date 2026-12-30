import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Receipt,
  ShieldAlert,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import type { ValidatedQrSessionView } from '@/src/types/stamp';

interface StampConfirmationDialogProps {
  session: ValidatedQrSessionView | null;
  isSubmitting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (payload: {
    purchaseReference: string;
    purchaseAmount: number | null;
    staffNote: string;
  }) => void;
}

/**
 * Explicit staff confirmation dialog before committing any digital stamp.
 * Always displays actual customer identity, branch, campaign, progress delta,
 * reward summary, and honest purchase-verification disclaimer.
 */
export function StampConfirmationDialog({
  session,
  isSubmitting,
  error,
  onCancel,
  onConfirm,
}: StampConfirmationDialogProps) {
  const [purchaseReference, setPurchaseReference] = useState('');
  const [purchaseAmount, setPurchaseAmount] = useState('');
  const [staffNote, setStaffNote] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setPurchaseReference('');
    setPurchaseAmount('');
    setStaffNote('');
    setLocalError(null);
  }, [session?.session_id]);

  if (!session) return null;

  const minPurchase = session.minimum_purchase_php;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    let parsedAmount: number | null = null;
    if (purchaseAmount.trim() !== '') {
      const n = Number(purchaseAmount);
      if (Number.isNaN(n) || n < 0) {
        setLocalError('Enter a valid non-negative purchase amount in PHP.');
        return;
      }
      parsedAmount = n;
    }

    if (minPurchase > 0) {
      if (parsedAmount === null) {
        setLocalError(
          `This campaign requires a purchase amount of at least ₱${minPurchase.toLocaleString('en-PH')}.`
        );
        return;
      }
      if (parsedAmount < minPurchase) {
        setLocalError(
          `Purchase amount must be at least ₱${minPurchase.toLocaleString('en-PH')} to earn a stamp.`
        );
        return;
      }
    }

    onConfirm({
      purchaseReference: purchaseReference.trim(),
      purchaseAmount: parsedAmount,
      staffNote: staffNote.trim(),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-stamp-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#052E26]/60 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-[24px] border border-[#E5EAE6] dark:border-[#1E332B] bg-white dark:bg-[#111E19] shadow-2xl overflow-hidden my-auto">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5EAE6] dark:border-[#1E332B] px-6 py-4">
          <div>
            <h2
              id="confirm-stamp-title"
              className="text-lg font-extrabold text-[#0F1F1A] dark:text-[#F1F6F3]"
            >
              Confirm Digital Stamp
            </h2>
            <p className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">
              Verify the customer’s eligible purchase before adding +1 stamp.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Close confirmation dialog"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#5B6B64] hover:bg-[#F1F6F3] dark:hover:bg-[#192B24] disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Customer & Card Summary */}
          <div className="rounded-2xl border border-[#D1FAE5] dark:border-[#1F4A3A] bg-[#F2FBF6] dark:bg-[#0D211A] p-4 space-y-3">
            <div className="flex items-center gap-3">
              {session.customer_avatar_url ? (
                <img
                  src={session.customer_avatar_url}
                  alt={session.customer_display_name}
                  className="w-11 h-11 rounded-full object-cover border border-[#A7F3D0] dark:border-[#245A45]"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[#087F5B] text-white flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#0F1F1A] dark:text-[#F1F6F3] truncate">
                  {session.customer_display_name}
                </p>
                <p className="text-xs font-medium text-[#087F5B] dark:text-[#34D399] truncate">
                  {session.campaign_name}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[#087F5B] px-3 py-1 text-xs font-extrabold text-white tabular-nums">
                +1 stamp
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#D1FAE5] dark:border-[#1F4A3A] text-xs">
              <div>
                <p className="text-[#5B6B64] dark:text-[#98ABA3]">Progress</p>
                <p className="font-bold text-[#0F1F1A] dark:text-[#F1F6F3] tabular-nums">
                  {session.current_stamps} / {session.required_stamps} →{' '}
                  <span className="text-[#087F5B] dark:text-[#34D399]">
                    {session.after_stamps} / {session.required_stamps}
                  </span>
                </p>
              </div>
              <div>
                <p className="text-[#5B6B64] dark:text-[#98ABA3]">Branch</p>
                <p className="inline-flex items-center gap-1 font-bold text-[#0F1F1A] dark:text-[#F1F6F3] truncate">
                  <MapPin className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399] shrink-0" aria-hidden="true" />
                  <span className="truncate">{session.branch_name}</span>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-xl bg-white/80 dark:bg-[#111E19]/80 px-3 py-2 text-xs">
              <Sparkles className="w-3.5 h-3.5 text-[#F5B942] shrink-0 mt-0.5" aria-hidden="true" />
              <span className="text-[#0F1F1A] dark:text-[#F1F6F3]">
                <strong>Reward:</strong> {session.reward_summary}
              </span>
            </div>
          </div>

          {/* Purchase Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="stamp-purchase-amount"
                className="block text-xs font-semibold text-[#0F1F1A] dark:text-[#F1F6F3]"
              >
                Purchase Amount (PHP){' '}
                {minPurchase > 0 ? (
                  <span className="text-[#DC2626] dark:text-[#F87171]">
                    * (Min ₱{minPurchase.toLocaleString('en-PH')})
                  </span>
                ) : (
                  <span className="text-[#5B6B64] dark:text-[#98ABA3] font-normal">(optional)</span>
                )}
              </label>
              <input
                id="stamp-purchase-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                required={minPurchase > 0}
                value={purchaseAmount}
                onChange={(e) => setPurchaseAmount(e.target.value)}
                placeholder={minPurchase > 0 ? `${minPurchase}` : '0.00'}
                disabled={isSubmitting}
                className="w-full min-h-[44px] rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3 text-sm tabular-nums text-[#0F1F1A] dark:text-[#F1F6F3] focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="stamp-purchase-ref"
                className="block text-xs font-semibold text-[#0F1F1A] dark:text-[#F1F6F3]"
              >
                Receipt / Reference{' '}
                <span className="text-[#5B6B64] dark:text-[#98ABA3] font-normal">(optional)</span>
              </label>
              <div className="relative">
                <Receipt className="w-4 h-4 text-[#5B6B64] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="stamp-purchase-ref"
                  type="text"
                  maxLength={64}
                  value={purchaseReference}
                  onChange={(e) => setPurchaseReference(e.target.value)}
                  placeholder="OR-1024"
                  disabled={isSubmitting}
                  className="w-full min-h-[44px] rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] pl-9 pr-3 text-sm text-[#0F1F1A] dark:text-[#F1F6F3] focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="stamp-staff-note"
              className="block text-xs font-semibold text-[#0F1F1A] dark:text-[#F1F6F3]"
            >
              Staff Note{' '}
              <span className="text-[#5B6B64] dark:text-[#98ABA3] font-normal">(optional)</span>
            </label>
            <textarea
              id="stamp-staff-note"
              rows={2}
              maxLength={240}
              value={staffNote}
              onChange={(e) => setStaffNote(e.target.value)}
              placeholder="e.g. Verified counter receipt before stamping"
              disabled={isSubmitting}
              className="w-full rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3 py-2 text-sm text-[#0F1F1A] dark:text-[#F1F6F3] focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
            />
          </div>

          {/* Honest Anti-Fraud Notice */}
          <div className="flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] dark:border-[#78350F] dark:bg-[#2B1F0A] p-3 text-[11px] text-[#92400E] dark:text-[#FDE68A]">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              Staff-entered purchase amounts and receipt numbers are not independently verified by a payment terminal or POS. Only confirm after verifying the customer’s real purchase.
            </p>
          </div>

          {(localError || error) && (
            <div
              role="alert"
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#2A1414] px-3.5 py-2.5 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]"
            >
              {localError || error}
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isSubmitting}
              className="flex-1 min-h-[48px]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              className="flex-1 min-h-[48px]"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              {isSubmitting ? 'Recording Stamp...' : 'Confirm Stamp'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
