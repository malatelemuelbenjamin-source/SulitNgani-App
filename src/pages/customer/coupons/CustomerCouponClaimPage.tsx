import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import { CouponClaimQRDisplay } from '@/src/components/promotion/CouponClaimQRDisplay';
import { Button } from '@/src/components/ui/Button';
import { ErrorState, LoadingSpinner } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  cancelCouponClaimSession,
  createCouponClaimSession,
} from '@/src/services/promotion/couponService';
import type { GeneratedCouponClaimSessionResult } from '@/src/types/promotion';

export function CustomerCouponClaimPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [session, setSession] = useState<GeneratedCouponClaimSessionResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Coupon Redemption QR | SulitNgani',
    description: 'Present this single-use QR code (snc_) to authorized business staff to redeem your coupon.',
    noIndex: true,
  });

  const generate = useCallback(
    async (isRefresh = false) => {
      if (!user?.id || !id) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await createCouponClaimSession({
          customerId: user.id,
          couponId: id,
        });
        setSession(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to generate coupon QR.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.id, id]
  );

  useEffect(() => {
    void generate(false);
  }, [generate]);

  const handleCancel = async () => {
    if (!user?.id || !id) return;
    setCancelling(true);
    try {
      await cancelCouponClaimSession({
        customerId: user.id,
        couponId: id,
        sessionId: session?.session_id,
      });
      showToast({
        type: 'info',
        title: 'Claim session cancelled',
        description: 'Your coupon remains available in your wallet.',
      });
      navigate(`/customer/coupons/${id}`);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not cancel session',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setCancelling(false);
    }
  };

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'Customer', to: '/customer/dashboard' },
        { label: 'My Coupons', to: '/customer/coupons' },
        { label: 'Redemption QR' },
      ]}
    >
      <div className="space-y-6 max-w-lg mx-auto">
        <Link
          to={id ? `/customer/coupons/${id}` : '/customer/coupons'}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Coupon Details
        </Link>

        {loading ? (
          <div className="py-16 flex justify-center">
            <LoadingSpinner label="Generating single-use coupon QR..." />
          </div>
        ) : error ? (
          <ErrorState
            title="Cannot generate coupon QR"
            description={error}
            action={
              <Link to="/customer/coupons">
                <Button variant="outline" size="sm">
                  Return to My Coupons
                </Button>
              </Link>
            }
          />
        ) : session ? (
          <div className="space-y-4">
            <div className="text-center space-y-1">
              <p className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399]">
                {session.business_name}
              </p>
              <h1 className="text-xl font-extrabold text-[#14251F] dark:text-[#EDF4F0]">
                {session.discount_label} — {session.promotion_title}
              </h1>
              <p className="font-mono text-xs text-[#64748B] dark:text-[#94ABA0]">
                {session.coupon_code}
              </p>
            </div>
            <CouponClaimQRDisplay
              session={session}
              isRefreshing={refreshing}
              isCancelling={cancelling}
              onRefresh={() => void generate(true)}
              onCancel={() => void handleCancel()}
            />
          </div>
        ) : null}
      </div>
    </CustomerLayout>
  );
}
