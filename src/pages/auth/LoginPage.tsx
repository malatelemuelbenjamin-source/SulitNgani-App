import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck } from 'lucide-react';
import { AuthLayout } from '@/src/components/layout/AuthLayout';
import { Input, PasswordInput } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { ErrorState } from '@/src/components/ui/Feedback';
import { SupabaseSetupNotice } from '@/src/components/ui/SupabaseSetupNotice';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useToast } from '@/src/contexts/ToastContext';
import { loginSchema, type LoginFormValues } from '@/src/lib/validation/schemas';
import {
  getAppOrigin,
  isGoogleOAuthEnabled,
  isSupabaseConfigured,
  mapAuthError,
  supabase,
} from '@/src/lib/supabase/client';
import {
  fetchUserRoles,
  getDashboardPathForRoles,
} from '@/src/services/accountService';
import { hasSuperAdminAccount, localLogin } from '@/src/services/localDb';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const [oauthLoading, setOauthLoading] = useState(false);

  const showAdminSetup = !isSupabaseConfigured && !hasSuperAdminAccount();

  useDocumentMeta({
    title: 'Login | SulitNgani',
    description: 'Sign in to your SulitNgani customer, business, or admin account.',
    noIndex: true,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: true },
  });

  const fromPath = (location.state as { from?: string } | null)?.from;

  const onSubmit = async (values: LoginFormValues) => {
    setFormError(null);

    if (!isSupabaseConfigured) {
      try {
        const result = await localLogin(values.email, values.password);
        showToast({
          type: 'success',
          title: 'Welcome back',
          description: 'Signed in using local browser storage.',
        });
        if (fromPath && fromPath !== '/login') {
          navigate(fromPath, { replace: true });
          return;
        }
        navigate(getDashboardPathForRoles(result.roles), { replace: true });
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Sign-in failed.');
      }
      return;
    }

    if (!supabase) return;

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: values.email.trim(),
        password: values.password,
      });

      if (error) {
        setFormError(mapAuthError(error));
        return;
      }
      if (!data.user) {
        setFormError('We could not sign you in. Please try again.');
        return;
      }

      const roles = await fetchUserRoles(data.user.id);
      showToast({
        type: 'success',
        title: 'Welcome back',
        description: 'You are now signed in to SulitNgani.',
      });

      if (roles.length === 0) {
        navigate('/auth/callback', { replace: true });
        return;
      }
      if (fromPath && fromPath !== '/login') {
        navigate(fromPath, { replace: true });
        return;
      }
      navigate(getDashboardPathForRoles(roles), { replace: true });
    } catch (err) {
      setFormError(mapAuthError(err));
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    if (!supabase || !isGoogleOAuthEnabled) return;

    setOauthLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${getAppOrigin()}/auth/callback`,
        },
      });
      if (error) {
        setFormError(mapAuthError(error));
        setOauthLoading(false);
      }
    } catch (err) {
      setFormError(mapAuthError(err));
      setOauthLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in with your SulitNgani account to continue."
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
          >
            Create account
          </Link>
        </>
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

          <PasswordInput
            label="Password"
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            error={errors.password?.message}
            {...register('password')}
          />

          <div className="flex items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-[#475569] dark:text-[#A9BCB3] cursor-pointer select-none">
              <input
                type="checkbox"
                className="w-4 h-4 rounded border-[#CBD7D0] text-[#087F5B] focus:ring-[#087F5B]/30 accent-[#087F5B]"
                {...register('rememberMe')}
              />
              <span>Remember session</span>
            </label>
            <Link
              to="/forgot-password"
              className="text-sm font-medium text-[#087F5B] dark:text-[#34D399] hover:underline whitespace-nowrap"
            >
              Forgot password?
            </Link>
          </div>

          <Button type="submit" variant="primary" size="lg" fullWidth loading={isSubmitting}>
            Login
          </Button>
        </form>

        {showAdminSetup && (
          <div className="pt-3 border-t border-[#E2E8E4] dark:border-[#233830]">
            <Link
              to="/admin/setup"
              className="flex items-center justify-center gap-2 text-xs font-semibold text-[#475569] dark:text-[#A9BCB3] hover:text-[#087F5B] dark:hover:text-[#34D399] py-1.5"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>First-run setup: Initialize Super Admin</span>
            </Link>
          </div>
        )}

        {isGoogleOAuthEnabled && (
          <>
            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#E2E8E4] dark:border-[#233830]" />
              <span className="px-3 text-xs text-[#64748B] dark:text-[#94ABA0]">or</span>
              <div className="flex-grow border-t border-[#E2E8E4] dark:border-[#233830]" />
            </div>
            <Button
              type="button"
              variant="outline"
              size="lg"
              fullWidth
              loading={oauthLoading}
              onClick={() => void handleGoogleSignIn()}
            >
              Continue with Google
            </Button>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
