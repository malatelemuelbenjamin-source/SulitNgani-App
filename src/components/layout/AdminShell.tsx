import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Settings,
  Store,
  Sun,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { Logo } from '@/src/components/branding/Logo';
import { Avatar, Breadcrumb, type BreadcrumbItem } from '@/src/components/ui/Feedback';
import { ConfirmDialog } from '@/src/components/ui/Modal';
import { useAuth } from '@/src/contexts/AuthContext';
import { useTheme } from '@/src/contexts/ThemeContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { getLatestVerificationForBusiness } from '@/src/services/adminStore';
import { cn } from '@/src/lib/utilities/helpers';

const COLLAPSE_KEY = 'sulitngani-admin-sidebar-collapsed';

interface NavLinkItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: string;
  count?: number;
}

interface NavGroup {
  title: string;
  items: NavLinkItem[];
}

export interface AdminShellProps {
  breadcrumbs: BreadcrumbItem[];
  children: React.ReactNode;
}

export function AdminShell({ breadcrumbs, children }: AdminShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { showToast } = useToast();
  const db = useLocalDb();
  const adminStore = useAdminStore();
  const billingStore = useBillingStore();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, String(collapsed));
    } catch {
      // ignore storage errors
    }
  }, [collapsed]);

  const pendingVerificationCount = db.businesses.filter((b) => {
    const req = getLatestVerificationForBusiness(adminStore, b.id, b.status, b.created_at);
    return req.status === 'pending_review';
  }).length;

  const pendingPaymentsCount = billingStore.payment_submissions.filter(
    (p) => p.status === 'PENDING' || p.status === 'UNDER_REVIEW'
  ).length;

  const navGroups: NavGroup[] = [
    {
      title: 'MAIN',
      items: [
        { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
        { label: 'Analytics', to: '/admin/analytics', icon: BarChart3, matchPrefix: '/admin/analytics' },
      ],
    },
    {
      title: 'MANAGEMENT',
      items: [
        { label: 'Businesses', to: '/admin/businesses', icon: Store, matchPrefix: '/admin/businesses' },
        {
          label: 'Business Verification',
          to: '/admin/business-verification',
          icon: BadgeCheck,
          count: pendingVerificationCount,
        },
        { label: 'Users', to: '/admin/users', icon: Users, matchPrefix: '/admin/users' },
        { label: 'Municipalities', to: '/admin/municipalities', icon: MapPin },
      ],
    },
    {
      title: 'MONETIZATION',
      items: [
        { label: 'Billing Overview', to: '/admin/billing', icon: BarChart3 },
        { label: 'Billing Plans', to: '/admin/billing/plans', icon: Layers, matchPrefix: '/admin/billing/plans' },
        { label: 'Billing Subs', to: '/admin/billing/subscriptions', icon: CreditCard, matchPrefix: '/admin/billing/subscriptions' },
        {
          label: 'Payment Queue',
          to: '/admin/billing/payments',
          icon: CreditCard,
          matchPrefix: '/admin/billing/payments',
          count: pendingPaymentsCount,
        },
        { label: 'Billing Reports', to: '/admin/billing/reports', icon: History, matchPrefix: '/admin/billing/reports' },
        { label: 'Legacy Plans', to: '/admin/plans', icon: Layers },
        { label: 'Legacy Subs', to: '/admin/subscriptions', icon: CreditCard },
      ],
    },
    {
      title: 'SYSTEM',
      items: [
        { label: 'Notifications', to: '/admin/notifications', icon: Bell },
        { label: 'Audit Logs', to: '/admin/audit-logs', icon: History },
        { label: 'Platform Settings', to: '/admin/settings', icon: Settings },
      ],
    },
    {
      title: 'ACCOUNT',
      items: [{ label: 'Admin Profile', to: '/admin/profile', icon: UserCircle }],
    },
  ];

  const isActive = (item: NavLinkItem) => {
    if (item.matchPrefix) {
      return location.pathname === item.to || location.pathname.startsWith(`${item.matchPrefix}/`);
    }
    return location.pathname === item.to;
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      showToast({
        type: 'success',
        title: 'Signed out',
        description: 'You have been securely signed out of Super Admin.',
      });
      navigate('/login', { replace: true });
    } catch {
      showToast({ type: 'error', title: 'Could not sign out', description: 'Please try again.' });
    } finally {
      setLoggingOut(false);
      setLogoutOpen(false);
    }
  };

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Super Admin';
  const todayLabel = new Intl.DateTimeFormat('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  const renderNavGroups = (isCollapsed: boolean, closeMobile = false) => (
    <nav aria-label="Super Admin navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {navGroups.map((group) => (
        <div key={group.title} className="space-y-1">
          {!isCollapsed ? (
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#64748B] dark:text-[#7E968C]">
              {group.title}
            </p>
          ) : (
            <div className="h-px bg-[#EEF2EF] dark:bg-[#1E312A] mx-2 my-2" aria-hidden="true" />
          )}
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.to}
                to={item.to}
                title={isCollapsed ? item.label : undefined}
                onClick={() => closeMobile && setMobileOpen(false)}
                className={cn(
                  'group relative flex items-center gap-3 rounded-[10px] text-sm font-medium transition-colors',
                  isCollapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2',
                  active
                    ? 'bg-[#D1FAE5]/80 text-[#064E3B] dark:bg-[#1A3B2E] dark:text-[#A7F3D0]'
                    : 'text-[#475569] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26]'
                )}
              >
                <Icon
                  className={cn(
                    'w-[18px] h-[18px] shrink-0',
                    active
                      ? 'text-[#087F5B] dark:text-[#34D399]'
                      : 'text-[#64748B] group-hover:text-[#14251F] dark:text-[#8BA399] dark:group-hover:text-[#EDF4F0]'
                  )}
                />
                {!isCollapsed && (
                  <>
                    <span className="truncate flex-1">{item.label}</span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span className="text-[11px] font-bold tabular-nums text-[#92400E] dark:text-[#FBBF24] bg-[#FEF3C7] dark:bg-[#3A280A] px-1.5 py-0.5 rounded-[6px] shrink-0">
                        {item.count}
                      </span>
                    )}
                  </>
                )}
                {isCollapsed && typeof item.count === 'number' && item.count > 0 && (
                  <span
                    aria-label={`${item.count} pending`}
                    className="w-2 h-2 rounded-full bg-[#D97706] absolute top-1.5 right-1.5"
                  />
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F9F7] text-[#14251F] dark:bg-[#0B1512] dark:text-[#EDF4F0]">
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          'hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] transition-[width] duration-200 z-40',
          collapsed ? 'lg:w-[76px]' : 'lg:w-[264px]'
        )}
      >
        <div
          className={cn(
            'h-[72px] flex items-center border-b border-[#E2E8E4] dark:border-[#233830]',
            collapsed ? 'justify-center px-2' : 'justify-between px-5'
          )}
        >
          {collapsed ? (
            <Link to="/admin/dashboard" aria-label="SulitNgani Super Admin">
              <div className="w-9 h-9 rounded-[10px] bg-[#087F5B] text-white font-extrabold text-sm flex items-center justify-center">
                SN
              </div>
            </Link>
          ) : (
            <Link to="/admin/dashboard" aria-label="SulitNgani Super Admin">
              <Logo size="sm" />
            </Link>
          )}
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-[8px] text-[#64748B] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#94ABA0] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="pt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="p-1.5 rounded-[8px] text-[#64748B] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#94ABA0] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {renderNavGroups(collapsed)}

        <div className="p-3 border-t border-[#E2E8E4] dark:border-[#233830] space-y-1">
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            title={collapsed ? (resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode') : undefined}
            className={cn(
              'w-full flex items-center gap-3 rounded-[10px] text-sm font-medium text-[#475569] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26] transition-colors cursor-pointer',
              collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2'
            )}
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-[18px] h-[18px] shrink-0" />
            ) : (
              <Moon className="w-[18px] h-[18px] shrink-0" />
            )}
            {!collapsed && <span>{resolvedTheme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>}
          </button>
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            title={collapsed ? 'Logout' : undefined}
            className={cn(
              'w-full flex items-center gap-3 rounded-[10px] text-sm font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1414] transition-colors cursor-pointer',
              collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2'
            )}
          >
            <LogOut className="w-[18px] h-[18px] shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#052E26]/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] flex flex-col bg-white dark:bg-[#111E19] border-r border-[#E2E8E4] dark:border-[#233830] shadow-xl">
            <div className="h-[72px] px-5 flex items-center justify-between border-b border-[#E2E8E4] dark:border-[#233830]">
              <Logo size="sm" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close sidebar"
                className="p-2 rounded-lg text-[#64748B] hover:text-[#14251F] dark:text-[#94ABA0] dark:hover:text-[#EDF4F0]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavGroups(false, true)}
            <div className="p-3 border-t border-[#E2E8E4] dark:border-[#233830] space-y-1">
              <button
                type="button"
                onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium text-[#475569] dark:text-[#A9BCB3] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26]"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="w-[18px] h-[18px] shrink-0" />
                ) : (
                  <Moon className="w-[18px] h-[18px] shrink-0" />
                )}
                <span>{resolvedTheme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setLogoutOpen(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1414]"
              >
                <LogOut className="w-[18px] h-[18px] shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main area */}
      <div
        className={cn(
          'flex-1 flex flex-col min-w-0 transition-[padding] duration-200',
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-[264px]'
        )}
      >
        <header className="sticky top-0 z-30 h-[72px] bg-white/90 dark:bg-[#111E19]/90 backdrop-blur-md border-b border-[#E2E8E4] dark:border-[#233830] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-[10px] text-[#14251F] dark:text-[#EDF4F0] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Breadcrumb items={breadcrumbs} />
          </div>

          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <span className="hidden md:inline text-xs text-[#64748B] dark:text-[#8BA399] tabular-nums">
              {todayLabel}
            </span>
            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-[10px] text-[#475569] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26] transition-colors cursor-pointer"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to="/admin/profile"
              className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-[12px] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26] transition-colors"
            >
              <Avatar name={displayName} src={profile?.avatar_url} size="sm" />
              <div className="hidden sm:flex flex-col leading-tight">
                <span className="text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0] max-w-[140px] truncate">
                  {displayName}
                </span>
                <span className="text-[10px] text-[#087F5B] dark:text-[#34D399] font-medium">
                  Super Admin
                </span>
              </div>
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={() => void handleLogout()}
        title="Log out of Super Admin?"
        description="You will need to sign in again to access platform administration."
        confirmLabel="Log Out"
        destructive
        loading={loggingOut}
      />
    </div>
  );
}
