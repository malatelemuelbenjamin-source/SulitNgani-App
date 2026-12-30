import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import { Button } from '@/src/components/ui/Button';
import { Avatar, ErrorState, LoadingSpinner, PageHeader } from '@/src/components/ui/Feedback';
import { Input, PasswordInput, Select, Textarea } from '@/src/components/ui/FormControls';
import { ConfirmDialog } from '@/src/components/ui/Modal';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useCustomerData } from '@/src/hooks/useCustomerData';
import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { localUpdatePassword } from '@/src/services/localDb';
import {
  fetchAvailableMunicipalities,
  getAvailableMunicipalitiesSync,
  getCustomerDeletionRequestSync,
  submitCustomerDeletionRequest,
  updateCustomerProfile,
  uploadCustomerAvatar,
  type MunicipalityOption,
} from '@/src/services/customer/customerProfileService';

export function CustomerProfilePage() {
  const navigate = useNavigate();
  const { user, profile: baseProfile, isLocalMode, signOut, refreshAccount } = useAuth();
  const { showToast } = useToast();
  const { profile, loading, error, reload } = useCustomerData(user?.id);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [municipalities, setMunicipalities] = useState<MunicipalityOption[]>(() =>
    getAvailableMunicipalitiesSync()
  );

  const [fullName, setFullName] = useState('');
  const [municipalityName, setMunicipalityName] = useState('Boac');
  const [barangay, setBarangay] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const [deletionReason, setDeletionReason] = useState('');
  const [submittingDeletion, setSubmittingDeletion] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const existingDeletionRequest =
    user?.id && isLocalMode ? getCustomerDeletionRequestSync(user.id) : null;

  useEffect(() => {
    void fetchAvailableMunicipalities()
      .then((list) => {
        if (list.length > 0) setMunicipalities(list);
      })
      .catch(() => {
        // Fallback already populated only in local mode
      });
  }, []);

  useEffect(() => {
    setFullName(profile?.full_name || baseProfile?.full_name || '');
    setMunicipalityName(profile?.municipality_name || 'Boac');
    setBarangay(profile?.barangay || '');
    setPhone(profile?.phone || '');
    setAvatarUrl(profile?.avatar_url || baseProfile?.avatar_url || null);
  }, [profile, baseProfile]);

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user?.id) return;
    setUploading(true);
    try {
      const url = await uploadCustomerAvatar(user.id, file);
      setAvatarUrl(url);
      showToast({
        type: 'success',
        title: 'Photo ready',
        description: 'Click Save Profile to apply your updated photo.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Upload failed',
        description: err instanceof Error ? err.message : 'Unable to upload photo.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSaving(true);
    try {
      const selected = municipalities.find((m) => m.name === municipalityName);
      await updateCustomerProfile({
        userId: user.id,
        fullName,
        municipalityId: selected?.id ?? null,
        municipalityName,
        provinceName: selected?.province || 'Marinduque',
        barangay: barangay.trim() || null,
        phone: phone.trim() || null,
        avatarUrl,
      });
      await Promise.all([reload(), refreshAccount()]);
      showToast({
        type: 'success',
        title: 'Profile saved',
        description: 'Your personal information has been updated.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not save profile',
        description: err instanceof Error ? err.message : 'Please check your inputs.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    if (newPassword.length < 8) {
      showToast({
        type: 'error',
        title: 'Password too short',
        description: 'Please enter at least 8 characters.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast({
        type: 'error',
        title: 'Passwords do not match',
        description: 'Please confirm your new password.',
      });
      return;
    }
    setUpdatingPassword(true);
    try {
      if (isLocalMode) {
        await localUpdatePassword(user.id, newPassword);
      } else {
        if (!supabase) throw new Error('Supabase client is not configured.');
        const { error: pwError } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (pwError) throw new Error(mapAuthError(pwError));
      }
      setNewPassword('');
      setConfirmPassword('');
      showToast({
        type: 'success',
        title: 'Password updated',
        description: 'Your sign-in password has been changed.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not change password',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleDeletionRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSubmittingDeletion(true);
    try {
      await submitCustomerDeletionRequest({
        userId: user.id,
        reason: deletionReason,
      });
      setDeletionReason('');
      await reload();
      showToast({
        type: 'success',
        title: 'Deletion request logged',
        description:
          'Your request is recorded for review. No account data has been deleted automatically.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Request failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setSubmittingDeletion(false);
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

  const createdLabel = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-PH', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '—';

  return (
    <CustomerLayout breadcrumbs={[{ label: 'My Profile' }]}>
      <div className="space-y-8 max-w-3xl">
        <PageHeader
          title="My Profile"
          description="Manage your personal information, location, password, and account controls."
        />

        {loading ? (
          <LoadingSpinner label="Loading your profile..." />
        ) : error ? (
          <ErrorState
            title="Could not load profile"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void reload()}>
                Retry
              </Button>
            }
          />
        ) : (
          <>
            <form
              onSubmit={(e) => void handleSaveProfile(e)}
              className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                <Avatar name={fullName || user?.email} src={avatarUrl} size="xl" />
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => void handleAvatarFile(e)}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Upload className="w-4 h-4" />}
                      loading={uploading}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Upload Photo
                    </Button>
                    {avatarUrl && (
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<Trash2 className="w-4 h-4" />}
                        onClick={() => setAvatarUrl(null)}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                    {isLocalMode
                      ? 'PNG, JPG, or WebP up to 350 KB in local dev storage.'
                      : 'PNG, JPG, or WebP up to 2 MB stored securely.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  placeholder="Your full name"
                />

                <Input
                  label="Email Address"
                  value={user?.email || ''}
                  disabled
                  helperText="Email changes require verification."
                />

                <Select
                  label="Municipality"
                  value={municipalityName}
                  onChange={(e) => setMunicipalityName(e.target.value)}
                  required
                  options={municipalities.map((m) => ({
                    value: m.name,
                    label: `${m.name}, ${m.province}`,
                  }))}
                />

                <Input
                  label="Barangay (Optional)"
                  value={barangay}
                  onChange={(e) => setBarangay(e.target.value)}
                  placeholder="e.g., Malusak"
                />

                <Input
                  label="Mobile Number (Optional)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+63 9XX XXX XXXX"
                />

                <Input label="Member Since" value={createdLabel} disabled />
              </div>

              <div className="flex justify-end pt-2 border-t border-[#E2E8E4] dark:border-[#233830]">
                <Button type="submit" variant="primary" loading={saving}>
                  Save Profile
                </Button>
              </div>
            </form>

            <form
              onSubmit={(e) => void handlePasswordChange(e)}
              className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-5"
            >
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  Change Password
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                  Choose a strong password of at least 8 characters.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <PasswordInput
                  label="New Password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                />
                <PasswordInput
                  label="Confirm Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="outline" loading={updatingPassword}>
                  Update Password
                </Button>
              </div>
            </form>

            <section className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-[#B45309] dark:text-[#FBBF24] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                    Account Deletion Request
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
                    Submitting a request logs your intent for administrator review. Your
                    account and loyalty records are not deleted automatically.
                  </p>
                </div>
              </div>

              {existingDeletionRequest ? (
                <div className="rounded-[14px] border border-[#FCD34D] bg-[#FFFBEB] dark:border-[#78350F] dark:bg-[#2A1F0C] p-4 text-xs text-[#92400E] dark:text-[#FCD34D] space-y-1">
                  <p className="font-semibold">Pending deletion request recorded</p>
                  <p>
                    Status: {existingDeletionRequest.status.replace('_', ' ')} · Logged{' '}
                    {new Date(existingDeletionRequest.requested_at).toLocaleDateString('en-PH')}
                  </p>
                </div>
              ) : (
                <form onSubmit={(e) => void handleDeletionRequest(e)} className="space-y-3">
                  <Textarea
                    label="Reason for Request"
                    value={deletionReason}
                    onChange={(e) => setDeletionReason(e.target.value)}
                    placeholder="Briefly explain why you are requesting account deletion..."
                    required
                  />
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      variant="outline"
                      loading={submittingDeletion}
                    >
                      Submit Deletion Request
                    </Button>
                  </div>
                </form>
              )}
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
        description="You will need to sign in again to view your wallet."
        confirmLabel="Log Out"
        destructive
        loading={loggingOut}
      />
    </CustomerLayout>
  );
}
