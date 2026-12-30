import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/src/components/branding/Logo';
import { Button } from '@/src/components/ui/Button';
import { PWAInstallButton } from '@/src/components/ui/PWA';
import { useAuth } from '@/src/contexts/AuthContext';
import { getDashboardPathForRoles } from '@/src/services/accountService';

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Explore', href: '/explore' },
  { label: 'FAQ', href: '#faq' },
] as const;

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, roles } = useAuth();
  const currentYear = new Date().getFullYear();

  const handleAnchorClick = (href: string) => {
    setMobileOpen(false);
    if (href.startsWith('/')) {
      navigate(href);
      return;
    }
    if (location.pathname !== '/') {
      navigate(`/${href}`);
      return;
    }
    const target = document.querySelector(href);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const dashboardPath = user ? getDashboardPathForRoles(roles) : '/login';

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9F7] text-[#14251F] dark:bg-[#0B1512] dark:text-[#EDF4F0]">
      {/* Sticky top bar: clean 3-zone structure */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8E4]/80 dark:border-[#233830]/80 bg-[#F7F9F7]/85 dark:bg-[#0B1512]/85 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-8">
          <Link to="/" className="whitespace-nowrap shrink-0" aria-label="SulitNgani home">
            <Logo size="md" />
          </Link>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleAnchorClick(item.href);
                }}
                className="text-sm font-medium text-[#475569] hover:text-[#087F5B] dark:text-[#A9BCB3] dark:hover:text-[#34D399] transition-colors whitespace-nowrap shrink-0"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            {user ? (
              <Link to={dashboardPath}>
                <Button variant="primary" size="sm">
                  Go to Dashboard
                </Button>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-semibold text-[#14251F] hover:text-[#087F5B] dark:text-[#EDF4F0] dark:hover:text-[#34D399] px-3 py-2 transition-colors whitespace-nowrap shrink-0"
                >
                  Login
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation-drawer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden p-2.5 -mr-2 rounded-[10px] text-[#14251F] dark:text-[#EDF4F0] hover:bg-[#E8EEEA] dark:hover:bg-[#192B24] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile navigation drawer */}
        {mobileOpen && (
          <div
            id="mobile-navigation-drawer"
            className="lg:hidden border-t border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#14231E] px-4 py-5 space-y-4 animate-sn-in"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    handleAnchorClick(item.href);
                  }}
                  className="px-3 py-2.5 rounded-[10px] text-[15px] font-medium text-[#14251F] dark:text-[#EDF4F0] hover:bg-[#F1F5F3] dark:hover:bg-[#1D3029]"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="pt-3 border-t border-[#E2E8E4] dark:border-[#233830] flex flex-col gap-2.5">
              {user ? (
                <Link to={dashboardPath} onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" fullWidth>
                    Go to Dashboard
                  </Button>
                </Link>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" fullWidth>
                      Login
                    </Button>
                  </Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)}>
                    <Button variant="primary" fullWidth>
                      Get Started
                    </Button>
                  </Link>
                </>
              )}
              <PWAInstallButton className="w-full" size="md" />
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Quiet, honest footer with zero fabricated contact or social links */}
      <footer className="border-t border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0E1A16]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-5 space-y-4">
              <Logo size="md" />
              <p className="text-sm font-medium text-[#087F5B] dark:text-[#34D399]">
                Ang Bawat Bili, May Reward!
              </p>
              <p className="text-sm text-[#64748B] dark:text-[#94ABA0] max-w-sm leading-relaxed">
                Digital loyalty cards and customer rewards built for Filipino local businesses,
                starting across the six municipalities of Marinduque.
              </p>
              <div className="pt-1">
                <PWAInstallButton variant="secondary" size="sm" />
              </div>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h2 className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">Platform</h2>
              <ul className="space-y-2.5 text-sm text-[#64748B] dark:text-[#94ABA0]">
                <li>
                  <a
                    href="#features"
                    onClick={(e) => {
                      e.preventDefault();
                      handleAnchorClick('#features');
                    }}
                    className="hover:text-[#087F5B] dark:hover:text-[#34D399] transition-colors"
                  >
                    Features
                  </a>
                </li>
                <li>
                  <a
                    href="#how-it-works"
                    onClick={(e) => {
                      e.preventDefault();
                      handleAnchorClick('#how-it-works');
                    }}
                    className="hover:text-[#087F5B] dark:hover:text-[#34D399] transition-colors"
                  >
                    How It Works
                  </a>
                </li>
                <li>
                  <a
                    href="#faq"
                    onClick={(e) => {
                      e.preventDefault();
                      handleAnchorClick('#faq');
                    }}
                    className="hover:text-[#087F5B] dark:hover:text-[#34D399] transition-colors"
                  >
                    FAQ
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h2 className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">Accounts</h2>
              <ul className="space-y-2.5 text-sm text-[#64748B] dark:text-[#94ABA0]">
                <li>
                  <Link
                    to="/register/business"
                    className="hover:text-[#087F5B] dark:hover:text-[#34D399] transition-colors"
                  >
                    Business Registration
                  </Link>
                </li>
                <li>
                  <Link
                    to="/register/customer"
                    className="hover:text-[#087F5B] dark:hover:text-[#34D399] transition-colors"
                  >
                    Customer Registration
                  </Link>
                </li>
                <li>
                  <Link
                    to="/login"
                    className="hover:text-[#087F5B] dark:hover:text-[#34D399] transition-colors"
                  >
                    Login
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h2 className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">Legal &amp; Info</h2>
              <ul className="space-y-2.5 text-sm text-[#64748B] dark:text-[#94ABA0]">
                <li>
                  <Link
                    to="/privacy"
                    className="hover:text-[#087F5B] dark:hover:text-[#34D399] transition-colors"
                  >
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link
                    to="/terms"
                    className="hover:text-[#087F5B] dark:hover:text-[#34D399] transition-colors"
                  >
                    Terms of Service
                  </Link>
                </li>
                <li className="pt-1 text-xs leading-relaxed">
                  Contact details will be published once official launch channels are finalized.
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-[#E2E8E4] dark:border-[#233830] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#64748B] dark:text-[#94ABA0]">
            <p>© {currentYear} SulitNgani. All rights reserved.</p>
            <p>Digital Loyalty Cards for Local Businesses · Marinduque, Philippines</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
