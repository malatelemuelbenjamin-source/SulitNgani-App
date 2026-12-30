import React, { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import type { LoyaltyStampTransaction } from '@/src/types/stamp';

interface StampReversalDialogProps {
  transaction: LoyaltyStampTransaction | null;
  isSubmitting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

/**
 * Requires an explicit audit reason before appending a compensating STAMP_REVERSED ledger row.
 * Original stamp transactions are never deleted.
 */
export function StampReversalDialog({
  transaction,
  isSubmitting,
  error,
  onCancel,
  onConfirm,
}: StampReversalDialogProps) {
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setReason('');
    setLocalError(null);
  }, [transaction?.id]);

  if (!transaction) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 5) {
      setLocalError('Please explain why this stamp is being reversed (at least 5 characters).');
      return;
    }
    setLocalError(null);
    onConfirm(reason.trim());
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reverse-stamp-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#052E26]/60 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md rounded-[24px] border border-[#E5EAE6] dark:border-[#1E332B] bg-white dark:bg-[#111E19] shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5EAE6] dark:border-[#1E332B] px-6 py-4">
          <div>
            <h2
              id="reverse-stamp-title"
              className="text-lg font-extrabold text-[#0F1F1A] dark:text-[#F1F6F3]"
            >
              Reverse Stamp Transaction
            </h2>
            <p className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">
              Records a compensating -1 stamp entry. The original record stays intact for auditing.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Close reversal dialog"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#5B6B64] hover:bg-[#F1F6F3] dark:hover:bg-[#192B24]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="rounded-xl bg-[#F7F9F7] dark:bg-[#0B1512] border border-[#E5EAE6] dark:border-[#1E332B] p-3.5 text-xs space-y-1">
            <p className="font-mono font-bold text-[#0F1F1A] dark:text-[#F1F6F3]">
              {transaction.transaction_ref}
            </p>
            <p className="text-[#5B6B64] dark:text-[#98ABA3]">
              {transaction.customer_display_name} · {transaction.campaign_name}
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reversal-reason-input"
              className="block text-xs font-semibold text-[#0F1F1A] dark:text-[#F1F6F3]"
            >
              Reason for Reversal <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="reversal-reason-input"
              rows={3}
              required
              maxLength={300}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder="e.g. Accidental scan of wrong loyalty card before purchase was finalized"
              disabled={isSubmitting}
              className="w-full rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3 py-2 text-sm text-[#0F1F1A] dark:text-[#F1F6F3] focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
            />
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
              className="flex-1 min-h-[44px]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={isSubmitting}
              className="flex-1 min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              {isSubmitting ? 'Reversing...' : 'Confirm Reversal'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
