import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '@/src/components/layout/AuthLayout';
import { Input, PasswordInput, Select } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { ErrorState } from '@/src/components/ui/Feedback';
import { SupabaseSetupNotice } from '@/src/components/ui/SupabaseSetupNotice';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useToast } from '@/src/contexts/ToastContext';
import {
  BUSINESS_CATEGORIES,
  DEFAULT_COUNTRY,
  DEFAULT_PROVINCE,
  MARINDUQUE_MUNICIPALITIES,
} from '@/src/config/constants';
import {
  businessRegistrationSchema,
  type BusinessRegistrationValues,
} from '@/src/lib/validation/schemas';
import {
  getAppOrigin,
  isSupabaseConfigured,
  mapAuthError,
  supabase,
} from '@/src/lib/supabase/client';
import { localRegisterBusiness } from '@/src/services/localDb';

const CATEGORY_OPTIONS = BUSINESS_CATEGORIES.map((value) => ({ value, label: value }));
const MUNICIPALITY_OPTIONS = MARINDUQUE_MUNICIPALITIES.map((value) => ({
  value,
  label: `${value}, Marinduque`,
}));

export function BusinessRegisterPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Business Registration | SulitNgani',
    description: 'Register your local business in Marinduque on SulitNgani.',
    noIndex: true,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<BusinessRegistrationValues>({
    resolver: zodResolver(businessRegistrationSchema),
    defaultValues: {
      ownerFullName: '',
      businessName: '',
      email: '',
      password: '',
      confirmPassword: '',
      category: '' as unknown as (typeof BUSINESS_CATEGORIES)[number],
      municipality: '' as unknown as (typeof MARINDUQUE_MUNICIPALITIES)[number],
      acceptTerms: undefined as unknown as true,
    },
  });

  const onSubmit = async (values: BusinessRegistrationValues) => {
    setFormError(null);

    if (!isSupabaseConfigured) {
      try {
        await localRegisterBusiness({
          ownerFullName: values.ownerFullName,
          businessName: values.businessName,
          category: values.category,
          municipality: values.municipality,
          email: values.email,
          password: values.password,
        });
        showToast({
          type: 'success',
          title: 'Business registered',
          description: 'Your business profile is created with pending verification status.',
        });
        navigate('/business/dashboard', { replace: true });
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Business registration failed.');
      }
      return;
    }

    if (!supabase) return;

    try {
      const { data, error } = await supabase.auth.signUp({
        email: values.email.trim(),
        password: values.password,
        options: {
          emailRedirectTo: `${getAppOrigin()}/auth/callback`,
          data: {
            full_name: values.ownerFullName.trim(),
            requested_role: 'business_owner',
            business_name: values.businessName.trim(),
            category: values.category,
            municipality: values.municipality,
            province: DEFAULT_PROVINCE,
            country: DEFAULT_COUNTRY,
          },
        },
      });

      if (error) {
        setFormError(mapAuthError(error));
        return;
      }
      if (data.user && data.user.identities && data.user.identities.length === 0) {
        setFormError('An account with this email address already exists. Please sign in instead.');
        return;
      }
      if (data.session) {
        showToast({
          type: 'success',
          title: 'Business account created',
          description: 'Your business profile is now saved with pending verification status.',
        });
        navigate('/business/dashboard', { replace: true });
        return;
      }
      setVerificationSent(values.email.trim());
    } catch (err) {
      setFormError(mapAuthError(err));
    }
  };

  if (verificationSent) {
    return (
      <AuthLayout title="Verify your business email" subtitle="Confirm your email address to continue.">
        <div className="space-y-4 text-center py-2">
          <div className="w-12 h-12 rounded-[14px] bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed">
            We sent a verification link to <strong className="text-[#14251F] dark:text-[#EDF4F0]">{verificationSent}</strong>.
          </p>
          <Link to="/login">
            <Button variant="primary" fullWidth>
              Return to Login
            </Button>
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Register your business"
      subtitle="Create your local business profile in Marinduque, Philippines."
      footer={
        <>
          Looking for a customer account?{' '}
          <Link
            to="/register/customer"
            className="font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
          >
            Sign up as customer
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {!isSupabaseConfigured && <SupabaseSetupNotice compact />}
        {formError && <ErrorState description={formError} />}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Owner full name"
            autoComplete="name"
            placeholder="Maria Santos"
            required
            error={errors.ownerFullName?.message}
            {...register('ownerFullName')}
          />
          <Input
            label="Business name"
            placeholder="Your Business Name"
            required
            error={errors.businessName?.message}
            {...register('businessName')}
          />
          <Select
            label="Business category"
            placeholder="Select a category"
            options={CATEGORY_OPTIONS}
            required
            error={errors.category?.message}
            {...register('category')}
          />
          <Select
            label="Municipality (Marinduque)"
            placeholder="Select a municipality"
            options={MUNICIPALITY_OPTIONS}
            helperText="Province: Marinduque · Country: Philippines"
            required
            error={errors.municipality?.message}
            {...register('municipality')}
          />
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="owner@yourbusiness.ph"
            required
            error={errors.email?.message}
            {...register('email')}
          />
          <PasswordInput
            label="Password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            helperText="Use 8+ characters with uppercase, lowercase, and a number."
            required
            error={errors.password?.message}
            {...register('password')}
          />
          <PasswordInput
            label="Confirm password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            required
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <div className="space-y-1.5 pt-1">
            <label className="flex items-start gap-2.5 text-sm text-[#475569] dark:text-[#A9BCB3] cursor-pointer">
              <input
                type="checkbox"
                className="mt-1 w-4 h-4 rounded border-[#CBD7D0] accent-[#087F5B] shrink-0"
                {...register('acceptTerms')}
              />
              <span className="leading-relaxed">
                I agree to the{' '}
                <Link to="/terms" className="text-[#087F5B] dark:text-[#34D399] font-medium hover:underline">
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link to="/privacy" className="text-[#087F5B] dark:text-[#34D399] font-medium hover:underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {errors.acceptTerms && (
              <p role="alert" className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                {errors.acceptTerms.message}
              </p>
            )}
          </div>

          <Button type="submit" variant="primary" size="lg" fullWidth loading={isSubmitting}>
            Register Your Business
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
