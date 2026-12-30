import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Receipt } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Select } from '@/src/components/ui/FormControls';
import { BillingModeBanner } from '@/src/components/billing/BillingModeBanner';
import { AdminBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import { PaymentStatusBadge } from '@/src/components/billing/BillingStatusBadges';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  formatBillingManilaDateTime,
  formatBillingPhp,
  listAllPaymentSubmissions,
} from '@/src/services/billing';

export function AdminBillingPaymentsPage() {
  useBillingStore();
  const [statusFilter, setStatusFilter] = useState('all');

  useDocumentMeta({
    title: 'Manual Payment Queue | SulitNgani Super Admin',
    description: 'Review and verify manual GCash, Maya, and Bank Transfer payment submissions.',
    noIndex: true,
  });

  const rows = listAllPaymentSubmissions(statusFilter);

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Billing', to: '/admin/billing' },
        { label: 'Payments' },
      ]}
    >
      <AdminBillingGuard permission="billing.payments.review">
        <div className="space-y-6">
          <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Manual Payment Verification Queue
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Verify reference numbers, submitted amounts, and private proof screenshots before activating any subscription.
            </p>
          </div>

          <BillingModeBanner variant="admin" />

          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardHeader className="mb-0">
                <CardTitle>Submissions ({rows.length})</CardTitle>
                <CardDescription>Atomic approval prevents duplicate extensions</CardDescription>
              </CardHeader>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'PENDING', label: 'Pending' },
                  { value: 'UNDER_REVIEW', label: 'Under Review' },
                  { value: 'APPROVED', label: 'Approved' },
                  { value: 'REJECTED', label: 'Rejected' },
                  { value: 'CANCELLED', label: 'Cancelled' },
                ]}
              />
            </div>

            {rows.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Receipt className="w-8 h-8 text-[#64748B] mx-auto" />
                <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                  No payment submissions found
                </p>
                <p className="text-xs text-[#64748B]">
                  Submitted business payments will appear here for manual review.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8E4] dark:border-[#233830] text-[#64748B]">
                      <th className="py-2 pr-4 font-semibold">Ref Code</th>
                      <th className="py-2 pr-4 font-semibold">Business</th>
                      <th className="py-2 pr-4 font-semibold">Plan</th>
                      <th className="py-2 pr-4 font-semibold">Method / Ref #</th>
                      <th className="py-2 pr-4 font-semibold text-right">Amount</th>
                      <th className="py-2 pr-4 font-semibold">Status</th>
                      <th className="py-2 pr-4 font-semibold">Submitted</th>
                      <th className="py-2 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                    {rows.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 font-mono font-semibold">{p.reference_code}</td>
                        <td className="py-3 pr-4 font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                          {p.business_name_snapshot}
                        </td>
                        <td className="py-3 pr-4">
                          {p.plan_name}{' '}
                          <span className="text-[#64748B] capitalize">({p.billing_cycle})</span>
                        </td>
                        <td className="py-3 pr-4">
                          {p.payment_method_label} · <span className="font-mono">{p.payment_reference_number}</span>
                        </td>
                        <td className="py-3 pr-4 text-right font-bold tabular-nums">
                          {formatBillingPhp(p.submitted_amount_php)}
                        </td>
                        <td className="py-3 pr-4">
                          <PaymentStatusBadge status={p.status} />
                        </td>
                        <td className="py-3 pr-4 tabular-nums text-[#64748B] whitespace-nowrap">
                          {formatBillingManilaDateTime(p.submitted_at)}
                        </td>
                        <td className="py-3 text-right">
                          <Link to={`/admin/billing/payments/${p.id}`}>
                            <Button variant="outline" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}>
                              Review
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </AdminBillingGuard>
    </AdminShell>
  );
}
