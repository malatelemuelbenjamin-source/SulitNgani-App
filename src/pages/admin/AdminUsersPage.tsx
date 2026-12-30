import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, Users } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { DataTable, type DataTableColumn } from '@/src/components/ui/DataTable';
import { Avatar } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { AccountStatusBadge } from '@/src/components/admin/AdminBadges';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { formatShortDate } from '@/src/lib/utilities/helpers';
import type { AppRole, Profile } from '@/src/types/database';

interface UserRow extends Profile {
  roles: AppRole[];
  status: 'active' | 'suspended';
  business_name: string | null;
}

export function AdminUsersPage() {
  const navigate = useNavigate();
  const db = useLocalDb();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  useDocumentMeta({
    title: 'Users | SulitNgani Super Admin',
    description: 'Manage registered SulitNgani user accounts and status.',
    noIndex: true,
  });

  const rows: UserRow[] = useMemo(() => {
    return db.profiles.map((p) => {
      const roles = db.user_roles.filter((r) => r.user_id === p.id).map((r) => r.role);
      const biz = db.businesses.find((b) => b.owner_id === p.id);
      return {
        ...p,
        roles,
        status: p.account_status || 'active',
        business_name: biz?.business_name || null,
      };
    });
  }, [db.profiles, db.user_roles, db.businesses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (q) {
        const hay = `${r.full_name} ${r.email || ''} ${r.business_name || ''} ${r.roles.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (roleFilter !== 'all' && !r.roles.includes(roleFilter as AppRole)) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      return true;
    });
  }, [rows, search, roleFilter, statusFilter]);

  const hasFilters = Boolean(search.trim()) || roleFilter !== 'all' || statusFilter !== 'all';

  const columns: DataTableColumn<UserRow>[] = [
    {
      key: 'full_name',
      header: 'User',
      sortable: true,
      sortValue: (r) => r.full_name,
      render: (r) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          <Avatar name={r.full_name} src={r.avatar_url} size="sm" />
          <div className="min-w-0">
            <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0] truncate">
              {r.full_name}
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#94ABA0] truncate">
              {r.email || '—'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'roles',
      header: 'Role',
      render: (r) => (
        <span className="text-xs font-medium capitalize text-[#14251F] dark:text-[#EDF4F0]">
          {r.roles.map((role) => role.replace(/_/g, ' ')).join(', ') || 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'business',
      header: 'Linked Business',
      render: (r) => (
        <span className="text-xs text-[#64748B] dark:text-[#94ABA0]">
          {r.business_name || '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Account Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => <AccountStatusBadge status={r.status} />,
    },
    {
      key: 'created_at',
      header: 'Joined',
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
        <Link to={`/admin/users/${r.id}`} onClick={(e) => e.stopPropagation()}>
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
    <AdminShell breadcrumbs={[{ label: 'Super Admin', to: '/admin/dashboard' }, { label: 'Users' }]}>
      <div className="space-y-6">
        <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            Users Directory
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
            View registered customers, business owners, and administrators. Passwords and credentials are never stored or displayed in plain text.
          </p>
        </div>

        <DataTable
          data={filtered}
          columns={columns}
          getRowId={(r) => r.id}
          searchPlaceholder="Search name, email, or business..."
          searchValue={search}
          onSearchChange={setSearch}
          hasActiveFilters={hasFilters}
          onClearFilters={() => {
            setSearch('');
            setRoleFilter('all');
            setStatusFilter('all');
          }}
          initialSortKey="created_at"
          initialSortDir="desc"
          onRowClick={(r) => navigate(`/admin/users/${r.id}`)}
          emptyIcon={<Users className="w-5 h-5" />}
          emptyTitle="No users found"
          emptyDescription={
            rows.length === 0
              ? 'No user accounts have registered yet.'
              : 'No user accounts match your filters.'
          }
          filters={
            <>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                aria-label="Filter by role"
                className={selectClass}
              >
                <option value="all">All Roles</option>
                <option value="customer">Customer</option>
                <option value="business_owner">Business Owner</option>
                <option value="staff">Staff</option>
                <option value="super_admin">Super Admin</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by account status"
                className={selectClass}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </>
          }
        />
      </div>
    </AdminShell>
  );
}
