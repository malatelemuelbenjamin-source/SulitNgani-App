import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { AuthLayout } from '@/src/components/layout/AuthLayout';
import { Input, PasswordInput } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { ErrorState } from '@/src/components/ui/Feedback';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { isSupabaseConfigured } from '@/src/lib/supabase/client';
import { hasSuperAdminAccount, localClaimSuperAdmin } from '@/src/services/localDb';

/**
 * First-run local Super Admin setup form.
 * Permanently locks itself once a Super Admin account exists, or when Supabase is active.
 */
export function SuperAdminSetupPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const locked = isSupabaseConfigured || hasSuperAdminAccount();

  useDocumentMeta({
    title: 'Initialize Super Admin | SulitNgani',
    description: 'First-run local Super Admin setup for SulitNgani.',
    noIndex: true,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await localClaimSuperAdmin({ fullName, email, password });
      showToast({
        type: 'success',
        title: 'Super Admin initialized',
        description: 'You can now approve businesses and audit platform activity.',
      });
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Initialize Super Admin"
      subtitle="One-time local operator setup so you can review and approve businesses before connecting Supabase."
      footer={
        <Link to="/login" className="font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline">
          Back to Login
        </Link>
      }
    >
      {locked ? (
        <div className="space-y-4 text-center py-2">
          <div className="w-12 h-12 rounded-[14px] bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed">
            {isSupabaseConfigured
              ? 'Super Admin accounts are managed exclusively through Supabase SQL in production mode.'
              : 'A local Super Admin account has already been initialized. Please sign in with that account.'}
          </p>
          <Link to="/login">
            <Button variant="primary" fullWidth>
              Go to Login
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error && <ErrorState description={error} />}
          <Input
            label="Operator full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            placeholder="Platform Administrator"
          />
          <Input
            label="Admin email address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="admin@sulitngani.ph"
          />
          <PasswordInput
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            helperText="At least 8 characters."
          />
          <PasswordInput
            label="Confirm password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
          <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
            Create Super Admin Account
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
