import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Sun, Moon, Monitor, KeyRound, LogOut } from 'lucide-react';
import {
  AdminLayout,
  BusinessLayout,
  CustomerLayout,
} from '@/src/components/layout/DashboardLayouts';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Input, Select } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { ErrorState, PageHeader } from '@/src/components/ui/Feedback';
import { ConfirmDialog } from '@/src/components/ui/Modal';
import { useAuth } from '@/src/contexts/AuthContext';
import { useTheme } from '@/src/contexts/ThemeContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { TRANSLATIONS } from '@/src/config/i18n';
import {
  profileUpdateSchema,
  type ProfileUpdateValues,
} from '@/src/lib/validation/schemas';
import {
  updateProfileFullName,
  upsertUserPreferences,
} from '@/src/services/accountService';
import { getAppOrigin, mapAuthError, supabase } from '@/src/lib/supabase/client';
import type { LanguagePreference, ThemePreference } from '@/src/types/database';

export function SettingsPage() {
  const navigate = useNavigate();
  const { user, profile, roles, refreshAccount, signOut } = useAuth();
  const { theme, setTheme, language, setLanguage } = useTheme();
  const { showToast } = useToast();

  const [prefSaving, setPrefSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useDocumentMeta({
    title: 'Settings | SulitNgani',
    description: 'Manage your SulitNgani profile, theme, language foundation, and account security.',
    noIndex: true,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileUpdateValues>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: { fullName: profile?.full_name || '' },
  });

  useEffect(() => {
    if (profile?.full_name) {
      reset({ fullName: profile.full_name });
    }
  }, [profile, reset]);

  const onSaveProfile = async (values: ProfileUpdateValues) => {
    if (!user) return;
    setProfileError(null);
    try {
      await updateProfileFullName(user.id, values.fullName);
      await refreshAccount();
      showToast({
        type: 'success',
        title: 'Profile updated',
        description: 'Your display name has been saved.',
      });
    } catch (err) {
      setProfileError(mapAuthError(err));
    }
  };

  const handleThemeChange = async (nextTheme: ThemePreference) => {
    setTheme(nextTheme);
    if (!user || !supabase) return;
    setPrefSaving(true);
    try {
      await upsertUserPreferences(user.id, { theme: nextTheme });
      showToast({
        type: 'success',
        title: 'Theme preference saved',
        description: `Appearance set to ${nextTheme} mode.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not save theme',
        description: mapAuthError(err),
      });
    } finally {
      setPrefSaving(false);
    }
  };

  const handleLanguageChange = async (nextLanguage: LanguagePreference) => {
    setLanguage(nextLanguage);
    if (!user || !supabase) return;
    setPrefSaving(true);
    try {
      await upsertUserPreferences(user.id, { language: nextLanguage });
      showToast({
        type: 'info',
        title: 'Language preference saved',
        description: TRANSLATIONS[nextLanguage].availabilityNote,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not save language preference',
        description: mapAuthError(err),
      });
    } finally {
      setPrefSaving(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!user?.email || !supabase) return;
    setResetLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${getAppOrigin()}/reset-password`,
      });
      if (error) {
        showToast({ type: 'error', title: 'Reset link failed', description: mapAuthError(error) });
        return;
      }
      showToast({
        type: 'success',
        title: 'Password reset link sent',
        description: `Check ${user.email} for instructions to change your password.`,
      });
    } finally {
      setResetLoading(false);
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

  const LayoutComponent = roles.includes('super_admin')
    ? AdminLayout
    : roles.includes('business_owner')
      ? BusinessLayout
      : CustomerLayout;

  const dashboardHref = roles.includes('super_admin')
    ? '/admin/dashboard'
    : roles.includes('business_owner')
      ? '/business/dashboard'
      : '/customer/dashboard';

  return (
    <LayoutComponent
      breadcrumbs={[{ label: 'Dashboard', to: dashboardHref }, { label: 'Settings' }]}
    >
      <div className="space-y-8 max-w-3xl">
        <PageHeader
          title="Settings"
          description="Manage your personal information, appearance, language foundation, and account security."
        />

        {/* Profile Information */}
        <section id="profile">
          <Card className="space-y-5">
            <CardHeader>
              <CardTitle>Profile Information</CardTitle>
              <CardDescription>Your name and email associated with this account.</CardDescription>
            </CardHeader>

            {profileError && <ErrorState description={profileError} />}

            <form onSubmit={handleSubmit(onSaveProfile)} className="space-y-4" noValidate>
              <Input
                label="Full name"
                required
                error={errors.fullName?.message}
                {...register('fullName')}
              />
              <Input label="Email address" value={user?.email || ''} disabled />
              <div className="flex justify-end">
                <Button type="submit" variant="primary" size="sm" loading={isSubmitting} disabled={!isDirty}>
                  Save Profile
                </Button>
              </div>
            </form>
          </Card>
        </section>

        {/* Theme Preference */}
        <Card className="space-y-5">
          <CardHeader>
            <CardTitle>Theme Preference</CardTitle>
            <CardDescription>Choose how SulitNgani looks on this device and across sessions.</CardDescription>
          </CardHeader>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                { value: 'light', label: 'Light mode', icon: Sun },
                { value: 'dark', label: 'Dark mode', icon: Moon },
                { value: 'system', label: 'System default', icon: Monitor },
              ] as const
            ).map(({ value, label, icon: Icon }) => {
              const active = theme === value;
              return (
                <button
                  key={value}
                  type="button"
                  disabled={prefSaving}
                  onClick={() => void handleThemeChange(value)}
                  className={`flex items-center gap-3 p-4 rounded-[14px] border text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#087F5B] bg-[#D1FAE5]/45 text-[#064E3B] dark:bg-[#1A3B2E] dark:text-[#A7F3D0] dark:border-[#34D399]'
                      : 'border-[#E2E8E4] dark:border-[#233830] text-[#475569] dark:text-[#A9BCB3] hover:bg-[#F5F8F6] dark:hover:bg-[#1A2D26]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Language Preference Foundation */}
        <Card className="space-y-4">
          <CardHeader>
            <CardTitle>Language Preference</CardTitle>
            <CardDescription>
              Default language is English. Filipino translation support is prepared as a foundation for future phases.
            </CardDescription>
          </CardHeader>
          <Select
            label="Preferred language"
            value={language}
            disabled={prefSaving}
            onChange={(e) => void handleLanguageChange(e.target.value as LanguagePreference)}
            options={[
              { value: 'en', label: 'English (Default)' },
              { value: 'fil', label: 'Filipino (Foundation — partial strings)' },
            ]}
            helperText={TRANSLATIONS[language].availabilityNote}
          />
        </Card>

        {/* Account Security & Logout */}
        <Card className="space-y-5">
          <CardHeader>
            <CardTitle>Security &amp; Session</CardTitle>
            <CardDescription>Reset your password or sign out of your current session.</CardDescription>
          </CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={resetLoading}
              onClick={() => void handleSendPasswordReset()}
              leftIcon={<KeyRound className="w-4 h-4" />}
            >
              Send Password Reset Email
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setLogoutOpen(true)}
              leftIcon={<LogOut className="w-4 h-4" />}
            >
              Log Out
            </Button>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={() => void handleLogout()}
        title="Log out of SulitNgani?"
        description="You will need to sign in again to access your account."
        confirmLabel="Log Out"
        destructive
        loading={loggingOut}
      />
    </LayoutComponent>
  );
}
