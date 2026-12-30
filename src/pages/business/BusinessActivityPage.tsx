import { useMemo, useState } from 'react';
import { History } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { DataTable, type DataTableColumn } from '@/src/components/ui/DataTable';
import { formatActionLabel } from '@/src/components/admin/AdminBadges';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useBusinessStore } from '@/src/hooks/useBusinessStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import type { BusinessActivityLog } from '@/src/types/database';

export function BusinessActivityPage() {
  const { business } = useAuth();
  const db = useLocalDb();
  const bStore = useBusinessStore();

  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useDocumentMeta({
    title: 'Activity Logs | SulitNgani Business',
    description: 'Read-only business operational activity history in Asia/Manila time.',
    noIndex: true,
  });

  const branches = useMemo(
    () => (business ? db.branches.filter((b) => b.business_id === business.id) : []),
    [business, db.branches]
  );

  const logs = useMemo(
    () => (business ? bStore.activity_logs.filter((l) => l.business_id === business.id) : []),
    [business, bStore.activity_logs]
  );

  const actionTypes = useMemo(() => Array.from(new Set(logs.map((l) => l.action))).sort(), [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromMs = dateFrom ? new Date(dateFrom).setHours(0, 0, 0, 0) : 0;
    const toMs = dateTo ? new Date(dateTo).setHours(23, 59, 59, 999) : Infinity;

    return logs.filter((l) => {
      const t = new Date(l.created_at).getTime();
      if (t < fromMs || t > toMs) return false;
      if (branchFilter !== 'all' && l.branch_id !== branchFilter) return false;
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (q) {
        const hay = `${l.action} ${l.actor_name} ${l.branch_name || ''} ${l.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, search, branchFilter, actionFilter, dateFrom, dateTo]);

  const columns: DataTableColumn<BusinessActivityLog>[] = [
    {
      key: 'created_at',
      header: 'Date & Time (Asia/Manila)',
      sortable: true,
      sortValue: (l) => l.created_at,
      render: (l) => (
        <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums whitespace-nowrap">
          {formatManilaDateTime(l.created_at)}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      sortable: true,
      sortValue: (l) => l.action,
      render: (l) => (
        <span className="text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0] whitespace-nowrap">
          {formatActionLabel(l.action)}
        </span>
      ),
    },
    {
      key: 'actor_name',
      header: 'Actor',
      render: (l) => <span className="text-xs whitespace-nowrap">{l.actor_name}</span>,
    },
    {
      key: 'branch_name',
      header: 'Branch',
      render: (l) => <span className="text-xs text-[#64748B]">{l.branch_name || 'Business-wide'}</span>,
    },
    {
      key: 'target_type',
      header: 'Target',
      render: (l) => (
        <span className="text-xs capitalize text-[#64748B]">
          {l.target_type.replace(/_/g, ' ')}
        </span>
      ),
    },
    {
      key: 'description',
      header: 'Description',
      render: (l) => <span className="text-xs text-[#475569] dark:text-[#CBD5E1]">{l.description}</span>,
    },
  ];

  const selectClass =
    'h-9 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] text-xs font-medium text-[#14251F] dark:text-[#EDF4F0] cursor-pointer';

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Activity Logs' },
      ]}
    >
      <div className="space-y-6">
        <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            Business Activity Logs
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
            Read-only record of profile updates, branches, staff invitations, role changes, and settings in Asia/Manila time.
          </p>
        </div>

        <DataTable
          data={filtered}
          columns={columns}
          getRowId={(l) => l.id}
          searchPlaceholder="Search action, actor, or description..."
          searchValue={search}
          onSearchChange={setSearch}
          hasActiveFilters={
            Boolean(search.trim()) ||
            branchFilter !== 'all' ||
            actionFilter !== 'all' ||
            Boolean(dateFrom) ||
            Boolean(dateTo)
          }
          onClearFilters={() => {
            setSearch('');
            setBranchFilter('all');
            setActionFilter('all');
            setDateFrom('');
            setDateTo('');
          }}
          initialSortKey="created_at"
          initialSortDir="desc"
          emptyIcon={<History className="w-5 h-5" />}
          emptyTitle="No activity recorded yet"
          emptyDescription="Changes to your business profile, branches, staff, and settings will appear here."
          filters={
            <>
              <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} aria-label="Filter by branch" className={selectClass}>
                <option value="all">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.branch_name}</option>
                ))}
              </select>
              <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} aria-label="Filter by action" className={selectClass}>
                <option value="all">All Actions</option>
                {actionTypes.map((a) => (
                  <option key={a} value={a}>{formatActionLabel(a)}</option>
                ))}
              </select>
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="From date" className={selectClass} />
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} aria-label="To date" className={selectClass} />
            </>
          }
        />
      </div>
    </BusinessDashboardLayout>
  );
}
