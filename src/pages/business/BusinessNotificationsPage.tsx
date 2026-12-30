import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { EmptyState } from '@/src/components/ui/Feedback';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { localMarkAllNotificationsRead } from '@/src/services/localDb';

export function BusinessNotificationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();

  useDocumentMeta({
    title: 'Notifications | SulitNgani Business',
    description: 'View verification, subscription, staff invitation, and platform notifications.',
    noIndex: true,
  });

  const notifications = user
    ? db.notifications.filter((n) => n.user_id === user.id)
    : [];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = () => {
    if (!user) return;
    localMarkAllNotificationsRead(user.id);
    showToast({ type: 'success', title: 'All caught up', description: 'Notifications marked as read.' });
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Notifications' },
      ]}
    >
      <div className="space-y-6 max-w-4xl">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Notifications
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Real in-app alerts for verification updates, subscriptions, staff acceptances, and announcements ({unreadCount} unread).
            </p>
          </div>
          {unreadCount > 0 && (
            <Button variant="outline" size="sm" leftIcon={<CheckCheck className="w-4 h-4" />} onClick={markAllRead}>
              Mark All as Read
            </Button>
          )}
        </div>

        {notifications.length === 0 ? (
          <EmptyState
            icon={<Bell className="w-6 h-6" />}
            title="No notifications yet"
            description="When a Super Admin reviews your business, updates your subscription, or staff accept invitations, alerts appear here."
          />
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => {
              const relatedLink = n.title.toLowerCase().includes('subscription')
                ? '/business/subscription'
                : n.title.toLowerCase().includes('staff')
                  ? '/business/staff'
                  : n.title.toLowerCase().includes('business') || n.title.toLowerCase().includes('correction')
                    ? '/business/profile'
                    : null;

              return (
                <Card
                  key={n.id}
                  className={`p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                    !n.read ? 'border-[#087F5B]/40 bg-[#D1FAE5]/15 dark:bg-[#132920]' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {!n.read && <span className="w-2 h-2 rounded-full bg-[#087F5B]" aria-label="Unread" />}
                      <p className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">{n.title}</p>
                    </div>
                    <p className="text-sm text-[#475569] dark:text-[#CBD5E1]">{n.message}</p>
                    <p className="text-xs text-[#64748B] tabular-nums">{formatManilaDateTime(n.created_at)}</p>
                  </div>
                  {relatedLink && (
                    <Link to={relatedLink} className="shrink-0">
                      <Button variant="outline" size="sm">Open</Button>
                    </Link>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </BusinessDashboardLayout>
  );
}
