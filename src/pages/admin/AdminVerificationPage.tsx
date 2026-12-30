import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, BadgeCheck, Eye, XCircle } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card } from '@/src/components/ui/Card';
import { Avatar, EmptyState } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { Textarea } from '@/src/components/ui/FormControls';
import { VerificationBadge } from '@/src/components/admin/AdminBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  adminUpdateBusinessVerification,
  getLatestVerificationForBusiness,
} from '@/src/services/adminStore';
import { formatShortDate } from '@/src/lib/utilities/helpers';
import type { VerificationStatus } from '@/src/types/database';

const TABS: Array<{ key: VerificationStatus; label: string }> = [
  { key: 'pending_review', label: 'Pending Review' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'correction_requested', label: 'Correction Requested' },
];

export function AdminVerificationPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();
  const adminStore = useAdminStore();

  const [tab, setTab] = useState<VerificationStatus>('pending_review');
  const [modalTarget, setModalTarget] = useState<{
    businessId: string;
    businessName: string;
    decision: 'approved' | 'rejected' | 'correction_requested';
  } | null>(null);
  const [reason, setReason] = useState('');

  useDocumentMeta({
    title: 'Business Verification | SulitNgani Super Admin',
    description: 'Review and approve merchant applications with Platform Verified status.',
    noIndex: true,
  });

  const enriched = useMemo(
    () =>
      db.businesses.map((biz) => ({
        biz,
        owner: db.profiles.find((p) => p.id === biz.owner_id),
        req: getLatestVerificationForBusiness(adminStore, biz.id, biz.status, biz.created_at),
      })),
    [db.businesses, db.profiles, adminStore]
  );

  const tabItems = enriched.filter((e) => e.req.status === tab);

  const handleDecision = () => {
    if (!user || !modalTarget) return;
    const needsReason = modalTarget.decision !== 'approved';
    if (needsReason && reason.trim().length < 5) {
      showToast({
        type: 'error',
        title: 'Reason required',
        description: 'Provide a clear explanation (at least 5 characters) before submitting.',
      });
      return;
    }
    try {
      adminUpdateBusinessVerification({
        adminId: user.id,
        businessId: modalTarget.businessId,
        decision: modalTarget.decision,
        reason,
      });
      showToast({
        type: 'success',
        title:
          modalTarget.decision === 'approved'
            ? 'Marked as Platform Verified'
            : modalTarget.decision === 'rejected'
              ? 'Application rejected'
              : 'Correction request sent',
        description: `${modalTarget.businessName} has been updated.`,
      });
      setModalTarget(null);
      setReason('');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Business Verification' },
      ]}
    >
      <div className="space-y-6">
        <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            Business Verification
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
            Approved businesses receive the <strong>Platform Verified</strong> status confirming internal SulitNgani review only (not government accreditation).
          </p>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-[#E2E8E4] dark:border-[#233830] pb-3">
          {TABS.map((t) => {
            const count = enriched.filter((e) => e.req.status === t.key).length;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`px-3.5 py-2 rounded-[10px] text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#087F5B] text-white'
                    : 'bg-white dark:bg-[#14231E] border border-[#E2E8E4] dark:border-[#233830] text-[#475569] dark:text-[#CBD5E1] hover:border-[#087F5B]'
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`text-xs font-bold tabular-nums px-1.5 py-0.5 rounded-[6px] ${
                    active ? 'bg-white/20 text-white' : 'bg-[#F1F5F3] dark:bg-[#1E332B] text-[#14251F] dark:text-[#EDF4F0]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {tabItems.length === 0 ? (
          <EmptyState
            icon={<BadgeCheck className="w-6 h-6" />}
            title={`No ${TABS.find((t) => t.key === tab)?.label.toLowerCase()} applications`}
            description="When businesses enter this verification stage, they will appear here for review."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {tabItems.map(({ biz, owner, req }) => (
              <Card key={biz.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  <Avatar name={biz.business_name} src={biz.logo_url} size="lg" />
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Link
                        to={`/admin/businesses/${biz.id}`}
                        className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0] hover:text-[#087F5B] dark:hover:text-[#34D399]"
                      >
                        {biz.business_name}
                      </Link>
                      <VerificationBadge status={req.status} />
                    </div>
                    <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
                      {biz.category} · {biz.municipality}, {biz.province}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                      Owner: {owner?.full_name || 'Unknown'} · Submitted {formatShortDate(req.submitted_at)}
                      {req.reviewed_at ? ` · Reviewed ${formatShortDate(req.reviewed_at)}` : ''}
                    </p>
                    {req.note && (
                      <p className="text-xs text-[#475569] dark:text-[#CBD5E1] pt-1">
                        <strong>Note:</strong> {req.note}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link to={`/admin/businesses/${biz.id}`}>
                    <Button variant="outline" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}>
                      Inspect
                    </Button>
                  </Link>
                  {req.status !== 'approved' && (
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<BadgeCheck className="w-3.5 h-3.5" />}
                      onClick={() =>
                        setModalTarget({ businessId: biz.id, businessName: biz.business_name, decision: 'approved' })
                      }
                    >
                      Approve
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<AlertCircle className="w-3.5 h-3.5" />}
                    onClick={() =>
                      setModalTarget({
                        businessId: biz.id,
                        businessName: biz.business_name,
                        decision: 'correction_requested',
                      })
                    }
                  >
                    Request Fix
                  </Button>
                  {req.status !== 'rejected' && (
                    <Button
                      variant="destructive"
                      size="sm"
                      leftIcon={<XCircle className="w-3.5 h-3.5" />}
                      onClick={() =>
                        setModalTarget({ businessId: biz.id, businessName: biz.business_name, decision: 'rejected' })
                      }
                    >
                      Reject
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(modalTarget)}
        onClose={() => {
          setModalTarget(null);
          setReason('');
        }}
        title={
          modalTarget?.decision === 'approved'
            ? `Approve ${modalTarget.businessName}?`
            : modalTarget?.decision === 'rejected'
              ? `Reject ${modalTarget?.businessName}?`
              : `Request corrections for ${modalTarget?.businessName}`
        }
        description={
          modalTarget?.decision === 'approved'
            ? 'This marks the business as Platform Verified and makes it active in the Explore Directory.'
            : 'Please provide a clear reason so the owner understands what action is needed.'
        }
      >
        <div className="space-y-4">
          <Textarea
            label={modalTarget?.decision === 'approved' ? 'Approval Note (Optional)' : 'Reason / Correction Details'}
            required={modalTarget?.decision !== 'approved'}
            placeholder="Write a note for the business owner..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setModalTarget(null)}>
              Cancel
            </Button>
            <Button
              variant={modalTarget?.decision === 'rejected' ? 'destructive' : 'primary'}
              size="sm"
              onClick={handleDecision}
            >
              Confirm Decision
            </Button>
          </div>
        </div>
      </Modal>
    </AdminShell>
  );
}
