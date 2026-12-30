import { useState } from 'react';
import { Eye, Lock, ShieldCheck } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { useAuth } from '@/src/contexts/AuthContext';
import { getPrivatePaymentProof } from '@/src/services/billing/paymentService';
import type { PaymentProofMetadata } from '@/src/types/billing';

export function PaymentProofViewer({
  submissionId,
  hasProof,
}: {
  submissionId: string;
  hasProof: boolean;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [proof, setProof] = useState<PaymentProofMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!hasProof) {
    return (
      <span className="text-xs text-[#64748B] dark:text-[#94ABA0]">No proof image attached</span>
    );
  }

  const handleOpen = () => {
    if (!user) return;
    setError(null);
    try {
      const data = getPrivatePaymentProof({ actorId: user.id, submissionId });
      setProof(data);
      setOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to access private payment proof.');
      setOpen(true);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        leftIcon={<Eye className="w-3.5 h-3.5" />}
        onClick={handleOpen}
      >
        View Private Proof
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Private Payment Proof"
        description="Restricted to the owning business owner and authorized Super Admin."
        maxWidth="lg"
      >
        <div className="space-y-4">
          {error ? (
            <div className="flex items-start gap-2.5 p-4 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] text-xs text-[#991B1B]">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          ) : proof ? (
            <>
              <div className="flex items-center gap-2 text-[11px] text-[#064E3B] dark:text-[#6EE7B7] bg-[#D1FAE5]/40 dark:bg-[#133326] px-3 py-2 rounded-[8px]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="font-mono truncate">{proof.storage_path}</span>
              </div>
              {proof.private_data_url ? (
                <div className="rounded-[12px] overflow-hidden border border-[#E2E8E4] dark:border-[#233830] bg-[#FAFBF9] dark:bg-[#0B1512] flex items-center justify-center p-2">
                  <img
                    src={proof.private_data_url}
                    alt="Private manual payment proof screenshot"
                    className="max-h-[420px] w-auto object-contain rounded-[8px]"
                  />
                </div>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                  Metadata recorded ({proof.file_name}, {Math.round(proof.file_size_bytes / 1024)} KB). Hosted preview requires a signed URL from Supabase Storage.
                </p>
              )}
              <dl className="grid grid-cols-2 gap-2 text-xs text-[#64748B] dark:text-[#94ABA0]">
                <div>
                  <dt>File</dt>
                  <dd className="font-semibold text-[#14251F] dark:text-[#EDF4F0] truncate">
                    {proof.file_name}
                  </dd>
                </div>
                <div>
                  <dt>Size</dt>
                  <dd className="font-semibold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                    {Math.max(1, Math.round(proof.file_size_bytes / 1024))} KB
                  </dd>
                </div>
              </dl>
            </>
          ) : null}
          <div className="flex justify-end">
            <Button variant="primary" size="sm" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
