import { useMemo, useState } from 'react';
import { Download, Eye, History } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { DataTable, type DataTableColumn } from '@/src/components/ui/DataTable';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { downloadCsvFile, formatActionLabel } from '@/src/components/admin/AdminBadges';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { formatShortDate } from '@/src/lib/utilities/helpers';
import type { AuditLog } from '@/src/types/database';

export function AdminAuditLogsPage() {
  const db = useLocalDb();
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  useDocumentMeta({
    title: 'Audit Logs | SulitNgani Super Admin',
    description: 'Read-only platform audit trail of administrative and account actions.',
    noIndex: true,
  });

  const actionTypes = useMemo(
    () => Array.from(new Set(db.audit_logs.map((l) => l.action))).sort(),
    [db.audit_logs]
  );
  const entityTypes = useMemo(
    () => Array.from(new Set(db.audit_logs.map((l) => l.entity_type))).sort(),
    [db.audit_logs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromMs = dateFrom ? new Date(dateFrom).setHours(0, 0, 0, 0) : 0;
    const toMs = dateTo ? new Date(dateTo).setHours(23, 59, 59, 999) : Infinity;

    return db.audit_logs.filter((log) => {
      const t = new Date(log.created_at).getTime();
      if (t < fromMs || t > toMs) return false;
      if (actionFilter !== 'all' && log.action !== actionFilter) return false;
      if (entityFilter !== 'all' && log.entity_type !== entityFilter) return false;
      if (q) {
        const hay = `${log.action} ${log.actor_name || ''} ${log.entity_type} ${log.details || ''} ${log.reason || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.audit_logs, search, actionFilter, entityFilter, dateFrom, dateTo]);

  const hasFilters =
    Boolean(search.trim()) ||
    actionFilter !== 'all' ||
    entityFilter !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const columns: DataTableColumn<AuditLog>[] = [
    {
      key: 'created_at',
      header: 'Timestamp',
      sortable: true,
      sortValue: (l) => l.created_at,
      render: (l) => (
        <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums whitespace-nowrap">
          {formatShortDate(l.created_at)}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      sortable: true,
      sortValue: (l) => l.action,
      render: (l) => (
        <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0] whitespace-nowrap">
          {formatActionLabel(l.action)}
        </span>
      ),
    },
    {
      key: 'actor_name',
      header: 'Actor',
      sortable: true,
      sortValue: (l) => l.actor_name || '',
      render: (l) => <span className="text-xs whitespace-nowrap">{l.actor_name || 'System'}</span>,
    },
    {
      key: 'entity_type',
      header: 'Entity',
      render: (l) => (
        <span className="text-xs capitalize text-[#64748B] dark:text-[#94ABA0]">
          {l.entity_type.replace(/_/g, ' ')}
        </span>
      ),
    },
    {
      key: 'details',
      header: 'Summary',
      render: (l) => (
        <span className="text-xs text-[#475569] dark:text-[#CBD5E1] line-clamp-1 max-w-[280px] block">
          {l.details || l.reason || '—'}
        </span>
      ),
    },
    {
      key: 'inspect',
      header: 'Details',
      align: 'right',
      render: (l) => (
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Eye className="w-3.5 h-3.5" />}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedLog(l);
          }}
        >
          Inspect
        </Button>
      ),
    },
  ];

  const selectClass =
    'h-9 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] text-xs font-medium text-[#14251F] dark:text-[#EDF4F0] cursor-pointer';

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Audit Logs' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Audit Logs
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Read-only trail of administrative decisions, status changes, and platform configuration updates. Entries cannot be modified or deleted.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={filtered.length === 0}
            leftIcon={<Download className="w-4 h-4" />}
            onClick={() =>
              downloadCsvFile(
                `sulitngani-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`,
                ['Timestamp', 'Action', 'Actor', 'Entity Type', 'Previous Status', 'New Status', 'Reason', 'Details'],
                filtered.map((l) => [
                  l.created_at,
                  l.action,
                  l.actor_name,
                  l.entity_type,
                  l.previous_status,
                  l.new_status,
                  l.reason,
                  l.details,
                ])
              )
            }
          >
            Export CSV
          </Button>
        </div>

        <DataTable
          data={filtered}
          columns={columns}
          getRowId={(l) => l.id}
          searchPlaceholder="Search action, actor, or reason..."
          searchValue={search}
          onSearchChange={setSearch}
          hasActiveFilters={hasFilters}
          onClearFilters={() => {
            setSearch('');
            setActionFilter('all');
            setEntityFilter('all');
            setDateFrom('');
            setDateTo('');
          }}
          initialSortKey="created_at"
          initialSortDir="desc"
          onRowClick={(l) => setSelectedLog(l)}
          emptyIcon={<History className="w-5 h-5" />}
          emptyTitle="No audit logs found"
          emptyDescription="No administrative events match your current filters."
          filters={
            <>
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                aria-label="Filter by action"
                className={selectClass}
              >
                <option value="all">All Actions</option>
                {actionTypes.map((a) => (
                  <option key={a} value={a}>{formatActionLabel(a)}</option>
                ))}
              </select>
              <select
                value={entityFilter}
                onChange={(e) => setEntityFilter(e.target.value)}
                aria-label="Filter by entity"
                className={selectClass}
              >
                <option value="all">All Entities</option>
                {entityTypes.map((et) => (
                  <option key={et} value={et}>{et.replace(/_/g, ' ')}</option>
                ))}
              </select>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="From date"
                className={selectClass}
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="To date"
                className={selectClass}
              />
            </>
          }
        />
      </div>

      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={selectedLog ? formatActionLabel(selectedLog.action) : 'Audit Detail'}
        description={selectedLog ? formatShortDate(selectedLog.created_at) : undefined}
      >
        {selectedLog && (
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-[#EEF2EF] dark:border-[#1E312A] pb-2">
              <dt className="text-[#64748B] dark:text-[#94ABA0]">Actor</dt>
              <dd className="font-medium text-[#14251F] dark:text-[#EDF4F0] text-right">
                {selectedLog.actor_name || 'System'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-[#EEF2EF] dark:border-[#1E312A] pb-2">
              <dt className="text-[#64748B] dark:text-[#94ABA0]">Entity</dt>
              <dd className="font-medium capitalize text-[#14251F] dark:text-[#EDF4F0] text-right">
                {selectedLog.entity_type.replace(/_/g, ' ')}
              </dd>
            </div>
            {selectedLog.previous_status && (
              <div className="flex justify-between gap-4 border-b border-[#EEF2EF] dark:border-[#1E312A] pb-2">
                <dt className="text-[#64748B] dark:text-[#94ABA0]">Previous Status</dt>
                <dd className="font-medium text-[#14251F] dark:text-[#EDF4F0] text-right">
                  {selectedLog.previous_status}
                </dd>
              </div>
            )}
            {selectedLog.new_status && (
              <div className="flex justify-between gap-4 border-b border-[#EEF2EF] dark:border-[#1E312A] pb-2">
                <dt className="text-[#64748B] dark:text-[#94ABA0]">New Status</dt>
                <dd className="font-semibold text-[#087F5B] dark:text-[#34D399] text-right">
                  {selectedLog.new_status}
                </dd>
              </div>
            )}
            {selectedLog.reason && (
              <div className="border-b border-[#EEF2EF] dark:border-[#1E312A] pb-2">
                <dt className="text-[#64748B] dark:text-[#94ABA0] mb-1">Reason</dt>
                <dd className="text-[#14251F] dark:text-[#EDF4F0]">{selectedLog.reason}</dd>
              </div>
            )}
            <div>
              <dt className="text-[#64748B] dark:text-[#94ABA0] mb-1">Details</dt>
              <dd className="text-[#14251F] dark:text-[#EDF4F0]">{selectedLog.details || '—'}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </AdminShell>
  );
}
