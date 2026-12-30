import { useState } from 'react';
import { Gift, CheckCircle2 } from 'lucide-react';
import { BusinessLayout, CustomerLayout } from '@/src/components/layout/DashboardLayouts';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, ErrorState, PageHeader, StatusLabel } from '@/src/components/ui/Feedback';
import { QRCodeDisplay } from '@/src/components/branding/QRCodeDisplay';
import { Modal } from '@/src/components/ui/Modal';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { localRedeemVoucher } from '@/src/services/localDb';
import { formatShortDate } from '@/src/lib/utilities/helpers';
import type { RewardVoucher } from '@/src/types/database';

export function BusinessRewardsPage() {
  const { user, business } = useAuth();
  const db = useLocalDb();
  const { showToast } = useToast();

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Reward Redemption | SulitNgani',
    description: 'Verify and redeem unlocked customer reward vouchers.',
    noIndex: true,
  });

  const vouchers = business
    ? db.reward_vouchers.filter((v) => v.business_id === business.id)
    : [];

  const handleRedeem = (targetCodeOrId: string) => {
    if (!user || !business) return;
    setError(null);
    try {
      const redeemed = localRedeemVoucher(user.id, business.id, targetCodeOrId);
      setCode('');
      showToast({
        type: 'success',
        title: 'Reward redeemed',
        description: `${redeemed.reward_title} (${redeemed.redemption_code}) marked as redeemed.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to redeem voucher.');
    }
  };

  return (
    <BusinessLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Rewards' },
      ]}
    >
      <div className="space-y-8">
        <PageHeader
          title="Reward Redemption"
          description="Verify and fulfill reward vouchers unlocked by your customers."
        />

        <Card className="max-w-xl space-y-4">
          <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
            Redeem by Voucher Code
          </h2>
          {error && <ErrorState description={error} />}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleRedeem(code);
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <Input
              placeholder="RWD-XXXXXX"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
            <Button type="submit" variant="primary" className="shrink-0">
              Redeem Reward
            </Button>
          </form>
        </Card>

        {vouchers.length === 0 ? (
          <EmptyState
            icon={<Gift className="w-6 h-6" />}
            title="No reward vouchers yet"
            description="When customers finish a loyalty card in QR Scanner, their unlocked reward vouchers will appear here."
          />
        ) : (
          <Card padding="none" className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E8E4] dark:border-[#233830] text-xs font-semibold text-[#64748B] dark:text-[#94ABA0]">
                  <th className="py-3.5 px-5">Reward</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Code</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E4] dark:divide-[#233830]">
                {vouchers.map((v) => {
                  const customer = db.profiles.find((p) => p.id === v.customer_id);
                  return (
                    <tr key={v.id}>
                      <td className="py-3.5 px-5 font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                        {v.reward_title}
                      </td>
                      <td className="py-3.5 px-4 text-[#475569] dark:text-[#A9BCB3]">
                        {customer?.full_name || 'Customer'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#064E3B] dark:text-[#A7F3D0]">
                        {v.redemption_code}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusLabel status={v.status === 'redeemed' ? 'verified' : 'pending'} />
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {v.status === 'unlocked' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleRedeem(v.id)}
                            leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          >
                            Mark Redeemed
                          </Button>
                        ) : (
                          <span className="text-xs text-[#64748B] tabular-nums">
                            {formatShortDate(v.redeemed_at)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </BusinessLayout>
  );
}

export function CustomerRewardsPage() {
  const { user } = useAuth();
  const db = useLocalDb();
  const [selectedVoucher, setSelectedVoucher] = useState<RewardVoucher | null>(null);

  useDocumentMeta({
    title: 'My Rewards | SulitNgani',
    description: 'View unlocked reward vouchers and show them for redemption.',
    noIndex: true,
  });

  const vouchers = user
    ? db.reward_vouchers.filter((v) => v.customer_id === user.id)
    : [];

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'Customer', to: '/customer/dashboard' },
        { label: 'My Rewards' },
      ]}
    >
      <div className="space-y-8">
        <PageHeader
          title="My Rewards"
          description="Show your unlocked voucher QR code to the cashier to claim your reward."
        />

        {vouchers.length === 0 ? (
          <EmptyState
            icon={<Gift className="w-6 h-6" />}
            title="No rewards unlocked yet"
            description="Complete the stamps on any digital loyalty card to automatically unlock reward vouchers."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {vouchers.map((v) => {
              const biz = db.businesses.find((b) => b.id === v.business_id);
              return (
                <Card key={v.id} className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                        {biz?.business_name || 'Participating Business'}
                      </p>
                      <h2 className="text-lg font-bold text-[#14251F] dark:text-[#EDF4F0]">
                        {v.reward_title}
                      </h2>
                    </div>
                    <StatusLabel status={v.status === 'redeemed' ? 'verified' : 'active'} />
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-[#E2E8E4] dark:border-[#233830]">
                    <span className="font-mono text-sm font-semibold text-[#064E3B] dark:text-[#A7F3D0]">
                      {v.redemption_code}
                    </span>
                    {v.status === 'unlocked' ? (
                      <Button size="sm" variant="primary" onClick={() => setSelectedVoucher(v)}>
                        Show Voucher QR
                      </Button>
                    ) : (
                      <span className="text-xs text-[#64748B] tabular-nums">
                        Redeemed {formatShortDate(v.redeemed_at)}
                      </span>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(selectedVoucher)}
        onClose={() => setSelectedVoucher(null)}
        title={selectedVoucher?.reward_title || 'Reward Voucher'}
        description="Present this code at the counter to redeem your reward."
        maxWidth="sm"
      >
        {selectedVoucher && (
          <div className="flex flex-col items-center py-2">
            <QRCodeDisplay
              value={selectedVoucher.redemption_code}
              label={selectedVoucher.redemption_code}
              size={180}
            />
          </div>
        )}
      </Modal>
    </CustomerLayout>
  );
}
