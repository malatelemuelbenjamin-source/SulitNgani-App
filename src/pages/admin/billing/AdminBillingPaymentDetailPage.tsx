import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Hourglass, XCircle } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { Textarea } from '@/src/components/ui/FormControls';
import { BillingModeBanner } from '@/src/components/billing/BillingModeBanner';
import { AdminBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import { PaymentStatusBadge } from '@/src/components/billing/BillingStatusBadges';
import { PaymentProofViewer } from '@/src/components/billing/PaymentProofViewer';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  approvePaymentSubmission,
  formatBillingManilaDate,
  formatBillingManilaDateTime,
  formatBillingPhp,
  getBillingAuditEvents,
  getPaymentSubmissionById,
  markPaymentUnderReview,
  rejectPaymentSubmission,
} from '@/src/services/billing';

export function AdminBillingPaymentDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  useBillingStore();

  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  useDocumentMeta({
    title: 'Review Payment | SulitNgani Super Admin',
    description: 'Inspect private payment proof and approve or reject manual payment submissions.',
    noIndex: true,
  });

  if (!id || !user) return null;
  const payment = getPaymentSubmissionById(id);

  if (!payment) {
    return (
      <AdminShell
        breadcrumbs={[
          { label: 'Super Admin', to: '/admin/dashboard' },
          { label: 'Payments', to: '/admin/billing/payments' },
          { label: 'Not Found' },
        ]}
      >
        <Card className="p-8 text-center space-y-3">
          <p className="text-sm font-semibold">Payment submission not found.</p>
          <Link to="/admin/billing/payments">
            <Button variant="outline" size="sm">Back to Queue</Button>
          </Link>
        </Card>
      </AdminShell>
    );
  }

  const auditEvents = getBillingAuditEvents({ paymentSubmissionId: payment.id });
  const canAction = payment.status === 'PENDING' || payment.status === 'UNDER_REVIEW';

  const handleUnderReview = () => {
    try {
      markPaymentUnderReview(user.id, payment.id, reviewNote);
      showToast({ type: 'info', title: 'Moved to Under Review' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Try again.',
      });
    }
  };

  const handleApprove = () => {
    try {
      const res = approvePaymentSubmission({
        adminId: user.id,
        submissionId: payment.id,
        reviewNote,
      });
      showToast({
        type: 'success',
        title: 'Payment Approved & Subscription Activated',
        description: `Billing record ${res.billingPeriod.billing_reference} created.`,
      });
      setApproveOpen(false);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Approval blocked',
        description: err instanceof Error ? err.message : 'Verification failed.',
      });
    }
  };

  const handleReject = () => {
    try {
      rejectPaymentSubmission({
        adminId: user.id,
        submissionId: payment.id,
        reason: rejectReason,
      });
      showToast({
        type: 'info',
        title: 'Payment Rejected',
        description: 'Rejection reason saved and business owner notified.',
      });
      setRejectOpen(false);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Rejection failed',
        description: err instanceof Error ? err.message : 'Provide a valid reason.',
      });
    }
  };

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Billing', to: '/admin/billing' },
        { label: 'Payments', to: '/admin/billing/payments' },
        { label: payment.reference_code },
      ]}
    >
      <AdminBillingGuard permission="billing.payments.review">
        <div className="space-y-6 max-w-4xl">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-bold font-mono text-[#14251F] dark:text-[#EDF4F0]">
                  {payment.reference_code}
                </h1>
                <PaymentStatusBadge status={payment.status} />
              </div>
              <p className="text-xs text-[#64748B]">
                Submitted {formatBillingManilaDateTime(payment.submitted_at)} by {payment.submitted_by_name}
              </p>
            </div>
            {canAction && (
              <div className="flex flex-wrap gap-2">
                {payment.status === 'PENDING' && (
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Hourglass className="w-4 h-4" />}
                    onClick={handleUnderReview}
                  >
                    Review Payment
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={() => setApproveOpen(true)}
                >
                  Approve Payment
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<XCircle className="w-4 h-4 text-[#DC2626]" />}
                  onClick={() => setRejectOpen(true)}
                >
                  Reject Payment
                </Button>
              </div>
            )}
          </div>

          <BillingModeBanner variant="admin" />

          <Card className="p-6 space-y-5">
            <CardHeader className="mb-0">
              <CardTitle>Submission Details</CardTitle>
              <CardDescription>Verify every field before confirming approval</CardDescription>
            </CardHeader>
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div>
                <dt className="text-[#64748B]">Business</dt>
                <dd className="font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  {payment.business_name_snapshot}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Subscription Plan</dt>
                <dd className="font-bold">
                  {payment.plan_name} (v{payment.plan_version}) · <span className="capitalize">{payment.billing_cycle}</span>
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Intent</dt>
                <dd className="font-semibold capitalize">{payment.intent}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Expected Amount</dt>
                <dd className="font-bold tabular-nums">{formatBillingPhp(payment.expected_amount_php)}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Submitted Amount</dt>
                <dd className="font-extrabold tabular-nums text-[#087F5B] dark:text-[#34D399]">
                  {formatBillingPhp(payment.submitted_amount_php)}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Payment Date</dt>
                <dd className="font-semibold tabular-nums">{payment.payment_date}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Method</dt>
                <dd className="font-semibold">{payment.payment_method_label}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Reference Number</dt>
                <dd className="font-mono font-bold">{payment.payment_reference_number}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Preview Period (Manila)</dt>
                <dd className="tabular-nums">
                  {formatBillingManilaDate(payment.period_start_preview)} → {formatBillingManilaDate(payment.period_end_preview)}
                </dd>
              </div>
            </dl>

            {payment.customer_note && (
              <div className="rounded-[10px] bg-[#FAFBF9] dark:bg-[#0F1C18] border border-[#E2E8E4] dark:border-[#233830] p-3 text-xs">
                <p className="font-semibold text-[#64748B]">Customer Note</p>
                <p className="text-[#14251F] dark:text-[#EDF4F0] mt-0.5">{payment.customer_note}</p>
              </div>
            )}

            {payment.rejection_reason && (
              <div className="rounded-[10px] bg-[#FEF2F2] dark:bg-[#2F1515] border border-[#FECACA] dark:border-[#5C2020] p-3 text-xs text-[#991B1B] dark:text-[#FCA5A5]">
                <p className="font-bold">Rejection Reason</p>
                <p className="mt-0.5">{payment.rejection_reason}</p>
              </div>
            )}

            <div className="pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A] flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#64748B]">Payment Proof Attachment</span>
              <PaymentProofViewer submissionId={payment.id} hasProof={Boolean(payment.proof)} />
            </div>
          </Card>

          <Card className="p-6 space-y-3">
            <CardHeader className="mb-0">
              <CardTitle>Audit Events</CardTitle>
              <CardDescription>Immutable event trail for this payment submission</CardDescription>
            </CardHeader>
            {auditEvents.length === 0 ? (
              <p className="text-xs text-[#64748B] py-3">No audit events recorded.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {auditEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] p-3 flex flex-wrap justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-[#14251F] dark:text-[#EDF4F0]">{ev.event_type}</p>
                      <p className="text-[#64748B]">{ev.reason || `${ev.previous_state || '—'} → ${ev.new_state || '—'}`}</p>
                    </div>
                    <div className="text-right text-[11px] text-[#64748B] tabular-nums">
                      <p>{ev.actor_name}</p>
                      <p>{formatBillingManilaDateTime(ev.created_at)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Confirm Approve Modal */}
        <Modal
          open={approveOpen}
          onClose={() => setApproveOpen(false)}
          title="Confirm Payment Approval"
          description="This action is atomic and idempotent — it activates/renews the subscription once and creates an immutable billing confirmation record."
          maxWidth="sm"
        >
          <div className="space-y-4">
            <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
              Approve <strong>{formatBillingPhp(payment.submitted_amount_php)}</strong> from{' '}
              <strong>{payment.business_name_snapshot}</strong> ({payment.payment_method_label} ref{' '}
              <span className="font-mono">{payment.payment_reference_number}</span>)?
            </p>
            <Textarea
              label="Optional Review Note"
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setApproveOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleApprove}>
                Confirm Approve
              </Button>
            </div>
          </div>
        </Modal>

        {/* Confirm Reject Modal */}
        <Modal
          open={rejectOpen}
          onClose={() => setRejectOpen(false)}
          title="Reject Payment Submission"
          description="A mandatory rejection reason is required and will be sent to the business owner."
          maxWidth="sm"
        >
          <div className="space-y-4">
            <Textarea
              label="Mandatory Rejection Reason"
              required
              placeholder="e.g., Reference number not found in GCash statement"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setRejectOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleReject}>
                Confirm Reject
              </Button>
            </div>
          </div>
        </Modal>
      </AdminBillingGuard>
    </AdminShell>
  );
}
