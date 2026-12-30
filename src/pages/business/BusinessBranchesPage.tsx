import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Eye, PencilLine, Plus, Power } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription } from '@/src/components/ui/Card';
import { DataTable, type DataTableColumn } from '@/src/components/ui/DataTable';
import { Button } from '@/src/components/ui/Button';
import { EmptyState } from '@/src/components/ui/Feedback';
import { ConfirmDialog } from '@/src/components/ui/Modal';
import {
  formatManilaDate,
  PlanUsageIndicator,
} from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useBusinessStore } from '@/src/hooks/useBusinessStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  BRANCH_TYPE_LABELS,
  getActivePlanAndLimits,
  getBranchMetadata,
  setBranchStatus,
} from '@/src/services/businessStore';
import type { BranchMetadata, BusinessBranch } from '@/src/types/database';

interface BranchRow extends BusinessBranch {
  meta: BranchMetadata;
  staffCount: number;
}

export function BusinessBranchesPage() {
  const navigate = useNavigate();
  const { user, business } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();
  const bStore = useBusinessStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [toggleTarget, setToggleTarget] = useState<BranchRow | null>(null);

  useDocumentMeta({
    title: 'Branches | SulitNgani Business',
    description: 'Manage business branches, operating hours, codes, and plan allowance.',
    noIndex: true,
  });

  const planInfo = business ? getActivePlanAndLimits(business.id) : null;

  const rows: BranchRow[] = useMemo(() => {
    if (!business) return [];
    return db.branches
      .filter((b) => b.business_id === business.id)
      .map((b, idx) => {
        const meta = getBranchMetadata(bStore, b.id, business.id, idx === 0);
        const staffCount = bStore.staff_records.filter(
          (s) => s.business_id === business.id && s.status === 'active' && s.assigned_branch_ids.includes(b.id)
        ).length;
        return { ...b, meta, staffCount };
      });
  }, [business, db.branches, bStore]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== 'all' && r.meta.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.branch_name} ${r.meta.branch_code} ${r.municipality} ${r.address}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, statusFilter]);

  const activeCount = rows.filter((r) => r.meta.status === 'active').length;
  const inactiveCount = rows.length - activeCount;
  const mainBranch = rows.find((r) => r.meta.is_main_branch) || null;
  const atBranchLimit = Boolean(planInfo && rows.length >= planInfo.plan.max_branches);

  const handleConfirmToggle = () => {
    if (!user || !business || !toggleTarget) return;
    const nextStatus = toggleTarget.meta.status === 'active' ? 'inactive' : 'active';
    try {
      setBranchStatus(user.id, business.id, toggleTarget.id, nextStatus);
      showToast({
        type: 'success',
        title: nextStatus === 'active' ? 'Branch activated' : 'Branch deactivated',
        description: `${toggleTarget.branch_name} is now ${nextStatus}.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Unable to update branch.',
      });
    } finally {
      setToggleTarget(null);
    }
  };

  const columns: DataTableColumn<BranchRow>[] = [
    {
      key: 'branch_name',
      header: 'Branch',
      sortable: true,
      sortValue: (r) => r.branch_name,
      render: (r) => (
        <div className="min-w-[180px]">
          <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            {r.branch_name}
            {r.meta.is_main_branch && (
              <span className="ml-2 text-[10px] font-bold uppercase text-[#087F5B] dark:text-[#34D399]">
                Main
              </span>
            )}
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
            {BRANCH_TYPE_LABELS[r.meta.branch_type]}
          </p>
        </div>
      ),
    },
    {
      key: 'code',
      header: 'Code',
      sortable: true,
      sortValue: (r) => r.meta.branch_code,
      render: (r) => <span className="font-mono text-xs font-semibold">{r.meta.branch_code}</span>,
    },
    {
      key: 'municipality',
      header: 'Municipality',
      sortable: true,
      sortValue: (r) => r.municipality,
      render: (r) => (
        <div className="text-xs">
          <p className="font-medium text-[#14251F] dark:text-[#EDF4F0]">{r.municipality}</p>
          <p className="text-[#64748B] dark:text-[#94ABA0] line-clamp-1 max-w-[180px]">{r.address}</p>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Contact',
      render: (r) => (
        <span className="text-xs tabular-nums text-[#64748B] dark:text-[#94ABA0] whitespace-nowrap">
          {r.phone || '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (r) => r.meta.status,
      render: (r) => (
        <span
          className={`text-xs font-semibold ${
            r.meta.status === 'active'
              ? 'text-[#15803D] dark:text-[#4ADE80]'
              : 'text-[#64748B] dark:text-[#94ABA0]'
          }`}
        >
          {r.meta.status === 'active' ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'staff',
      header: 'Staff',
      align: 'center',
      sortable: true,
      sortValue: (r) => r.staffCount,
      render: (r) => <span className="text-xs font-bold tabular-nums">{r.staffCount}</span>,
    },
    {
      key: 'created_at',
      header: 'Created',
      sortable: true,
      sortValue: (r) => r.created_at,
      render: (r) => (
        <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums whitespace-nowrap">
          {formatManilaDate(r.created_at)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Link to={`/business/branches/${r.id}`}>
            <Button variant="ghost" size="sm" aria-label={`View ${r.branch_name}`}>
              <Eye className="w-3.5 h-3.5" />
            </Button>
          </Link>
          <Link to={`/business/branches/${r.id}/edit`}>
            <Button variant="ghost" size="sm" aria-label={`Edit ${r.branch_name}`}>
              <PencilLine className="w-3.5 h-3.5" />
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            aria-label={r.meta.status === 'active' ? 'Deactivate branch' : 'Activate branch'}
            onClick={() => setToggleTarget(r)}
          >
            <Power
              className={`w-3.5 h-3.5 ${
                r.meta.status === 'active' ? 'text-[#D97706]' : 'text-[#16A34A]'
              }`}
            />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Branches' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Multi-Branch Management
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Manage all locations, operating schedules, and branch codes. Branches are deactivated rather than deleted to preserve history.
            </p>
          </div>
          {atBranchLimit ? (
            <Link to="/business/subscription">
              <Button variant="outline" size="sm">
                Branch Limit Reached — View Plans
              </Button>
            </Link>
          ) : (
            <Link to="/business/branches/new">
              <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />}>
                Add Branch
              </Button>
            </Link>
          )}
        </div>

        {/* Overview KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-5 space-y-1">
            <CardDescription>Total Branches</CardDescription>
            <p className="text-3xl font-bold tabular-nums">{rows.length}</p>
          </Card>
          <Card className="p-5 space-y-1">
            <CardDescription>Active Branches</CardDescription>
            <p className="text-3xl font-bold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
              {activeCount}
            </p>
          </Card>
          <Card className="p-5 space-y-1">
            <CardDescription>Inactive Branches</CardDescription>
            <p className="text-3xl font-bold tabular-nums text-[#64748B] dark:text-[#94ABA0]">
              {inactiveCount}
            </p>
          </Card>
          <Card className="p-5 space-y-1">
            <CardDescription>Main Branch</CardDescription>
            <p className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0] truncate pt-2">
              {mainBranch?.branch_name || 'Unassigned'}
            </p>
          </Card>
        </div>

        {planInfo && (
          <Card className="p-5">
            <PlanUsageIndicator
              label={`Branch Allowance (${planInfo.plan.name} Plan)`}
              used={rows.length}
              limit={planInfo.plan.max_branches}
              helper={
                atBranchLimit
                  ? 'You have reached your current plan branch limit. Contact Super Admin or review plans to expand.'
                  : `${planInfo.plan.max_branches - rows.length} branch slot(s) remaining on your ${planInfo.plan.name} plan.`
              }
            />
          </Card>
        )}

        {!business ? (
          <EmptyState
            icon={<Building2 className="w-6 h-6" />}
            title="No business found"
            description="Complete business setup to manage branches."
          />
        ) : (
          <DataTable
            data={filtered}
            columns={columns}
            getRowId={(r) => r.id}
            searchPlaceholder="Search branch name, code, or town..."
            searchValue={search}
            onSearchChange={setSearch}
            hasActiveFilters={Boolean(search.trim()) || statusFilter !== 'all'}
            onClearFilters={() => {
              setSearch('');
              setStatusFilter('all');
            }}
            onRowClick={(r) => navigate(`/business/branches/${r.id}`)}
            emptyIcon={<Building2 className="w-5 h-5" />}
            emptyTitle="No branches found"
            emptyDescription={
              rows.length === 0
                ? 'Add your first branch location to start organizing staff and schedules.'
                : 'No branches match your search or status filter.'
            }
            filters={
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by branch status"
                className="h-9 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] text-xs font-medium text-[#14251F] dark:text-[#EDF4F0] cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            }
          />
        )}
      </div>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleConfirmToggle}
        title={
          toggleTarget?.meta.status === 'active'
            ? `Deactivate ${toggleTarget.branch_name}?`
            : `Activate ${toggleTarget?.branch_name}?`
        }
        description={
          toggleTarget?.meta.status === 'active'
            ? 'Deactivating hides this branch from active operations while preserving all historical records.'
            : 'Reactivating restores this branch for authorized staff and operations.'
        }
        confirmLabel={toggleTarget?.meta.status === 'active' ? 'Deactivate' : 'Activate'}
        destructive={toggleTarget?.meta.status === 'active'}
      />
    </BusinessDashboardLayout>
  );
}
