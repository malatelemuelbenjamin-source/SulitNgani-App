import { Bell, CheckCheck, Copy, History, Tag, Users } from 'lucide-react';
import { CustomerLayout } from '@/src/components/layout/DashboardLayouts';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, PageHeader } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { localMarkAllNotificationsRead } from '@/src/services/localDb';
import { formatShortDate } from '@/src/lib/utilities/helpers';

export function CustomerReferralsPage() {
  const { user, profile } = useAuth();
  const db = useLocalDb();
  const { showToast } = useToast();

  useDocumentMeta({
    title: 'Referrals & Promos | SulitNgani',
    description: 'Share your referral code and view active local business coupons.',
    noIndex: true,
  });

  const referralCode = profile?.referral_code || '';
  const referrals = user ? db.referrals.filter((r) => r.referrer_id === user.id) : [];
  const activePromos = db.promotions.filter((p) => {
    if (!p.is_active) return false;
    const biz = db.businesses.find((b) => b.id === p.business_id);
    return biz?.status === 'active';
  });

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast({ type: 'success', title: `${label} copied`, description: value });
    } catch {
      showToast({ type: 'info', title: label, description: value });
    }
  };

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'Customer', to: '/customer/dashboard' },
        { label: 'Referrals & Promos' },
      ]}
    >
      <div className="space-y-8">
        <PageHeader
          title="Referrals & Active Promos"
          description="Invite friends to SulitNgani and browse active coupons from verified businesses."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <CardHeader>
              <CardTitle>Your Referral Code</CardTitle>
              <CardDescription>Friends can enter this code when creating a customer account.</CardDescription>
            </CardHeader>
            <div className="flex items-center justify-between gap-3 p-4 rounded-[12px] bg-[#F7F9F7] dark:bg-[#0F1C18] border border-[#E2E8E4] dark:border-[#233830]">
              <span className="font-mono text-lg font-bold tracking-wider text-[#064E3B] dark:text-[#A7F3D0]">
                {referralCode || 'REF-NEW'}
              </span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void copyText(referralCode, 'Referral code')}
                leftIcon={<Copy className="w-3.5 h-3.5" />}
              >
                Copy
              </Button>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums">
              {referrals.length} friend{referrals.length === 1 ? '' : 's'} joined using your code.
            </p>
          </Card>

          <Card className="space-y-4">
            <CardHeader>
              <CardTitle>Referred Friends</CardTitle>
              <CardDescription>Customers who registered using your code.</CardDescription>
            </CardHeader>
            {referrals.length === 0 ? (
              <div className="flex items-center gap-3 text-sm text-[#64748B] dark:text-[#94ABA0] py-2">
                <Users className="w-5 h-5 shrink-0" />
                <span>No referrals tracked yet.</span>
              </div>
            ) : (
              <ul className="divide-y divide-[#E2E8E4] dark:divide-[#233830] text-sm">
                {referrals.map((r) => (
                  <li key={r.id} className="py-2.5 flex items-center justify-between">
                    <span className="font-medium text-[#14251F] dark:text-[#EDF4F0]">{r.referred_name}</span>
                    <span className="text-xs text-[#64748B] tabular-nums">{formatShortDate(r.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <section className="space-y-4">
          <h2 className="text-lg font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            Active Coupons &amp; Promos
          </h2>
          {activePromos.length === 0 ? (
            <EmptyState
              icon={<Tag className="w-6 h-6" />}
              title="No active promotions"
              description="Active coupons published by approved businesses will appear here."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {activePromos.map((promo) => {
                const biz = db.businesses.find((b) => b.id === promo.business_id);
                return (
                  <Card key={promo.id} className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">{biz?.business_name}</p>
                        <h3 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                          {promo.title}
                        </h3>
                      </div>
                      <span className="text-xs font-bold text-[#087F5B] dark:text-[#34D399]">
                        {promo.discount_label}
                      </span>
                    </div>
                    <p className="text-sm text-[#475569] dark:text-[#A9BCB3]">{promo.description}</p>
                    <div className="flex items-center justify-between pt-2 border-t border-[#E2E8E4] dark:border-[#233830]">
                      <span className="font-mono text-xs font-semibold text-[#064E3B] dark:text-[#A7F3D0]">
                        {promo.coupon_code}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void copyText(promo.coupon_code, 'Coupon code')}
                      >
                        Copy Code
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </CustomerLayout>
  );
}

export function CustomerHistoryPage() {
  const { user } = useAuth();
  const db = useLocalDb();

  useDocumentMeta({
    title: 'Transaction History | SulitNgani',
    description: 'Review your earned stamps and reward redemption history.',
    noIndex: true,
  });

  const transactions = user
    ? db.stamp_transactions.filter((t) => t.customer_id === user.id)
    : [];

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'Customer', to: '/customer/dashboard' },
        { label: 'Transaction History' },
      ]}
    >
      <div className="space-y-8">
        <PageHeader
          title="Transaction History"
          description="Every stamp collected, bonus earned, and reward redeemed across your wallet."
        />

        {transactions.length === 0 ? (
          <EmptyState
            icon={<History className="w-6 h-6" />}
            title="No transactions yet"
            description="Your stamp and reward activity will appear here once a business stamps your card."
          />
        ) : (
          <Card padding="none" className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E8E4] dark:border-[#233830] text-xs font-semibold text-[#64748B] dark:text-[#94ABA0]">
                  <th className="py-3.5 px-5">Business</th>
                  <th className="py-3.5 px-4">Activity</th>
                  <th className="py-3.5 px-4 text-right">Stamps</th>
                  <th className="py-3.5 px-4">Note</th>
                  <th className="py-3.5 px-5 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E4] dark:divide-[#233830]">
                {transactions.map((tx) => {
                  const biz = db.businesses.find((b) => b.id === tx.business_id);
                  return (
                    <tr key={tx.id}>
                      <td className="py-3 px-5 font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                        {biz?.business_name || 'Business'}
                      </td>
                      <td className="py-3 px-4 capitalize text-[#475569] dark:text-[#A9BCB3]">
                        {tx.type.replace(/_/g, ' ')}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#087F5B] dark:text-[#34D399]">
                        {tx.stamp_delta > 0 ? `+${tx.stamp_delta}` : '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#64748B] dark:text-[#94ABA0]">
                        {tx.note || '—'}
                      </td>
                      <td className="py-3 px-5 text-right text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                        {formatShortDate(tx.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </CustomerLayout>
  );
}

export function CustomerNotificationsPage() {
  const { user } = useAuth();
  const db = useLocalDb();

  useDocumentMeta({
    title: 'Notifications | SulitNgani',
    description: 'View updates about stamps, rewards, and your SulitNgani account.',
    noIndex: true,
  });

  const items = user ? db.notifications.filter((n) => n.user_id === user.id) : [];
  const hasUnread = items.some((n) => !n.read);

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'Customer', to: '/customer/dashboard' },
        { label: 'Notifications' },
      ]}
    >
      <div className="space-y-8 max-w-3xl">
        <PageHeader
          title="Notifications"
          description="Updates about stamps, unlocked rewards, referrals, and account activity."
          action={
            hasUnread && user && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => localMarkAllNotificationsRead(user.id)}
                leftIcon={<CheckCheck className="w-4 h-4" />}
              >
                Mark All Read
              </Button>
            )
          }
        />

        {items.length === 0 ? (
          <EmptyState
            icon={<Bell className="w-6 h-6" />}
            title="You are all caught up"
            description="No notifications yet."
          />
        ) : (
          <div className="space-y-3">
            {items.map((n) => (
              <Card
                key={n.id}
                className={n.read ? 'opacity-80' : 'border-[#087F5B]/45 dark:border-[#34D399]/40'}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                      {n.title}
                    </h2>
                    <p className="text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed">
                      {n.message}
                    </p>
                  </div>
                  <span className="text-xs text-[#64748B] tabular-nums shrink-0">
                    {formatShortDate(n.created_at)}
                  </span>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
