import { Link, useLocation } from 'react-router-dom';
import { Compass, Gift, Home, User, Wallet } from 'lucide-react';
import { cn } from '@/src/lib/utilities/helpers';

const MOBILE_TABS = [
  { label: 'Home', to: '/customer/dashboard', matchPrefix: '/customer/dashboard', icon: Home },
  { label: 'Wallet', to: '/customer/wallet', matchPrefix: '/customer/wallet', icon: Wallet },
  { label: 'Rewards', to: '/customer/rewards', matchPrefix: '/customer/rewards', icon: Gift },
  { label: 'Explore', to: '/customer/explore', matchPrefix: '/customer/explore', icon: Compass },
  { label: 'Profile', to: '/customer/profile', matchPrefix: '/customer/profile', icon: User },
] as const;

export function CustomerBottomNavigation({
  unreadCount: _unreadCount = 0,
  availableRewardsCount = 0,
}: {
  unreadCount?: number;
  availableRewardsCount?: number;
}) {
  void _unreadCount;
  const location = useLocation();

  return (
    <nav
      aria-label="Customer mobile navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#111E19]/95 backdrop-blur-md border-t border-[#E2E8E4] dark:border-[#233830] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            location.pathname === tab.to ||
            location.pathname.startsWith(`${tab.matchPrefix}/`) ||
            (tab.to === '/customer/explore' &&
              (location.pathname.startsWith('/customer/businesses/') ||
                location.pathname.startsWith('/customer/loyalty-cards/')));

          return (
            <Link
              key={tab.to}
              to={tab.to}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] min-w-[44px] px-1 transition-colors whitespace-nowrap',
                active
                  ? 'text-[#087F5B] dark:text-[#34D399]'
                  : 'text-[#64748B] dark:text-[#8BA399] hover:text-[#14251F] dark:hover:text-[#EDF4F0]'
              )}
            >
              <span className="relative inline-flex items-center justify-center">
                <Icon className="w-[20px] h-[20px]" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                {tab.to === '/customer/rewards' && availableRewardsCount > 0 && (
                  <span className="ml-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#087F5B] text-white text-[10px] font-bold flex items-center justify-center tabular-nums absolute -top-1.5 -right-2.5">
                    {availableRewardsCount > 9 ? '9+' : availableRewardsCount}
                  </span>
                )}
              </span>
              <span className={cn('text-[10px] tracking-tight', active ? 'font-bold' : 'font-medium')}>
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
