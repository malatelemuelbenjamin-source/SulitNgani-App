import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Database, ExternalLink, LogOut, Moon, Sun } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import { Button } from '@/src/components/ui/Button';
import { ErrorState, LoadingSpinner, PageHeader } from '@/src/components/ui/Feedback';
import { ConfirmDialog } from '@/src/components/ui/Modal';
import { useAuth } from '@/src/contexts/AuthContext';
import { useTheme } from '@/src/contexts/ThemeContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useCustomerData } from '@/src/hooks/useCustomerData';
import { updateCustomerPreferences } from '@/src/services/customer/customerProfileService';
import type { CustomerNotificationSettings } from '@/src/types/customer';

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0 cursor-pointer">
      <div className="space-y-0.5 min-w-0">
        <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">{label}</p>
        <p className="text-xs text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
          {description}
        </p>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 accent-[#087F5B] rounded cursor-pointer shrink-0"
      />
    </label>
  );
}

export function CustomerSettingsPage() {
  const navigate = useNavigate();
  const { user, isLocalMode, signOut } = useAuth();
  const { theme, language, setTheme, setLanguage } = useTheme();
  const { showToast } = useToast();
  const { preferences, loading, error, reload } = useCustomerData(user?.id);

  const [notifSettings, setNotifSettings] = useState<CustomerNotificationSettings>({
    card_updates: true,
    campaign_status: true,
    account_security: true,
  });
  const [saving, setSaving] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (preferences?.notification_preferences) {
      setNotifSettings(preferences.notification_preferences);
    }
  }, [preferences]);

  const handleSavePrefs = async () => {
    if (!user?.id) return;
    setSaving(true);
    try {
      await updateCustomerPreferences({
        userId: user.id,
        notificationPreferences: notifSettings,
      });
      await reload();
      showToast({
        type: 'success',
        title: 'Preferences saved',
        description: 'Your notification preferences have been updated.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not save preferences',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
      setLogoutOpen(false);
    }
  };

  return (
    <CustomerLayout breadcrumbs={[{ label: 'Settings' }]}>
      <div className="space-y-8 max-w-3xl">
        <PageHeader
          title="Settings"
          description="Control notifications, appearance, language, and privacy links."
        />

        {loading ? (
          <LoadingSpinner label="Loading settings..." />
        ) : error ? (
          <ErrorState
            title="Could not load settings"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void reload()}>
                Retry
              </Button>
            }
          />
        ) : (
          <>
            <section className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  Notification Preferences
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                  Choose which wallet and account updates you want to receive.
                </p>
              </div>

              <div className="divide-y divide-[#E2E8E4] dark:divide-[#233830]">
                <ToggleRow
                  label="Wallet card updates"
                  description="Notices when new loyalty cards are added to your wallet."
                  checked={notifSettings.card_updates}
                  onChange={(v) => setNotifSettings((prev) => ({ ...prev, card_updates: v }))}
                />
                <ToggleRow
                  label="Campaign status alerts"
                  description="Updates when an enrolled campaign is paused, expired, or archived."
                  checked={notifSettings.campaign_status}
                  onChange={(v) =>
                    setNotifSettings((prev) => ({ ...prev, campaign_status: v }))
                  }
                />
                <ToggleRow
                  label="Account security notices"
                  description="Alerts for profile changes and account deletion requests."
                  checked={notifSettings.account_security}
                  onChange={(v) =>
                    setNotifSettings((prev) => ({ ...prev, account_security: v }))
                  }
                />
              </div>

              <div className="flex justify-end pt-3 border-t border-[#E2E8E4] dark:border-[#233830]">
                <Button variant="primary" size="sm" loading={saving} onClick={() => void handleSavePrefs()}>
                  Save Preferences
                </Button>
              </div>
            </section>

            <section className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-5">
              <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                Appearance &amp; Language
              </h2>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">Theme</p>
                <div className="flex flex-wrap gap-2">
                  {(['light', 'dark', 'system'] as const).map((option) => (
                    <Button
                      key={option}
                      variant={theme === option ? 'primary' : 'outline'}
                      size="sm"
                      leftIcon={
                        option === 'dark' ? (
                          <Moon className="w-3.5 h-3.5" />
                        ) : option === 'light' ? (
                          <Sun className="w-3.5 h-3.5" />
                        ) : undefined
                      }
                      onClick={() => setTheme(option)}
                    >
                      {option[0].toUpperCase() + option.slice(1)}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">
                  Language
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { code: 'en' as const, label: 'English' },
                    { code: 'fil' as const, label: 'Filipino' },
                  ].map((opt) => (
                    <Button
                      key={opt.code}
                      variant={language === opt.code ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => setLanguage(opt.code)}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>
            </section>

            <section className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Database className="w-5 h-5 text-[#087F5B] dark:text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                    Storage Mode
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
                    {isLocalMode
                      ? 'Running in local development storage inside this browser. Connect Supabase environment variables to enable hosted authentication, RLS, and cloud persistence.'
                      : 'Connected to hosted Supabase PostgreSQL with Row Level Security enabled.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-2 border-t border-[#E2E8E4] dark:border-[#233830] text-sm">
                <Link
                  to="/privacy"
                  className="inline-flex items-center gap-1.5 font-medium text-[#087F5B] dark:text-[#34D399] hover:underline"
                >
                  Privacy Policy
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
                <Link
                  to="/terms"
                  className="inline-flex items-center gap-1.5 font-medium text-[#087F5B] dark:text-[#34D399] hover:underline"
                >
                  Terms of Service
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
                <Link
                  to="/customer/profile"
                  className="inline-flex items-center gap-1.5 font-medium text-[#475569] dark:text-[#A9BCB3] hover:text-[#087F5B] dark:hover:text-[#34D399]"
                >
                  Account Deletion Request
                </Link>
              </div>
            </section>

            <div className="flex justify-end">
              <Button
                variant="destructive"
                leftIcon={<LogOut className="w-4 h-4" />}
                onClick={() => setLogoutOpen(true)}
              >
                Log Out
              </Button>
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={() => void handleLogout()}
        title="Log out of SulitNgani?"
        description="You will need to sign in again to access your loyalty wallet."
        confirmLabel="Log Out"
        destructive
        loading={loggingOut}
      />
    </CustomerLayout>
  );
}
