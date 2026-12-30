import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AuthLayout } from '@/src/components/layout/AuthLayout';
import { PasswordInput } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { ErrorState } from '@/src/components/ui/Feedback';
import { SupabaseSetupNotice } from '@/src/components/ui/SupabaseSetupNotice';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  resetPasswordSchema,
  type ResetPasswordValues,
} from '@/src/lib/validation/schemas';
import { isSupabaseConfigured, mapAuthError, supabase } from '@/src/lib/supabase/client';
import { localUpdatePassword } from '@/src/services/localDb';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [formError, setFormError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Reset Password | SulitNgani',
    description: 'Set a new password for your SulitNgani account.',
    noIndex: true,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ResetPasswordValues) => {
    setFormError(null);

    if (!isSupabaseConfigured) {
      if (!user) {
        setFormError('Sign in first to update your password in local mode.');
        return;
      }
      try {
        await localUpdatePassword(user.id, values.password);
        showToast({ type: 'success', title: 'Password updated', description: 'Saved in local storage.' });
        navigate('/settings', { replace: true });
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Unable to update password.');
      }
      return;
    }

    if (!supabase) return;

    try {
      const { error } = await supabase.auth.updateUser({ password: values.password });
      if (error) {
        setFormError(mapAuthError(error));
        return;
      }
      showToast({
        type: 'success',
        title: 'Password updated',
        description: 'Your new password has been saved. Please sign in to continue.',
      });
      navigate('/login', { replace: true });
    } catch (err) {
      setFormError(mapAuthError(err));
    }
  };

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password for your SulitNgani account."
      footer={
        <Link to="/login" className="font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline">
          Back to Login
        </Link>
      }
    >
      <div className="space-y-5">
        {!isSupabaseConfigured && <SupabaseSetupNotice compact />}
        {!user && (
          <ErrorState
            title="Session required"
            description="Sign in or open a valid password reset link from your email to update your password."
          />
        )}
        {formError && <ErrorState description={formError} />}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <PasswordInput
            label="New password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            helperText="Use 8+ characters with uppercase, lowercase, and a number."
            required
            error={errors.password?.message}
            {...register('password')}
          />

          <PasswordInput
            label="Confirm new password"
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            required
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <Button type="submit" variant="primary" size="lg" fullWidth loading={isSubmitting} disabled={!user}>
            Update Password
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
