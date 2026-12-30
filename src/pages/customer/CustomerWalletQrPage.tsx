import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Award, History, QrCode } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import { CustomerQRDisplay } from '@/src/components/stamp/CustomerQRDisplay';
import { CustomerEmptyState } from '@/src/components/customer/CustomerFeedback';
import { Button } from '@/src/components/ui/Button';
import { ErrorState, LoadingSpinner } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { useCustomerData } from '@/src/hooks/useCustomerData';
import { createCustomerQrSession, revokeCustomerQrSession } from '@/src/services/stamp/qrSessionService';
import { getStampDataMode } from '@/src/services/stamp/stampStorage';
import type { GeneratedQrSessionResult } from '@/src/types/stamp';

export function CustomerWalletQrPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { walletCards, reload } = useCustomerData(user?.id);
  const isLocalMode = getStampDataMode() === 'local';

  const card = walletCards.find((w) => w.wallet_card.id === id) || null;
  const [session, setSession] = useState<GeneratedQrSessionResult | null>(null);
  const [expired, setExpired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateSession = useCallback(
    async (isRefresh = false) => {
      if (!user?.id || !id) {
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      setExpired(false);

      try {
        const res = await createCustomerQrSession({
          customerId: user.id,
          walletCardId: id,
        });
        setSession(res);
      } catch (err) {
        setSession(null);
        setError(err instanceof Error ? err.message : 'Unable to generate QR code.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.id, id]
  );

  useEffect(() => {
    void generateSession(false);
  }, [generateSession]);

  // Refetch wallet progress cleanly on window focus
  useEffect(() => {
    const onFocus = () => {
      void reload();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [reload]);

  useEffect(() => {
    return () => {
      // Best-effort revoke when leaving the QR screen? Keep short-lived 60s expiry active if staff just scanned
      // Explicit refresh always revokes previous session immediately.
      void revokeCustomerQrSession;
    };
  }, []);

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'My Wallet', to: '/customer/wallet' },
        { label: card?.campaign_name || 'Card', to: id ? `/customer/wallet/${id}` : '/customer/wallet' },
        { label: 'Show QR Code' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={id ? `/customer/wallet/${id}` : '/customer/wallet'}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#087F5B] dark:text-[#A9BCB3] dark:hover:text-[#34D399] transition-colors min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Card</span>
          </Link>

          {id && (
            <Link to={`/customer/wallet/${id}/history`}>
              <Button variant="outline" size="sm" leftIcon={<History className="w-4 h-4" />}>
                Stamp History
              </Button>
            </Link>
          )}
        </div>

        {loading ? (
          <LoadingSpinner label="Generating secure single-use QR code..." />
        ) : error ? (
          <div className="max-w-md mx-auto space-y-4">
            <ErrorState
              title="Cannot generate QR code"
              description={error}
              action={
                <Button variant="outline" size="sm" onClick={() => void generateSession(true)}>
                  Try Again
                </Button>
              }
            />
          </div>
        ) : !session ? (
          <CustomerEmptyState
            icon={<QrCode className="w-6 h-6" aria-hidden="true" />}
            title="QR code unavailable"
            description="We could not generate a QR code for this loyalty card right now."
          />
        ) : session.is_completed ? (
          <div className="max-w-md mx-auto rounded-[24px] border border-[#FCD34D] bg-[#FFFBEB] dark:border-[#78350F] dark:bg-[#2A1F0C] p-7 text-center space-y-4">
            <div className="w-14 h-14 rounded-[16px] bg-[#F5B942]/20 text-[#B45309] dark:text-[#FBBF24] flex items-center justify-center mx-auto">
              <Award className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-[#92400E] dark:text-[#FCD34D]">
                Stamp Card Completed!
              </h2>
              <p className="text-sm text-[#92400E]/90 dark:text-[#FDE68A] leading-relaxed">
                Your &ldquo;{session.campaign_name}&rdquo; card reached{' '}
                {session.required_stamps} / {session.required_stamps} stamps. Reward
                redemption and new card cycles will be enabled in Phase 7.
              </p>
            </div>
            <Link to={`/customer/wallet/${session.wallet_card_id}`}>
              <Button variant="outline" size="sm">Return to Card Details</Button>
            </Link>
          </div>
        ) : (
          <CustomerQRDisplay
            session={session}
            expired={expired}
            refreshing={refreshing}
            isLocalMode={isLocalMode}
            onExpire={() => setExpired(true)}
            onRefresh={() => void generateSession(true)}
          />
        )}
      </div>
    </CustomerLayout>
  );
}
