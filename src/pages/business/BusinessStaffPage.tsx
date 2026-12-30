import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, Mail, Plus, Users } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription } from '@/src/components/ui/Card';
import { DataTable, type DataTableColumn } from '@/src/components/ui/DataTable';
import { Avatar } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import {
  formatManilaDate,
  PlanUsageIndicator,
  StaffStatusBadge,
} from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useBusinessStore } from '@/src/hooks/useBusinessStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  BUSINESS_STAFF_ROLE_LABELS,
  getActivePlanAndLimits,
} from '@/src/services/businessStore';
import type { BusinessStaffRecord } from '@/src/types/database';

export function BusinessStaffPage() {
  const navigate = useNavigate();
  const { business } = useAuth();
  const db = useLocalDb();
  const bStore = useBusinessStore();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  useDocumentMeta({
    title: 'Staff Members | SulitNgani Business',
    description: 'Manage business staff roles, branch assignments, and access status.',
    noIndex: true,
  });

  const planInfo = business ? getActivePlanAndLimits(business.id) : null;

  const staffRows = useMemo(
    () => (business ? bStore.staff_records.filter((s) => s.business_id === business.id) : []),
    [business, bStore.staff_records]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffRows.filter((s) => {
      if (roleFilter !== 'all' && s.role !== roleFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (q) {
        const hay = `${s.full_name} ${s.email} ${s.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [staffRows, search, roleFilter, statusFilter]);

  const activeCount = staffRows.filter((s) => s.status === 'active').length;
  const inactiveCount = staffRows.filter((s) => s.status === 'inactive' || s.status === 'suspended').length;
  const pendingInvites = business
    ? bStore.invitations.filter(
        (i) => i.business_id === business.id && i.status === 'pending' && new Date(i.expires_at).getTime() > Date.now()
      ).length
    : 0;
  const assignedBranchCount = new Set(staffRows.flatMap((s) => s.assigned_branch_ids)).size;

  const columns: DataTableColumn<BusinessStaffRecord>[] = [
    {
      key: 'full_name',
      header: 'Staff Member',
      sortable: true,
      sortValue: (s) => s.full_name,
      render: (s) => (
        <div className="flex items-center gap-3 min-w-[190px]">
          <Avatar name={s.full_name} size="sm" />
          <div className="min-w-0">
            <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0] truncate">{s.full_name}</p>
            <p className="text-xs text-[#64748B] dark:text-[#94ABA0] truncate">{s.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Business Role',
      sortable: true,
      sortValue: (s) => s.role,
      render: (s) => (
        <span className="text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
          {BUSINESS_STAFF_ROLE_LABELS[s.role]}
        </span>
      ),
    },
    {
      key: 'branches',
      header: 'Assigned Branches',
      render: (s) => {
        if (s.assigned_branch_ids.length === 0) {
          return <span className="text-xs text-[#64748B] dark:text-[#94ABA0]">Unassigned</span>;
        }
        const names = s.assigned_branch_ids
          .map((bid) => db.branches.find((b) => b.id === bid)?.branch_name)
          .filter(Boolean);
        return <span className="text-xs text-[#475569] dark:text-[#CBD5E1]">{names.join(', ')}</span>;
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (s) => s.status,
      render: (s) => <StaffStatusBadge status={s.status} />,
    },
    {
      key: 'joined_at',
      header: 'Joined',
      sortable: true,
      sortValue: (s) => s.joined_at,
      render: (s) => (
        <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums whitespace-nowrap">
          {formatManilaDate(s.joined_at)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <Link to={`/business/staff/${s.id}`} onClick={(e) => e.stopPropagation()}>
          <Button variant="outline" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}>
            Manage
          </Button>
        </Link>
      ),
    },
  ];

  const selectClass =
    'h-9 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] text-xs font-medium text-[#14251F] dark:text-[#EDF4F0] cursor-pointer';

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Staff Members' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Staff Members
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Manage business-level team roles and branch access. Passwords are never exposed, and global accounts are never deleted on deactivation.
            </p>
          </div>
          <Link to="/business/staff/invitations">
            <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />}>
              Invite &amp; Manage Invitations
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <Card className="p-4 space-y-1">
            <CardDescription>Total Staff</CardDescription>
            <p className="text-2xl font-bold tabular-nums">{staffRows.length}</p>
          </Card>
          <Card className="p-4 space-y-1">
            <CardDescription>Active Staff</CardDescription>
            <p className="text-2xl font-bold tabular-nums text-[#15803D] dark:text-[#4ADE80]">{activeCount}</p>
          </Card>
          <Card className="p-4 space-y-1">
            <CardDescription>Inactive / Suspended</CardDescription>
            <p className="text-2xl font-bold tabular-nums text-[#64748B]">{inactiveCount}</p>
          </Card>
          <Card className="p-4 space-y-1">
            <CardDescription>Pending Invites</CardDescription>
            <p className="text-2xl font-bold tabular-nums text-[#D97706] dark:text-[#FBBF24]">{pendingInvites}</p>
          </Card>
          <Card className="p-4 space-y-1">
            <CardDescription>Assigned Branches</CardDescription>
            <p className="text-2xl font-bold tabular-nums text-[#087F5B] dark:text-[#34D399]">{assignedBranchCount}</p>
          </Card>
        </div>

        {planInfo && (
          <Card className="p-5">
            <PlanUsageIndicator
              label={`Staff Seat Allowance (${planInfo.plan.name} Plan · includes pending invitations)`}
              used={planInfo.staffUsed + planInfo.pendingInvitesCount}
              limit={planInfo.plan.max_staff}
            />
          </Card>
        )}

        <DataTable
          data={filtered}
          columns={columns}
          getRowId={(s) => s.id}
          searchPlaceholder="Search staff name or email..."
          searchValue={search}
          onSearchChange={setSearch}
          hasActiveFilters={Boolean(search.trim()) || roleFilter !== 'all' || statusFilter !== 'all'}
          onClearFilters={() => {
            setSearch('');
            setRoleFilter('all');
            setStatusFilter('all');
          }}
          onRowClick={(s) => navigate(`/business/staff/${s.id}`)}
          emptyIcon={<Users className="w-5 h-5" />}
          emptyTitle="No staff members yet"
          emptyDescription="Send a secure single-use invitation to add branch managers, cashiers, or staff."
          emptyAction={
            <Link to="/business/staff/invitations">
              <Button variant="primary" size="sm" leftIcon={<Mail className="w-4 h-4" />}>
                Create Invitation
              </Button>
            </Link>
          }
          filters={
            <>
              <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Filter by role" className={selectClass}>
                <option value="all">All Roles</option>
                <option value="branch_manager">Branch Manager</option>
                <option value="cashier">Cashier</option>
                <option value="staff">Staff</option>
                <option value="viewer">Viewer</option>
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status" className={selectClass}>
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </select>
            </>
          }
        />
      </div>
    </BusinessDashboardLayout>
  );
}
