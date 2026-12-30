import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Moon, Sun } from 'lucide-react';
import { Logo } from '@/src/components/branding/Logo';
import { Avatar, Breadcrumb, type BreadcrumbItem } from '@/src/components/ui/Feedback';
import { ConfirmDialog } from '@/src/components/ui/Modal';
import { CustomerSidebar } from '@/src/components/customer/CustomerSidebar';
import { CustomerBottomNavigation } from '@/src/components/customer/CustomerBottomNavigation';
import { useAuth } from '@/src/contexts/AuthContext';
import { useTheme } from '@/src/contexts/ThemeContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useCustomerData } from '@/src/hooks/useCustomerData';
import { listCustomerRewardsSync } from '@/src/services/reward/rewardEligibilityService';
import { getRewardDataMode } from '@/src/services/reward/rewardStorage';

export function CustomerLayout({
  breadcrumbs,
  children,
}: {
  breadcrumbs: BreadcrumbItem[];
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  const { user, profile, isLocalMode, signOut } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { showToast } = useToast();
  const { profile: customerProfile, unreadCount } = useCustomerData(user?.id);
  const availableRewardsCount =
    user?.id && getRewardDataMode() === 'local'
      ? listCustomerRewardsSync(user.id).filter(
          (r) => r.status === 'AVAILABLE' || r.status === 'CLAIM_IN_PROGRESS'
        ).length
      : 0;

  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const displayName =
    customerProfile?.full_name ||
    profile?.full_name ||
    user?.email?.split('@')[0] ||
    'Member';
  const avatarUrl = customerProfile?.avatar_url || profile?.avatar_url || null;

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
      showToast({
        type: 'error',
        title: 'Could not sign out',
        description: 'Please try again.',
      });
    } finally {
      setLoggingOut(false);
      setLogoutOpen(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F7F9F7] text-[#14251F] dark:bg-[#0B1512] dark:text-[#EDF4F0]">
      <CustomerSidebar
        unreadCount={unreadCount}
        onRequestLogout={() => setLogoutOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0 lg:pl-[256px]">
        <header className="sticky top-0 z-30 h-[56px] lg:h-[68px] bg-white/90 dark:bg-[#111E19]/90 backdrop-blur-md border-b border-[#E2E8E4] dark:border-[#233830] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/customer/dashboard" className="lg:hidden shrink-0" aria-label="SulitNgani home">
              <Logo size="sm" variant="icon" />
            </Link>
            <div className="min-w-0 truncate">
              <Breadcrumb items={breadcrumbs} />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isLocalMode && (
              <span className="hidden md:inline text-xs font-medium text-[#64748B] dark:text-[#8BA399] whitespace-nowrap">
                Local dev storage
              </span>
            )}
            <Link
              to="/customer/notifications"
              aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
              className="lg:hidden relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[10px] text-[#475569] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26] transition-colors"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums absolute top-1 right-1">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label={
                resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
              }
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[10px] text-[#475569] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26] transition-colors cursor-pointer"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <Link
              to="/customer/profile"
              className="flex items-center gap-2 pl-1 pr-1.5 py-1 rounded-[12px] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26] transition-colors min-h-[40px]"
            >
              <Avatar name={displayName} src={avatarUrl} size="sm" />
              <span className="hidden sm:inline text-sm font-medium text-[#14251F] dark:text-[#EDF4F0] max-w-[140px] truncate">
                {displayName}
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:py-8 max-w-[1200px] w-full mx-auto">
          {children}
        </main>
      </div>

      <CustomerBottomNavigation
        unreadCount={unreadCount}
        availableRewardsCount={availableRewardsCount}
      />

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={() => void handleLogout()}
        title="Log out of SulitNgani?"
        description="You will need to sign in again to access your loyalty wallet."
        confirmLabel="Log Out"
        destructive
        loading={loggingOut}
      />
    </div>
  );
}
