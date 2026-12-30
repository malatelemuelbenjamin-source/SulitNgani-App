import { Printer } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import {
  formatBillingManilaDate,
  formatBillingManilaDateTime,
  formatBillingPhp,
} from '@/src/services/billing/billingStorage';
import type { SubscriptionBillingPeriod } from '@/src/types/billing';

export function BillingConfirmationReceiptModal({
  record,
  onClose,
}: {
  record: SubscriptionBillingPeriod | null;
  onClose: () => void;
}) {
  if (!record) return null;

  return (
    <Modal
      open={Boolean(record)}
      onClose={onClose}
      title="Payment Confirmation Record"
      description={record.document_disclaimer}
      maxWidth="md"
    >
      <div className="space-y-5">
        <div className="rounded-[12px] border border-[#E2E8E4] dark:border-[#233830] p-5 bg-white dark:bg-[#0E1A16] space-y-4">
          <div className="flex items-start justify-between gap-4 border-b border-[#EEF2EF] dark:border-[#1E312A] pb-3">
            <div>
              <p className="text-lg font-extrabold text-[#087F5B] dark:text-[#34D399]">
                SulitNgani
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0]">
                Ang Bawat Bili, May Reward!
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Confirmation Ref
              </p>
              <p className="font-mono text-xs font-bold text-[#14251F] dark:text-[#EDF4F0]">
                {record.billing_reference}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-[#64748B]">Business</dt>
              <dd className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                {record.business_name_snapshot}
              </dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Plan Snapshot</dt>
              <dd className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                {record.plan_name} (v{record.plan_version})
              </dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Billing Cycle</dt>
              <dd className="font-semibold capitalize text-[#14251F] dark:text-[#EDF4F0]">
                {record.billing_cycle} ({record.intent})
              </dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Amount Confirmed</dt>
              <dd className="font-extrabold tabular-nums text-[#087F5B] dark:text-[#34D399]">
                {formatBillingPhp(record.amount_php)}
              </dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Payment Method</dt>
              <dd className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                {record.payment_method_label}
              </dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Payment Ref #</dt>
              <dd className="font-mono font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                {record.payment_reference_number}
              </dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Subscription Period</dt>
              <dd className="font-semibold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                {formatBillingManilaDate(record.period_start)} → {formatBillingManilaDate(record.period_end)}
              </dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Approved At (Manila)</dt>
              <dd className="font-semibold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                {formatBillingManilaDateTime(record.approved_at)}
              </dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Reviewed By</dt>
              <dd className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                {record.reviewed_by_name}
              </dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Status</dt>
              <dd className="font-bold text-[#064E3B] dark:text-[#6EE7B7]">
                {record.payment_status}
              </dd>
            </div>
          </dl>

          <div className="pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A] space-y-1 text-[11px] text-[#64748B] dark:text-[#94ABA0]">
            <p className="font-semibold text-[#92400E] dark:text-[#FCD34D]">
              Notice: {record.document_disclaimer}
            </p>
            {record.is_local_data && (
              <p>Generated in Development Mode — Local Data (not a real financial transaction).</p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 print:hidden">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Printer className="w-4 h-4" />}
            onClick={() => window.print()}
          >
            Print Record
          </Button>
        </div>
      </div>
    </Modal>
  );
}
