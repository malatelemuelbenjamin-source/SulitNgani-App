import { useState } from 'react';
import {
  Award,
  Bell,
  CheckCheck,
  CheckCircle2,
  Circle,
  Clock,
  CreditCard,
  Gift,
  MinusCircle,
  PlusCircle,
  RotateCcw,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import {
  CustomerEmptyState,
  CustomerLoadingSkeleton,
} from '@/src/components/customer/CustomerFeedback';
import { Button } from '@/src/components/ui/Button';
import { ErrorState, PageHeader } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useCustomerData } from '@/src/hooks/useCustomerData';
import {
  markAllCustomerNotificationsRead,
  markCustomerNotificationRead,
} from '@/src/services/customer/customerNotificationService';
import type { CustomerNotificationType } from '@/src/types/customer';

function getNotificationIcon(type: CustomerNotificationType) {
  switch (type) {
    case 'card_added':
      return CreditCard;
    case 'stamp_added':
      return PlusCircle;
    case 'stamp_reversed':
      return MinusCircle;
    case 'card_completed':
      return Award;
    case 'reward_unlocked':
      return Gift;
    case 'reward_redeemed':
      return CheckCircle2;
    case 'reward_reversed':
      return RotateCcw;
    case 'reward_expired':
    case 'campaign_expired':
    case 'campaign_paused':
    case 'campaign_archived':
    case 'campaign_updated':
      return Clock;
    case 'profile_updated':
      return UserCheck;
    case 'account_deletion_requested':
      return ShieldAlert;
    default:
      return Bell;
  }
}

export function CustomerNotificationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { notifications, unreadCount, loading, error, reload } = useCustomerData(user?.id);

  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const handleMarkRead = async (notificationId: string) => {
    if (!user?.id) return;
    setMarkingId(notificationId);
    try {
      await markCustomerNotificationRead(user.id, notificationId);
      await reload();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not update notification',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAll = async () => {
    if (!user?.id || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await markAllCustomerNotificationsRead(user.id);
      await reload();
      showToast({
        type: 'success',
        title: 'All caught up',
        description: 'All notifications have been marked as read.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not mark notifications as read',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <CustomerLayout breadcrumbs={[{ label: 'Notifications' }]}>
      <div className="space-y-6">
        <PageHeader
          title="Notifications"
          description={
            unreadCount > 0
              ? `You have ${unreadCount} unread update${unreadCount === 1 ? '' : 's'}.`
              : 'Account and wallet updates appear here.'
          }
          action={
            unreadCount > 0 ? (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<CheckCheck className="w-4 h-4" />}
                loading={markingAll}
                onClick={() => void handleMarkAll()}
              >
                Mark all read
              </Button>
            ) : undefined
          }
        />

        {loading ? (
          <CustomerLoadingSkeleton count={2} />
        ) : error ? (
          <ErrorState
            title="Could not load notifications"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void reload()}>
                Retry
              </Button>
            }
          />
        ) : notifications.length === 0 ? (
          <CustomerEmptyState
            icon={<Bell className="w-6 h-6" aria-hidden="true" />}
            title="No notifications yet"
            description="When you enroll in a loyalty card, update your profile, or receive campaign status notices, they will appear here."
          />
        ) : (
          <div className="rounded-[20px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] divide-y divide-[#E2E8E4] dark:divide-[#233830]">
            {notifications.map((n) => {
              const Icon = getNotificationIcon(n.notification_type);
              const isUnread = n.read_at === null;
              const formattedDate = new Date(n.created_at).toLocaleString('en-PH', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              });

              return (
                <article
                  key={n.id}
                  className={
                    isUnread
                      ? 'p-5 bg-[#F4FBF7] dark:bg-[#13261F] flex flex-col sm:flex-row sm:items-start justify-between gap-4'
                      : 'p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4'
                  }
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={
                        isUnread
                          ? 'w-10 h-10 rounded-[12px] bg-[#D1FAE5] dark:bg-[#1D4334] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center shrink-0'
                          : 'w-10 h-10 rounded-[12px] bg-[#F1F5F3] dark:bg-[#1A2D26] text-[#64748B] dark:text-[#94ABA0] flex items-center justify-center shrink-0'
                      }
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        {isUnread && (
                          <Circle
                            className="w-2 h-2 fill-[#087F5B] text-[#087F5B] dark:fill-[#34D399] dark:text-[#34D399] shrink-0"
                            aria-label="Unread"
                          />
                        )}
                        <h3 className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                          {n.title}
                        </h3>
                      </div>
                      <p className="text-xs sm:text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed">
                        {n.message}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#8BA399]">
                        {formattedDate}
                      </p>
                    </div>
                  </div>

                  {isUnread && (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={markingId === n.id}
                      onClick={() => void handleMarkRead(n.id)}
                      className="self-start shrink-0"
                    >
                      Mark read
                    </Button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
