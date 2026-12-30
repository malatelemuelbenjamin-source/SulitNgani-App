import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Plus } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { DataTable, type DataTableColumn } from '@/src/components/ui/DataTable';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { Input, Select, Textarea } from '@/src/components/ui/FormControls';
import {
  formatCurrencyPhp,
  SubscriptionStatusBadge,
} from '@/src/components/admin/AdminBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { adminAssignOrUpdateSubscription } from '@/src/services/adminStore';
import { formatShortDate } from '@/src/lib/utilities/helpers';
import type {
  BillingCycle,
  BusinessSubscriptionRecord,
  SubscriptionRecordStatus,
} from '@/src/types/database';

interface SubscriptionRow extends BusinessSubscriptionRecord {
  business_name: string;
  municipality: string;
}

export function AdminSubscriptionsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();
  const adminStore = useAdminStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [businessId, setBusinessId] = useState('');
  const [planId, setPlanId] = useState(() => adminStore.plans[0]?.id || '');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [status, setStatus] = useState<SubscriptionRecordStatus>('active');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [paymentVerified, setPaymentVerified] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [reason, setReason] = useState('');

  useDocumentMeta({
    title: 'Subscriptions | SulitNgani Super Admin',
    description: 'Manual subscription management for SulitNgani businesses.',
    noIndex: true,
  });

  const rows: SubscriptionRow[] = useMemo(() => {
    return adminStore.subscriptions.map((sub) => {
      const biz = db.businesses.find((b) => b.id === sub.business_id);
      return {
        ...sub,
        business_name: biz?.business_name || 'Removed Business',
        municipality: biz?.municipality || '—',
      };
    });
  }, [adminStore.subscriptions, db.businesses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (q) {
        const hay = `${r.business_name} ${r.plan_name} ${r.municipality}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      return true;
    });
  }, [rows, search, statusFilter]);

  const openAssignNew = () => {
    setBusinessId(db.businesses[0]?.id || '');
    setPlanId(adminStore.plans.find((p) => !p.is_archived)?.id || adminStore.plans[0]?.id || '');
    setBillingCycle('monthly');
    setStatus('active');
    setStartDate(new Date().toISOString().slice(0, 10));
    setEndDate('');
    setPaymentVerified(false);
    setAdminNotes('');
    setReason('');
    setModalOpen(true);
  };

  const openEditRow = (row: SubscriptionRow) => {
    setBusinessId(row.business_id);
    setPlanId(row.plan_id);
    setBillingCycle(row.billing_cycle);
    setStatus(row.status);
    setStartDate(row.start_date.slice(0, 10));
    setEndDate(row.end_date?.slice(0, 10) || '');
    setPaymentVerified(row.payment_verified);
    setAdminNotes(row.admin_notes || '');
    setReason('');
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!user) return;
    if (!businessId || !planId) {
      showToast({
        type: 'error',
        title: 'Missing selection',
        description: 'Select both a business and a subscription plan.',
      });
      return;
    }
    try {
      adminAssignOrUpdateSubscription({
        adminId: user.id,
        businessId,
        planId,
        billingCycle,
        status,
        startDate,
        endDate: endDate || null,
        adminNotes,
        paymentVerified,
        reason,
      });
      showToast({
        type: 'success',
        title: 'Subscription saved',
        description: 'Manual subscription record updated and audited.',
      });
      setModalOpen(false);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not save',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const columns: DataTableColumn<SubscriptionRow>[] = [
    {
      key: 'business_name',
      header: 'Business',
      sortable: true,
      sortValue: (r) => r.business_name,
      render: (r) => (
        <div>
          <Link
            to={`/admin/businesses/${r.business_id}`}
            className="font-semibold text-[#14251F] dark:text-[#EDF4F0] hover:text-[#087F5B] dark:hover:text-[#34D399]"
          >
            {r.business_name}
          </Link>
          <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">{r.municipality}</p>
        </div>
      ),
    },
    {
      key: 'plan_name',
      header: 'Plan',
      sortable: true,
      sortValue: (r) => r.plan_name,
      render: (r) => (
        <div>
          <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">{r.plan_name}</p>
          <p className="text-xs capitalize text-[#64748B] dark:text-[#94ABA0]">{r.billing_cycle}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => <SubscriptionStatusBadge status={r.status} />,
    },
    {
      key: 'payment_verified',
      header: 'Payment Verified',
      render: (r) => (
        <span
          className={`text-xs font-semibold ${
            r.payment_verified
              ? 'text-[#15803D] dark:text-[#4ADE80]'
              : 'text-[#B45309] dark:text-[#FBBF24]'
          }`}
        >
          {r.payment_verified ? 'Verified manually' : 'Unverified'}
        </span>
      ),
    },
    {
      key: 'period',
      header: 'Period',
      render: (r) => (
        <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums whitespace-nowrap">
          {formatShortDate(r.start_date)} → {r.end_date ? formatShortDate(r.end_date) : 'Open'}
        </span>
      ),
    },
    {
      key: 'updated_at',
      header: 'Last Updated',
      sortable: true,
      sortValue: (r) => r.updated_at,
      render: (r) => (
        <div className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums whitespace-nowrap">
          <p>{formatShortDate(r.updated_at)}</p>
          <p className="text-[11px]">{r.updated_by}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <Button variant="outline" size="sm" onClick={() => openEditRow(r)}>
          Manage
        </Button>
      ),
    },
  ];

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Subscriptions' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Manual subscription management
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Assign, extend, cancel, or suspend business plans manually. Online payment processing is not integrated and records are never marked paid automatically.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            disabled={db.businesses.length === 0}
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={openAssignNew}
          >
            Assign Subscription
          </Button>
        </div>

        <DataTable
          data={filtered}
          columns={columns}
          getRowId={(r) => r.id}
          searchPlaceholder="Search business or plan..."
          searchValue={search}
          onSearchChange={setSearch}
          hasActiveFilters={Boolean(search.trim()) || statusFilter !== 'all'}
          onClearFilters={() => {
            setSearch('');
            setStatusFilter('all');
          }}
          initialSortKey="updated_at"
          initialSortDir="desc"
          emptyIcon={<CreditCard className="w-5 h-5" />}
          emptyTitle="No subscription records yet"
          emptyDescription={
            db.businesses.length === 0
              ? 'Register a business first before assigning a manual subscription.'
              : 'Use "Assign Subscription" to create the first manual plan record.'
          }
          filters={
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by subscription status"
              className="h-9 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] text-xs font-medium text-[#14251F] dark:text-[#EDF4F0] cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="trial">Trial</option>
              <option value="active">Active</option>
              <option value="expired">Expired</option>
              <option value="cancelled">Cancelled</option>
              <option value="suspended">Suspended</option>
            </select>
          }
        />
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Manual subscription management"
        description="Record plan assignments, dates, notes, and explicit payment verification."
        maxWidth="lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Business"
              value={businessId}
              onChange={(e) => setBusinessId(e.target.value)}
              options={db.businesses.map((b) => ({
                value: b.id,
                label: `${b.business_name} (${b.municipality})`,
              }))}
            />
            <Select
              label="Plan"
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              options={adminStore.plans.map((p) => ({
                value: p.id,
                label: `${p.name} — ${formatCurrencyPhp(p.price_monthly)}/mo${p.is_archived ? ' (Archived)' : ''}`,
              }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Billing Cycle"
              value={billingCycle}
              onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
              options={[
                { value: 'monthly', label: 'Monthly' },
                { value: 'annual', label: 'Annual' },
              ]}
            />
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as SubscriptionRecordStatus)}
              options={[
                { value: 'trial', label: 'Trial' },
                { value: 'active', label: 'Active' },
                { value: 'expired', label: 'Expired' },
                { value: 'cancelled', label: 'Cancelled' },
                { value: 'suspended', label: 'Suspended' },
              ]}
            />
            <Input
              label="Start Date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <Input
            label="End Date (Optional)"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
          <label className="flex items-center gap-2.5 text-sm text-[#14251F] dark:text-[#EDF4F0] cursor-pointer">
            <input
              type="checkbox"
              checked={paymentVerified}
              onChange={(e) => setPaymentVerified(e.target.checked)}
              className="w-4 h-4 accent-[#087F5B]"
            />
            <span>Payment verified manually (never auto-confirmed)</span>
          </label>
          <Textarea
            label="Admin Notes"
            placeholder="Manual transfer reference, invoice number, or extension terms..."
            value={adminNotes}
            onChange={(e) => setAdminNotes(e.target.value)}
          />
          <Input
            label="Reason for Update (Logged)"
            placeholder="e.g., Extended for 30 days after manual payment verification"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={handleSave}>Save Record</Button>
          </div>
        </div>
      </Modal>
    </AdminShell>
  );
}
