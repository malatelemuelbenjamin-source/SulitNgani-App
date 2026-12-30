import { useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { BillingModeBanner } from '@/src/components/billing/BillingModeBanner';
import { BusinessBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import { PaymentStatusBadge } from '@/src/components/billing/BillingStatusBadges';
import { BillingConfirmationReceiptModal } from '@/src/components/billing/BillingConfirmationReceipt';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  formatBillingManilaDate,
  formatBillingManilaDateTime,
  formatBillingPhp,
  listBusinessBillingHistory,
  listBusinessPaymentSubmissions,
} from '@/src/services/billing';
import type { SubscriptionBillingPeriod } from '@/src/types/billing';

export function BusinessSubscriptionHistoryPage() {
  const { business } = useAuth();
  useBillingStore();
  const [receipt, setReceipt] = useState<SubscriptionBillingPeriod | null>(null);

  useDocumentMeta({
    title: 'Billing History | SulitNgani Business',
    description: 'View approved billing periods and printable payment confirmation records.',
    noIndex: true,
  });

  if (!business) return null;

  const billingHistory = listBusinessBillingHistory(business.id);
  const submissions = listBusinessPaymentSubmissions(business.id);

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Subscription', to: '/business/subscription' },
        { label: 'History' },
      ]}
    >
      <BusinessBillingGuard permission="billing.view">
        <div className="space-y-6">
          <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Billing History &amp; Confirmation Records
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Permanent history of approved billing periods and submitted payments. Records are payment confirmations only — not official BIR tax invoices.
            </p>
          </div>

          <BillingModeBanner variant="business" />

          <Card className="p-6 space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Confirmed Billing Periods</CardTitle>
              <CardDescription>Immutable records created after Super Admin approval</CardDescription>
            </CardHeader>

            {billingHistory.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <FileText className="w-8 h-8 text-[#64748B] mx-auto" />
                <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                  No confirmed billing periods yet
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                  Once a manual payment is approved, your confirmation record will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8E4] dark:border-[#233830] text-[#64748B]">
                      <th className="py-2.5 pr-4 font-semibold">Billing Ref</th>
                      <th className="py-2.5 pr-4 font-semibold">Plan Snapshot</th>
                      <th className="py-2.5 pr-4 font-semibold">Period</th>
                      <th className="py-2.5 pr-4 font-semibold">Method &amp; Ref</th>
                      <th className="py-2.5 pr-4 font-semibold text-right">Amount</th>
                      <th className="py-2.5 pr-4 font-semibold">Approved</th>
                      <th className="py-2.5 font-semibold text-right">Record</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                    {billingHistory.map((bp) => (
                      <tr key={bp.id}>
                        <td className="py-3 pr-4 font-mono font-semibold">{bp.billing_reference}</td>
                        <td className="py-3 pr-4">
                          <span className="font-semibold">{bp.plan_name}</span>{' '}
                          <span className="text-[#64748B]">v{bp.plan_version} · {bp.billing_cycle}</span>
                        </td>
                        <td className="py-3 pr-4 tabular-nums whitespace-nowrap">
                          {formatBillingManilaDate(bp.period_start)} → {formatBillingManilaDate(bp.period_end)}
                        </td>
                        <td className="py-3 pr-4">
                          {bp.payment_method_label} · <span className="font-mono">{bp.payment_reference_number}</span>
                        </td>
                        <td className="py-3 pr-4 text-right font-bold tabular-nums text-[#087F5B] dark:text-[#34D399]">
                          {formatBillingPhp(bp.amount_php)}
                        </td>
                        <td className="py-3 pr-4 tabular-nums whitespace-nowrap text-[#64748B]">
                          {formatBillingManilaDateTime(bp.approved_at)}
                        </td>
                        <td className="py-3 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<Printer className="w-3.5 h-3.5" />}
                            onClick={() => setReceipt(bp)}
                          >
                            Confirmation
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
            <CardHeader className="mb-0">
              <CardTitle>All Payment Submissions</CardTitle>
              <CardDescription>Pending, approved, rejected, and cancelled manual submissions</CardDescription>
            </CardHeader>
            {submissions.length === 0 ? (
              <p className="text-xs text-[#64748B] py-4 text-center">No submissions recorded.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8E4] dark:border-[#233830] text-[#64748B]">
                      <th className="py-2 pr-4 font-semibold">Submission Ref</th>
                      <th className="py-2 pr-4 font-semibold">Plan</th>
                      <th className="py-2 pr-4 font-semibold">Method / Ref</th>
                      <th className="py-2 pr-4 font-semibold text-right">Amount</th>
                      <th className="py-2 pr-4 font-semibold">Status</th>
                      <th className="py-2 font-semibold">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                    {submissions.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-4 font-mono">{p.reference_code}</td>
                        <td className="py-2.5 pr-4 font-semibold">
                          {p.plan_name} <span className="text-[#64748B] font-normal">({p.billing_cycle})</span>
                        </td>
                        <td className="py-2.5 pr-4">
                          {p.payment_method_label} · <span className="font-mono">{p.payment_reference_number}</span>
                        </td>
                        <td className="py-2.5 pr-4 text-right font-semibold tabular-nums">
                          {formatBillingPhp(p.submitted_amount_php)}
                        </td>
                        <td className="py-2.5 pr-4">
                          <PaymentStatusBadge status={p.status} />
                        </td>
                        <td className="py-2.5 tabular-nums text-[#64748B] whitespace-nowrap">
                          {formatBillingManilaDateTime(p.submitted_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <BillingConfirmationReceiptModal record={receipt} onClose={() => setReceipt(null)} />
      </BusinessBillingGuard>
    </BusinessDashboardLayout>
  );
}
