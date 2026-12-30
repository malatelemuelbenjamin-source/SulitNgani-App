import { Link } from 'react-router-dom';
import { Store, UserRound, ArrowRight } from 'lucide-react';
import { AuthLayout } from '@/src/components/layout/AuthLayout';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';

export function RegisterChoicePage() {
  useDocumentMeta({
    title: 'Create Account | SulitNgani',
    description: 'Choose whether to register as a SulitNgani customer or local business owner.',
    noIndex: true,
  });

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Select the account type that matches how you plan to use SulitNgani."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
          >
            Login
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <Link
          to="/register/customer"
          className="group block p-5 rounded-[16px] border border-[#E2E8E4] dark:border-[#233830] bg-[#FAFBF9] dark:bg-[#0F1C18] hover:border-[#087F5B] dark:hover:border-[#34D399] transition-colors"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-[12px] bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#064E3B] dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
                <UserRound className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  Customer Account
                </h2>
                <p className="text-sm text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
                  Prepare your personal loyalty wallet and stay ready for rewards from participating local shops.
                </p>
              </div>
            </div>
            <ArrowRight
              className="w-5 h-5 text-[#64748B] group-hover:text-[#087F5B] dark:group-hover:text-[#34D399] shrink-0 mt-1 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        </Link>

        <Link
          to="/register/business"
          className="group block p-5 rounded-[16px] border border-[#E2E8E4] dark:border-[#233830] bg-[#FAFBF9] dark:bg-[#0F1C18] hover:border-[#087F5B] dark:hover:border-[#34D399] transition-colors"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-[12px] bg-[#064E3B] text-[#F5B942] flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  Business Owner Account
                </h2>
                <p className="text-sm text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
                  Register your business in Marinduque, upload your logo, and manage your pending verification profile.
                </p>
              </div>
            </div>
            <ArrowRight
              className="w-5 h-5 text-[#64748B] group-hover:text-[#087F5B] dark:group-hover:text-[#34D399] shrink-0 mt-1 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        </Link>
      </div>
    </AuthLayout>
  );
}
