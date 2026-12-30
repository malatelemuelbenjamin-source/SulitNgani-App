import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  CreditCard,
  FileSpreadsheet,
  Layers,
  Receipt,
  TrendingUp,
  Users,
} from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { BillingModeBanner } from '@/src/components/billing/BillingModeBanner';
import { AdminBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { computeMonetizationMetrics, formatBillingPhp } from '@/src/services/billing';

export function AdminBillingDashboardPage() {
  useBillingStore();

  useDocumentMeta({
    title: 'Billing & Monetization | SulitNgani Super Admin',
    description: 'Platform subscription metrics, approved collections, MRR, and pending payment reviews.',
    noIndex: true,
  });

  const m = computeMonetizationMetrics();

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Billing & Monetization' },
      ]}
    >
      <AdminBillingGuard permission="billing.reports.view">
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                Billing &amp; Monetization
              </h1>
              <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
                Metrics derive strictly from approved payment records. Pending and rejected submissions are never counted as revenue.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/admin/billing/plans">
                <Button variant="outline" size="sm" leftIcon={<Layers className="w-4 h-4" />}>
                  Plans
                </Button>
              </Link>
              <Link to="/admin/billing/subscriptions">
                <Button variant="outline" size="sm" leftIcon={<CreditCard className="w-4 h-4" />}>
                  Subscriptions
                </Button>
              </Link>
              <Link to="/admin/billing/payments">
                <Button variant="primary" size="sm" leftIcon={<Receipt className="w-4 h-4" />}>
                  Payments ({m.pending_payments_count + m.under_review_payments_count})
                </Button>
              </Link>
              <Link to="/admin/billing/reports">
                <Button variant="outline" size="sm" leftIcon={<FileSpreadsheet className="w-4 h-4" />}>
                  Reports &amp; Audit
                </Button>
              </Link>
            </div>
          </div>

          <BillingModeBanner variant="admin" />

          {/* Revenue Distinction Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Card className="p-6 space-y-2 border-[#BBF7D0] dark:border-[#1E4D3B]">
              <p className="text-xs font-bold uppercase tracking-wider text-[#064E3B] dark:text-[#6EE7B7]">
                Recorded Collections (Approved Only)
              </p>
              <p className="text-3xl font-extrabold tabular-nums text-[#087F5B] dark:text-[#34D399]">
                {formatBillingPhp(m.recorded_collections_php)}
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0]">
                {m.approved_payments_count} approved payment{m.approved_payments_count === 1 ? '' : 's'}
                {m.is_local_data ? ' · Local test data (not real money)' : ''}
              </p>
            </Card>

            <Card className="p-6 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#475569] dark:text-[#94ABA0]">
                Monthly Recurring Value (MRR)
              </p>
              <p className="text-3xl font-extrabold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                {formatBillingPhp(m.monthly_recurring_value_php)}
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0]">
                From {m.active_subscriptions} active paid subscription{m.active_subscriptions === 1 ? '' : 's'} (annual ÷ 12)
              </p>
            </Card>

            <Card className="p-6 space-y-2 border-[#FDE68A] dark:border-[#5C4410]">
              <p className="text-xs font-bold uppercase tracking-wider text-[#92400E] dark:text-[#FCD34D]">
                Pending Verification (Not Revenue)
              </p>
              <p className="text-3xl font-extrabold tabular-nums text-[#B45309] dark:text-[#FBBF24]">
                {formatBillingPhp(m.pending_payment_amount_php)}
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0]">
                {m.pending_payments_count} pending · {m.under_review_payments_count} under review
              </p>
            </Card>
          </div>

          {/* Subscription Lifecycle Counts */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Total Subs', value: m.total_subscriptions, icon: Users },
              { label: 'Active Paid', value: m.active_subscriptions, icon: TrendingUp },
              { label: 'Free Trial', value: m.trial_businesses, icon: Clock },
              { label: 'Grace Period', value: m.grace_period_subscriptions, icon: Clock },
              { label: 'Expired', value: m.expired_subscriptions, icon: CreditCard },
              { label: 'Rejected Pay', value: m.rejected_payments_count, icon: Receipt },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <Card key={stat.label} className="p-4 space-y-1">
                  <div className="flex items-center justify-between text-[#64748B]">
                    <span className="text-[11px] font-semibold">{stat.label}</span>
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  </div>
                  <p className="text-2xl font-extrabold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                    {stat.value}
                  </p>
                </Card>
              );
            })}
          </div>

          {/* Conversion & Plan Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Card className="p-6 space-y-4">
              <CardHeader className="mb-0">
                <CardTitle>Conversion &amp; Renewal</CardTitle>
                <CardDescription>Real rates calculated from recorded history</CardDescription>
              </CardHeader>
              <dl className="space-y-4">
                <div className="rounded-[10px] bg-[#FAFBF9] dark:bg-[#0E1915] border border-[#E2E8E4] dark:border-[#1E312A] p-4">
                  <dt className="text-xs text-[#64748B]">Trial Conversion Rate</dt>
                  <dd className="text-2xl font-extrabold tabular-nums text-[#14251F] dark:text-[#EDF4F0] mt-1">
                    {m.trial_conversion_rate_pct !== null ? `${m.trial_conversion_rate_pct}%` : '—'}
                  </dd>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {m.trial_conversion_rate_pct === null
                      ? 'No trial claims recorded yet.'
                      : 'Trial businesses that completed at least one approved payment.'}
                  </p>
                </div>
                <div className="rounded-[10px] bg-[#FAFBF9] dark:bg-[#0E1915] border border-[#E2E8E4] dark:border-[#1E312A] p-4">
                  <dt className="text-xs text-[#64748B]">Subscription Renewal Rate</dt>
                  <dd className="text-2xl font-extrabold tabular-nums text-[#14251F] dark:text-[#EDF4F0] mt-1">
                    {m.renewal_rate_pct !== null ? `${m.renewal_rate_pct}%` : '—'}
                  </dd>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {m.renewal_rate_pct === null
                      ? 'No approved paid subscriptions yet.'
                      : 'Paying businesses with at least one renewal payment.'}
                  </p>
                </div>
              </dl>
            </Card>

            <Card className="lg:col-span-2 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <CardHeader className="mb-0">
                  <CardTitle>Plan Distribution</CardTitle>
                  <CardDescription>Current businesses assigned per plan</CardDescription>
                </CardHeader>
                <Link
                  to="/admin/billing/plans"
                  className="text-xs font-bold text-[#087F5B] dark:text-[#34D399] inline-flex items-center gap-1 hover:underline"
                >
                  Manage Plans <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {m.plan_distribution.length === 0 ? (
                <p className="text-xs text-[#64748B] py-8 text-center">
                  No subscriptions recorded yet. Seed default plan templates in Plans to get started.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8E4] dark:border-[#233830] text-[#64748B]">
                        <th className="py-2 pr-4 font-semibold">Plan</th>
                        <th className="py-2 pr-4 font-semibold text-right">Total</th>
                        <th className="py-2 pr-4 font-semibold text-right">Active Paid</th>
                        <th className="py-2 pr-4 font-semibold text-right">Trial</th>
                        <th className="py-2 font-semibold text-right">MRR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                      {m.plan_distribution.map((row) => (
                        <tr key={row.plan_id}>
                          <td className="py-2.5 pr-4 font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                            {row.plan_name}{' '}
                            <span className="font-mono text-[10px] text-[#64748B]">({row.plan_code})</span>
                          </td>
                          <td className="py-2.5 pr-4 text-right tabular-nums">{row.count}</td>
                          <td className="py-2.5 pr-4 text-right tabular-nums font-semibold text-[#087F5B]">
                            {row.active_count}
                          </td>
                          <td className="py-2.5 pr-4 text-right tabular-nums">{row.trial_count}</td>
                          <td className="py-2.5 text-right tabular-nums font-semibold">
                            {formatBillingPhp(row.mrr_php)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        </div>
      </AdminBillingGuard>
    </AdminShell>
  );
}
