import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Gift,
  History,
  QrCode,
  ReceiptText,
  Store,
  UserCheck,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { ScannerBranchSelector } from '@/src/components/stamp/ScannerBranchSelector';
import { ScannerCameraView } from '@/src/components/stamp/ScannerCameraView';
import { ManualCodeEntry } from '@/src/components/stamp/ManualCodeEntry';
import { StampConfirmationDialog } from '@/src/components/stamp/StampConfirmationDialog';
import { StampSuccessScreen } from '@/src/components/stamp/StampSuccessScreen';
import { ScannerPermissionGuard } from '@/src/components/stamp/ScannerPermissionGuard';
import { RewardPermissionGuard } from '@/src/components/reward/RewardPermissionGuard';
import { RedemptionConfirmationDialog } from '@/src/components/reward/RedemptionConfirmationDialog';
import { RedemptionSuccessScreen } from '@/src/components/reward/RedemptionSuccessScreen';
import { PageHeader } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { validateCustomerQrSession } from '@/src/services/stamp/qrScannerService';
import { issueLoyaltyStamp } from '@/src/services/stamp/stampTransactionService';
import { genStampUuid } from '@/src/services/stamp/stampStorage';
import { validateRewardClaimSession } from '@/src/services/reward/rewardClaimService';
import { redeemCustomerReward } from '@/src/services/reward/rewardRedemptionService';
import { fetchBusinessRedemptions } from '@/src/services/reward/rewardHistoryService';
import { genRewardUuid, getRewardDataMode } from '@/src/services/reward/rewardStorage';
import { cn } from '@/src/lib/utilities/helpers';
import type { IssueStampResult, ValidatedQrSessionView } from '@/src/types/stamp';
import type {
  LoyaltyRewardRedemption,
  RedeemRewardResult,
  ValidatedRewardClaimView,
} from '@/src/types/reward';

type ScannerMode = 'redeem' | 'stamp';

function formatShortTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-PH', {
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function BusinessRewardRedeemPage() {
  const { user, profile, business } = useAuth();
  const { selectedBranch, authorizedBranches } = useBranchContext();
  const { showToast } = useToast();
  const db = useLocalDb();
  const isLocalMode = getRewardDataMode() === 'local';

  const [mode, setMode] = useState<ScannerMode>('redeem');
  const [pendingToken, setPendingToken] = useState<{
    value: string;
    inputType: 'qr' | 'manual';
  } | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');
  const [isValidating, setIsValidating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  // Reward redemption state
  const [validatedClaim, setValidatedClaim] = useState<ValidatedRewardClaimView | null>(null);
  const [redemptionSuccess, setRedemptionSuccess] = useState<RedeemRewardResult | null>(null);
  const [recentRedemptions, setRecentRedemptions] = useState<LoyaltyRewardRedemption[]>([]);
  const [recentError, setRecentError] = useState<string | null>(null);

  // Stamp issuance mode state (reuses Phase 6 flows)
  const [validatedStamp, setValidatedStamp] = useState<ValidatedQrSessionView | null>(null);
  const [stampSuccess, setStampSuccess] = useState<IssueStampResult | null>(null);

  useDocumentMeta({
    title: 'Redeem Customer Reward | SulitNgani',
    description: 'Scan a single-use reward claim QR code or issue a digital stamp with explicit mode selection.',
    noIndex: true,
  });

  const activeBranchValid = Boolean(selectedBranch && selectedBranch.is_active);
  const hasOpenDialog = Boolean(validatedClaim) || Boolean(validatedStamp);
  const hasSuccess = Boolean(redemptionSuccess) || Boolean(stampSuccess);
  const scannerBlocked = !activeBranchValid || isValidating || hasOpenDialog || hasSuccess;

  const loadRecent = useCallback(async () => {
    if (!user || !business) return;
    try {
      setRecentError(null);
      const res = await fetchBusinessRedemptions({
        actorId: user.id,
        businessId: business.id,
        filters: {
          branchId: activeBranchValid && selectedBranch ? selectedBranch.id : 'all',
          page: 1,
          pageSize: 6,
        },
      });
      setRecentRedemptions(res.items);
    } catch (err) {
      setRecentRedemptions([]);
      setRecentError(
        err instanceof Error ? err.message : 'Redemption history unavailable for your role.'
      );
    }
  }, [user, business, activeBranchValid, selectedBranch]);

  useEffect(() => {
    void loadRecent();
  }, [loadRecent, db]);

  const resetScannerState = () => {
    setPendingToken(null);
    setValidatedClaim(null);
    setValidatedStamp(null);
    setRedemptionSuccess(null);
    setStampSuccess(null);
    setScanError(null);
    setConfirmError(null);
    setIdempotencyKey('');
  };

  const switchMode = (nextMode: ScannerMode) => {
    if (nextMode === mode || isSubmitting) return;
    resetScannerState();
    setMode(nextMode);
  };

  const handleValidateInput = useCallback(
    async (value: string, inputType: 'qr' | 'manual') => {
      if (!user || !business) return;
      if (!activeBranchValid || !selectedBranch) {
        setScanError('Select an active branch above before scanning or validating a code.');
        return;
      }

      setScanError(null);
      setConfirmError(null);
      setRedemptionSuccess(null);
      setStampSuccess(null);
      setIsValidating(true);

      try {
        if (mode === 'redeem') {
          const preview = await validateRewardClaimSession({
            actorId: user.id,
            businessId: business.id,
            branchId: selectedBranch.id,
            codeOrToken: value,
            inputType,
          });
          setPendingToken({ value, inputType });
          setValidatedClaim(preview);
          setIdempotencyKey(genRewardUuid());
        } else {
          const preview = await validateCustomerQrSession({
            actorId: user.id,
            businessId: business.id,
            branchId: selectedBranch.id,
            codeOrToken: value,
            inputType,
          });
          setPendingToken({ value, inputType });
          setValidatedStamp(preview);
          setIdempotencyKey(genStampUuid());
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to validate code.';
        setScanError(msg);
        showToast({ type: 'error', title: 'Validation failed', description: msg });
      } finally {
        setIsValidating(false);
      }
    },
    [user, business, activeBranchValid, selectedBranch, mode, showToast]
  );

  const handleConfirmRedemption = async (details: {
    receiptReference: string;
    transactionNote: string;
  }) => {
    if (!user || !business || !selectedBranch || !pendingToken || !validatedClaim) return;
    setIsSubmitting(true);
    setConfirmError(null);

    try {
      const result = await redeemCustomerReward({
        actorId: user.id,
        businessId: business.id,
        branchId: selectedBranch.id,
        claimTokenOrCode: pendingToken.value,
        inputType: pendingToken.inputType,
        idempotencyKey: idempotencyKey || genRewardUuid(),
        receiptReference: details.receiptReference || null,
        transactionNote: details.transactionNote || null,
      });

      setValidatedClaim(null);
      setPendingToken(null);
      setRedemptionSuccess(result);
      showToast({
        type: 'success',
        title: 'Reward Successfully Redeemed!',
        description: `${result.redemption.reward_snapshot.reward_name} redeemed for ${result.redemption.customer_display_name}.`,
      });
      void loadRecent();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not redeem reward.';
      setConfirmError(msg);
      showToast({ type: 'error', title: 'Redemption failed', description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmStamp = async (payload: {
    purchaseReference: string;
    purchaseAmount: number | null;
    staffNote: string;
  }) => {
    if (!user || !business || !selectedBranch || !pendingToken || !validatedStamp) return;
    setIsSubmitting(true);
    setConfirmError(null);

    try {
      const result = await issueLoyaltyStamp({
        actorId: user.id,
        businessId: business.id,
        branchId: selectedBranch.id,
        qrTokenOrCode: pendingToken.value,
        inputType: pendingToken.inputType,
        idempotencyKey: idempotencyKey || genStampUuid(),
        purchaseReference: payload.purchaseReference || null,
        purchaseAmount: payload.purchaseAmount,
        staffNote: payload.staffNote || null,
      });

      setValidatedStamp(null);
      setPendingToken(null);
      setStampSuccess(result);
      showToast({
        type: 'success',
        title: result.is_completed ? 'Stamp Card Completed — Reward Unlocked!' : 'Stamp Added Successfully!',
        description: `${result.transaction.customer_display_name} now has ${result.current_stamps}/${result.required_stamps} stamps.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not record digital stamp.';
      setConfirmError(msg);
      showToast({ type: 'error', title: 'Stamp not recorded', description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const staffDisplayName = profile?.full_name || user?.email?.split('@')[0] || 'Team Member';

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Rewards', to: '/business/rewards/redemptions' },
        { label: 'Redeem Reward' },
      ]}
    >
      <div className="space-y-6">
        <PageHeader
          title={mode === 'redeem' ? 'Redeem Customer Reward' : 'Issue Digital Stamp'}
          description={
            mode === 'redeem'
              ? 'Scan a customer’s single-use Reward Claim QR code (snr_) or enter their backup claim code.'
              : 'Scan a customer’s Digital Stamp QR code (snq_) to record an eligible purchase stamp.'
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              {isLocalMode && (
                <span className="inline-flex items-center rounded-full border border-[#F5B942]/60 bg-[#FFFBEB] dark:bg-[#2B1F0A] px-3 py-1 text-xs font-semibold text-[#92400E] dark:text-[#F5B942]">
                  Development Mode — Local Data
                </span>
              )}
              <Link to="/business/rewards/redemptions">
                <Button variant="outline" size="sm" leftIcon={<History className="w-4 h-4" />}>
                  Redemption History
                </Button>
              </Link>
            </div>
          }
        />

        {/* Explicit Scanner Mode Switcher */}
        <div
          role="tablist"
          aria-label="Scanner mode"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-[20px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-2"
        >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'stamp'}
              onClick={() => switchMode('stamp')}
              className={cn(
                'flex items-center justify-center gap-2.5 rounded-[14px] px-4 py-3 text-sm font-bold transition-colors min-h-[48px] cursor-pointer',
                mode === 'stamp'
                  ? 'bg-[#064E3B] text-white shadow-sm'
                  : 'text-[#475569] dark:text-[#A9BCB3] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26]'
              )}
            >
              <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Issue Digital Stamp</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === 'redeem'}
              onClick={() => switchMode('redeem')}
              className={cn(
                'flex items-center justify-center gap-2.5 rounded-[14px] px-4 py-3 text-sm font-bold transition-colors min-h-[48px] cursor-pointer',
                mode === 'redeem'
                  ? 'bg-[#087F5B] text-white shadow-sm'
                  : 'text-[#475569] dark:text-[#A9BCB3] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26]'
              )}
            >
              <Gift className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Redeem Customer Reward</span>
            </button>
          </div>

          {/* Active Mode Indicator */}
          {(() => {
            const content = (
              <>
          <div
            className={cn(
              'rounded-[16px] border px-4 py-3 text-xs font-semibold flex items-center gap-2',
              mode === 'redeem'
                ? 'border-[#6EE7B7] bg-[#ECFDF5] text-[#064E3B] dark:border-[#1E5942] dark:bg-[#112A20] dark:text-[#6EE7B7]'
                : 'border-[#D4DDD6] bg-[#F1F5F3] text-[#14251F] dark:border-[#244035] dark:bg-[#162721] dark:text-[#A7F3D0]'
            )}
          >
            {mode === 'redeem' ? (
              <Gift className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              Active Mode:{' '}
              {mode === 'redeem'
                ? 'Redeem Customer Reward — accepts single-use Reward Claim QR codes only.'
                : 'Issue Digital Stamp — accepts Digital Stamp QR codes only.'}
            </span>
          </div>

          {/* Workspace identity strip */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-[20px] border border-[#E5EAE6] dark:border-[#1E332B] bg-white dark:bg-[#111E19] px-4 py-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#064E3B] dark:text-[#A7F3D0] flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#5B6B64] dark:text-[#98ABA3]">
                  Business Workspace
                </p>
                <p className="text-sm font-bold text-[#0F1F1A] dark:text-[#F1F6F3] truncate">
                  {business?.business_name || 'Your Business'}
                </p>
              </div>
            </div>

            <div className="rounded-[20px] border border-[#E5EAE6] dark:border-[#1E332B] bg-white dark:bg-[#111E19] px-4 py-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-[#132920] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#5B6B64] dark:text-[#98ABA3]">
                  Signed-In Operator
                </p>
                <p className="text-sm font-bold text-[#0F1F1A] dark:text-[#F1F6F3] truncate">
                  {staffDisplayName}
                </p>
              </div>
            </div>
          </div>

          <ScannerBranchSelector disabled={hasOpenDialog || isSubmitting} />

          {authorizedBranches.length > 0 && !activeBranchValid && (
            <p className="text-xs font-medium text-[#B45309] dark:text-[#FBBF24]">
              Choose a specific active branch above to enable camera scanning and manual code validation.
            </p>
          )}

          {scanError && (
            <div
              role="alert"
              className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#2A1414] p-4 flex items-start gap-3 text-sm text-[#991B1B] dark:text-[#FCA5A5]"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1 flex-1">
                <p className="font-bold">Validation rejected</p>
                <p className="text-xs leading-relaxed">{scanError}</p>
              </div>
            </div>
          )}

          {redemptionSuccess ? (
            <RedemptionSuccessScreen
              result={redemptionSuccess}
              onScanNext={resetScannerState}
            />
          ) : stampSuccess ? (
            <StampSuccessScreen
              result={stampSuccess}
              businessLogoUrl={business?.logo_url}
              onScanNext={resetScannerState}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-5">
                <ScannerCameraView
                  disabled={scannerBlocked}
                  onDecoded={(decoded) => void handleValidateInput(decoded, 'qr')}
                />

                <ManualCodeEntry
                  disabled={!activeBranchValid || hasOpenDialog}
                  isValidating={isValidating}
                  onSubmitCode={(code) => void handleValidateInput(code, 'manual')}
                />
              </div>

              {/* Recent Redemptions Feed */}
              <div className="lg:col-span-5 rounded-[24px] border border-[#E5EAE6] dark:border-[#1E332B] bg-white dark:bg-[#111E19] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ReceiptText className="w-4 h-4 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
                    <h2 className="text-base font-bold text-[#0F1F1A] dark:text-[#F1F6F3]">
                      Recent Redemptions
                    </h2>
                  </div>
                  <Link
                    to="/business/rewards/redemptions"
                    className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
                  >
                    View all
                  </Link>
                </div>

                {recentError ? (
                  <p className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">{recentError}</p>
                ) : recentRedemptions.length === 0 ? (
                  <p className="text-xs text-[#5B6B64] dark:text-[#98ABA3] py-6 text-center">
                    No reward redemptions recorded yet for this branch.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                    {recentRedemptions.map((tx) => {
                      const isReversal = tx.transaction_type === 'REWARD_REVERSED';
                      return (
                        <Link
                          key={tx.id}
                          to={`/business/rewards/redemptions/${tx.id}`}
                          className="flex items-start justify-between gap-3 py-3 hover:bg-[#F7F9F7] dark:hover:bg-[#162721] -mx-2 px-2 rounded-xl transition-colors"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-semibold text-[#0F1F1A] dark:text-[#F1F6F3] truncate">
                              {tx.customer_display_name}
                            </p>
                            <p className="text-xs text-[#5B6B64] dark:text-[#98ABA3] truncate">
                              {tx.reward_snapshot.reward_name}
                            </p>
                            <p className="text-[11px] font-mono text-[#64748B] dark:text-[#7E968C]">
                              {tx.transaction_reference} · {formatShortTime(tx.created_at)}
                            </p>
                          </div>
                          <span
                            className={cn(
                              'shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-[6px]',
                              isReversal
                                ? 'bg-[#FEF2F2] text-[#DC2626] dark:bg-[#2A1414] dark:text-[#F87171]'
                                : 'bg-[#D1FAE5] text-[#064E3B] dark:bg-[#1A3B2E] dark:text-[#A7F3D0]'
                            )}
                          >
                            {isReversal ? 'Reversed' : 'Redeemed'}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          <RedemptionConfirmationDialog
            claim={validatedClaim}
            isSubmitting={isSubmitting}
            error={confirmError}
            onCancel={() => {
              if (isSubmitting) return;
              setValidatedClaim(null);
              setPendingToken(null);
              setConfirmError(null);
              setIdempotencyKey('');
            }}
            onConfirm={(details) => void handleConfirmRedemption(details)}
          />

          <StampConfirmationDialog
            session={validatedStamp}
            isSubmitting={isSubmitting}
            error={confirmError}
            onCancel={() => {
              if (isSubmitting) return;
              setValidatedStamp(null);
              setPendingToken(null);
              setConfirmError(null);
              setIdempotencyKey('');
            }}
            onConfirm={(payload) => void handleConfirmStamp(payload)}
          />
              </>
            );
            return mode === 'redeem' ? (
              <RewardPermissionGuard requiredPermissions={['rewards.verify', 'rewards.redeem']}>
                {content}
              </RewardPermissionGuard>
            ) : (
              <ScannerPermissionGuard requiredPermissions={['scanner.access', 'stamps.issue']}>
                {content}
              </ScannerPermissionGuard>
            );
          })()}
      </div>
    </BusinessDashboardLayout>
  );
}
