import { useState } from 'react';
import { Tag, Plus, Trash2, Power } from 'lucide-react';
import { BusinessLayout } from '@/src/components/layout/DashboardLayouts';
import { Card } from '@/src/components/ui/Card';
import { Input, Select, Textarea } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, ErrorState, PageHeader, StatusLabel } from '@/src/components/ui/Feedback';
import { Modal } from '@/src/components/ui/Modal';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  localCreatePromotion,
  localDeletePromotion,
  localTogglePromotion,
} from '@/src/services/localDb';
import type { PromotionType } from '@/src/types/database';
import { formatShortDate } from '@/src/lib/utilities/helpers';

export function BusinessPromotionsPage() {
  const { user, business } = useAuth();
  const db = useLocalDb();
  const { showToast } = useToast();

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [promoType, setPromoType] = useState<PromotionType>('discount_percent');
  const [discountLabel, setDiscountLabel] = useState('10% OFF');
  const [couponCode, setCouponCode] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Promotions & Coupons | SulitNgani',
    description: 'Create and manage coupons and promotional campaigns.',
    noIndex: true,
  });

  const promos = business
    ? db.promotions.filter((p) => p.business_id === business.id)
    : [];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !business) return;
    setError(null);
    if (title.trim().length < 2 || discountLabel.trim().length < 2) {
      setError('Please enter a promotion title and offer label.');
      return;
    }
    try {
      localCreatePromotion(user.id, business.id, {
        title,
        description: description || discountLabel,
        promo_type: promoType,
        coupon_code: couponCode,
        discount_label: discountLabel,
        expires_at: expiresAt || null,
      });
      setTitle('');
      setDescription('');
      setCouponCode('');
      setExpiresAt('');
      setOpen(false);
      showToast({ type: 'success', title: 'Promotion created' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create promotion.');
    }
  };

  return (
    <BusinessLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Promotions' },
      ]}
    >
      <div className="space-y-8">
        <PageHeader
          title="Promotions & Coupons"
          description="Publish limited-time offers and coupon codes visible to customers in the Explore Directory."
          action={
            business && (
              <Button variant="primary" size="sm" onClick={() => setOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>
                Create Promotion
              </Button>
            )
          }
        />

        {promos.length === 0 ? (
          <EmptyState
            icon={<Tag className="w-6 h-6" />}
            title="No promotions yet"
            description="Create a discount coupon, free item offer, or double-stamp promo for your customers."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {promos.map((promo) => (
              <Card key={promo.id} className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399]">
                      {promo.discount_label}
                    </p>
                    <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                      {promo.title}
                    </h2>
                  </div>
                  <StatusLabel status={promo.is_active ? 'active' : 'suspended'} />
                </div>
                <p className="text-sm text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
                  {promo.description}
                </p>
                <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E2E8E4] dark:border-[#233830]">
                  <span className="font-mono font-semibold text-[#064E3B] dark:text-[#A7F3D0]">
                    Code: {promo.coupon_code}
                  </span>
                  <span className="text-[#64748B] dark:text-[#94ABA0]">
                    {promo.expires_at ? `Ends ${formatShortDate(promo.expires_at)}` : 'No expiry'}
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => user && localTogglePromotion(user.id, promo.id)}
                    leftIcon={<Power className="w-3.5 h-3.5" />}
                  >
                    {promo.is_active ? 'Pause' : 'Activate'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (!user) return;
                      localDeletePromotion(user.id, promo.id);
                      showToast({ type: 'info', title: 'Promotion removed' });
                    }}
                    aria-label="Delete promotion"
                  >
                    <Trash2 className="w-4 h-4 text-[#DC2626]" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New Promotion"
        description="Offer a coupon or special bonus to returning customers."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && <ErrorState description={error} />}
          <Input
            label="Promotion title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Weekend Double Stamp"
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Offer type"
              value={promoType}
              onChange={(e) => setPromoType(e.target.value as PromotionType)}
              options={[
                { value: 'discount_percent', label: 'Percentage Discount' },
                { value: 'free_item', label: 'Free Item' },
                { value: 'bonus_stamp', label: 'Bonus Stamp' },
              ]}
            />
            <Input
              label="Offer label"
              value={discountLabel}
              onChange={(e) => setDiscountLabel(e.target.value)}
              placeholder="e.g., 15% OFF"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Coupon code (optional)"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="Auto-generated if blank"
            />
            <Input
              label="Expiry date (optional)"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </div>
          <Textarea
            label="Details"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe how customers can use this promo."
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Publish Promotion
            </Button>
          </div>
        </form>
      </Modal>
    </BusinessLayout>
  );
}
