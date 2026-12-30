import { Link, useLocation } from 'react-router-dom';
import {
  Bell,
  Compass,
  Gift,
  LayoutDashboard,
  LogOut,
  Settings,
  Share2,
  Tag,
  Ticket,
  User,
  Wallet,
} from 'lucide-react';
import { Logo } from '@/src/components/branding/Logo';
import { cn } from '@/src/lib/utilities/helpers';

const SIDEBAR_ITEMS = [
  { label: 'Dashboard', to: '/customer/dashboard', matchPrefix: '/customer/dashboard', icon: LayoutDashboard },
  { label: 'My Wallet', to: '/customer/wallet', matchPrefix: '/customer/wallet', icon: Wallet },
  { label: 'Rewards', to: '/customer/rewards', matchPrefix: '/customer/rewards', icon: Gift },
  { label: 'Promotions', to: '/customer/promotions', matchPrefix: '/customer/promotions', icon: Tag },
  { label: 'My Coupons', to: '/customer/coupons', matchPrefix: '/customer/coupons', icon: Ticket },
  { label: 'Referrals', to: '/customer/referrals', matchPrefix: '/customer/referrals', icon: Share2 },
  { label: 'Explore Businesses', to: '/customer/explore', matchPrefix: '/customer/explore', icon: Compass },
  { label: 'Notifications', to: '/customer/notifications', matchPrefix: '/customer/notifications', icon: Bell },
  { label: 'My Profile', to: '/customer/profile', matchPrefix: '/customer/profile', icon: User },
  { label: 'Settings', to: '/customer/settings', matchPrefix: '/customer/settings', icon: Settings },
] as const;

export function CustomerSidebar({
  unreadCount = 0,
  onRequestLogout,
}: {
  unreadCount?: number;
  onRequestLogout: () => void;
}) {
  const location = useLocation();

  return (
    <aside className="hidden lg:flex lg:w-[256px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19]">
      <div className="h-[68px] px-5 flex items-center border-b border-[#E2E8E4] dark:border-[#233830]">
        <Link to="/customer/dashboard" aria-label="SulitNgani customer home">
          <Logo size="sm" />
        </Link>
      </div>

      <div className="px-5 pt-5 pb-2">
        <p className="text-xs font-medium text-[#64748B] dark:text-[#8BA399]">Customer Wallet</p>
      </div>

      <nav aria-label="Customer navigation" className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            location.pathname === item.to ||
            location.pathname.startsWith(`${item.matchPrefix}/`) ||
            (item.to === '/customer/explore' &&
              (location.pathname.startsWith('/customer/businesses/') ||
                location.pathname.startsWith('/customer/loyalty-cards/')));

          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center justify-between gap-2 px-3 py-2.5 rounded-[10px] text-sm font-medium transition-colors whitespace-nowrap',
                active
                  ? 'bg-[#D1FAE5]/75 text-[#064E3B] dark:bg-[#1A3B2E] dark:text-[#A7F3D0]'
                  : 'text-[#475569] hover:text-[#14251F] hover:bg-[#F1F5F3] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26]'
              )}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.to === '/customer/notifications' && unreadCount > 0 && (
                <span className="text-xs font-semibold tabular-nums text-[#DC2626] dark:text-[#F87171]">
                  {unreadCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#E2E8E4] dark:border-[#233830]">
        <button
          type="button"
          onClick={onRequestLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1414] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}
