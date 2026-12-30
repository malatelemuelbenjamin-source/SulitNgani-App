import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, History, PauseCircle, RefreshCw, Store, Users } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Avatar, EmptyState, StatusLabel } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { Textarea } from '@/src/components/ui/FormControls';
import { AccountStatusBadge, formatActionLabel } from '@/src/components/admin/AdminBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { adminSetUserAccountStatus } from '@/src/services/adminStore';
import { formatShortDate } from '@/src/lib/utilities/helpers';

export function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user: currentAdmin } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();

  const targetProfile = db.profiles.find((p) => p.id === id) || null;
  const roles = targetProfile
    ? db.user_roles.filter((r) => r.user_id === targetProfile.id).map((r) => r.role)
    : [];
  const linkedBusiness = targetProfile
    ? db.businesses.find((b) => b.owner_id === targetProfile.id) || null
    : null;
  const enrollments = targetProfile
    ? db.enrollments.filter((e) => e.customer_id === targetProfile.id)
    : [];
  const activity = targetProfile
    ? db.audit_logs.filter((l) => l.actor_id === targetProfile.id || l.entity_id === targetProfile.id).slice(0, 20)
    : [];

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [reason, setReason] = useState('');

  useDocumentMeta({
    title: targetProfile ? `${targetProfile.full_name} | Super Admin` : 'User Detail | Super Admin',
    description: 'Inspect user account details, linked business, and suspension controls.',
    noIndex: true,
  });

  if (!targetProfile) {
    return (
      <AdminShell
        breadcrumbs={[
          { label: 'Super Admin', to: '/admin/dashboard' },
          { label: 'Users', to: '/admin/users' },
          { label: 'Not Found' },
        ]}
      >
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="User not found"
          description="This user account does not exist."
          action={
            <Link to="/admin/users">
              <Button variant="primary" size="sm">Back to Users</Button>
            </Link>
          }
        />
      </AdminShell>
    );
  }

  const currentStatus = targetProfile.account_status || 'active';
  const nextStatus = currentStatus === 'suspended' ? 'active' : 'suspended';

  const handleToggleStatus = () => {
    if (!currentAdmin) return;
    if (nextStatus === 'suspended' && reason.trim().length < 5) {
      showToast({
        type: 'error',
        title: 'Reason required',
        description: 'Please provide a clear reason (at least 5 characters) before suspending this user.',
      });
      return;
    }
    try {
      adminSetUserAccountStatus({
        adminId: currentAdmin.id,
        targetUserId: targetProfile.id,
        status: nextStatus,
        reason,
      });
      showToast({
        type: 'success',
        title: nextStatus === 'suspended' ? 'User suspended' : 'User reactivated',
        description: `${targetProfile.full_name}'s account status has been updated.`,
      });
      setStatusModalOpen(false);
      setReason('');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action blocked',
        description: err instanceof Error ? err.message : 'Unable to update user status.',
      });
    }
  };

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Users', to: '/admin/users' },
        { label: targetProfile.full_name },
      ]}
    >
      <div className="space-y-6">
        <Link
          to="/admin/users"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#087F5B] dark:text-[#94ABA0] dark:hover:text-[#34D399]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Users
        </Link>

        <Card className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <Avatar name={targetProfile.full_name} src={targetProfile.avatar_url} size="xl" />
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                  {targetProfile.full_name}
                </h1>
                <AccountStatusBadge status={currentStatus} />
              </div>
              <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">{targetProfile.email || '—'}</p>
              <p className="text-xs text-[#64748B] dark:text-[#94ABA0] capitalize">
                Role(s): <strong className="text-[#14251F] dark:text-[#EDF4F0]">{roles.map((r) => r.replace(/_/g, ' ')).join(', ') || 'None'}</strong>
                <span className="mx-2" aria-hidden="true">·</span>
                Joined <span className="tabular-nums">{formatShortDate(targetProfile.created_at)}</span>
              </p>
            </div>
          </div>

          <Button
            variant={nextStatus === 'suspended' ? 'destructive' : 'primary'}
            size="sm"
            leftIcon={nextStatus === 'suspended' ? <PauseCircle className="w-4 h-4" /> : <RefreshCw className="w-4 h-4" />}
            onClick={() => setStatusModalOpen(true)}
          >
            {nextStatus === 'suspended' ? 'Suspend Account' : 'Reactivate Account'}
          </Button>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Linked Business</CardTitle>
              <CardDescription>Business account owned by this user</CardDescription>
            </CardHeader>
            {linkedBusiness ? (
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0] truncate">
                    {linkedBusiness.business_name}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                    {linkedBusiness.category} · {linkedBusiness.municipality}
                  </p>
                  <StatusLabel status={linkedBusiness.status} />
                </div>
                <Link to={`/admin/businesses/${linkedBusiness.id}`}>
                  <Button variant="outline" size="sm" leftIcon={<Store className="w-3.5 h-3.5" />}>
                    Open Business
                  </Button>
                </Link>
              </div>
            ) : (
              <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
                No business account is linked to this user.
              </p>
            )}
          </Card>

          <Card className="space-y-3">
            <CardHeader className="mb-0">
              <CardTitle>Account Summary</CardTitle>
              <CardDescription>Loyalty wallet participation metrics</CardDescription>
            </CardHeader>
            <div className="grid grid-cols-2 gap-4 pt-1">
              <div className="p-3.5 rounded-[12px] bg-[#FAFBF9] dark:bg-[#0F1C18] border border-[#E2E8E4] dark:border-[#233830]">
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">Enrolled Cards</p>
                <p className="text-2xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                  {enrollments.length}
                </p>
              </div>
              <div className="p-3.5 rounded-[12px] bg-[#FAFBF9] dark:bg-[#0F1C18] border border-[#E2E8E4] dark:border-[#233830]">
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">Referral Code</p>
                <p className="text-lg font-bold tabular-nums text-[#087F5B] dark:text-[#34D399]">
                  {targetProfile.referral_code || '—'}
                </p>
              </div>
            </div>
          </Card>
        </div>

        <Card className="p-0 overflow-hidden">
          <div className="p-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <CardTitle>User Activity Log</CardTitle>
            <CardDescription>Recent audited events associated with this account</CardDescription>
          </div>
          {activity.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<History className="w-5 h-5" />}
                title="No activity recorded"
                description="Actions involving this user will appear here."
                className="border-0 bg-transparent py-6"
              />
            </div>
          ) : (
            <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
              {activity.map((log) => (
                <div key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm">
                  <div>
                    <p className="font-medium text-[#14251F] dark:text-[#EDF4F0]">
                      {formatActionLabel(log.action)}
                      {log.details ? <span className="font-normal text-[#64748B] dark:text-[#94ABA0]"> — {log.details}</span> : null}
                    </p>
                    {log.reason && (
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">Reason: {log.reason}</p>
                    )}
                  </div>
                  <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums shrink-0">
                    {formatShortDate(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={statusModalOpen}
        onClose={() => {
          setStatusModalOpen(false);
          setReason('');
        }}
        title={nextStatus === 'suspended' ? 'Suspend User Account?' : 'Reactivate User Account?'}
        description={
          nextStatus === 'suspended'
            ? 'Suspended users are blocked from signing in. The last active Super Admin cannot be suspended.'
            : 'Restores full sign-in access for this user.'
        }
      >
        <div className="space-y-4">
          <Textarea
            label={nextStatus === 'suspended' ? 'Reason for Suspension' : 'Note (Optional)'}
            required={nextStatus === 'suspended'}
            placeholder="Provide a reason recorded in the audit log..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setStatusModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={nextStatus === 'suspended' ? 'destructive' : 'primary'}
              size="sm"
              onClick={handleToggleStatus}
            >
              {nextStatus === 'suspended' ? 'Confirm Suspension' : 'Reactivate User'}
            </Button>
          </div>
        </div>
      </Modal>
    </AdminShell>
  );
}
