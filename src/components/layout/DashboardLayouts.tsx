import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LogOut,
  Menu,
  X,
  Moon,
  Sun,
  LayoutDashboard,
  Wallet,
  Gift,
  History,
  Bell,
  User,
  Settings,
  Store,
  CreditCard,
  Users,
  QrCode,
  Tag,
  BarChart3,
  UserCog,
  ShieldCheck,
} from 'lucide-react';
import { Logo } from '@/src/components/branding/Logo';
import { Avatar, Breadcrumb, type BreadcrumbItem } from '@/src/components/ui/Feedback';
import { ConfirmDialog } from '@/src/components/ui/Modal';
import { PWAInstallButton } from '@/src/components/ui/PWA';
import { useAuth } from '@/src/contexts/AuthContext';
import { useTheme } from '@/src/contexts/ThemeContext';
import { useToast } from '@/src/contexts/ToastContext';
import { cn } from '@/src/lib/utilities/helpers';

export interface DashboardNavItem {
  label: string;
  to?: string;
  icon: React.ComponentType<{ className?: string }>;
  comingSoon?: boolean;
}

interface DashboardShellProps {
  areaLabel: string;
  navItems: DashboardNavItem[];
  breadcrumbs: BreadcrumbItem[];
  children: React.ReactNode;
}

