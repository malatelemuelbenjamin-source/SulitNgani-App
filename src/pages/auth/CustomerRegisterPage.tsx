import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
  customerRegistrationSchema,
  type CustomerRegistrationValues,
} from '@/src/lib/validation/schemas';
import {
  getAppOrigin,
  isSupabaseConfigured,
  mapAuthError,
  supabase,
} from '@/src/lib/supabase/client';
import { localRegisterCustomer } from '@/src/services/localDb';
import {
  ensureLocalCustomerProfile,
  fetchAvailableMunicipalities,
  getAvailableMunicipalitiesSync,
  type MunicipalityOption,
} from '@/src/services/customer/customerProfileService';

export function CustomerRegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState<string | null>(null);
  const [referralCode, setReferralCode] = useState(searchParams.get('ref') || '');
  const [municipalities, setMunicipalities] = useState<MunicipalityOption[]>(() =>
    getAvailableMunicipalitiesSync()
  );

  useDocumentMeta({
    title: 'Customer Registration | SulitNgani',
    description: 'Create your free SulitNgani customer account.',
    noIndex: true,
  });

  useEffect(() => {
    void fetchAvailableMunicipalities()
      .then((rows) => {
        if (rows.length > 0) setMunicipalities(rows);
      })
      .catch(() => {
        // Keep currently loaded options safely if request fails
      });
  }, []);

  const municipalityOptions = municipalities.map((m) => ({
    value: m.name,
    label: `${m.name}, ${m.province}`,
  }));

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CustomerRegistrationValues>({
    resolver: zodResolver(customerRegistrationSchema),
    defaultValues: {
      fullName: '',
      email: '',
      municipality: '',
      barangay: '',
      phone: '',
      password: '',
      confirmPassword: '',
      acceptTerms: undefined as unknown as true,
    },
  });

  const onSubmit = async (values: CustomerRegistrationValues) => {
    setFormError(null);
    const chosenMuni = municipalities.find((m) => m.name === values.municipality);

    if (!isSupabaseConfigured) {
      try {
        const res = await localRegisterCustomer({
          fullName: values.fullName,
          email: values.email,
          password: values.password,
          referralCode: referralCode.trim() || undefined,
        });
        ensureLocalCustomerProfile({
          userId: res.userId,
          fullName: values.fullName,
          municipalityId: chosenMuni?.id ?? null,
          municipalityName: values.municipality,
          provinceName: chosenMuni?.province || 'Marinduque',
          barangay: values.barangay?.trim() || null,
          phone: values.phone?.trim() || null,
          onboardingCompleted: false,
          termsAcceptedAt: new Date().toISOString(),
        });
        showToast({
          type: 'success',
          title: 'Customer account created',
          description: 'Let us finish setting up your loyalty wallet.',
        });
        navigate('/customer/onboarding', { replace: true });
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Registration failed.');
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
            full_name: values.fullName.trim(),
            requested_role: 'customer',
            municipality: values.municipality,
            province: chosenMuni?.province || 'Marinduque',
            barangay: values.barangay?.trim() || null,
            phone: values.phone?.trim() || null,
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
          title: 'Account created',
          description: 'Welcome to SulitNgani!',
        });
        navigate('/customer/onboarding', { replace: true });
        return;
      }
      setVerificationSent(values.email.trim());
    } catch (err) {
      setFormError(mapAuthError(err));
    }
  };

  if (verificationSent) {
    return (
      <AuthLayout title="Verify your email" subtitle="One last step before opening your loyalty wallet.">
        <div className="space-y-4 text-center py-2">
          <div className="w-12 h-12 rounded-[14px] bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed">
            We sent a verification link to{' '}
            <strong className="text-[#14251F] dark:text-[#EDF4F0]">{verificationSent}</strong>.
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
      title="Create customer account"
      subtitle="Join SulitNgani to keep your digital loyalty cards in one place."
      footer={
        <>
          Are you a business owner?{' '}
          <Link
            to="/register/business"
            className="font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
          >
            Register your business
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {!isSupabaseConfigured && (
          <SupabaseSetupNotice compact />
        )}
        {formError && <ErrorState description={formError} />}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Full name"
            autoComplete="name"
            placeholder="Juan Dela Cruz"
            required
            error={errors.fullName?.message}
            {...register('fullName')}
          />

          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            error={errors.email?.message}
            {...register('email')}
          />

          <Select
            label="Municipality"
            placeholder="Select your municipality"
            options={municipalityOptions}
            required
            error={errors.municipality?.message}
            {...register('municipality')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Barangay (optional)"
              placeholder="e.g. Poblacion"
              error={errors.barangay?.message}
              {...register('barangay')}
            />
            <Input
              label="Phone number (optional)"
              type="tel"
              autoComplete="tel"
              placeholder="09XX XXX XXXX"
              error={errors.phone?.message}
              {...register('phone')}
            />
          </div>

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

          <Input
            label="Referral code (optional)"
            placeholder="REF-XXXXX"
            value={referralCode}
            onChange={(e) => setReferralCode(e.target.value)}
            helperText="Have a friend's referral code? Enter it here."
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
            Create Customer Account
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
