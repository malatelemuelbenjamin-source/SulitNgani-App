import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, LayoutGrid, List, Search, Wallet } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import { CustomerWalletCard } from '@/src/components/customer/CustomerWalletCard';
import {
  CustomerEmptyState,
  CustomerLoadingSkeleton,
} from '@/src/components/customer/CustomerFeedback';
import { ErrorState, PageHeader } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { Select } from '@/src/components/ui/FormControls';
import { useAuth } from '@/src/contexts/AuthContext';
import { useCustomerData } from '@/src/hooks/useCustomerData';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { cn } from '@/src/lib/utilities/helpers';
import type { CustomerWalletStatus } from '@/src/types/customer';

export function CustomerWalletPage() {
  const { user } = useAuth();
  const { walletCards, loading, error, reload } = useCustomerData(user?.id);

  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [businessFilter, setBusinessFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CustomerWalletStatus>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'expiration'>('recent');

  useDocumentMeta({
    title: 'My Loyalty Wallet | SulitNgani',
    description: 'All your digital loyalty cards in one place.',
    noIndex: true,
  });

  const businessOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of walletCards) {
      map.set(c.wallet_card.business_id, c.business_name);
    }
    return [
      { value: 'all', label: 'All businesses' },
      ...Array.from(map.entries()).map(([value, label]) => ({ value, label })),
    ];
  }, [walletCards]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return walletCards
      .filter((card) => {
        if (businessFilter !== 'all' && card.wallet_card.business_id !== businessFilter) {
          return false;
        }
        if (statusFilter !== 'all' && card.status !== statusFilter) {
          return false;
        }
        if (q) {
          const hay = `${card.business_name} ${card.campaign_name} ${card.business_municipality}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'expiration') {
          if (!a.ends_at && !b.ends_at) return 0;
          if (!a.ends_at) return 1;
          if (!b.ends_at) return -1;
          return a.ends_at.localeCompare(b.ends_at);
        }
        return b.wallet_card.enrolled_at.localeCompare(a.wallet_card.enrolled_at);
      });
  }, [walletCards, businessFilter, statusFilter, search, sortBy]);

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'Customer', to: '/customer/dashboard' },
        { label: 'My Loyalty Wallet' },
      ]}
    >
      <div className="space-y-6">
        <PageHeader
          title="My Loyalty Wallet"
          description="All your digital loyalty cards in one place."
          action={
            <Link to="/customer/explore">
              <Button variant="primary" size="sm" leftIcon={<Compass className="w-4 h-4" />}>
                Explore Businesses
              </Button>
            </Link>
          }
        />

        {error && (
          <ErrorState
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void reload()}>
                Retry
              </Button>
            }
          />
        )}

        {walletCards.length > 0 && (
          <div className="rounded-[18px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-4 space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search cards or businesses..."
                  aria-label="Search loyalty cards"
                  className="w-full h-11 pl-9 pr-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0B1512] text-sm text-[#14251F] dark:text-[#EDF4F0] placeholder:text-[#64748B] focus:outline-none focus:border-[#087F5B]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:w-auto">
                <Select
                  label=""
                  aria-label="Filter by business"
                  value={businessFilter}
                  onChange={(e) => setBusinessFilter(e.target.value)}
                  options={businessOptions}
                />
                <Select
                  label=""
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | CustomerWalletStatus)}
                  options={[
                    { value: 'all', label: 'All statuses' },
                    { value: 'active', label: 'Active' },
                    { value: 'expired', label: 'Expired' },
                    { value: 'unavailable', label: 'Unavailable' },
                    { value: 'archived', label: 'Archived' },
                  ]}
                />
                <Select
                  label=""
                  aria-label="Sort cards"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'recent' | 'expiration')}
                  options={[
                    { value: 'recent', label: 'Recently added' },
                    { value: 'expiration', label: 'Expiration date' },
                  ]}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <p className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                Showing {filtered.length} of {walletCards.length} card{walletCards.length === 1 ? '' : 's'}
              </p>
              <div
                role="group"
                aria-label="Wallet layout toggle"
                className="inline-flex items-center p-0.5 rounded-[10px] bg-[#E9EFEC] dark:bg-[#192B24] border border-[#DCE4DF] dark:border-[#233830]"
              >
                <button
                  type="button"
                  onClick={() => setView('grid')}
                  aria-pressed={view === 'grid'}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-xs font-semibold cursor-pointer',
                    view === 'grid'
                      ? 'bg-white dark:bg-[#111E19] text-[#14251F] dark:text-[#EDF4F0] shadow-xs'
                      : 'text-[#64748B] dark:text-[#94ABA0]'
                  )}
                >
                  <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => setView('list')}
                  aria-pressed={view === 'list'}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-xs font-semibold cursor-pointer',
                    view === 'list'
                      ? 'bg-white dark:bg-[#111E19] text-[#14251F] dark:text-[#EDF4F0] shadow-xs'
                      : 'text-[#64748B] dark:text-[#94ABA0]'
                  )}
                >
                  <List className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>List</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <CustomerLoadingSkeleton count={3} />
        ) : walletCards.length === 0 ? (
          <CustomerEmptyState
            icon={<Wallet className="w-6 h-6" aria-hidden="true" />}
            title="Your wallet is empty."
            description="Discover participating businesses and add your first digital loyalty card."
            action={
              <Link to="/customer/explore">
                <Button variant="primary" size="sm" leftIcon={<Compass className="w-4 h-4" />}>
                  Explore Businesses
                </Button>
              </Link>
            }
          />
        ) : filtered.length === 0 ? (
          <CustomerEmptyState
            icon={<Search className="w-6 h-6" aria-hidden="true" />}
            title="No matching loyalty cards"
            description="Try adjusting your search or filter selections."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setBusinessFilter('all');
                  setStatusFilter('all');
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : view === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((card) => (
              <CustomerWalletCard key={card.wallet_card.id} card={card} view="grid" />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((card) => (
              <CustomerWalletCard key={card.wallet_card.id} card={card} view="list" />
            ))}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
