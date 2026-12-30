import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Select } from '@/src/components/ui/FormControls';
import { downloadCsvFile } from '@/src/components/admin/AdminBadges';
import { BUSINESS_CATEGORIES } from '@/src/config/constants';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';

const PALETTE = ['#087F5B', '#F5B942', '#064E3B', '#34D399', '#D97706', '#64748B', '#DC2626'];

export function AdminAnalyticsPage() {
  const db = useLocalDb();
  const adminStore = useAdminStore();

  const [daysRange, setDaysRange] = useState<'7' | '30' | '90' | '365' | 'all'>('30');
  const [municipalityFilter, setMunicipalityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  useDocumentMeta({
    title: 'Analytics | SulitNgani Super Admin',
    description: 'Platform-wide real registration and activity analytics.',
    noIndex: true,
  });

  const cutoffMs = useMemo(() => {
    if (daysRange === 'all') return 0;
    return Date.now() - Number(daysRange) * 86400000;
  }, [daysRange]);

  const filteredBusinesses = useMemo(() => {
    return db.businesses.filter((b) => {
      if (cutoffMs && new Date(b.created_at).getTime() < cutoffMs) return false;
      if (municipalityFilter !== 'all' && b.municipality !== municipalityFilter) return false;
      if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      return true;
    });
  }, [db.businesses, cutoffMs, municipalityFilter, categoryFilter, statusFilter]);

  const filteredBusinessIds = useMemo(() => new Set(filteredBusinesses.map((b) => b.id)), [filteredBusinesses]);

  const filteredUsers = useMemo(
    () => db.profiles.filter((p) => !cutoffMs || new Date(p.created_at).getTime() >= cutoffMs),
    [db.profiles, cutoffMs]
  );

  const stampActivityCount = useMemo(
    () =>
      db.stamp_transactions.filter(
        (t) => filteredBusinessIds.has(t.business_id) && (!cutoffMs || new Date(t.created_at).getTime() >= cutoffMs)
      ).length,
    [db.stamp_transactions, filteredBusinessIds, cutoffMs]
  );

  const timelineSeries = useMemo(() => {
    const bucketMap = new Map<string, { label: string; businesses: number; users: number; stamps: number }>();
    const addToBucket = (iso: string, key: 'businesses' | 'users' | 'stamps') => {
      const label = new Date(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
      const existing = bucketMap.get(label) || { label, businesses: 0, users: 0, stamps: 0 };
      existing[key] += 1;
      bucketMap.set(label, existing);
    };
    filteredBusinesses.forEach((b) => addToBucket(b.created_at, 'businesses'));
    filteredUsers.forEach((u) => addToBucket(u.created_at, 'users'));
    db.stamp_transactions
      .filter((t) => filteredBusinessIds.has(t.business_id) && (!cutoffMs || new Date(t.created_at).getTime() >= cutoffMs))
      .forEach((t) => addToBucket(t.created_at, 'stamps'));
    return Array.from(bucketMap.values());
  }, [filteredBusinesses, filteredUsers, db.stamp_transactions, filteredBusinessIds, cutoffMs]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    filteredBusinesses.forEach((b) => map.set(b.category, (map.get(b.category) || 0) + 1));
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [filteredBusinesses]);

  const municipalityBreakdown = useMemo(() => {
    return adminStore.municipalities.map((m) => ({
      name: m.name,
      count: filteredBusinesses.filter((b) => b.municipality === m.name).length,
    }));
  }, [adminStore.municipalities, filteredBusinesses]);

  const handleExportCsv = () => {
    downloadCsvFile(
      `sulitngani-analytics-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Business ID', 'Business Name', 'Category', 'Municipality', 'Province', 'Status', 'Created At'],
      filteredBusinesses.map((b) => [
        b.id,
        b.business_name,
        b.category,
        b.municipality,
        b.province,
        b.status,
        b.created_at,
      ])
    );
  };

  return (
    <AdminShell breadcrumbs={[{ label: 'Super Admin', to: '/admin/dashboard' }, { label: 'Analytics' }]}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Platform Analytics
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Live aggregates computed directly from real recorded accounts, businesses, and loyalty events. No revenue projections or synthetic data.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={filteredBusinesses.length === 0}
            leftIcon={<Download className="w-4 h-4" />}
          >
            Export Filtered CSV
          </Button>
        </div>

        {/* Filters */}
        <Card className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Select
              label="Date Range"
              value={daysRange}
              onChange={(e) => setDaysRange(e.target.value as typeof daysRange)}
              options={[
                { value: '7', label: 'Last 7 days' },
                { value: '30', label: 'Last 30 days' },
                { value: '90', label: 'Last 90 days' },
                { value: '365', label: 'Last 12 months' },
                { value: 'all', label: 'All time' },
              ]}
            />
            <Select
              label="Municipality"
              value={municipalityFilter}
              onChange={(e) => setMunicipalityFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Municipalities' },
                ...adminStore.municipalities.map((m) => ({ value: m.name, label: m.name })),
              ]}
            />
            <Select
              label="Category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Categories' },
                ...BUSINESS_CATEGORIES.map((c) => ({ value: c, label: c })),
              ]}
            />
            <Select
              label="Business Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'active', label: 'Active' },
                { value: 'pending', label: 'Pending' },
                { value: 'suspended', label: 'Suspended' },
              ]}
            />
          </div>
        </Card>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-5 space-y-1">
            <CardDescription>Filtered Businesses</CardDescription>
            <p className="text-3xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
              {filteredBusinesses.length}
            </p>
          </Card>
          <Card className="p-5 space-y-1">
            <CardDescription>Users in Period</CardDescription>
            <p className="text-3xl font-bold tabular-nums text-[#087F5B] dark:text-[#34D399]">
              {filteredUsers.length}
            </p>
          </Card>
          <Card className="p-5 space-y-1">
            <CardDescription>Loyalty Transactions</CardDescription>
            <p className="text-3xl font-bold tabular-nums text-[#B45309] dark:text-[#FBBF24]">
              {stampActivityCount}
            </p>
          </Card>
          <Card className="p-5 space-y-1">
            <CardDescription>Active Subscriptions</CardDescription>
            <p className="text-3xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
              {
                adminStore.subscriptions.filter(
                  (s) => filteredBusinessIds.has(s.business_id) && (s.status === 'active' || s.status === 'trial')
                ).length
              }
            </p>
          </Card>
        </div>

        {/* Line chart */}
        <Card className="space-y-4">
          <CardHeader className="mb-0">
            <CardTitle>Registration &amp; Activity Trend</CardTitle>
            <CardDescription>Daily counts for filtered businesses, users, and loyalty transactions</CardDescription>
          </CardHeader>
          <div className="h-[280px] w-full">
            {timelineSeries.length === 0 ? (
              <div className="h-full flex items-center justify-center border border-dashed border-[#E2E8E4] dark:border-[#233830] rounded-[12px]">
                <p className="text-sm text-[#64748B] dark:text-[#94ABA0] text-center px-4">
                  No recorded activity matches the selected filters.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timelineSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" strokeOpacity={0.5} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#14251F',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />
                  <Line type="monotone" dataKey="businesses" name="Businesses" stroke="#F5B942" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="users" name="Users" stroke="#087F5B" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="stamps" name="Loyalty Events" stroke="#064E3B" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Breakdown charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Businesses by Category</CardTitle>
              <CardDescription>Proportional distribution across merchant sectors</CardDescription>
            </CardHeader>
            <div className="h-[260px] w-full">
              {categoryBreakdown.length === 0 ? (
                <div className="h-full flex items-center justify-center border border-dashed border-[#E2E8E4] dark:border-[#233830] rounded-[12px]">
                  <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">No category records yet.</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={92}
                      paddingAngle={2}
                    >
                      {categoryBreakdown.map((_, idx) => (
                        <Cell key={idx} fill={PALETTE[idx % PALETTE.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#14251F',
                        border: 'none',
                        borderRadius: '10px',
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            {categoryBreakdown.length > 0 && (
              <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-[#EEF2EF] dark:border-[#1E312A]">
                {categoryBreakdown.map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 truncate text-[#64748B] dark:text-[#94ABA0]">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: PALETTE[idx % PALETTE.length] }}
                      />
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span className="font-semibold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Businesses by Municipality</CardTitle>
              <CardDescription>Distribution matching active filters</CardDescription>
            </CardHeader>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={municipalityBreakdown} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" strokeOpacity={0.5} vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#14251F',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Businesses" fill="#087F5B" radius={[8, 8, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}
