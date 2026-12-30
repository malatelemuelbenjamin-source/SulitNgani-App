import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Building2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileSpreadsheet,
  Gift,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  QrCode,
  Settings,
  Share2,
  ShieldCheck,
  Store,
  Sun,
  Tag,
  Ticket,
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
import { useBranchContext } from '@/src/contexts/BranchContext';
import { getActivePlanAndLimits } from '@/src/services/businessStore';
import { cn } from '@/src/lib/utilities/helpers';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';

const COLLAPSE_KEY = 'sulitngani-business-sidebar-collapsed';

interface NavLinkItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: string;
  comingSoon?: boolean;
  badgeCount?: number;
}

interface NavGroup {
  title: string;
  items: NavLinkItem[];
}

export function BranchSelector({ className }: { className?: string }) {
  const { selectedBranchId, setSelectedBranchId, authorizedBranches } = useBranchContext();

  if (authorizedBranches.length === 0) return null;

  return (
    <div className={cn('relative inline-flex items-center', className)}>
      <MapPin
        className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399] absolute left-2.5 pointer-events-none"
        aria-hidden="true"
      />
      <select
        value={selectedBranchId}
        onChange={(e) => setSelectedBranchId(e.target.value)}
        aria-label="Select branch context"
        className="h-9 pl-8 pr-7 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#087F5B]/30 max-w-[200px] truncate"
      >
        <option value="all">All Branches ({authorizedBranches.length})</option>
        {authorizedBranches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.branch_name}
            {b.meta.is_main_branch ? ' (Main)' : ''}
          </option>
        ))}
      </select>
    </div>
  );
}

