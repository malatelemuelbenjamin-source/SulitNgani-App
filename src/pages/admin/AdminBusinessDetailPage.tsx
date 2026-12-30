import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  CreditCard,
  History,
  MapPin,
  PauseCircle,
  RefreshCw,
  Store,
  XCircle,
} from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Avatar, EmptyState, StatusLabel } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { Input, Select, Textarea } from '@/src/components/ui/FormControls';
import {
  formatCurrencyPhp,
  SubscriptionStatusBadge,
  VerificationBadge,
} from '@/src/components/admin/AdminBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  adminAssignOrUpdateSubscription,
  adminUpdateBusinessVerification,
  getLatestVerificationForBusiness,
} from '@/src/services/adminStore';
import { formatShortDate } from '@/src/lib/utilities/helpers';
import type { BillingCycle, SubscriptionRecordStatus, VerificationStatus } from '@/src/types/database';

type ActionKind = VerificationStatus | 'suspend' | 'reactivate';

export function AdminBusinessDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();
  const adminStore = useAdminStore();

  const business = db.businesses.find((b) => b.id === id) || null;
  const owner = business ? db.profiles.find((p) => p.id === business.owner_id) || null : null;
  const verification = business
    ? getLatestVerificationForBusiness(adminStore, business.id, business.status, business.created_at)
    : null;
  const subscription = business
    ? adminStore.subscriptions.find((s) => s.business_id === business.id) || null
    : null;
  const history = business
    ? adminStore.status_history.filter((h) => h.business_id === business.id)
    : [];
  const branches = business ? db.branches.filter((br) => br.business_id === business.id) : [];
  const programs = business ? db.loyalty_programs.filter((p) => p.business_id === business.id) : [];
  const enrollmentsCount = business
    ? db.enrollments.filter((e) => e.business_id === business.id).length
    : 0;

  const [activeAction, setActiveAction] = useState<ActionKind | null>(null);
  const [reason, setReason] = useState('');
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState(() => subscription?.plan_id || adminStore.plans[0]?.id || '');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(subscription?.billing_cycle || 'monthly');
  const [subStatus, setSubStatus] = useState<SubscriptionRecordStatus>(subscription?.status || 'active');
  const [startDate, setStartDate] = useState(
    subscription?.start_date?.slice(0, 10) || new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(subscription?.end_date?.slice(0, 10) || '');
  const [paymentVerified, setPaymentVerified] = useState(subscription?.payment_verified ?? false);
  const [adminNotes, setAdminNotes] = useState(subscription?.admin_notes || '');
  const [subReason, setSubReason] = useState('');

  useDocumentMeta({
    title: business ? `${business.business_name} | Super Admin` : 'Business Detail | Super Admin',
    description: 'Inspect and manage merchant verification, status, and subscription.',
    noIndex: true,
  });

  if (!business || !verification) {
    return (
      <AdminShell
        breadcrumbs={[
          { label: 'Super Admin', to: '/admin/dashboard' },
          { label: 'Businesses', to: '/admin/businesses' },
          { label: 'Not Found' },
        ]}
      >
        <EmptyState
          icon={<Store className="w-6 h-6" />}
          title="Business not found"
          description="This business record does not exist."
          action={
            <Link to="/admin/businesses">
              <Button variant="primary" size="sm">Back to Businesses</Button>
            </Link>
          }
        />
      </AdminShell>
    );
  }

  const requiresReason =
    activeAction === 'rejected' || activeAction === 'suspend' || activeAction === 'correction_requested';

  const handleConfirmAction = () => {
    if (!activeAction || !user) return;
    if (requiresReason && reason.trim().length < 5) {
      showToast({
        type: 'error',
        title: 'Reason required',
        description: 'Please provide a clear explanation (at least 5 characters) for the business owner.',
      });
      return;
    }
    try {
      adminUpdateBusinessVerification({
        adminId: user.id,
        businessId: business.id,
        decision: activeAction,
        reason,
      });
      showToast({
        type: 'success',
        title: 'Business status updated',
        description: `${business.business_name} has been updated and logged in the audit trail.`,
      });
      setActiveAction(null);
      setReason('');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Unable to update business status.',
      });
    }
  };

  const handleAssignPlan = () => {
    if (!user) return;
    if (!selectedPlanId) {
      showToast({ type: 'error', title: 'Select a plan', description: 'Please choose a subscription plan.' });
      return;
    }
    try {
      adminAssignOrUpdateSubscription({
        adminId: user.id,
        businessId: business.id,
        planId: selectedPlanId,
        billingCycle,
        status: subStatus,
        startDate,
        endDate: endDate || null,
        adminNotes,
        paymentVerified,
        reason: subReason,
      });
      showToast({
        type: 'success',
        title: 'Subscription saved',
        description: `Manual subscription record updated for ${business.business_name}.`,
      });
      setPlanModalOpen(false);
      setSubReason('');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not save subscription',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const actionMeta: Record<ActionKind, { title: string; desc: string; confirmLabel: string; destructive?: boolean }> = {
    approved: {
      title: 'Approve Business (Platform Verified)',
      desc: `Approve ${business.business_name} and activate it in the public Explore Directory.`,
      confirmLabel: 'Approve Business',
    },
    reactivate: {
      title: 'Reactivate Business',
      desc: `Restore active platform status for ${business.business_name}.`,
      confirmLabel: 'Reactivate Business',
    },
    correction_requested: {
      title: 'Request Corrections',
      desc: 'Explain what the business owner needs to update before approval.',
      confirmLabel: 'Send Correction Request',
    },
    rejected: {
      title: 'Reject Verification',
      desc: 'Provide a clear reason why this business application was rejected.',
      confirmLabel: 'Reject Application',
      destructive: true,
    },
    suspend: {
      title: 'Suspend Business',
      desc: 'Provide the reason for suspending this business. It will be hidden from the public directory.',
      confirmLabel: 'Suspend Business',
      destructive: true,
    },
    pending_review: {
      title: 'Return to Pending Review',
      desc: 'Mark this verification record as pending review.',
      confirmLabel: 'Mark Pending',
    },
  };

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Businesses', to: '/admin/businesses' },
        { label: business.business_name },
      ]}
    >
      <div className="space-y-6">
        <Link
          to="/admin/businesses"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#087F5B] dark:text-[#94ABA0] dark:hover:text-[#34D399]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Businesses
        </Link>

        {/* Identity Header */}
        <Card className="p-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="flex items-start gap-4 min-w-0">
              <Avatar name={business.business_name} src={business.logo_url} size="xl" />
              <div className="space-y-1.5 min-w-0">
                <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                  {business.business_name}
                </h1>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <StatusLabel status={business.status} />
                  <VerificationBadge status={verification.status} />
                </div>
                <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
                  {business.category}
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {business.municipality}, {business.province}, {business.country}
                  </span>
                </p>
                {business.description && (
                  <p className="text-sm text-[#475569] dark:text-[#CBD5E1] max-w-2xl pt-1">
                    {business.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {business.status !== 'active' && (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={business.status === 'suspended' ? <RefreshCw className="w-4 h-4" /> : <BadgeCheck className="w-4 h-4" />}
                  onClick={() => setActiveAction(business.status === 'suspended' ? 'reactivate' : 'approved')}
                >
                  {business.status === 'suspended' ? 'Reactivate' : 'Approve'}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                leftIcon={<AlertCircle className="w-4 h-4" />}
                onClick={() => setActiveAction('correction_requested')}
              >
                Request Corrections
              </Button>
              {verification.status !== 'rejected' && business.status !== 'active' && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<XCircle className="w-4 h-4" />}
                  onClick={() => setActiveAction('rejected')}
                >
                  Reject
                </Button>
              )}
              {business.status !== 'suspended' && (
                <Button
                  variant="destructive"
                  size="sm"
                  leftIcon={<PauseCircle className="w-4 h-4" />}
                  onClick={() => setActiveAction('suspend')}
                >
                  Suspend
                </Button>
              )}
            </div>
          </div>
          {verification.note && (
            <div className="mt-5 p-3.5 rounded-[12px] bg-[#FAFBF9] dark:bg-[#0F1C18] border border-[#E2E8E4] dark:border-[#233830] text-sm">
              <p className="text-xs font-semibold text-[#64748B] dark:text-[#8BA399]">
                Latest Review Note ({verification.reviewer_name || 'Admin'}):
              </p>
              <p className="mt-1 text-[#14251F] dark:text-[#EDF4F0]">{verification.note}</p>
            </div>
          )}
        </Card>

        {/* Real Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4 space-y-1">
            <CardDescription>Branches</CardDescription>
            <p className="text-2xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">{branches.length}</p>
          </Card>
          <Card className="p-4 space-y-1">
            <CardDescription>Loyalty Programs</CardDescription>
            <p className="text-2xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">{programs.length}</p>
          </Card>
          <Card className="p-4 space-y-1">
            <CardDescription>Card Enrollments</CardDescription>
            <p className="text-2xl font-bold tabular-nums text-[#087F5B] dark:text-[#34D399]">{enrollmentsCount}</p>
          </Card>
          <Card className="p-4 space-y-1">
            <CardDescription>Registered</CardDescription>
            <p className="text-lg font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
              {formatShortDate(business.created_at)}
            </p>
          </Card>
        </div>

        {/* Owner & Subscription */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Owner Information</CardTitle>
              <CardDescription>Linked merchant account holder</CardDescription>
            </CardHeader>
            {owner ? (
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={owner.full_name} src={owner.avatar_url} size="md" />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0] truncate">
                      {owner.full_name}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0] truncate">
                      {owner.email || '—'}
                    </p>
                  </div>
                </div>
                <Link to={`/admin/users/${owner.id}`}>
                  <Button variant="outline" size="sm">View User</Button>
                </Link>
              </div>
            ) : (
              <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">Owner profile not found.</p>
            )}
          </Card>

          <Card className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle>Manual Subscription</CardTitle>
                <CardDescription>Assigned plan record (no online payment processing)</CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<CreditCard className="w-4 h-4" />}
                onClick={() => {
                  setSelectedPlanId(subscription?.plan_id || adminStore.plans[0]?.id || '');
                  setBillingCycle(subscription?.billing_cycle || 'monthly');
                  setSubStatus(subscription?.status || 'active');
                  setStartDate(subscription?.start_date?.slice(0, 10) || new Date().toISOString().slice(0, 10));
                  setEndDate(subscription?.end_date?.slice(0, 10) || '');
                  setPaymentVerified(subscription?.payment_verified ?? false);
                  setAdminNotes(subscription?.admin_notes || '');
                  setPlanModalOpen(true);
                }}
              >
                {subscription ? 'Update Plan' : 'Assign Plan'}
              </Button>
            </div>
            {subscription ? (
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                    {subscription.plan_name} ({subscription.billing_cycle})
                  </span>
                  <SubscriptionStatusBadge status={subscription.status} />
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                  Period: {formatShortDate(subscription.start_date)} → {subscription.end_date ? formatShortDate(subscription.end_date) : 'Open-ended'}
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                  Payment verified manually: <strong>{subscription.payment_verified ? 'Yes' : 'No'}</strong>
                </p>
                {subscription.admin_notes && (
                  <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">Notes: {subscription.admin_notes}</p>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
                No manual subscription record assigned yet. Legacy registration plan: <strong className="capitalize">{business.subscription_plan}</strong>.
              </p>
            )}
          </Card>
        </div>

        {/* Status History */}
        <Card className="p-0 overflow-hidden">
          <div className="p-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <CardTitle>Status &amp; Verification History</CardTitle>
            <CardDescription>Audit log of every administrative decision for this business</CardDescription>
          </div>
          {history.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<History className="w-5 h-5" />}
                title="No status transitions yet"
                description="Approvals, rejections, correction requests, and suspensions will be recorded here."
                className="border-0 bg-transparent py-6"
              />
            </div>
          ) : (
            <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
              {history.map((entry) => (
                <div key={entry.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                  <div className="space-y-0.5">
                    <p className="font-medium text-[#14251F] dark:text-[#EDF4F0]">
                      {entry.previous_status} → <span className="text-[#087F5B] dark:text-[#34D399]">{entry.new_status}</span>
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                      By {entry.actor_name}
                      {entry.reason ? ` · Reason: ${entry.reason}` : ''}
                    </p>
                  </div>
                  <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums shrink-0">
                    {formatShortDate(entry.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Status Action Modal */}
      <Modal
        open={Boolean(activeAction)}
        onClose={() => {
          setActiveAction(null);
          setReason('');
        }}
        title={activeAction ? actionMeta[activeAction].title : ''}
        description={activeAction ? actionMeta[activeAction].desc : ''}
      >
        <div className="space-y-4">
          <Textarea
            label={requiresReason ? 'Reason / Note for Owner' : 'Optional Note'}
            required={requiresReason}
            placeholder="Write a clear, helpful message for the business owner..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setActiveAction(null)}>
              Cancel
            </Button>
            <Button
              variant={activeAction && actionMeta[activeAction].destructive ? 'destructive' : 'primary'}
              size="sm"
              onClick={handleConfirmAction}
            >
              {activeAction ? actionMeta[activeAction].confirmLabel : 'Confirm'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Manual Subscription Modal */}
      <Modal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title="Manual Subscription Management"
        description="Assign or update a plan record. Payment verification must be confirmed manually."
        maxWidth="lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Subscription Plan"
              value={selectedPlanId}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              options={adminStore.plans
                .filter((p) => !p.is_archived || p.id === subscription?.plan_id)
                .map((p) => ({
                  value: p.id,
                  label: `${p.name} (${formatCurrencyPhp(p.price_monthly)}/mo)`,
                }))}
            />
            <Select
              label="Billing Cycle"
              value={billingCycle}
              onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
              options={[
                { value: 'monthly', label: 'Monthly' },
                { value: 'annual', label: 'Annual' },
              ]}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Status"
              value={subStatus}
              onChange={(e) => setSubStatus(e.target.value as SubscriptionRecordStatus)}
              options={[
                { value: 'trial', label: 'Trial' },
                { value: 'active', label: 'Active' },
                { value: 'expired', label: 'Expired' },
                { value: 'cancelled', label: 'Cancelled' },
                { value: 'suspended', label: 'Suspended' },
              ]}
            />
            <Input
              label="Start Date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              label="End Date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2.5 text-sm text-[#14251F] dark:text-[#EDF4F0] cursor-pointer">
            <input
              type="checkbox"
              checked={paymentVerified}
              onChange={(e) => setPaymentVerified(e.target.checked)}
              className="w-4 h-4 accent-[#087F5B] rounded"
            />
            <span>Payment verified manually by administrator</span>
          </label>
          <Textarea
            label="Admin Notes"
            placeholder="Invoice reference, manual bank transfer note, or renewal terms..."
            value={adminNotes}
            onChange={(e) => setAdminNotes(e.target.value)}
          />
          <Input
            label="Reason for Change (Logged)"
            placeholder="e.g., Initial manual plan assignment"
            value={subReason}
            onChange={(e) => setSubReason(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setPlanModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleAssignPlan}>
              Save Subscription
            </Button>
          </div>
        </div>
      </Modal>
    </AdminShell>
  );
}
