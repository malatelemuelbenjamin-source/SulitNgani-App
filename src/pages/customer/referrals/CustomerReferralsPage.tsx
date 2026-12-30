import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Copy, Share2, Sparkles, Users } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import { ReferralStatusBadge } from '@/src/components/promotion/PromotionBadges';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { ErrorState, LoadingSpinner, PageHeader } from '@/src/components/ui/Feedback';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { getAppOrigin } from '@/src/lib/supabase/client';
import {
  applyReferralCode,
  fetchCustomerReferrals,
} from '@/src/services/promotion/referralService';
import type { CustomerReferralCode, ReferralTransaction } from '@/src/types/promotion';

export function CustomerReferralsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();

  const [codeRecord, setCodeRecord] = useState<CustomerReferralCode | null>(null);
  const [referrals, setReferrals] = useState<ReferralTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [applyInput, setApplyInput] = useState('');
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Refer a Friend | SulitNgani',
    description:
      'Share your SulitNgani referral code and earn digital coupons or loyalty rewards when friends qualify.',
    noIndex: true,
  });

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCustomerReferrals(user.id);
      setCodeRecord(data.code);
      setReferrals(data.referrals);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load referrals.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void load();
  }, [load, db]);

  const shareLink = codeRecord
    ? `${getAppOrigin()}/register/customer?ref=${encodeURIComponent(codeRecord.code)}`
    : '';

  const mySentReferrals = useMemo(
    () => referrals.filter((r) => r.referrer_customer_id === user?.id),
    [referrals, user?.id]
  );

  const stats = useMemo(
    () => ({
      successful: mySentReferrals.filter(
        (r) => r.status === 'QUALIFIED' || r.status === 'REWARDED'
      ).length,
      pending: mySentReferrals.filter((r) => r.status === 'PENDING').length,
      rewarded: mySentReferrals.filter((r) => r.status === 'REWARDED').length,
    }),
    [mySentReferrals]
  );

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast({ type: 'success', title: `${label} copied`, description: value });
    } catch {
      showToast({ type: 'info', title: `Copy ${label} manually`, description: value });
    }
  };

  const handleApplyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !applyInput.trim()) return;
    setApplying(true);
    setApplyError(null);
    try {
      await applyReferralCode({
        referredCustomerId: user.id,
        referralCode: applyInput.trim(),
      });
      setApplyInput('');
      showToast({
        type: 'success',
        title: 'Referral code applied',
        description: 'Your referral has been recorded and is pending qualification.',
      });
      await load();
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : 'Could not apply referral code.');
    } finally {
      setApplying(false);
    }
  };

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'Customer', to: '/customer/dashboard' },
        { label: 'Referrals' },
      ]}
    >
      <div className="space-y-6 max-w-4xl">
        <PageHeader
          title="Refer a Friend"
          description="Invite friends to SulitNgani and earn configured digital coupons or loyalty rewards once they qualify. No cash commissions."
        />

        {loading ? (
          <div className="py-16 flex justify-center">
            <LoadingSpinner label="Loading referral program..." />
          </div>
        ) : error ? (
          <ErrorState title="Could not load referrals" description={error} />
        ) : (
          <>
            {/* Code & Share Card */}
            <Card className="p-6 sm:p-8 bg-gradient-to-br from-[#064E3B] to-[#087F5B] text-white border-0 space-y-5">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#D1FAE5]">
                  Your Personal Referral Code
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-3xl sm:text-4xl font-extrabold tracking-widest tabular-nums">
                    {codeRecord?.code}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Copy className="w-4 h-4" />}
                    onClick={() => codeRecord && void copyText(codeRecord.code, 'Referral code')}
                  >
                    Copy Code
                  </Button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-white/10 border border-white/20 rounded-[12px] p-3">
                <span className="text-xs font-mono truncate flex-1 text-[#ECFDF5]">
                  {shareLink}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-white text-[#064E3B] border-0 hover:bg-[#ECFDF5]"
                  leftIcon={<Share2 className="w-3.5 h-3.5" />}
                  onClick={() => void copyText(shareLink, 'Referral link')}
                >
                  Copy Link
                </Button>
              </div>
            </Card>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <Card className="p-4 sm:p-5 space-y-1">
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                  <span>Successful</span>
                  <CheckCircle2 className="w-4 h-4 text-[#087F5B]" aria-hidden="true" />
                </div>
                <p className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[#087F5B] dark:text-[#34D399]">
                  {stats.successful}
                </p>
              </Card>
              <Card className="p-4 sm:p-5 space-y-1">
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                  <span>Pending</span>
                  <Clock className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
                </div>
                <p className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[#D97706] dark:text-[#FBBF24]">
                  {stats.pending}
                </p>
              </Card>
              <Card className="p-4 sm:p-5 space-y-1">
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                  <span>Earned Rewards</span>
                  <Sparkles className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                </div>
                <p className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                  {stats.rewarded}
                </p>
              </Card>
            </div>

            {/* Apply a friend's referral code */}
            <Card className="p-5 sm:p-6 space-y-3">
              <h2 className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                Have a friend&apos;s referral code?
              </h2>
              <form
                onSubmit={(e) => void handleApplyCode(e)}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  value={applyInput}
                  onChange={(e) => setApplyInput(e.target.value.toUpperCase())}
                  placeholder="Enter code (e.g. SULIT-AB12CD)"
                  className="flex-1 h-11 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 font-mono text-sm uppercase"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={applying}
                  disabled={!applyInput.trim()}
                  className="min-h-[44px]"
                >
                  Apply Code
                </Button>
              </form>
              {applyError && (
                <p role="alert" className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                  {applyError}
                </p>
              )}
            </Card>

            {/* Referral History Table */}
            <Card className="p-0 overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E2E8E4] dark:border-[#233830] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#087F5B]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  Referral History
                </h2>
              </div>
              {referrals.length === 0 ? (
                <p className="p-8 text-center text-xs text-[#64748B] dark:text-[#94ABA0]">
                  No referrals yet. Share your code with friends to start earning rewards!
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F7F9F7] dark:bg-[#0F1C18] border-b border-[#E2E8E4] dark:border-[#233830] text-[#64748B] dark:text-[#94ABA0]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Role</th>
                        <th className="px-4 py-3 font-semibold">Participant</th>
                        <th className="px-4 py-3 font-semibold">Code</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Reward</th>
                        <th className="px-4 py-3 font-semibold">Date (Manila)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                      {referrals.map((r) => {
                        const isReferrer = r.referrer_customer_id === user?.id;
                        return (
                          <tr key={r.id}>
                            <td className="px-4 py-3 font-semibold">
                              {isReferrer ? 'Invited Friend' : 'Joined via Code'}
                            </td>
                            <td className="px-4 py-3">
                              {isReferrer ? r.referred_display_name : r.referrer_display_name}
                            </td>
                            <td className="px-4 py-3 font-mono font-bold">{r.referral_code}</td>
                            <td className="px-4 py-3">
                              <ReferralStatusBadge status={r.status} />
                            </td>
                            <td className="px-4 py-3 text-[#64748B] dark:text-[#94ABA0]">
                              {r.reward_label || 'Pending qualification'}
                            </td>
                            <td className="px-4 py-3 tabular-nums text-[#64748B] dark:text-[#94ABA0]">
                              {formatManilaDateTime(r.created_at)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </CustomerLayout>
  );
}
