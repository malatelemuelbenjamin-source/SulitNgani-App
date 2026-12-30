import React, { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import type { LoyaltyRewardRedemption } from '@/src/types/reward';

/**
 * Requires an explicit audit reason before appending a compensating REWARD_REVERSED ledger row.
 * Original redemption records are never deleted, and reversals never restore stamps.
 */
export function RedemptionReversalDialog({
  redemption,
  isSubmitting,
  error,
  onCancel,
  onConfirm,
}: {
  redemption: LoyaltyRewardRedemption | null;
  isSubmitting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setReason('');
    setLocalError(null);
  }, [redemption?.id]);

  if (!redemption) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 5) {
      setLocalError('Please provide a reason for reversing this redemption (at least 5 characters).');
      return;
    }
    setLocalError(null);
    onConfirm(reason.trim());
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reverse-redemption-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#052E26]/65 backdrop-blur-[2px] p-4"
    >
      <div className="w-full max-w-md rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8E4] dark:border-[#233830] px-6 py-4">
          <div>
            <h2
              id="reverse-redemption-title"
              className="text-lg font-extrabold text-[#14251F] dark:text-[#EDF4F0]"
            >
              Reverse Reward Redemption
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
              Appends a compensating REWARD_REVERSED entry. The original receipt stays intact and stamps are never restored.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Close reversal dialog"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#64748B] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="rounded-[14px] bg-[#F7F9F7] dark:bg-[#0B1512] border border-[#E2E8E4] dark:border-[#233830] p-3.5 text-xs space-y-1">
            <p className="font-mono font-bold text-[#14251F] dark:text-[#EDF4F0]">
              {redemption.transaction_reference}
            </p>
            <p className="text-[#64748B] dark:text-[#94ABA0]">
              {redemption.customer_display_name} · {redemption.reward_snapshot.reward_name}
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reward-reversal-reason"
              className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]"
            >
              Reason for Reversal <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="reward-reversal-reason"
              rows={3}
              required
              maxLength={300}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder="e.g. Wrong reward redeemed before item was handed over"
              disabled={isSubmitting}
              className="w-full rounded-[12px] border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3 py-2 text-sm text-[#14251F] dark:text-[#EDF4F0] focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
            />
          </div>

          {(localError || error) && (
            <div
              role="alert"
              className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#2A1414] px-3.5 py-2.5 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]"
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
              className="flex-1 min-h-[44px]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={isSubmitting}
              leftIcon={<RotateCcw className="w-4 h-4" />}
              className="flex-1 min-h-[44px]"
            >
              {isSubmitting ? 'Reversing...' : 'Confirm Reversal'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
