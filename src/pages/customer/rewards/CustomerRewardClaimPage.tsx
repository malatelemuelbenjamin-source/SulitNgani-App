import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Gift } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import {
  CustomerEmptyState,
  CustomerLoadingSkeleton,
} from '@/src/components/customer/CustomerFeedback';
import { RewardClaimQRDisplay } from '@/src/components/reward/RewardClaimQRDisplay';
import { Button } from '@/src/components/ui/Button';
import { ErrorState } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  cancelRewardClaimSession,
  createRewardClaimSession,
} from '@/src/services/reward/rewardClaimService';
import type { GeneratedRewardClaimSessionResult } from '@/src/types/reward';

export function CustomerRewardClaimPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [session, setSession] = useState<GeneratedRewardClaimSessionResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Claim Reward QR | SulitNgani',
    description: 'Show your single-use reward claim QR code to redeem your unlocked reward.',
    noIndex: true,
  });

  const generateSession = useCallback(
    async (isRefresh = false) => {
      if (!user?.id || !id) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await createRewardClaimSession({
          customerId: user.id,
          rewardId: id,
        });
        setSession(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to generate claim QR code.');
        setSession(null);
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

  const handleCancel = async () => {
    if (!user?.id || !id) return;
    setCancelling(true);
    try {
      await cancelRewardClaimSession({
        customerId: user.id,
        rewardId: id,
        sessionId: session?.session_id,
      });
      showToast({
        type: 'info',
        title: 'Claim session cancelled',
        description: 'Your reward remains safely available in My Rewards.',
      });
      navigate(`/customer/rewards/${id}`);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not cancel claim session',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setCancelling(false);
    }
  };

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'My Rewards', to: '/customer/rewards' },
        { label: 'Claim Reward' },
      ]}
    >
      <div className="space-y-6 max-w-xl mx-auto">
        <Link
          to={id ? `/customer/rewards/${id}` : '/customer/rewards'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#087F5B] dark:text-[#A9BCB3] dark:hover:text-[#34D399] min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Reward Details</span>
        </Link>

        {loading ? (
          <CustomerLoadingSkeleton count={2} />
        ) : error ? (
          <ErrorState
            title="Cannot claim reward right now"
            description={error}
            action={
              <div className="flex flex-wrap gap-2 justify-center">
                <Button variant="primary" size="sm" onClick={() => void generateSession(false)}>
                  Try Again
                </Button>
                <Link to="/customer/rewards">
                  <Button variant="outline" size="sm">
                    Back to My Rewards
                  </Button>
                </Link>
              </div>
            }
          />
        ) : !session ? (
          <CustomerEmptyState
            icon={<Gift className="w-6 h-6" aria-hidden="true" />}
            title="Claim session unavailable"
            description="Tap below to generate a fresh single-use reward claim QR code."
            action={
              <Button variant="primary" onClick={() => void generateSession(false)}>
                Generate Claim QR
              </Button>
            }
          />
        ) : (
          <div className="space-y-5">
            <div className="text-center space-y-1">
              <p className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399]">
                {session.business_name}
              </p>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                {session.reward_name}
              </h1>
              <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                {session.campaign_name}
              </p>
            </div>

            <RewardClaimQRDisplay
              session={session}
              isRefreshing={refreshing}
              isCancelling={cancelling}
              onRefresh={() => void generateSession(true)}
              onCancel={() => void handleCancel()}
            />
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