export function BusinessDashboardLayout({
  breadcrumbs,
  children,
}: {
  breadcrumbs: BreadcrumbItem[];
  children: React.ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, business, signOut } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { showToast } = useToast();
  const db = useLocalDb();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, String(collapsed));
    } catch {
      // ignore storage errors
    }
  }, [collapsed]);

  const myNotifications = user
    ? db.notifications.filter((n) => n.user_id === user.id)
    : [];
  const unreadCount = myNotifications.filter((n) => !n.read).length;

  const planInfo = business ? getActivePlanAndLimits(business.id) : null;

  const isOwnerOrAdmin =
    Boolean(business && user && business.owner_id === user.id) ||
    Boolean(user && db.user_roles.some((r) => r.user_id === user.id && r.role === 'super_admin'));

  const navGroups: NavGroup[] = isOwnerOrAdmin
    ? [
        {
          title: 'MAIN',
          items: [
            { label: 'Dashboard', to: '/business/dashboard', icon: LayoutDashboard },
            { label: 'Business Profile', to: '/business/profile', icon: Store },
            { label: 'Branches', to: '/business/branches', icon: Building2, matchPrefix: '/business/branches' },
          ],
        },
        {
          title: 'MANAGEMENT',
          items: [
            { label: 'Staff Members', to: '/business/staff', icon: Users, matchPrefix: '/business/staff' },
            { label: 'Permissions', to: '/business/permissions', icon: ShieldCheck },
            { label: 'Subscription', to: '/business/subscription', icon: CreditCard, matchPrefix: '/business/subscription' },
          ],
        },
        {
          title: 'LOYALTY',
          items: [
            { label: 'Loyalty Cards', to: '/business/loyalty-cards', icon: CreditCard, matchPrefix: '/business/loyalty-cards' },
            { label: 'QR Scanner', to: '/business/scanner', icon: QrCode },
            { label: 'Stamp History', to: '/business/scanner/history', icon: History, matchPrefix: '/business/scanner/history' },
            { label: 'Redeem Rewards', to: '/business/rewards/redeem', icon: Gift, matchPrefix: '/business/rewards/redeem' },
            { label: 'Redemptions', to: '/business/rewards/redemptions', icon: History, matchPrefix: '/business/rewards/redemptions' },
            { label: 'Promotions', to: '/business/promotions', icon: Tag, matchPrefix: '/business/promotions' },
            { label: 'Coupons', to: '/business/coupons', icon: Ticket },
            { label: 'Redeem Coupon', to: '/business/coupons/redeem', icon: QrCode, matchPrefix: '/business/coupons/redeem' },
            { label: 'Coupon Ledger', to: '/business/coupons/redemptions', icon: History, matchPrefix: '/business/coupons/redemptions' },
            { label: 'Referrals', to: '/business/referrals', icon: Share2, matchPrefix: '/business/referrals' },
            { label: 'Customers', to: '/business/customers', icon: Users, comingSoon: true },
          ],
        },
        {
          title: 'BUSINESS ANALYTICS',
          items: [
            { label: 'Overview', to: '/business/analytics/overview', icon: BarChart3 },
            { label: 'Customer Insights', to: '/business/analytics/customers', icon: Users },
            { label: 'Loyalty Performance', to: '/business/analytics/loyalty', icon: CreditCard },
            { label: 'Promotions & Coupons', to: '/business/analytics/promotions', icon: Tag },
            { label: 'Referral Performance', to: '/business/analytics/referrals', icon: Share2 },
            { label: 'Branch Comparison', to: '/business/analytics/branches', icon: Building2 },
            { label: 'Reports & Export', to: '/business/analytics/reports', icon: FileSpreadsheet },
          ],
        },
        {
          title: 'SYSTEM',
          items: [
            { label: 'Notifications', to: '/business/notifications', icon: Bell, badgeCount: unreadCount },
            { label: 'Activity Logs', to: '/business/activity', icon: History },
            { label: 'Settings', to: '/business/settings', icon: Settings },
          ],
        },
        {
          title: 'ACCOUNT',
          items: [{ label: 'My Profile', to: '/settings#profile', icon: UserCircle }],
        },
      ]
    : [
        {
          title: 'COUNTER',
          items: [
            { label: 'QR Scanner', to: '/business/scanner', icon: QrCode },
            { label: 'Stamp History', to: '/business/scanner/history', icon: History, matchPrefix: '/business/scanner/history' },
            { label: 'Redeem Rewards', to: '/business/rewards/redeem', icon: Gift, matchPrefix: '/business/rewards/redeem' },
            { label: 'Redemptions', to: '/business/rewards/redemptions', icon: History, matchPrefix: '/business/rewards/redemptions' },
            { label: 'Redeem Coupon', to: '/business/coupons/redeem', icon: Ticket, matchPrefix: '/business/coupons/redeem' },
            { label: 'Coupon Ledger', to: '/business/coupons/redemptions', icon: History, matchPrefix: '/business/coupons/redemptions' },
          ],
        },
        {
          title: 'ACCOUNT',
          items: [{ label: 'My Profile', to: '/settings#profile', icon: UserCircle }],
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
        description: 'You have been logged out safely.',
      });
      navigate('/login', { replace: true });
    } catch {
      showToast({ type: 'error', title: 'Could not sign out', description: 'Please try again.' });
    } finally {
      setLoggingOut(false);
      setLogoutOpen(false);
    }
  };

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Owner';

  const renderNavGroups = (isCollapsed: boolean, closeMobile = false) => (
    <nav aria-label="Business Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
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
                title={isCollapsed ? `${item.label}${item.comingSoon ? ' (Coming Soon)' : ''}` : undefined}
                onClick={() => closeMobile && setMobileOpen(false)}
                className={cn(
                  'group relative flex items-center gap-3 rounded-[10px] text-sm font-medium transition-colors',
                  isCollapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2',
                  active
                    ? 'bg-[#D1FAE5]/80 text-[#064E3B] dark:bg-[#1A3B2E] dark:text-[#A7F3D0]'
                    : item.comingSoon
                      ? 'text-[#64748B] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#7E968C] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26]'
                      : 'text-[#475569] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26]'
                )}
              >
                <Icon
                  className={cn(
                    'w-[18px] h-[18px] shrink-0',
                    active
                      ? 'text-[#087F5B] dark:text-[#34D399]'
                      : item.comingSoon
                        ? 'opacity-65'
                        : 'text-[#64748B] group-hover:text-[#14251F] dark:text-[#8BA399] dark:group-hover:text-[#EDF4F0]'
                  )}
                />
                {!isCollapsed && (
                  <>
                    <span className="truncate flex-1">{item.label}</span>
                    {item.comingSoon && (
                      <span className="text-[10px] font-medium text-[#64748B] dark:text-[#7E968C] shrink-0">
                        Soon
                      </span>
                    )}
                    {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                      <span className="text-[11px] font-bold tabular-nums text-[#064E3B] dark:text-[#A7F3D0] bg-[#D1FAE5] dark:bg-[#1A3B2E] px-1.5 py-0.5 rounded-[6px] shrink-0">
                        {item.badgeCount}
                      </span>
                    )}
                  </>
                )}
                {isCollapsed && typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span
                    aria-label={`${item.badgeCount} unread notifications`}
                    className="w-2 h-2 rounded-full bg-[#087F5B] absolute top-1.5 right-1.5"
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
          collapsed ? 'lg:w-[76px]' : 'lg:w-[268px]'
        )}
      >
        <div
          className={cn(
            'h-[72px] flex items-center border-b border-[#E2E8E4] dark:border-[#233830]',
            collapsed ? 'justify-center px-2' : 'justify-between px-5'
          )}
        >
          {collapsed ? (
            <Link to="/business/dashboard" aria-label="SulitNgani Business">
              <div className="w-9 h-9 rounded-[10px] bg-[#087F5B] text-white font-extrabold text-sm flex items-center justify-center">
                SN
              </div>
            </Link>
          ) : (
            <Link to="/business/dashboard" aria-label="SulitNgani Business">
              <Logo size="sm" />
            </Link>
          )}
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-[8px] text-[#64748B] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#94ABA0] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Business Identity Strip */}
        {!collapsed && business && (
          <div className="px-4 py-3 border-b border-[#EEF2EF] dark:border-[#1E312A] flex items-center gap-3">
            <Avatar name={business.business_name} src={business.logo_url} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#14251F] dark:text-[#EDF4F0] truncate">
                {business.business_name}
              </p>
              <p className="text-[11px] text-[#087F5B] dark:text-[#34D399] font-medium truncate">
                {planInfo?.plan?.name || business.subscription_plan} Plan
              </p>
            </div>
          </div>
        )}

        {collapsed && (
          <div className="pt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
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
            className={cn(
              'w-full flex items-center gap-3 rounded-[10px] text-sm font-medium text-[#475569] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26] transition-colors cursor-pointer',
              collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2'
            )}
          >
            {resolvedTheme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            {!collapsed && <span>{resolvedTheme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>}
          </button>
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            className={cn(
              'w-full flex items-center gap-3 rounded-[10px] text-sm font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1414] transition-colors cursor-pointer',
              collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2'
            )}
          >
            <LogOut className="w-[18px] h-[18px]" />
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
          <aside className="relative z-10 w-[285px] max-w-[85vw] flex flex-col bg-white dark:bg-[#111E19] border-r border-[#E2E8E4] dark:border-[#233830] shadow-xl">
            <div className="h-[72px] px-5 flex items-center justify-between border-b border-[#E2E8E4] dark:border-[#233830]">
              <Logo size="sm" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close sidebar"
                className="p-2 rounded-lg text-[#64748B] hover:text-[#14251F] dark:text-[#94ABA0]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {business && (
              <div className="px-4 py-3 border-b border-[#EEF2EF] dark:border-[#1E312A] flex items-center gap-3">
                <Avatar name={business.business_name} src={business.logo_url} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold truncate">{business.business_name}</p>
                  <p className="text-[11px] text-[#087F5B] dark:text-[#34D399] font-medium truncate">
                    {planInfo?.plan?.name || business.subscription_plan} Plan
                  </p>
                </div>
              </div>
            )}
            {renderNavGroups(false, true)}
            <div className="p-3 border-t border-[#E2E8E4] dark:border-[#233830] space-y-1">
              <button
                type="button"
                onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium text-[#475569] dark:text-[#A9BCB3]"
              >
                {resolvedTheme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
                <span>{resolvedTheme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setLogoutOpen(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium text-[#DC2626] dark:text-[#F87171]"
              >
                <LogOut className="w-[18px] h-[18px]" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div
        className={cn(
          'flex-1 flex flex-col min-w-0 transition-[padding] duration-200',
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-[268px]'
        )}
      >
        <header className="sticky top-0 z-30 h-[72px] bg-white/90 dark:bg-[#111E19]/90 backdrop-blur-md border-b border-[#E2E8E4] dark:border-[#233830] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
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

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden md:block">
              <BranchSelector />
            </div>

            {/* Notification dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Open notifications"
                className="relative p-2 rounded-[10px] text-[#475569] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26] cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#DC2626]" />
                )}
              </button>
              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} aria-hidden="true" />
                  <div className="absolute right-0 mt-2 w-[300px] sm:w-[340px] z-50 bg-white dark:bg-[#14231E] border border-[#E2E8E4] dark:border-[#233830] rounded-[14px] shadow-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#EEF2EF] dark:border-[#1E312A] flex items-center justify-between">
                      <span className="text-xs font-bold text-[#14251F] dark:text-[#EDF4F0]">
                        Notifications ({unreadCount} unread)
                      </span>
                      <Link
                        to="/business/notifications"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
                      >
                        View all
                      </Link>
                    </div>
                    <div className="max-h-[280px] overflow-y-auto divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                      {myNotifications.length === 0 ? (
                        <p className="p-4 text-xs text-[#64748B] dark:text-[#94ABA0] text-center">
                          No notifications yet.
                        </p>
                      ) : (
                        myNotifications.slice(0, 5).map((n) => (
                          <div
                            key={n.id}
                            className={cn(
                              'px-4 py-3 text-xs space-y-0.5',
                              !n.read && 'bg-[#D1FAE5]/20 dark:bg-[#132920]'
                            )}
                          >
                            <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">{n.title}</p>
                            <p className="text-[#64748B] dark:text-[#94ABA0] line-clamp-2">{n.message}</p>
                            <p className="text-[10px] text-[#64748B]/80 tabular-nums">
                              {formatManilaDateTime(n.created_at)}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle color theme"
              className="p-2 rounded-[10px] text-[#475569] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26] cursor-pointer"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              to="/settings#profile"
              className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-[12px] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26]"
            >
              <Avatar name={business?.business_name || displayName} src={business?.logo_url || profile?.avatar_url} size="sm" />
              <span className="hidden xl:inline text-xs font-semibold max-w-[120px] truncate">
                {displayName}
              </span>
            </Link>
          </div>
        </header>

        {/* Mobile branch selector strip */}
        <div className="md:hidden px-4 pt-3 flex justify-end">
          <BranchSelector />
        </div>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-[1320px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={() => void handleLogout()}
        title="Log out of SulitNgani?"
        description="You will need to sign in again to manage your business."
        confirmLabel="Log Out"
        destructive
        loading={loggingOut}
      />
    </div>
  );
}
