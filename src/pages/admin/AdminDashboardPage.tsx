import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CreditCard,
  History,
  MapPin,
  ShieldAlert,
  Store,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { EmptyState, StatusLabel } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { formatActionLabel, VerificationBadge } from '@/src/components/admin/AdminBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { getLatestVerificationForBusiness } from '@/src/services/adminStore';
import { formatShortDate } from '@/src/lib/utilities/helpers';

type RangeKey = '7d' | '30d' | '90d' | '12m' | 'custom';

const STATUS_COLORS = {
  active: '#087F5B',
  pending: '#D97706',
  suspended: '#DC2626',
};

function startOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  return out;
}

export function AdminDashboardPage() {
  const { profile, user } = useAuth();
  const db = useLocalDb();
  const adminStore = useAdminStore();

  const [range, setRange] = useState<RangeKey>('30d');
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));

  useDocumentMeta({
    title: 'Platform Overview | SulitNgani Super Admin',
    description: 'Central platform management dashboard for SulitNgani.',
    noIndex: true,
  });

  const adminName = profile?.full_name || user?.email?.split('@')[0] || 'Super Admin';
  const todayFormatted = new Intl.DateTimeFormat('en-PH', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  const kpis = useMemo(() => {
    const totalBusinesses = db.businesses.length;
    const activeBusinesses = db.businesses.filter((b) => b.status === 'active').length;
    const suspendedBusinesses = db.businesses.filter((b) => b.status === 'suspended').length;
    const pendingVerifications = db.businesses.filter((b) => {
      const req = getLatestVerificationForBusiness(adminStore, b.id, b.status, b.created_at);
      return req.status === 'pending_review' || req.status === 'correction_requested';
    }).length;
    const totalCustomers = db.user_roles.filter((r) => r.role === 'customer').length;
    const totalUsers = db.profiles.length;
    const activeSubscriptions = adminStore.subscriptions.filter(
      (s) => s.status === 'active' || s.status === 'trial'
    ).length;
    const representedMunicipalities = new Set(db.businesses.map((b) => b.municipality)).size;

    return [
      { label: 'Total Businesses', value: totalBusinesses, icon: Store, tone: 'text-[#087F5B] dark:text-[#34D399]' },
      { label: 'Active Businesses', value: activeBusinesses, icon: BadgeCheck, tone: 'text-[#16A34A] dark:text-[#4ADE80]' },
      { label: 'Pending Verifications', value: pendingVerifications, icon: Building2, tone: 'text-[#D97706] dark:text-[#FBBF24]' },
      { label: 'Suspended Businesses', value: suspendedBusinesses, icon: ShieldAlert, tone: 'text-[#DC2626] dark:text-[#F87171]' },
      { label: 'Total Customers', value: totalCustomers, icon: UserCheck, tone: 'text-[#087F5B] dark:text-[#34D399]' },
      { label: 'Total Users', value: totalUsers, icon: Users, tone: 'text-[#14251F] dark:text-[#EDF4F0]' },
      { label: 'Active Subscriptions', value: activeSubscriptions, icon: CreditCard, tone: 'text-[#064E3B] dark:text-[#A7F3D0]' },
      { label: 'Municipalities Represented', value: representedMunicipalities, icon: MapPin, tone: 'text-[#B45309] dark:text-[#F5B942]' },
    ];
  }, [db, adminStore]);

  const growthSeries = useMemo(() => {
    const now = new Date();
    let start: Date;
    let end = new Date(now);
    end.setHours(23, 59, 59, 999);

    if (range === '7d') {
      start = startOfDay(new Date(now.getTime() - 6 * 86400000));
    } else if (range === '30d') {
      start = startOfDay(new Date(now.getTime() - 29 * 86400000));
    } else if (range === '90d') {
      start = startOfDay(new Date(now.getTime() - 89 * 86400000));
    } else if (range === '12m') {
      start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    } else {
      start = startOfDay(new Date(customFrom));
      end = new Date(customTo);
      end.setHours(23, 59, 59, 999);
    }

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
      return [];
    }

    if (range === '12m') {
      const buckets: Array<{ label: string; businesses: number; users: number }> = [];
      for (let i = 0; i < 12; i++) {
        const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
        const y = d.getFullYear();
        const m = d.getMonth();
        const bizCount = db.businesses.filter((b) => {
          const bd = new Date(b.created_at);
          return bd.getFullYear() === y && bd.getMonth() === m;
        }).length;
        const userCount = db.profiles.filter((p) => {
          const pd = new Date(p.created_at);
          return pd.getFullYear() === y && pd.getMonth() === m;
        }).length;
        buckets.push({
          label: d.toLocaleDateString('en-PH', { month: 'short' }),
          businesses: bizCount,
          users: userCount,
        });
      }
      return buckets;
    }

    const totalDays = Math.min(180, Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86400000) + 1));
    const step = totalDays > 45 ? Math.ceil(totalDays / 15) : totalDays > 14 ? 2 : 1;
    const buckets: Array<{ label: string; businesses: number; users: number }> = [];

    for (let i = 0; i < totalDays; i += step) {
      const bStart = new Date(start.getTime() + i * 86400000);
      const bEnd = new Date(Math.min(end.getTime(), bStart.getTime() + step * 86400000 - 1));
      const bizCount = db.businesses.filter((b) => {
        const t = new Date(b.created_at).getTime();
        return t >= bStart.getTime() && t <= bEnd.getTime();
      }).length;
      const userCount = db.profiles.filter((p) => {
        const t = new Date(p.created_at).getTime();
        return t >= bStart.getTime() && t <= bEnd.getTime();
      }).length;
      buckets.push({
        label: bStart.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }),
        businesses: bizCount,
        users: userCount,
      });
    }
    return buckets;
  }, [db.businesses, db.profiles, range, customFrom, customTo]);

  const statusData = useMemo(() => {
    const counts = [
      { name: 'Active', key: 'active' as const, value: db.businesses.filter((b) => b.status === 'active').length },
      { name: 'Pending', key: 'pending' as const, value: db.businesses.filter((b) => b.status === 'pending').length },
      { name: 'Suspended', key: 'suspended' as const, value: db.businesses.filter((b) => b.status === 'suspended').length },
    ];
    return counts.filter((c) => c.value > 0);
  }, [db.businesses]);

  const municipalityData = useMemo(() => {
    return adminStore.municipalities.map((m) => ({
      name: m.name,
      count: db.businesses.filter((b) => b.municipality.toLowerCase() === m.name.toLowerCase()).length,
    }));
  }, [adminStore.municipalities, db.businesses]);

  const recentBusinesses = useMemo(
    () =>
      [...db.businesses]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 6),
    [db.businesses]
  );

  const pendingQueue = useMemo(
    () =>
      db.businesses
        .map((biz) => ({
          biz,
          verification: getLatestVerificationForBusiness(adminStore, biz.id, biz.status, biz.created_at),
        }))
        .filter((item) => item.verification.status === 'pending_review' || item.verification.status === 'correction_requested')
        .sort((a, b) => new Date(b.biz.created_at).getTime() - new Date(a.biz.created_at).getTime())
        .slice(0, 5),
    [db.businesses, adminStore]
  );

  const recentAudit = useMemo(() => db.audit_logs.slice(0, 8), [db.audit_logs]);

  const rangeOptions: Array<{ key: RangeKey; label: string }> = [
    { key: '7d', label: '7d' },
    { key: '30d', label: '30d' },
    { key: '90d', label: '90d' },
    { key: '12m', label: '12m' },
    { key: 'custom', label: 'Custom' },
  ];

  const hasGrowthData = growthSeries.some((p) => p.businesses > 0 || p.users > 0);

  return (
    <AdminShell breadcrumbs={[{ label: 'Super Admin' }, { label: 'Platform Overview' }]}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Platform Overview
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Signed in as <strong className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">{adminName}</strong>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>{todayFormatted}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/admin/business-verification">
              <Button variant="primary" size="sm" leftIcon={<BadgeCheck className="w-4 h-4" />}>
                Verification Queue
              </Button>
            </Link>
            <Link to="/admin/analytics">
              <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-4 h-4" />}>
                Full Analytics
              </Button>
            </Link>
          </div>
        </div>

        {/* 8 Real KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Card key={kpi.label} className="p-5 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">
                    {kpi.label}
                  </span>
                  <Icon className={`w-4 h-4 shrink-0 ${kpi.tone}`} aria-hidden="true" />
                </div>
                <p className="text-3xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                  {kpi.value}
                </p>
              </Card>
            );
          })}
        </div>

        {/* Growth Chart + Status Donut */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <Card className="xl:col-span-2 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle>Business &amp; User Growth</CardTitle>
                <CardDescription>Real registrations recorded by creation date</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-1 bg-[#F1F5F3] dark:bg-[#0F1C18] p-1 rounded-[10px]">
                {rangeOptions.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setRange(opt.key)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-[7px] cursor-pointer transition-colors ${
                      range === opt.key
                        ? 'bg-white dark:bg-[#1A2D26] text-[#087F5B] dark:text-[#34D399] shadow-sm'
                        : 'text-[#64748B] dark:text-[#94ABA0] hover:text-[#14251F] dark:hover:text-[#EDF4F0]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {range === 'custom' && (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="flex items-center gap-1.5 text-[#64748B] dark:text-[#94ABA0]">
                  From
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="h-8 px-2 rounded-[8px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-[#14251F] dark:text-[#EDF4F0]"
                  />
                </label>
                <label className="flex items-center gap-1.5 text-[#64748B] dark:text-[#94ABA0]">
                  To
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="h-8 px-2 rounded-[8px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-[#14251F] dark:text-[#EDF4F0]"
                  />
                </label>
              </div>
            )}

            <div className="h-[260px] w-full">
              {!hasGrowthData ? (
                <div className="h-full flex items-center justify-center border border-dashed border-[#E2E8E4] dark:border-[#233830] rounded-[12px]">
                  <p className="text-sm text-[#64748B] dark:text-[#94ABA0] text-center px-4">
                    No registrations recorded in this date range yet. Real chart activity updates automatically as accounts sign up.
                  </p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={growthSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="snUsersFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#087F5B" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#087F5B" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="snBizFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#F5B942" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#F5B942" stopOpacity={0} />
                      </linearGradient>
                    </defs>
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
                    <Area type="monotone" dataKey="users" name="Users" stroke="#087F5B" strokeWidth={2} fill="url(#snUsersFill)" />
                    <Area type="monotone" dataKey="businesses" name="Businesses" stroke="#F5B942" strokeWidth={2} fill="url(#snBizFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Business Status</CardTitle>
              <CardDescription>Distribution across platform lifecycle states</CardDescription>
            </CardHeader>
            <div className="h-[220px] w-full">
              {statusData.length === 0 ? (
                <div className="h-full flex items-center justify-center border border-dashed border-[#E2E8E4] dark:border-[#233830] rounded-[12px]">
                  <p className="text-sm text-[#64748B] dark:text-[#94ABA0] text-center px-4">
                    No businesses registered yet.
                  </p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={3}
                    >
                      {statusData.map((entry) => (
                        <Cell key={entry.key} fill={STATUS_COLORS[entry.key]} />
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
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EEF2EF] dark:border-[#1E312A] text-center">
              {(['active', 'pending', 'suspended'] as const).map((st) => (
                <div key={st}>
                  <p className="text-lg font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                    {db.businesses.filter((b) => b.status === st).length}
                  </p>
                  <p className="text-[11px] capitalize text-[#64748B] dark:text-[#94ABA0]">{st}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Municipality Distribution Chart */}
        <Card className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle>Municipality Distribution</CardTitle>
              <CardDescription>Registered businesses across active service municipalities</CardDescription>
            </div>
            <Link to="/admin/municipalities" className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline">
              Manage Municipalities →
            </Link>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={municipalityData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" strokeOpacity={0.5} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(8, 127, 91, 0.08)' }}
                  contentStyle={{
                    backgroundColor: '#14251F',
                    border: 'none',
                    borderRadius: '10px',
                    color: '#FFFFFF',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Businesses" fill="#087F5B" radius={[8, 8, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Bottom Operational Grids */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Recent Registrations */}
          <Card className="xl:col-span-2 p-0 overflow-hidden">
            <div className="p-5 border-b border-[#E2E8E4] dark:border-[#233830] flex items-center justify-between gap-2">
              <div>
                <CardTitle>Recent Business Registrations</CardTitle>
                <CardDescription>Latest merchant accounts submitted to SulitNgani</CardDescription>
              </div>
              <Link to="/admin/businesses" className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline shrink-0">
                View All
              </Link>
            </div>
            {recentBusinesses.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Store className="w-5 h-5" />}
                  title="No businesses registered yet"
                  description="When business owners sign up, their applications appear here automatically."
                  className="border-0 bg-transparent py-8"
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAFBF9] dark:bg-[#101D18] border-b border-[#E2E8E4] dark:border-[#233830] text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#8BA399]">
                      <th className="px-5 py-3">Business</th>
                      <th className="px-4 py-3">Municipality</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A] text-sm">
                    {recentBusinesses.map((biz) => (
                      <tr key={biz.id} className="hover:bg-[#FAFBF9] dark:hover:bg-[#172822]">
                        <td className="px-5 py-3">
                          <Link
                            to={`/admin/businesses/${biz.id}`}
                            className="font-semibold text-[#14251F] dark:text-[#EDF4F0] hover:text-[#087F5B] dark:hover:text-[#34D399]"
                          >
                            {biz.business_name}
                          </Link>
                          <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">{biz.category}</p>
                        </td>
                        <td className="px-4 py-3 text-[#64748B] dark:text-[#94ABA0]">
                          {biz.municipality}
                        </td>
                        <td className="px-4 py-3">
                          <StatusLabel status={biz.status} />
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums whitespace-nowrap">
                          {formatShortDate(biz.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Pending Verification Queue */}
          <Card className="p-0 overflow-hidden">
            <div className="p-5 border-b border-[#E2E8E4] dark:border-[#233830] flex items-center justify-between gap-2">
              <div>
                <CardTitle>Pending Queue</CardTitle>
                <CardDescription>Awaiting review</CardDescription>
              </div>
              <Link to="/admin/business-verification" className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline shrink-0">
                Review All
              </Link>
            </div>
            {pendingQueue.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<BadgeCheck className="w-5 h-5" />}
                  title="Queue is clear"
                  description="No businesses are waiting for verification right now."
                  className="border-0 bg-transparent py-8"
                />
              </div>
            ) : (
              <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                {pendingQueue.map(({ biz, verification }) => (
                  <div key={biz.id} className="p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <Link
                        to={`/admin/businesses/${biz.id}`}
                        className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0] hover:text-[#087F5B] dark:hover:text-[#34D399] block truncate"
                      >
                        {biz.business_name}
                      </Link>
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                        {biz.municipality} · {biz.category}
                      </p>
                      <VerificationBadge status={verification.status} />
                    </div>
                    <Link to={`/admin/businesses/${biz.id}`}>
                      <Button variant="outline" size="sm">Review</Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Recent Administrative Activity */}
        <Card className="p-0 overflow-hidden">
          <div className="p-5 border-b border-[#E2E8E4] dark:border-[#233830] flex items-center justify-between gap-2">
            <div>
              <CardTitle>Recent Administrative Activity</CardTitle>
              <CardDescription>Immutable log of latest platform actions</CardDescription>
            </div>
            <Link to="/admin/audit-logs" className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline shrink-0">
              Full Audit Trail
            </Link>
          </div>
          {recentAudit.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<History className="w-5 h-5" />}
                title="No activity recorded yet"
                description="Administrative and account actions will be logged here automatically."
                className="border-0 bg-transparent py-8"
              />
            </div>
          ) : (
            <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
              {recentAudit.map((log) => (
                <div key={log.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#14251F] dark:text-[#EDF4F0]">
                      {formatActionLabel(log.action)}
                      {log.details && (
                        <span className="font-normal text-[#64748B] dark:text-[#94ABA0]"> — {log.details}</span>
                      )}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                      By {log.actor_name || 'System'} · {log.entity_type}
                    </p>
                  </div>
                  <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums shrink-0">
                    {formatShortDate(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
