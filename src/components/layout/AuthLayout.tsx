import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '@/src/components/branding/Logo';
import { LoyaltyCardPreview } from '@/src/components/branding/LoyaltyCardPreview';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F7F9F7] dark:bg-[#0B1512]">
      {/* Left branding panel on desktop */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-6 flex-col justify-between bg-[#052E26] text-white p-10 xl:p-14 relative overflow-hidden">
        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" aria-label="Return to SulitNgani home">
            <Logo tone="dark" size="lg" />
          </Link>
        </div>

        <div className="relative z-10 my-10 space-y-8">
          <div className="space-y-3 max-w-md">
            <p className="text-sm font-medium text-[#F5B942]">Ang Bawat Bili, May Reward!</p>
            <h2 className="text-3xl font-bold tracking-tight leading-tight text-white">
              Digital loyalty cards built for local Filipino businesses.
            </h2>
            <p className="text-sm text-[#D1FAE5]/80 leading-relaxed">
              Manage your customer loyalty foundation from Marinduque to anywhere in the Philippines.
            </p>
          </div>
          <LoyaltyCardPreview compact interactive={false} className="mx-0" />
        </div>

        <p className="relative z-10 text-xs text-[#D1FAE5]/60">
          © {new Date().getFullYear()} SulitNgani · Marinduque, Philippines
        </p>
      </aside>

      {/* Right form surface */}
      <main className="lg:col-span-7 xl:col-span-6 flex flex-col justify-between px-4 sm:px-8 py-8 sm:py-12">
        <div className="flex items-center justify-between max-w-md w-full mx-auto">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#087F5B] dark:text-[#94ABA0] dark:hover:text-[#34D399] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
          <div className="lg:hidden">
            <Logo size="sm" />
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-8 sm:my-10">
          <div className="mb-7 space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              {title}
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0] leading-relaxed">{subtitle}</p>
          </div>

          <div className="bg-white dark:bg-[#14231E] border border-[#E2E8E4] dark:border-[#233830] rounded-[20px] p-6 sm:p-8">
            {children}
          </div>

          {footer && <div className="mt-6 text-center text-sm text-[#64748B] dark:text-[#94ABA0]">{footer}</div>}
        </div>

        <div className="h-4" aria-hidden="true" />
      </main>
    </div>
  );
}
