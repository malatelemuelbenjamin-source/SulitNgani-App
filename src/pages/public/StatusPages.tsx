import { Link } from 'react-router-dom';
import { Compass, ShieldAlert } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { Logo } from '@/src/components/branding/Logo';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';

export function NotFoundPage() {
  useDocumentMeta({
    title: 'Page Not Found | SulitNgani',
    description: 'The requested page could not be found.',
    noIndex: true,
  });

  return (
    <div className="min-h-screen bg-[#F7F9F7] dark:bg-[#0B1512] flex flex-col items-center justify-center p-6 text-center">
      <Link to="/" className="mb-8">
        <Logo size="md" />
      </Link>
      <div className="max-w-md w-full bg-white dark:bg-[#14231E] border border-[#E2E8E4] dark:border-[#233830] rounded-[20px] p-8 space-y-4">
        <div className="w-12 h-12 rounded-[14px] bg-[#D1FAE5]/70 dark:bg-[#193A2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center mx-auto">
          <Compass className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
          Page not found
        </h1>
        <p className="text-sm text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
          The page you are looking for does not exist or may have been moved.
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link to="/">
            <Button variant="primary">Back to Home</Button>
          </Link>
          <Link to="/login">
            <Button variant="outline">Login</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function AccessDeniedPage() {
  useDocumentMeta({
    title: 'Access Denied | SulitNgani',
    description: 'You do not have permission to view this page.',
    noIndex: true,
  });

  return (
    <div className="min-h-screen bg-[#F7F9F7] dark:bg-[#0B1512] flex flex-col items-center justify-center p-6 text-center">
      <Link to="/" className="mb-8">
        <Logo size="md" />
      </Link>
      <div className="max-w-md w-full bg-white dark:bg-[#14231E] border border-[#E2E8E4] dark:border-[#233830] rounded-[20px] p-8 space-y-4">
        <div className="w-12 h-12 rounded-[14px] bg-[#FEF2F2] dark:bg-[#2A1414] text-[#DC2626] flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
          Access denied
        </h1>
        <p className="text-sm text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
          Your account role does not have permission to access this area. Please return to your own
          dashboard.
        </p>
        <div className="pt-2 flex justify-center">
          <Link to="/">
            <Button variant="primary">Return Home</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
