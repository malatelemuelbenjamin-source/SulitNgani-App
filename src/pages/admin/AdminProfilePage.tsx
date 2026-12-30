import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, Moon, Save, Sun } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Avatar } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { Input, PasswordInput } from '@/src/components/ui/FormControls';
import { ConfirmDialog } from '@/src/components/ui/Modal';
import { useAuth } from '@/src/contexts/AuthContext';
import { useTheme } from '@/src/contexts/ThemeContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { localUpdatePassword, localUpdateProfile } from '@/src/services/localDb';

export function AdminProfilePage() {
  const navigate = useNavigate();
  const { user, profile, isLocalMode, signOut, refreshAccount } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [logoutOpen, setLogoutOpen] = useState(false);

  useDocumentMeta({
    title: 'Admin Profile | SulitNgani Super Admin',
    description: 'Manage your Super Admin display name, theme preference, and password.',
    noIndex: true,
  });

  const handleSaveName = async () => {
    if (!user || fullName.trim().length < 2) {
      showToast({ type: 'error', title: 'Invalid name', description: 'Enter at least 2 characters.' });
      return;
    }
    try {
      if (isLocalMode) {
        localUpdateProfile(user.id, fullName);
        await refreshAccount();
        showToast({ type: 'success', title: 'Profile updated', description: 'Display name saved.' });
      } else {
        showToast({
          type: 'info',
          title: 'Use Account Settings',
          description: 'Manage Supabase profile updates from /settings.',
        });
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Update failed', description: err instanceof Error ? err.message : 'Error.' });
    }
  };

  const handleUpdatePassword = async () => {
    if (!user) return;
    if (newPassword.length < 8) {
      showToast({ type: 'error', title: 'Weak password', description: 'Use at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast({ type: 'error', title: 'Mismatch', description: 'Passwords do not match.' });
      return;
    }
    try {
      if (isLocalMode) {
        await localUpdatePassword(user.id, newPassword);
        setNewPassword('');
        setConfirmPassword('');
        showToast({ type: 'success', title: 'Password updated', description: 'Your new password is active.' });
      } else {
        navigate('/reset-password');
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Update failed', description: err instanceof Error ? err.message : 'Error.' });
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Admin Profile' },
      ]}
    >
      <div className="space-y-6 max-w-3xl">
        <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            Admin Profile
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
            Manage your Super Admin identity, appearance preference, and security settings.
          </p>
        </div>

        <Card className="space-y-5">
          <div className="flex items-center gap-4">
            <Avatar name={profile?.full_name || user?.email || 'SA'} src={profile?.avatar_url} size="xl" />
            <div>
              <p className="text-lg font-bold text-[#14251F] dark:text-[#EDF4F0]">
                {profile?.full_name || 'Super Admin'}
              </p>
              <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">{user?.email || '—'}</p>
              <p className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] mt-0.5">
                Role: Super Administrator
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-end pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A]">
            <Input
              label="Display Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <Button variant="primary" size="sm" leftIcon={<Save className="w-4 h-4" />} onClick={() => void handleSaveName()}>
              Save Name
            </Button>
          </div>
        </Card>

        <Card className="space-y-4">
          <CardHeader className="mb-0">
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Choose your preferred dashboard color theme</CardDescription>
          </CardHeader>
          <div className="flex flex-wrap gap-2">
            {(['light', 'dark', 'system'] as const).map((t) => (
              <Button
                key={t}
                variant={theme === t ? 'primary' : 'outline'}
                size="sm"
                leftIcon={t === 'dark' ? <Moon className="w-3.5 h-3.5" /> : t === 'light' ? <Sun className="w-3.5 h-3.5" /> : undefined}
                onClick={() => setTheme(t)}
              >
                <span className="capitalize">{t}</span>
              </Button>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <CardHeader className="mb-0">
            <CardTitle>Password &amp; Security</CardTitle>
            <CardDescription>
              {isLocalMode
                ? 'Update your hashed local password directly.'
                : 'Use the password reset flow to securely change your Supabase password.'}
            </CardDescription>
          </CardHeader>
          {isLocalMode ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <PasswordInput
                  label="New Password"
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <PasswordInput
                  label="Confirm Password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <Button variant="outline" size="sm" leftIcon={<KeyRound className="w-4 h-4" />} onClick={() => void handleUpdatePassword()}>
                Update Password
              </Button>
            </div>
          ) : (
            <Link to="/forgot-password">
              <Button variant="outline" size="sm" leftIcon={<KeyRound className="w-4 h-4" />}>
                Send Password Reset Link
              </Button>
            </Link>
          )}
        </Card>

        <Card className="flex items-center justify-between gap-4">
          <div>
            <CardTitle>Sign Out</CardTitle>
            <CardDescription>End your current Super Admin session on this device.</CardDescription>
          </div>
          <Button variant="destructive" size="sm" leftIcon={<LogOut className="w-4 h-4" />} onClick={() => setLogoutOpen(true)}>
            Logout
          </Button>
        </Card>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={() => void handleLogout()}
        title="Log out of Super Admin?"
        description="You will need to sign in again to access platform administration."
        confirmLabel="Log Out"
        destructive
      />
    </AdminShell>
  );
}
