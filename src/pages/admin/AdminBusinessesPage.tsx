import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Eye, Store } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { DataTable, type DataTableColumn } from '@/src/components/ui/DataTable';
import { Avatar, StatusLabel } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import {
  downloadCsvFile,
  SubscriptionStatusBadge,
  VerificationBadge,
} from '@/src/components/admin/AdminBadges';
import { BUSINESS_CATEGORIES } from '@/src/config/constants';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { getLatestVerificationForBusiness } from '@/src/services/adminStore';
import { formatShortDate } from '@/src/lib/utilities/helpers';
import type { Business } from '@/src/types/database';

interface BusinessRow extends Business {
  owner_name: string;
  verification_status: ReturnType<typeof getLatestVerificationForBusiness>['status'];
  subscription_label: string;
  subscription_status: 'trial' | 'active' | 'expired' | 'cancelled' | 'suspended' | null;
}

export function AdminBusinessesPage() {
  const navigate = useNavigate();
  const db = useLocalDb();
  const adminStore = useAdminStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [municipalityFilter, setMunicipalityFilter] = useState('all');

  useDocumentMeta({
    title: 'Businesses | SulitNgani Super Admin',
    description: 'Manage registered SulitNgani merchant accounts.',
    noIndex: true,
  });

  const rows: BusinessRow[] = useMemo(() => {
    return db.businesses.map((biz) => {
      const owner = db.profiles.find((p) => p.id === biz.owner_id);
      const verification = getLatestVerificationForBusiness(adminStore, biz.id, biz.status, biz.created_at);
      const sub = adminStore.subscriptions.find((s) => s.business_id === biz.id);
      return {
        ...biz,
        owner_name: owner?.full_name || 'Unknown Owner',
        verification_status: verification.status,
        subscription_label: sub?.plan_name || biz.subscription_plan,
        subscription_status: sub?.status ?? null,
      };
    });
  }, [db.businesses, db.profiles, adminStore]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (q) {
        const hay = `${r.business_name} ${r.owner_name} ${r.category} ${r.municipality}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (municipalityFilter !== 'all' && r.municipality !== municipalityFilter) return false;
      return true;
    });
  }, [rows, search, statusFilter, categoryFilter, municipalityFilter]);

  const hasFilters =
    Boolean(search.trim()) ||
    statusFilter !== 'all' ||
    categoryFilter !== 'all' ||
    municipalityFilter !== 'all';

  const columns: DataTableColumn<BusinessRow>[] = [
    {
      key: 'business_name',
      header: 'Business',
      sortable: true,
      sortValue: (r) => r.business_name,
      render: (r) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          <Avatar name={r.business_name} src={r.logo_url} size="sm" />
          <div className="min-w-0">
            <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0] truncate">
              {r.business_name}
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#94ABA0] truncate">{r.category}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'owner_name',
      header: 'Owner',
      sortable: true,
      sortValue: (r) => r.owner_name,
      render: (r) => <span className="whitespace-nowrap">{r.owner_name}</span>,
    },
    {
      key: 'municipality',
      header: 'Location',
      sortable: true,
      sortValue: (r) => r.municipality,
      render: (r) => (
        <span className="text-[#64748B] dark:text-[#94ABA0] whitespace-nowrap">
          {r.municipality}, {r.province}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => <StatusLabel status={r.status} />,
    },
    {
      key: 'verification',
      header: 'Verification',
      sortable: true,
      sortValue: (r) => r.verification_status,
      render: (r) => <VerificationBadge status={r.verification_status} />,
    },
    {
      key: 'subscription',
      header: 'Plan',
      render: (r) => (
        <div className="space-y-0.5 whitespace-nowrap">
          <p className="text-xs font-semibold capitalize text-[#14251F] dark:text-[#EDF4F0]">
            {r.subscription_label}
          </p>
          {r.subscription_status ? (
            <SubscriptionStatusBadge status={r.subscription_status} />
          ) : (
            <span className="text-[11px] text-[#64748B] dark:text-[#8BA399]">Unassigned</span>
          )}
        </div>
      ),
    },
    {
      key: 'created_at',
      header: 'Registered',
      sortable: true,
      sortValue: (r) => r.created_at,
      render: (r) => (
        <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums whitespace-nowrap">
          {formatShortDate(r.created_at)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <Link to={`/admin/businesses/${r.id}`} onClick={(e) => e.stopPropagation()}>
          <Button variant="outline" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}>
            View
          </Button>
        </Link>
      ),
    },
  ];

  const selectClass =
    'h-9 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] text-xs font-medium text-[#14251F] dark:text-[#EDF4F0] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#087F5B]/30';

  return (
    <AdminShell breadcrumbs={[{ label: 'Super Admin', to: '/admin/dashboard' }, { label: 'Businesses' }]}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Businesses Directory
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Review, verify, suspend, or assign manual subscriptions for registered merchants. Businesses are never hard-deleted to preserve audit history.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={filtered.length === 0}
            leftIcon={<Download className="w-4 h-4" />}
            onClick={() =>
              downloadCsvFile(
                `sulitngani-businesses-${new Date().toISOString().slice(0, 10)}.csv`,
                ['Name', 'Owner', 'Category', 'Municipality', 'Status', 'Verification', 'Plan', 'Registered'],
                filtered.map((r) => [
                  r.business_name,
                  r.owner_name,
                  r.category,
                  r.municipality,
                  r.status,
                  r.verification_status,
                  r.subscription_label,
                  r.created_at,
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
          getRowId={(r) => r.id}
          searchPlaceholder="Search business, owner, or town..."
          searchValue={search}
          onSearchChange={setSearch}
          hasActiveFilters={hasFilters}
          onClearFilters={() => {
            setSearch('');
            setStatusFilter('all');
            setCategoryFilter('all');
            setMunicipalityFilter('all');
          }}
          initialSortKey="created_at"
          initialSortDir="desc"
          onRowClick={(r) => navigate(`/admin/businesses/${r.id}`)}
          emptyIcon={<Store className="w-5 h-5" />}
          emptyTitle="No businesses found"
          emptyDescription={
            rows.length === 0
              ? 'No business accounts have registered on the platform yet.'
              : 'No businesses match your current filters.'
          }
          filters={
            <>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className={selectClass}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="suspended">Suspended</option>
              </select>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className={selectClass}
              >
                <option value="all">All Categories</option>
                {BUSINESS_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={municipalityFilter}
                onChange={(e) => setMunicipalityFilter(e.target.value)}
                aria-label="Filter by municipality"
                className={selectClass}
              >
                <option value="all">All Municipalities</option>
                {adminStore.municipalities.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            </>
          }
        />
      </div>
    </AdminShell>
  );
}
