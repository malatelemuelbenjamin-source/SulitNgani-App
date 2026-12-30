import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { UploadCloud, XCircle } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Input, Select, Textarea } from '@/src/components/ui/FormControls';
import { BillingModeBanner } from '@/src/components/billing/BillingModeBanner';
import { BusinessBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import { PaymentStatusBadge } from '@/src/components/billing/BillingStatusBadges';
import { PaymentProofViewer } from '@/src/components/billing/PaymentProofViewer';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  calculatePlanCharge,
  cancelPendingPayment,
  formatBillingManilaDateTime,
  formatBillingPhp,
  getBillingRolloutSettings,
  listBusinessPaymentSubmissions,
  listSubscriptionPlans,
  submitManualPayment,
} from '@/src/services/billing';
import type { BillingCycle, PaymentMethodType } from '@/src/types/billing';

export function BusinessSubscriptionPaymentPage() {
  const { user, business } = useAuth();
  const { showToast } = useToast();
  const [params] = useSearchParams();
  useBillingStore();

  const paidPlans = listSubscriptionPlans({ excludeTrial: true }).filter(
    (p) => !p.is_custom_pricing
  );
  const settings = getBillingRolloutSettings();
  const methods = settings.payment_methods.filter((m) => m.enabled);

  const [planId, setPlanId] = useState(params.get('planId') || paidPlans[0]?.id || '');
  const [cycle, setCycle] = useState<BillingCycle>(
    params.get('cycle') === 'annual' ? 'annual' : 'monthly'
  );
  const intentParam = params.get('intent');
  const intent: 'activation' | 'renewal' | 'upgrade' =
    intentParam === 'renewal' ? 'renewal' : intentParam === 'upgrade' ? 'upgrade' : 'activation';

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>(
    methods[0]?.type || 'gcash'
  );
  const [referenceNumber, setReferenceNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [customerNote, setCustomerNote] = useState('');
  const [proofFile, setProofFile] = useState<{
    file_name: string;
    mime_type: string;
    file_size_bytes: number;
    private_data_url?: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useDocumentMeta({
    title: 'Submit Manual Payment | SulitNgani Business',
    description: 'Submit manual GCash, Maya, or Bank Transfer payment details for verification.',
    noIndex: true,
  });

  if (!user || !business) return null;

  let expectedCharge = 0;
  try {
    if (planId) {
      expectedCharge = calculatePlanCharge({
        businessId: business.id,
        planId,
        billingCycle: cycle,
        intent,
      }).charge_amount_php;
    }
  } catch {
    expectedCharge = 0;
  }

  const [submittedAmount, setSubmittedAmount] = useState<string>(
    expectedCharge > 0 ? String(expectedCharge) : ''
  );

  const submissions = listBusinessPaymentSubmissions(business.id);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      showToast({
        type: 'error',
        title: 'Unsupported image type',
        description: 'Upload a PNG, JPG, or WebP screenshot.',
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast({
        type: 'error',
        title: 'File too large',
        description: 'Payment proof image must be 5 MB or smaller.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setProofFile({
        file_name: file.name,
        mime_type: file.type,
        file_size_bytes: file.size,
        private_data_url: typeof reader.result === 'string' ? reader.result : undefined,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const selectedMethodMeta = methods.find((m) => m.type === paymentMethod);
      const parsedAmount = Number(submittedAmount || expectedCharge);
      const record = submitManualPayment({
        actorId: user.id,
        businessId: business.id,
        planId,
        billingCycle: cycle,
        intent,
        paymentMethod,
        paymentMethodLabel: selectedMethodMeta?.label || paymentMethod.toUpperCase(),
        paymentReferenceNumber: referenceNumber,
        paymentDate,
        submittedAmountPhp: parsedAmount,
        proof: proofFile,
        customerNote,
      });
      showToast({
        type: 'success',
        title: 'Payment submitted for review',
        description: `Reference ${record.reference_code} is now PENDING Super Admin verification.`,
      });
      setReferenceNumber('');
      setCustomerNote('');
      setProofFile(null);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Submission failed',
        description: err instanceof Error ? err.message : 'Check your payment details.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = (submissionId: string) => {
    try {
      cancelPendingPayment({ actorId: user.id, businessId: business.id, submissionId });
      showToast({
        type: 'info',
        title: 'Payment submission cancelled',
        description: 'Your pending submission has been cancelled.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not cancel',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Subscription', to: '/business/subscription' },
        { label: 'Submit Payment' },
      ]}
    >
      <BusinessBillingGuard permission="billing.manage">
        <div className="space-y-6">
          <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Manual Payment Submission
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Submit your GCash, Maya, or Bank Transfer details. Subscriptions activate only after Super Admin verification.
            </p>
          </div>

          <BillingModeBanner variant="business" />

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <Card className="lg:col-span-3 p-6">
              <form onSubmit={handleSubmit} className="space-y-4">
                <CardHeader className="mb-0">
                  <CardTitle>Payment Details</CardTitle>
                  <CardDescription>
                    No automatic gateway is connected. Proof images are stored privately.
                  </CardDescription>
                </CardHeader>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select
                    label="Selected Plan"
                    value={planId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setPlanId(nextId);
                      try {
                        const c = calculatePlanCharge({
                          businessId: business.id,
                          planId: nextId,
                          billingCycle: cycle,
                          intent,
                        });
                        setSubmittedAmount(String(c.charge_amount_php));
                      } catch {
                        // ignore
                      }
                    }}
                    options={paidPlans.map((p) => ({
                      value: p.id,
                      label: `${p.name} (${formatBillingPhp(cycle === 'annual' ? p.price_annual_php : p.price_monthly_php)})`,
                    }))}
                  />
                  <Select
                    label="Billing Cycle"
                    value={cycle}
                    onChange={(e) => {
                      const nextCycle = e.target.value as BillingCycle;
                      setCycle(nextCycle);
                      try {
                        const c = calculatePlanCharge({
                          businessId: business.id,
                          planId,
                          billingCycle: nextCycle,
                          intent,
                        });
                        setSubmittedAmount(String(c.charge_amount_php));
                      } catch {
                        // ignore
                      }
                    }}
                    options={[
                      { value: 'monthly', label: 'Monthly (30 days)' },
                      { value: 'annual', label: 'Annual (365 days)' },
                    ]}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select
                    label="Payment Method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodType)}
                    options={[
                      { value: 'gcash', label: 'GCash' },
                      { value: 'maya', label: 'Maya' },
                      { value: 'bank_transfer', label: 'Bank Transfer' },
                      { value: 'other', label: 'Other Admin-Configured Method' },
                    ]}
                  />
                  <Input
                    label="Payment Date"
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Reference Number"
                    required
                    placeholder="e.g., 901234567890"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                  />
                  <Input
                    label={`Submitted Amount (Expected: ${formatBillingPhp(expectedCharge)})`}
                    type="number"
                    min={1}
                    step="0.01"
                    required
                    value={submittedAmount}
                    onChange={(e) => setSubmittedAmount(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                    Payment Proof Screenshot (Private — PNG/JPG/WebP, max 5 MB)
                  </label>
                  <label className="flex flex-col items-center justify-center gap-2 rounded-[12px] border-2 border-dashed border-[#CBD5E1] dark:border-[#2A4239] bg-[#FAFBF9] dark:bg-[#0F1C18] p-5 text-center cursor-pointer hover:border-[#087F5B]">
                    <UploadCloud className="w-6 h-6 text-[#087F5B] dark:text-[#34D399]" />
                    <span className="text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      {proofFile ? `${proofFile.file_name} (${Math.max(1, Math.round(proofFile.file_size_bytes / 1024))} KB)` : 'Click to attach private proof screenshot'}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={handleFileChange}
                    />
                  </label>
                </div>

                <Textarea
                  label="Optional Note"
                  placeholder="Sender name, branch note, or transfer details..."
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                />

                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  disabled={submitting || paidPlans.length === 0}
                >
                  {submitting ? 'Submitting...' : 'Submit Payment for Verification'}
                </Button>
              </form>
            </Card>

            <Card className="lg:col-span-2 p-6 space-y-4">
              <CardHeader className="mb-0">
                <CardTitle>Your Payment Submissions</CardTitle>
                <CardDescription>Live verification status tracking</CardDescription>
              </CardHeader>

              {submissions.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0] py-6 text-center">
                  No manual payment submissions yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {submissions.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-[12px] border border-[#E2E8E4] dark:border-[#233830] p-3.5 space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-[#14251F] dark:text-[#EDF4F0]">
                            {p.plan_name} ({p.billing_cycle})
                          </p>
                          <p className="font-mono text-[11px] text-[#64748B]">
                            {p.reference_code}
                          </p>
                        </div>
                        <PaymentStatusBadge status={p.status} />
                      </div>
                      <p className="text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                        {p.payment_method_label} · Ref {p.payment_reference_number} ·{' '}
                        <strong>{formatBillingPhp(p.submitted_amount_php)}</strong>
                      </p>
                      <p className="text-[11px] text-[#64748B] tabular-nums">
                        Submitted {formatBillingManilaDateTime(p.submitted_at)}
                      </p>
                      {p.rejection_reason && (
                        <p className="text-[11px] text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2F1515] rounded-[8px] px-2.5 py-1.5">
                          Rejection reason: {p.rejection_reason}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <PaymentProofViewer submissionId={p.id} hasProof={Boolean(p.proof)} />
                        {p.status === 'PENDING' && (
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<XCircle className="w-3.5 h-3.5" />}
                            onClick={() => handleCancel(p.id)}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </BusinessBillingGuard>
    </BusinessDashboardLayout>
  );
}
