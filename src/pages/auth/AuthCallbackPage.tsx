import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthLayout } from '@/src/components/layout/AuthLayout';
import { Input, Select } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { ErrorState, LoadingSpinner } from '@/src/components/ui/Feedback';
import { SupabaseSetupNotice } from '@/src/components/ui/SupabaseSetupNotice';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  BUSINESS_CATEGORIES,
  MARINDUQUE_MUNICIPALITIES,
} from '@/src/config/constants';
import {
  completeUserOnboarding,
  getDashboardPathForRoles,
} from '@/src/services/accountService';
import { isSupabaseConfigured, mapAuthError } from '@/src/lib/supabase/client';

const CATEGORY_OPTIONS = BUSINESS_CATEGORIES.map((value) => ({ value, label: value }));
const MUNICIPALITY_OPTIONS = MARINDUQUE_MUNICIPALITIES.map((value) => ({
  value,
  label: `${value}, Marinduque`,
}));

/**
 * Handles post-verification & Google OAuth callback redirection.
 * If a signed-in user does not yet have a role or business profile,
 * guides them through completing onboarding (strictly customer or business_owner).
 */
export function AuthCallbackPage() {
  const navigate = useNavigate();
  const { user, profile, roles, business, loading, refreshAccount } = useAuth();
  const { showToast } = useToast();

  const [selectedRole, setSelectedRole] = useState<'customer' | 'business_owner'>('customer');
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Complete Setup | SulitNgani',
    description: 'Finish setting up your SulitNgani account.',
    noIndex: true,
  });

  useEffect(() => {
    if (profile?.full_name && !fullName) {
      setFullName(profile.full_name);
    }
  }, [profile, fullName]);

  useEffect(() => {
    if (!isSupabaseConfigured || loading) return;
    if (!user) return;

    if (roles.includes('super_admin')) {
      navigate('/admin/dashboard', { replace: true });
      return;
    }
    if (roles.includes('customer')) {
      navigate('/customer/dashboard', { replace: true });
      return;
    }
    if (roles.includes('business_owner') && business) {
      navigate('/business/dashboard', { replace: true });
      return;
    }
    if (roles.includes('business_owner') && !business) {
      setSelectedRole('business_owner');
    }
  }, [loading, user, roles, business, navigate]);

  if (!isSupabaseConfigured) {
    return (
      <AuthLayout
        title="Setup required"
        subtitle="Connect your Supabase project before verifying email links or OAuth callbacks."
      >
        <SupabaseSetupNotice />
      </AuthLayout>
    );
  }

  if (loading) {
    return (
      <AuthLayout title="Verifying account" subtitle="Please wait while we prepare your workspace.">
        <LoadingSpinner label="Completing sign-in..." />
      </AuthLayout>
    );
  }

  if (!user) {
    return (
      <AuthLayout
        title="Sign-in link required"
        subtitle="No active verification session was found."
      >
        <div className="space-y-4">
          <ErrorState description="Please sign in with your email and password or open a fresh verification link from your inbox." />
          <Button variant="primary" fullWidth onClick={() => navigate('/login')}>
            Go to Login
          </Button>
        </div>
      </AuthLayout>
    );
  }

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }

    if (selectedRole === 'business_owner') {
      if (businessName.trim().length < 2 || !category || !municipality) {
        setError('Please provide your business name, category, and municipality.');
        return;
      }
    }

    setSubmitting(true);
    try {
      await completeUserOnboarding({
        role: selectedRole,
        fullName: fullName.trim(),
        businessName: selectedRole === 'business_owner' ? businessName.trim() : undefined,
        category: selectedRole === 'business_owner' ? category : undefined,
        municipality: selectedRole === 'business_owner' ? municipality : undefined,
      });

      await refreshAccount();
      showToast({
        type: 'success',
        title: 'Account setup complete',
        description:
          selectedRole === 'business_owner'
            ? 'Your business profile is now pending verification.'
            : 'Welcome to SulitNgani!',
      });
      navigate(getDashboardPathForRoles([selectedRole]), { replace: true });
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Complete your profile"
      subtitle="Select your account type and confirm your details to continue."
    >
      <form onSubmit={handleCompleteOnboarding} className="space-y-4" noValidate>
        {error && <ErrorState description={error} />}

        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#14251F] dark:text-[#E2ECE7]">Account type</p>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-[12px] bg-[#EEF2EF] dark:bg-[#0F1C18]">
            <button
              type="button"
              disabled={roles.includes('business_owner')}
              onClick={() => setSelectedRole('customer')}
              className={`h-10 rounded-[9px] text-sm font-semibold transition-colors cursor-pointer ${
                selectedRole === 'customer'
                  ? 'bg-white dark:bg-[#1E352C] text-[#064E3B] dark:text-[#A7F3D0] shadow-xs'
                  : 'text-[#64748B] dark:text-[#94ABA0]'
              }`}
            >
              Customer
            </button>
            <button
              type="button"
              onClick={() => setSelectedRole('business_owner')}
              className={`h-10 rounded-[9px] text-sm font-semibold transition-colors cursor-pointer ${
                selectedRole === 'business_owner'
                  ? 'bg-white dark:bg-[#1E352C] text-[#064E3B] dark:text-[#A7F3D0] shadow-xs'
                  : 'text-[#64748B] dark:text-[#94ABA0]'
              }`}
            >
              Business Owner
            </button>
          </div>
        </div>

        <Input
          label="Full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
          placeholder="Your full name"
        />

        {selectedRole === 'business_owner' && (
          <>
            <Input
              label="Business name"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              required
              placeholder="Your Business Name"
            />
            <Select
              label="Business category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Select a category"
              options={CATEGORY_OPTIONS}
              required
            />
            <Select
              label="Municipality (Marinduque)"
              value={municipality}
              onChange={(e) => setMunicipality(e.target.value)}
              placeholder="Select a municipality"
              options={MUNICIPALITY_OPTIONS}
              required
            />
          </>
        )}

        <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
          Continue to Dashboard
        </Button>
      </form>
    </AuthLayout>
  );
}
