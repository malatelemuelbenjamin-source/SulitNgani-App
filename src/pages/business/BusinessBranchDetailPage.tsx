import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, History, MapPin, PencilLine, Phone, Power, Users } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Avatar, EmptyState } from '@/src/components/ui/Feedback';
import { ConfirmDialog } from '@/src/components/ui/Modal';
import {
  formatManilaDate,
  formatManilaDateTime,
  StaffStatusBadge,
} from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useBusinessStore } from '@/src/hooks/useBusinessStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  BRANCH_TYPE_LABELS,
  BUSINESS_STAFF_ROLE_LABELS,
  DAYS_OF_WEEK,
  getBranchMetadata,
  setBranchStatus,
} from '@/src/services/businessStore';

export function BusinessBranchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, business } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();
  const bStore = useBusinessStore();

  const [confirmOpen, setConfirmOpen] = useState(false);

  const branch =
    business && id ? db.branches.find((b) => b.id === id && b.business_id === business.id) || null : null;
  const meta =
    branch && business
      ? getBranchMetadata(bStore, branch.id, business.id, false)
      : null;

  const assignedStaff =
    branch && business
      ? bStore.staff_records.filter(
          (s) => s.business_id === business.id && s.assigned_branch_ids.includes(branch.id)
        )
      : [];

  const activity =
    branch && business
      ? bStore.activity_logs
          .filter((l) => l.business_id === business.id && (l.branch_id === branch.id || l.target_id === branch.id))
          .slice(0, 15)
      : [];

  useDocumentMeta({
    title: branch ? `${branch.branch_name} | SulitNgani` : 'Branch Detail | SulitNgani',
    description: 'Inspect branch details, operating hours, assigned staff, and activity.',
    noIndex: true,
  });

  if (!business || !branch || !meta) {
    return (
      <BusinessDashboardLayout
        breadcrumbs={[
          { label: 'Business', to: '/business/dashboard' },
          { label: 'Branches', to: '/business/branches' },
          { label: 'Not Found' },
        ]}
      >
        <EmptyState
          icon={<Building2 className="w-6 h-6" />}
          title="Branch not found"
          description="This branch does not exist or does not belong to your business."
          action={
            <Link to="/business/branches">
              <Button variant="primary" size="sm">Back to Branches</Button>
            </Link>
          }
        />
      </BusinessDashboardLayout>
    );
  }

  const handleToggleStatus = () => {
    if (!user) return;
    const next = meta.status === 'active' ? 'inactive' : 'active';
    try {
      setBranchStatus(user.id, business.id, branch.id, next);
      showToast({
        type: 'success',
        title: next === 'active' ? 'Branch activated' : 'Branch deactivated',
        description: `${branch.branch_name} is now ${next}.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Unable to change status.',
      });
    } finally {
      setConfirmOpen(false);
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Branches', to: '/business/branches' },
        { label: branch.branch_name },
      ]}
    >
      <div className="space-y-6">
        <Link
          to="/business/branches"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#087F5B]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Branches
        </Link>

        <Card className="p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                {branch.branch_name}
              </h1>
              {meta.is_main_branch && (
                <span className="text-xs font-bold uppercase text-[#087F5B] dark:text-[#34D399]">
                  Main Branch
                </span>
              )}
              <span
                className={`text-xs font-semibold ${
                  meta.status === 'active'
                    ? 'text-[#15803D] dark:text-[#4ADE80]'
                    : 'text-[#64748B] dark:text-[#94ABA0]'
                }`}
              >
                · {meta.status === 'active' ? 'Active' : 'Inactive'}
              </span>
            </div>
            <p className="text-xs font-mono text-[#64748B] dark:text-[#94ABA0]">
              Code: {meta.branch_code} · {BRANCH_TYPE_LABELS[meta.branch_type]} · {business.business_name}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-[#475569] dark:text-[#CBD5E1] pt-1">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#087F5B]" />
                {branch.address}
                {meta.barangay ? `, Brgy. ${meta.barangay}` : ''}, {branch.municipality}, {meta.province}
              </span>
              {branch.phone && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Phone className="w-4 h-4 text-[#087F5B]" />
                  {branch.phone}
                </span>
              )}
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums">
              Created {formatManilaDate(branch.created_at)} · Updated {formatManilaDate(meta.updated_at)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link to={`/business/branches/${branch.id}/edit`}>
              <Button variant="primary" size="sm" leftIcon={<PencilLine className="w-4 h-4" />}>
                Edit Branch
              </Button>
            </Link>
            <Button
              variant={meta.status === 'active' ? 'outline' : 'primary'}
              size="sm"
              leftIcon={<Power className="w-4 h-4" />}
              onClick={() => setConfirmOpen(true)}
            >
              {meta.status === 'active' ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Operating Hours */}
          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Operating Hours</CardTitle>
              <CardDescription>Weekly opening schedule</CardDescription>
            </CardHeader>
            <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A] text-sm">
              {DAYS_OF_WEEK.map(({ key, label }) => {
                const entry = meta.operating_hours.find((h) => h.day_of_week === key);
                return (
                  <div key={key} className="py-2 flex items-center justify-between">
                    <span className="font-medium text-[#14251F] dark:text-[#EDF4F0]">{label}</span>
                    <span className="text-xs tabular-nums text-[#64748B] dark:text-[#94ABA0]">
                      {entry?.is_closed
                        ? 'Closed'
                        : entry?.is_24_hours
                          ? 'Open 24 Hours'
                          : entry
                            ? `${entry.opening_time} – ${entry.closing_time}`
                            : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Assigned Staff */}
          <Card className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle>Assigned Staff ({assignedStaff.length})</CardTitle>
                <CardDescription>Members authorized at this branch</CardDescription>
              </div>
              <Link to="/business/staff">
                <Button variant="outline" size="sm" leftIcon={<Users className="w-3.5 h-3.5" />}>
                  Manage Staff
                </Button>
              </Link>
            </div>
            {assignedStaff.length === 0 ? (
              <p className="text-sm text-[#64748B] dark:text-[#94ABA0] py-6 text-center">
                No staff members assigned to this branch yet.
              </p>
            ) : (
              <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                {assignedStaff.map((st) => (
                  <div key={st.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={st.full_name} size="sm" />
                      <div className="min-w-0">
                        <Link
                          to={`/business/staff/${st.id}`}
                          className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0] hover:text-[#087F5B] truncate block"
                        >
                          {st.full_name}
                        </Link>
                        <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                          {BUSINESS_STAFF_ROLE_LABELS[st.role]}
                        </p>
                      </div>
                    </div>
                    <StaffStatusBadge status={st.status} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Branch Activity History */}
        <Card className="p-0 overflow-hidden">
          <div className="p-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <CardTitle>Branch Activity History</CardTitle>
            <CardDescription>Read-only operational events for this branch</CardDescription>
          </div>
          {activity.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<History className="w-5 h-5" />}
                title="No activity recorded"
                description="Branch updates and staff assignments will be logged here."
                className="border-0 bg-transparent py-6"
              />
            </div>
          ) : (
            <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
              {activity.map((log) => (
                <div key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm">
                  <div>
                    <p className="font-medium text-[#14251F] dark:text-[#EDF4F0]">{log.description}</p>
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">{log.actor_name}</p>
                  </div>
                  <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums shrink-0">
                    {formatManilaDateTime(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleToggleStatus}
        title={meta.status === 'active' ? `Deactivate ${branch.branch_name}?` : `Activate ${branch.branch_name}?`}
        description="Deactivating disables active operations at this branch while preserving historical records."
        confirmLabel={meta.status === 'active' ? 'Deactivate' : 'Activate'}
        destructive={meta.status === 'active'}
      />
    </BusinessDashboardLayout>
  );
}
