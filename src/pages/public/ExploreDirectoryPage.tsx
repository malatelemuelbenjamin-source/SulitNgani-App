import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, MapPin, Store, Plus, Tag, CheckCircle2 } from 'lucide-react';
import { PublicLayout } from '@/src/components/layout/PublicLayout';
import { Card } from '@/src/components/ui/Card';
import { Input, Select } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { Avatar, EmptyState } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { BUSINESS_CATEGORIES, MARINDUQUE_MUNICIPALITIES } from '@/src/config/constants';
import { localJoinLoyaltyProgram } from '@/src/services/localDb';

export function ExploreDirectoryPage() {
  const navigate = useNavigate();
  const { user, roles } = useAuth();
  const db = useLocalDb();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [municipality, setMunicipality] = useState('all');
  const [category, setCategory] = useState('all');

  useDocumentMeta({
    title: 'Explore Local Businesses | SulitNgani',
    description: 'Discover approved participating businesses and digital loyalty cards across Marinduque.',
  });

  const activeBusinesses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.businesses.filter((b) => {
      if (b.status !== 'active') return false;
      if (municipality !== 'all' && b.municipality !== municipality) return false;
      if (category !== 'all' && b.category !== category) return false;
      if (!q) return true;
      return (
        b.business_name.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.municipality.toLowerCase().includes(q) ||
        (b.description || '').toLowerCase().includes(q)
      );
    });
  }, [db.businesses, search, municipality, category]);

  const handleJoin = (programId: string, cardTitle: string) => {
    if (!user) {
      navigate('/register/customer');
      return;
    }
    if (!roles.includes('customer')) {
      showToast({
        type: 'info',
        title: 'Customer account needed',
        description: 'Sign in with a Customer account to join loyalty cards.',
      });
      return;
    }
    try {
      localJoinLoyaltyProgram(user.id, programId);
      showToast({
        type: 'success',
        title: 'Card added to wallet',
        description: `${cardTitle} is now in your Loyalty Wallet.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not join card',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
        <div className="max-w-2xl space-y-3">
          <p className="text-sm font-semibold text-[#087F5B] dark:text-[#34D399]">
            Business Discovery Directory
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            Participating local businesses
          </h1>
          <p className="text-base text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
            Browse verified businesses across Marinduque, discover active coupons, and join digital
            stamp cards directly into your wallet.
          </p>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 bottom-3.5 pointer-events-none" />
            <Input
              label="Search businesses"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, category, or town..."
              className="pl-10"
            />
          </div>
          <div className="md:col-span-3">
            <Select
              label="Municipality"
              value={municipality}
              onChange={(e) => setMunicipality(e.target.value)}
              options={[
                { value: 'all', label: 'All Municipalities' },
                ...MARINDUQUE_MUNICIPALITIES.map((m) => ({ value: m, label: m })),
              ]}
            />
          </div>
          <div className="md:col-span-3">
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={[
                { value: 'all', label: 'All Categories' },
                ...BUSINESS_CATEGORIES.map((c) => ({ value: c, label: c })),
              ]}
            />
          </div>
        </div>

        {activeBusinesses.length === 0 ? (
          <EmptyState
            icon={<Store className="w-6 h-6" />}
            title="No approved businesses listed yet"
            description="Register a business and approve it from the Super Admin Console so it appears here for customers to join."
            action={
              <Link to="/register/business">
                <Button variant="primary" size="sm">
                  Register Your Business
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {activeBusinesses.map((biz) => {
              const cards = db.loyalty_programs.filter(
                (p) => p.business_id === biz.id && p.is_active
              );
              const promos = db.promotions.filter(
                (p) => p.business_id === biz.id && p.is_active
              );

              return (
                <Card key={biz.id} className="space-y-5">
                  <div className="flex items-start gap-4">
                    <Avatar name={biz.business_name} src={biz.logo_url} size="lg" />
                    <div className="min-w-0 space-y-1">
                      <h2 className="text-lg font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0] truncate">
                        {biz.business_name}
                      </h2>
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                        {biz.category} ·{' '}
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {biz.municipality}, {biz.province}
                        </span>
                      </p>
                      {biz.description && (
                        <p className="text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed pt-1">
                          {biz.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {cards.length > 0 && (
                    <div className="space-y-2.5 pt-3 border-t border-[#E2E8E4] dark:border-[#233830]">
                      <p className="text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                        Active Loyalty Cards
                      </p>
                      {cards.map((card) => {
                        const alreadyJoined =
                          user &&
                          db.enrollments.some(
                            (e) => e.customer_id === user.id && e.program_id === card.id
                          );
                        return (
                          <div
                            key={card.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-[12px] bg-[#F7F9F7] dark:bg-[#0F1C18]"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0] truncate">
                                {card.title}
                              </p>
                              <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                                {card.target_stamps} stamps → {card.reward_title}
                              </p>
                            </div>
                            {alreadyJoined ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] dark:text-[#4ADE80] shrink-0">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                In Wallet
                              </span>
                            ) : (
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => handleJoin(card.id, card.title)}
                                leftIcon={<Plus className="w-3.5 h-3.5" />}
                              >
                                Join Card
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {promos.length > 0 && (
                    <div className="space-y-2 pt-3 border-t border-[#E2E8E4] dark:border-[#233830]">
                      <p className="text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0] flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-[#F5B942]" />
                        Active Promotions
                      </p>
                      <div className="space-y-1.5">
                        {promos.map((promo) => (
                          <div key={promo.id} className="flex items-center justify-between gap-3 text-xs">
                            <span className="font-medium text-[#475569] dark:text-[#A9BCB3]">
                              {promo.title} ({promo.discount_label})
                            </span>
                            <span className="font-mono font-semibold text-[#064E3B] dark:text-[#A7F3D0]">
                              {promo.coupon_code}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