export function DashboardShell({
  areaLabel,
  navItems,
  breadcrumbs,
  children,
}: DashboardShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, business, signOut } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { showToast } = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      showToast({ type: 'success', title: 'Signed out', description: 'You have been logged out safely.' });
      navigate('/login', { replace: true });
    } catch {
      showToast({ type: 'error', title: 'Could not sign out', description: 'Please try again.' });
    } finally {
      setLoggingOut(false);
      setLogoutOpen(false);
    }
  };

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Account';

  const renderNavLinks = (closeOnClick = false) => (
    <nav aria-label={`${areaLabel} navigation`} className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        if (item.comingSoon || !item.to) {
          return (
            <button
              key={item.label}
              type="button"
              onClick={() =>
                showToast({
                  type: 'info',
                  title: `${item.label} is coming soon`,
                  description: 'This module is planned for a future phase and is not active in Phase 1.',
                })
              }
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-[10px] text-sm text-[#64748B] dark:text-[#7E968C] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26] transition-colors cursor-pointer text-left"
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0 opacity-75" />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="text-[11px] font-medium text-[#64748B]/80 dark:text-[#7E968C]/80 shrink-0">
                Soon
              </span>
            </button>
          );
        }

        const active = location.pathname === item.to;
        return (
          <Link
            key={item.label}
            to={item.to}
            onClick={() => closeOnClick && setSidebarOpen(false)}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium transition-colors',
              active
                ? 'bg-[#D1FAE5]/75 text-[#064E3B] dark:bg-[#1A3B2E] dark:text-[#A7F3D0]'
                : 'text-[#475569] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26]'
            )}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F9F7] text-[#14251F] dark:bg-[#0B1512] dark:text-[#EDF4F0]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-[260px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19]">
        <div className="h-[72px] px-5 flex items-center border-b border-[#E2E8E4] dark:border-[#233830]">
          <Link to="/" aria-label="SulitNgani home">
            <Logo size="sm" />
          </Link>
        </div>

        <div className="px-5 pt-4 pb-1">
          <p className="text-xs font-medium text-[#64748B] dark:text-[#8BA399]">{areaLabel}</p>
        </div>

        {renderNavLinks()}

        <div className="p-3 border-t border-[#E2E8E4] dark:border-[#233830] space-y-2">
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1414] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#052E26]/60 backdrop-blur-[2px]"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] flex flex-col bg-white dark:bg-[#111E19] border-r border-[#E2E8E4] dark:border-[#233830] shadow-xl">
            <div className="h-[72px] px-5 flex items-center justify-between border-b border-[#E2E8E4] dark:border-[#233830]">
              <Logo size="sm" />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="p-2 rounded-lg text-[#64748B] hover:text-[#14251F] dark:text-[#94ABA0] dark:hover:text-[#EDF4F0]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 pt-4 pb-1">
              <p className="text-xs font-medium text-[#64748B] dark:text-[#8BA399]">{areaLabel}</p>
            </div>
            {renderNavLinks(true)}
            <div className="p-3 border-t border-[#E2E8E4] dark:border-[#233830]">
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  setLogoutOpen(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1414]"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-[260px]">
        <header className="sticky top-0 z-30 h-[72px] bg-white/85 dark:bg-[#111E19]/85 backdrop-blur-md border-b border-[#E2E8E4] dark:border-[#233830] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-[10px] text-[#14251F] dark:text-[#EDF4F0] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Breadcrumb items={breadcrumbs} />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton variant="ghost" size="sm" />
            </div>
            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2.5 rounded-[10px] text-[#475569] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26] transition-colors cursor-pointer"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to="/settings"
              className="flex items-center gap-2.5 pl-1 pr-1.5 py-1 rounded-[12px] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26] transition-colors"
            >
              <Avatar
                name={business?.business_name || displayName}
                src={business?.logo_url || profile?.avatar_url}
                size="sm"
              />
              <span className="hidden md:inline text-sm font-medium text-[#14251F] dark:text-[#EDF4F0] max-w-[140px] truncate">
                {displayName}
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-7 sm:py-8 max-w-[1200px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={() => void handleLogout()}
        title="Log out of SulitNgani?"
        description="You will need to sign in again to access your dashboard."
        confirmLabel="Log Out"
        destructive
        loading={loggingOut}
      />
    </div>
  );
}

export const CUSTOMER_NAV: DashboardNavItem[] = [
  { label: 'Overview', to: '/customer/dashboard', icon: LayoutDashboard },
  { label: 'Explore Businesses', to: '/explore', icon: Store },
  { label: 'My Loyalty Wallet', to: '/customer/wallet', icon: Wallet },
  { label: 'My Rewards', to: '/customer/rewards', icon: Gift },
  { label: 'Referrals & Promos', to: '/customer/referrals', icon: Tag },
  { label: 'Transaction History', to: '/customer/history', icon: History },
  { label: 'Notifications', to: '/customer/notifications', icon: Bell },
  { label: 'Profile', to: '/settings#profile', icon: User },
  { label: 'Settings', to: '/settings', icon: Settings },
];

export const BUSINESS_NAV: DashboardNavItem[] = [
  { label: 'Overview', to: '/business/dashboard', icon: LayoutDashboard },
  { label: 'Business Profile', to: '/business/profile', icon: Store },
  { label: 'Branches', to: '/business/branches', icon: LayoutDashboard },
  { label: 'Loyalty Cards', to: '/business/cards', icon: CreditCard },
  { label: 'QR Scanner', to: '/business/scanner', icon: QrCode },
  { label: 'Customers', to: '/business/customers', icon: Users },
  { label: 'Rewards', to: '/business/rewards', icon: Gift },
  { label: 'Promotions', to: '/business/promotions', icon: Tag },
  { label: 'Analytics', to: '/business/analytics', icon: BarChart3 },
  { label: 'Subscription', to: '/business/subscription', icon: ShieldCheck },
  { label: 'Settings', to: '/settings', icon: Settings },
];

export const ADMIN_NAV: DashboardNavItem[] = [
  { label: 'Overview', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Businesses', to: '/admin/dashboard#businesses', icon: Store },
  { label: 'Users & Roles', to: '/admin/dashboard#users', icon: Users },
  { label: 'Audit Logs', to: '/admin/dashboard#audit', icon: History },
  { label: 'Explore Directory', to: '/explore', icon: QrCode },
  { label: 'Settings', to: '/settings', icon: Settings },
];

export function CustomerLayout({
  breadcrumbs,
  children,
}: {
  breadcrumbs: BreadcrumbItem[];
  children: React.ReactNode;
}) {
  return (
    <DashboardShell areaLabel="Customer Workspace" navItems={CUSTOMER_NAV} breadcrumbs={breadcrumbs}>
      {children}
    </DashboardShell>
  );
}

export function BusinessLayout({
  breadcrumbs,
  children,
}: {
  breadcrumbs: BreadcrumbItem[];
  children: React.ReactNode;
}) {
  return (
    <DashboardShell areaLabel="Business Workspace" navItems={BUSINESS_NAV} breadcrumbs={breadcrumbs}>
      {children}
    </DashboardShell>
  );
}

export function AdminLayout({
  breadcrumbs,
  children,
}: {
  breadcrumbs: BreadcrumbItem[];
  children: React.ReactNode;
}) {
  return (
    <DashboardShell areaLabel="Platform Administration" navItems={ADMIN_NAV} breadcrumbs={breadcrumbs}>
      {children}
    </DashboardShell>
  );
}
