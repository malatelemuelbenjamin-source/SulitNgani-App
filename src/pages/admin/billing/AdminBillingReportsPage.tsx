import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Select } from '@/src/components/ui/FormControls';
import { BillingModeBanner } from '@/src/components/billing/BillingModeBanner';
import { AdminBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import { BillingConfirmationReceiptModal } from '@/src/components/billing/BillingConfirmationReceipt';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  buildBillingLedgerCsv,
  formatBillingManilaDate,
  formatBillingManilaDateTime,
  formatBillingPhp,
  getBillingAuditEvents,
  listAllBillingPeriods,
} from '@/src/services/billing';
import type { BillingAuditEventType, SubscriptionBillingPeriod } from '@/src/types/billing';

export function AdminBillingReportsPage() {
  useBillingStore();
  const [eventFilter, setEventFilter] = useState<'all' | BillingAuditEventType>('all');
  const [receipt, setReceipt] = useState<SubscriptionBillingPeriod | null>(null);

  useDocumentMeta({
    title: 'Billing Reports & Audit Ledger | SulitNgani Super Admin',
    description: 'Export approved billing confirmation records and inspect immutable billing audit events.',
    noIndex: true,
  });

  const periods = listAllBillingPeriods();
  const auditEvents = getBillingAuditEvents(
    eventFilter === 'all' ? undefined : { eventType: eventFilter }
  );

  const handleDownloadCsv = () => {
    const csv = buildBillingLedgerCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sulitngani-billing-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Billing', to: '/admin/billing' },
        { label: 'Reports & Audit' },
      ]}
    >
      <AdminBillingGuard permission="billing.audit.view">
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                Billing Reports &amp; Immutable Audit Ledger
              </h1>
              <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
                Historical billing confirmation records and append-only audit events cannot be silently edited or deleted.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Download className="w-4 h-4" />}
              onClick={handleDownloadCsv}
            >
              Export Billing CSV
            </Button>
          </div>

          <BillingModeBanner variant="admin" />

          <Card className="p-6 space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Approved Billing Periods ({periods.length})</CardTitle>
              <CardDescription>
                Payment confirmation records only — NOT official BIR tax invoices
              </CardDescription>
            </CardHeader>
            {periods.length === 0 ? (
              <p className="text-xs text-[#64748B] py-6 text-center">
                No approved billing periods recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8E4] dark:border-[#233830] text-[#64748B]">
                      <th className="py-2 pr-4 font-semibold">Billing Ref</th>
                      <th className="py-2 pr-4 font-semibold">Business</th>
                      <th className="py-2 pr-4 font-semibold">Plan</th>
                      <th className="py-2 pr-4 font-semibold">Period</th>
                      <th className="py-2 pr-4 font-semibold text-right">Amount</th>
                      <th className="py-2 pr-4 font-semibold">Approved</th>
                      <th className="py-2 font-semibold text-right">Print</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                    {periods.map((bp) => (
                      <tr key={bp.id}>
                        <td className="py-2.5 pr-4 font-mono font-semibold">{bp.billing_reference}</td>
                        <td className="py-2.5 pr-4 font-semibold">{bp.business_name_snapshot}</td>
                        <td className="py-2.5 pr-4">
                          {bp.plan_name} v{bp.plan_version}
                        </td>
                        <td className="py-2.5 pr-4 tabular-nums whitespace-nowrap">
                          {formatBillingManilaDate(bp.period_start)} → {formatBillingManilaDate(bp.period_end)}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-bold tabular-nums text-[#087F5B]">
                          {formatBillingPhp(bp.amount_php)}
                        </td>
                        <td className="py-2.5 pr-4 tabular-nums text-[#64748B] whitespace-nowrap">
                          {formatBillingManilaDateTime(bp.approved_at)}
                        </td>
                        <td className="py-2.5 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<Printer className="w-3.5 h-3.5" />}
                            onClick={() => setReceipt(bp)}
                          >
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardHeader className="mb-0">
                <CardTitle>Immutable Billing Audit Ledger ({auditEvents.length})</CardTitle>
                <CardDescription>Append-only events for full compliance traceability</CardDescription>
              </CardHeader>
              <Select
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value as 'all' | BillingAuditEventType)}
                options={[
                  { value: 'all', label: 'All Events' },
                  { value: 'PLAN_CREATED', label: 'Plan Created' },
                  { value: 'PLAN_PUBLISHED', label: 'Plan Published' },
                  { value: 'TRIAL_ACTIVATED', label: 'Trial Activated' },
                  { value: 'TRIAL_EXTENDED', label: 'Trial Extended' },
                  { value: 'PAYMENT_SUBMITTED', label: 'Payment Submitted' },
                  { value: 'PAYMENT_APPROVED', label: 'Payment Approved' },
                  { value: 'PAYMENT_REJECTED', label: 'Payment Rejected' },
                  { value: 'SUBSCRIPTION_ACTIVATED', label: 'Subscription Activated' },
                  { value: 'SUBSCRIPTION_RENEWED', label: 'Subscription Renewed' },
                  { value: 'PLAN_CHANGED', label: 'Plan Changed' },
                  { value: 'SUBSCRIPTION_SUSPENDED', label: 'Suspended' },
                  { value: 'SUBSCRIPTION_REACTIVATED', label: 'Reactivated' },
                  { value: 'SUBSCRIPTION_CANCELLED', label: 'Cancelled' },
                ]}
              />
            </div>

            {auditEvents.length === 0 ? (
              <p className="text-xs text-[#64748B] py-6 text-center">No billing audit events yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {auditEvents.slice(0, 100).map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] p-3 flex flex-wrap justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-[#14251F] dark:text-[#EDF4F0]">
                        {ev.event_type}{' '}
                        <span className="font-normal text-[#64748B]">({ev.actor_role})</span>
                      </p>
                      <p className="text-[#475569] dark:text-[#CBD5E1]">
                        {ev.previous_state ? `${ev.previous_state} → ` : ''}
                        {ev.new_state || '—'}
                      </p>
                      {ev.reason && <p className="text-[#64748B]">{ev.reason}</p>}
                    </div>
                    <div className="text-right text-[11px] text-[#64748B] tabular-nums">
                      <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">{ev.actor_name}</p>
                      <p>{formatBillingManilaDateTime(ev.created_at)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <BillingConfirmationReceiptModal record={receipt} onClose={() => setReceipt(null)} />
      </AdminBillingGuard>
    </AdminShell>
  );
}
