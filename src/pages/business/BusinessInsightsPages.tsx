import { useMemo } from 'react';
import { BarChart3, Download, Users } from 'lucide-react';
import { BusinessLayout } from '@/src/components/layout/DashboardLayouts';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, PageHeader } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { formatShortDate } from '@/src/lib/utilities/helpers';

export function BusinessAnalyticsPage() {
  const { business } = useAuth();
  const db = useLocalDb();
  const { showToast } = useToast();

  useDocumentMeta({
    title: 'Analytics & Reports | SulitNgani',
    description: 'Review real customer enrollment, stamp issuance, and reward redemption analytics.',
    noIndex: true,
  });

  const data = useMemo(() => {
    if (!business) {
      return {
        uniqueCustomers: 0,
        totalStamps: 0,
        unlockedRewards: 0,
        redeemedRewards: 0,
        programs: [] as Array<{ id: string; title: string; enrolled: number; stamps: number }>,
        recentTx: [] as typeof db.stamp_transactions,
      };
    }

    const enrollments = db.enrollments.filter((e) => e.business_id === business.id);
    const uniqueCustomers = new Set(enrollments.map((e) => e.customer_id)).size;
    const totalStamps = enrollments.reduce((sum, e) => sum + e.total_stamps_earned, 0);
    const vouchers = db.reward_vouchers.filter((v) => v.business_id === business.id);
    const unlockedRewards = vouchers.filter((v) => v.status === 'unlocked').length;
    const redeemedRewards = vouchers.filter((v) => v.status === 'redeemed').length;

    const programs = db.loyalty_programs
      .filter((p) => p.business_id === business.id)
      .map((p) => {
        const pEnr = enrollments.filter((e) => e.program_id === p.id);
        return {
          id: p.id,
          title: p.title,
          enrolled: pEnr.length,
          stamps: pEnr.reduce((s, e) => s + e.total_stamps_earned, 0),
        };
      });

    const recentTx = db.stamp_transactions
      .filter((t) => t.business_id === business.id)
      .slice(0, 20);

    return { uniqueCustomers, totalStamps, unlockedRewards, redeemedRewards, programs, recentTx };
  }, [business, db]);

  const maxStamps = Math.max(1, ...data.programs.map((p) => p.stamps));

  const handleExportCsv = () => {
    if (!business) return;
    const header = ['Date', 'Type', 'Stamps', 'Note'].join(',');
    const rows = data.recentTx.map((t) =>
      [
        t.created_at,
        t.type,
        String(t.stamp_delta),
        `"${(t.note || '').replace(/"/g, '""')}"`,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${business.business_slug}-activity.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({ type: 'success', title: 'CSV exported', description: 'Activity report downloaded.' });
  };

  return (
    <BusinessLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Analytics' },
      ]}
    >
      <div className="space-y-8">
        <PageHeader
          title="Analytics & Reports"
          description="Live metrics computed strictly from real loyalty card enrollments, stamps, and redemptions."
          action={
            data.recentTx.length > 0 && (
              <Button variant="outline" size="sm" onClick={handleExportCsv} leftIcon={<Download className="w-4 h-4" />}>
                Export CSV
              </Button>
            )
          }
        />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Enrolled Customers', value: data.uniqueCustomers },
            { label: 'Total Stamps Issued', value: data.totalStamps },
            { label: 'Unlocked Rewards', value: data.unlockedRewards },
            { label: 'Redeemed Rewards', value: data.redeemedRewards },
          ].map((stat) => (
            <Card key={stat.label} className="space-y-1.5">
              <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">{stat.label}</p>
              <p className="text-3xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                {stat.value}
              </p>
            </Card>
          ))}
        </div>

        <Card className="space-y-5">
          <CardHeader>
            <CardTitle>Stamps by Loyalty Program</CardTitle>
            <CardDescription>Distribution of issued stamps across your cards.</CardDescription>
          </CardHeader>
          {data.programs.length === 0 ? (
            <EmptyState
              icon={<BarChart3 className="w-6 h-6" />}
              title="No program data yet"
              description="Create a loyalty card and issue stamps to see live analytics here."
            />
          ) : (
            <div className="space-y-4">
              {data.programs.map((p) => (
                <div key={p.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0] truncate">
                      {p.title}
                    </span>
                    <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums shrink-0">
                      {p.stamps} stamps · {p.enrolled} enrolled
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#E8EFEA] dark:bg-[#1E332B] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#087F5B] dark:bg-[#34D399]"
                      style={{ width: `${Math.round((p.stamps / maxStamps) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </BusinessLayout>
  );
}

export function BusinessCustomersPage() {
  const { business } = useAuth();
  const db = useLocalDb();

  useDocumentMeta({
    title: 'Customers | SulitNgani',
    description: 'View enrolled customers and their stamp progress.',
    noIndex: true,
  });

  const enrollments = business
    ? db.enrollments.filter((e) => e.business_id === business.id)
    : [];

  return (
    <BusinessLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Customers' },
      ]}
    >
      <div className="space-y-8">
        <PageHeader
          title="Customers"
          description="Track every customer enrolled in your digital loyalty cards."
        />

        {enrollments.length === 0 ? (
          <EmptyState
            icon={<Users className="w-6 h-6" />}
            title="No enrolled customers yet"
            description="Once customers join your loyalty card or receive their first stamp, they appear here."
          />
        ) : (
          <Card padding="none" className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E8E4] dark:border-[#233830] text-xs font-semibold text-[#64748B] dark:text-[#94ABA0]">
                  <th className="py-3.5 px-5">Customer</th>
                  <th className="py-3.5 px-4">Card</th>
                  <th className="py-3.5 px-4 text-right">Current Stamps</th>
                  <th className="py-3.5 px-4 text-right">Total Earned</th>
                  <th className="py-3.5 px-4 text-right">Rewards</th>
                  <th className="py-3.5 px-5 text-right">Last Visit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E4] dark:divide-[#233830]">
                {enrollments.map((enr) => {
                  const prof = db.profiles.find((p) => p.id === enr.customer_id);
                  const prog = db.loyalty_programs.find((p) => p.id === enr.program_id);
                  return (
                    <tr key={enr.id}>
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                          {prof?.full_name || 'Customer'}
                        </p>
                        <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                          {prof?.email || '—'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-[#475569] dark:text-[#A9BCB3]">
                        {prog?.title || 'Card'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold tabular-nums">
                        {enr.current_stamps}/{prog?.target_stamps || 10}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-[#475569] dark:text-[#A9BCB3]">
                        {enr.total_stamps_earned}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-[#087F5B] dark:text-[#34D399] font-semibold">
                        {enr.rewards_earned}
                      </td>
                      <td className="py-3.5 px-5 text-right text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                        {formatShortDate(enr.last_stamped_at || enr.joined_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </BusinessLayout>
  );
}
