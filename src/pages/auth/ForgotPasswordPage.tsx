import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import { AuthLayout } from '@/src/components/layout/AuthLayout';
import { Input } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { ErrorState } from '@/src/components/ui/Feedback';
import { SupabaseSetupNotice } from '@/src/components/ui/SupabaseSetupNotice';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  forgotPasswordSchema,
  type ForgotPasswordValues,
} from '@/src/lib/validation/schemas';
import {
  getAppOrigin,
  isSupabaseConfigured,
  mapAuthError,
  supabase,
} from '@/src/lib/supabase/client';

export function ForgotPasswordPage() {
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Forgot Password | SulitNgani',
    description: 'Request a password reset link for your SulitNgani account.',
    noIndex: true,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordValues) => {
    setFormError(null);
    if (!supabase) {
      setFormError(
        'Password reset is unavailable until Supabase environment variables are configured.'
      );
      return;
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(values.email.trim(), {
        redirectTo: `${getAppOrigin()}/reset-password`,
      });
      if (error) {
        setFormError(mapAuthError(error));
        return;
      }
      setSentTo(values.email.trim());
    } catch (err) {
      setFormError(mapAuthError(err));
    }
  };

  if (sentTo) {
    return (
      <AuthLayout
        title="Check your email"
        subtitle="Password reset instructions have been requested."
      >
        <div className="space-y-4 text-center py-2">
          <div className="w-12 h-12 rounded-[14px] bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center mx-auto">
            <MailCheck className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed">
            If an account exists for <strong className="text-[#14251F] dark:text-[#EDF4F0]">{sentTo}</strong>,
            you will receive a link to choose a new password shortly.
          </p>
          <div className="pt-2">
            <Link to="/login">
              <Button variant="primary" fullWidth>
                Back to Login
              </Button>
            </Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot password?"
      subtitle="Enter the email address connected to your account and we will send a reset link."
      footer={
        <Link
          to="/login"
          className="font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
        >
          Back to Login
        </Link>
      }
    >
      <div className="space-y-5">
        {!isSupabaseConfigured && <SupabaseSetupNotice compact />}
        {formError && <ErrorState description={formError} />}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            error={errors.email?.message}
            {...register('email')}
          />
          <Button type="submit" variant="primary" size="lg" fullWidth loading={isSubmitting}>
            Send Reset Link
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
