import { useState } from 'react';
import { Bell, Send } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Input, Select, Textarea } from '@/src/components/ui/FormControls';
import { EmptyState } from '@/src/components/ui/Feedback';
import { formatActionLabel } from '@/src/components/admin/AdminBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { adminPublishBroadcast } from '@/src/services/adminStore';
import { formatShortDate } from '@/src/lib/utilities/helpers';
import type {
  NotificationCategory,
  NotificationRecipientGroup,
} from '@/src/types/database';

export function AdminNotificationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();
  const adminStore = useAdminStore();

  const [category, setCategory] = useState<NotificationCategory>('platform_announcement');
  const [recipientGroup, setRecipientGroup] = useState<NotificationRecipientGroup>('all_users');
  const [targetBusinessId, setTargetBusinessId] = useState(() => db.businesses[0]?.id || '');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [previewMode, setPreviewMode] = useState(false);

  useDocumentMeta({
    title: 'Notifications | SulitNgani Super Admin',
    description: 'Send in-app platform announcements and view broadcast history.',
    noIndex: true,
  });

  const estimatedRecipients = (() => {
    if (recipientGroup === 'all_users') return db.profiles.length;
    if (recipientGroup === 'business_owners') {
      return db.user_roles.filter((r) => r.role === 'business_owner').length;
    }
    if (recipientGroup === 'customers') {
      return db.user_roles.filter((r) => r.role === 'customer').length;
    }
    return targetBusinessId ? 1 : 0;
  })();

  const handleSend = () => {
    if (!user) return;
    if (title.trim().length < 3 || message.trim().length < 5) {
      showToast({
        type: 'error',
        title: 'Incomplete message',
        description: 'Enter both a title and message before publishing.',
      });
      return;
    }
    try {
      const broadcast = adminPublishBroadcast({
        adminId: user.id,
        category,
        recipientGroup,
        targetBusinessId: recipientGroup === 'selected_business' ? targetBusinessId : null,
        title,
        message,
      });
      showToast({
        type: 'success',
        title: 'Announcement published',
        description: `Delivered in-app to ${broadcast.recipient_count} recipient(s).`,
      });
      setTitle('');
      setMessage('');
      setPreviewMode(false);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not send',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Notifications' },
      ]}
    >
      <div className="space-y-6">
        <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            Platform Notifications
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
            Publish real in-app notifications to users. Email and SMS delivery are future integrations and are not active yet.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <Card className="lg:col-span-3 space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Compose Broadcast</CardTitle>
              <CardDescription>
                Estimated in-app recipients: <strong className="tabular-nums text-[#14251F] dark:text-[#EDF4F0]">{estimatedRecipients}</strong>
              </CardDescription>
            </CardHeader>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value as NotificationCategory)}
                options={[
                  { value: 'platform_announcement', label: 'Platform Announcement' },
                  { value: 'business_approval', label: 'Business Approval Update' },
                  { value: 'business_rejection', label: 'Business Rejection Notice' },
                  { value: 'correction_request', label: 'Correction Request' },
                  { value: 'subscription_update', label: 'Subscription Update' },
                  { value: 'account_status_update', label: 'Account Status Update' },
                ]}
              />
              <Select
                label="Recipients"
                value={recipientGroup}
                onChange={(e) => setRecipientGroup(e.target.value as NotificationRecipientGroup)}
                options={[
                  { value: 'all_users', label: 'All Users' },
                  { value: 'business_owners', label: 'Business Owners' },
                  { value: 'customers', label: 'Customers' },
                  { value: 'selected_business', label: 'Selected Business Owner' },
                ]}
              />
            </div>

            {recipientGroup === 'selected_business' && (
              <Select
                label="Target Business"
                value={targetBusinessId}
                onChange={(e) => setTargetBusinessId(e.target.value)}
                options={
                  db.businesses.length > 0
                    ? db.businesses.map((b) => ({ value: b.id, label: b.business_name }))
                    : [{ value: '', label: 'No businesses registered' }]
                }
              />
            )}

            <Input
              label="Notification Title"
              required
              placeholder="e.g., Scheduled maintenance notice"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Textarea
              label="Message"
              required
              placeholder="Write the announcement details shown inside users' notification inbox..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />

            {previewMode && (
              <div className="p-4 rounded-[12px] border border-[#087F5B]/35 bg-[#D1FAE5]/25 dark:bg-[#132920] space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#087F5B] dark:text-[#34D399]">
                  In-App Preview · {formatActionLabel(category)}
                </p>
                <p className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  {title || 'Untitled notification'}
                </p>
                <p className="text-sm text-[#475569] dark:text-[#CBD5E1]">
                  {message || 'Your message preview will appear here.'}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setPreviewMode((p) => !p)}>
                {previewMode ? 'Hide Preview' : 'Preview'}
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Send className="w-4 h-4" />}
                onClick={handleSend}
              >
                Publish In-App Broadcast
              </Button>
            </div>
          </Card>

          <Card className="lg:col-span-2 p-0 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-[#E2E8E4] dark:border-[#233830]">
              <CardTitle>Broadcast History</CardTitle>
              <CardDescription>Sent in-app announcements</CardDescription>
            </div>
            {adminStore.broadcasts.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Bell className="w-5 h-5" />}
                  title="No broadcasts yet"
                  description="Published announcements will be listed here with recipient counts."
                  className="border-0 bg-transparent py-8"
                />
              </div>
            ) : (
              <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A] max-h-[480px] overflow-y-auto">
                {adminStore.broadcasts.map((b) => (
                  <div key={b.id} className="p-4 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">{b.title}</p>
                      <span className="text-[11px] text-[#64748B] dark:text-[#8BA399] tabular-nums shrink-0">
                        {formatShortDate(b.created_at)}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-[#CBD5E1] line-clamp-2">{b.message}</p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#8BA399]">
                      {formatActionLabel(b.recipient_group)} · {b.recipient_count} recipient(s) · By {b.sender_name}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}
