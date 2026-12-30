import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Modal } from '@/src/components/ui/Modal';
import { Button } from '@/src/components/ui/Button';

export function CouponReversalDialog({
  open,
  transactionReference,
  isSubmitting,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean;
  transactionReference: string;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Reverse Coupon Redemption"
      description={`Create a compensating reversal record for ${transactionReference}. The original transaction remains permanently recorded.`}
      maxWidth="md"
    >
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0] mb-1">
            Reversal Reason *
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe why this redemption is being reversed..."
            className="w-full rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] p-3 text-sm"
          />
        </div>
        {error && (
          <p role="alert" className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="sm"
            loading={isSubmitting}
            disabled={reason.trim().length < 5}
            leftIcon={<RotateCcw className="w-4 h-4" />}
            onClick={() => onConfirm(reason.trim())}
          >
            Confirm Reversal
          </Button>
        </div>
      </div>
    </Modal>
  );
}
