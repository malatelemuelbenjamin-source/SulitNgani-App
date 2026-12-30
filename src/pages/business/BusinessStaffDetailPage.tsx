import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, PauseCircle, RefreshCw, Save, Users } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Avatar, EmptyState } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { Select } from '@/src/components/ui/FormControls';
import { formatManilaDate, StaffStatusBadge } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useBusinessStore } from '@/src/hooks/useBusinessStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { updateStaffMember } from '@/src/services/businessStore';
import type { BusinessStaffRole, StaffAccountStatus } from '@/src/types/database';

export function BusinessStaffDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, business } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();
  const bStore = useBusinessStore();

  const staff =
    business && id
      ? bStore.staff_records.find((s) => s.id === id && s.business_id === business.id) || null
      : null;

  const [role, setRole] = useState<Exclude<BusinessStaffRole, 'business_owner'>>(
    staff && staff.role !== 'business_owner' ? staff.role : 'cashier'
  );
  const [branchIds, setBranchIds] = useState<string[]>(staff?.assigned_branch_ids || []);

  useDocumentMeta({
    title: staff ? `${staff.full_name} | Staff Detail` : 'Staff Detail | SulitNgani',
    description: 'Manage staff role, branch assignments, and access status.',
    noIndex: true,
  });

  if (!business || !user || !staff) {
    return (
      <BusinessDashboardLayout
        breadcrumbs={[
          { label: 'Business', to: '/business/dashboard' },
          { label: 'Staff Members', to: '/business/staff' },
          { label: 'Not Found' },
        ]}
      >
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="Staff member not found"
          description="This staff record does not belong to your business."
          action={
            <Link to="/business/staff">
              <Button variant="primary" size="sm">Back to Staff</Button>
            </Link>
          }
        />
      </BusinessDashboardLayout>
    );
  }

  const branches = db.branches.filter((b) => b.business_id === business.id);

  const toggleBranch = (bid: string) => {
    setBranchIds((prev) => (prev.includes(bid) ? prev.filter((x) => x !== bid) : [...prev, bid]));
  };

  const handleSave = () => {
    try {
      updateStaffMember({
        actorId: user.id,
        businessId: business.id,
        staffId: staff.id,
        role,
        assigned_branch_ids: branchIds,
      });
      showToast({ type: 'success', title: 'Staff updated', description: 'Role and branch access saved.' });
    } catch (err) {
      showToast({ type: 'error', title: 'Update failed', description: err instanceof Error ? err.message : 'Error.' });
    }
  };

  const handleStatusChange = (status: StaffAccountStatus) => {
    try {
      updateStaffMember({
        actorId: user.id,
        businessId: business.id,
        staffId: staff.id,
        status,
      });
      showToast({
        type: 'success',
        title: status === 'active' ? 'Staff reactivated' : 'Staff deactivated',
        description: `Business access is now ${status}. Their global SulitNgani account remains intact.`,
      });
    } catch (err) {
      showToast({ type: 'error', title: 'Action failed', description: err instanceof Error ? err.message : 'Error.' });
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Staff Members', to: '/business/staff' },
        { label: staff.full_name },
      ]}
    >
      <div className="space-y-6 max-w-3xl">
        <Link
          to="/business/staff"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#087F5B]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Staff Members
        </Link>

        <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar name={staff.full_name} size="xl" />
            <div className="space-y-1">
              <h1 className="text-xl font-bold text-[#14251F] dark:text-[#EDF4F0]">{staff.full_name}</h1>
              <p className="text-sm text-[#64748B]">{staff.email}</p>
              <div className="flex items-center gap-3">
                <StaffStatusBadge status={staff.status} />
                <span className="text-xs text-[#64748B] tabular-nums">
                  Joined {formatManilaDate(staff.joined_at)}
                </span>
              </div>
            </div>
          </div>
          {staff.status === 'active' ? (
            <Button
              variant="destructive"
              size="sm"
              leftIcon={<PauseCircle className="w-4 h-4" />}
              onClick={() => handleStatusChange('inactive')}
            >
              Deactivate Access
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={() => handleStatusChange('active')}
            >
              Reactivate Access
            </Button>
          )}
        </Card>

        <Card className="space-y-5">
          <CardHeader className="mb-0">
            <CardTitle>Role &amp; Branch Access</CardTitle>
            <CardDescription>
              Deactivation immediately blocks protected business operations without deleting the user&apos;s global account.
            </CardDescription>
          </CardHeader>

          <Select
            label="Business-Level Role"
            value={role}
            onChange={(e) => setRole(e.target.value as Exclude<BusinessStaffRole, 'business_owner'>)}
            options={[
              { value: 'branch_manager', label: 'Branch Manager' },
              { value: 'cashier', label: 'Cashier' },
              { value: 'staff', label: 'Staff' },
              { value: 'viewer', label: 'Viewer (Read-only)' },
            ]}
          />

          <div className="space-y-2">
            <p className="text-sm font-medium text-[#14251F] dark:text-[#EDF4F0]">
              Authorized Branches
            </p>
            {branches.length === 0 ? (
              <p className="text-xs text-[#64748B]">No branches exist yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {branches.map((b) => (
                  <label
                    key={b.id}
                    className="flex items-center gap-2.5 p-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] cursor-pointer text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={branchIds.includes(b.id)}
                      onChange={() => toggleBranch(b.id)}
                      className="w-4 h-4 accent-[#087F5B]"
                    />
                    <span className="truncate">{b.branch_name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button variant="primary" size="sm" leftIcon={<Save className="w-4 h-4" />} onClick={handleSave}>
              Save Assignments
            </Button>
          </div>
        </Card>
      </div>
    </BusinessDashboardLayout>
  );
}
