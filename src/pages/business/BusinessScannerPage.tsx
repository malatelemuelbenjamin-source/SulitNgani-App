import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  History,
  ReceiptText,
  Store,
  UserCheck,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { ScannerPermissionGuard } from '@/src/components/stamp/ScannerPermissionGuard';
import { ScannerBranchSelector } from '@/src/components/stamp/ScannerBranchSelector';
import { ScannerCameraView } from '@/src/components/stamp/ScannerCameraView';
import { ManualCodeEntry } from '@/src/components/stamp/ManualCodeEntry';
import { StampConfirmationDialog } from '@/src/components/stamp/StampConfirmationDialog';
import { StampSuccessScreen } from '@/src/components/stamp/StampSuccessScreen';
import { PageHeader } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { validateCustomerQrSession } from '@/src/services/stamp/qrScannerService';
import { issueLoyaltyStamp } from '@/src/services/stamp/stampTransactionService';
import { fetchBusinessStampHistory } from '@/src/services/stamp/stampHistoryService';
import { genStampUuid, getStampDataMode } from '@/src/services/stamp/stampStorage';
import type {
  IssueStampResult,
  LoyaltyStampTransaction,
  ValidatedQrSessionView,
} from '@/src/types/stamp';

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

export function BusinessScannerPage() {
  const { user, profile, business } = useAuth();
  const { selectedBranch, authorizedBranches } = useBranchContext();
  const { showToast } = useToast();
  const db = useLocalDb(); // Re-sync recent transactions when local stamp ledger updates
  const isLocalMode = getStampDataMode() === 'local';

  const [pendingToken, setPendingToken] = useState<{
    value: string;
    inputType: 'qr' | 'manual';
  } | null>(null);
  const [validatedSession, setValidatedSession] = useState<ValidatedQrSessionView | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');
  const [isValidating, setIsValidating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<IssueStampResult | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<LoyaltyStampTransaction[]>([]);
  const [recentError, setRecentError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Scan Customer QR | SulitNgani',
    description: "Scan a customer's loyalty card to record an eligible purchase stamp.",
    noIndex: true,
  });

  const activeBranchValid = Boolean(selectedBranch && selectedBranch.is_active);
  const scannerBlocked = !activeBranchValid || isValidating || Boolean(validatedSession) || Boolean(successResult);

  const loadRecent = useCallback(async () => {
    if (!user || !business) return;
    try {
      setRecentError(null);
      const res = await fetchBusinessStampHistory({
        actorId: user.id,
        businessId: business.id,
        filters: {
          branchId: activeBranchValid && selectedBranch ? selectedBranch.id : 'all',
          page: 1,
          pageSize: 6,
        },
      });
      setRecentTransactions(res.items);
    } catch (err) {
      // Staff without history permission simply see an informational note instead of crashing scanner
      setRecentTransactions([]);
      setRecentError(
        err instanceof Error ? err.message : 'Recent history unavailable for your role.'
      );
    }
  }, [user, business, activeBranchValid, selectedBranch]);

  useEffect(() => {
    void loadRecent();
  }, [loadRecent, db]);

  const handleValidateInput = useCallback(
    async (value: string, inputType: 'qr' | 'manual') => {
      if (!user || !business) return;
      if (!activeBranchValid || !selectedBranch) {
        setScanError('Select an active branch above before scanning or validating a code.');
        return;
      }

      setScanError(null);
      setConfirmError(null);
      setSuccessResult(null);
      setIsValidating(true);

      try {
        const preview = await validateCustomerQrSession({
          actorId: user.id,
          businessId: business.id,
          branchId: selectedBranch.id,
          codeOrToken: value,
          inputType,
        });
        setPendingToken({ value, inputType });
        setValidatedSession(preview);
        setIdempotencyKey(genStampUuid());
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to validate QR code.';
        setScanError(msg);
        showToast({ type: 'error', title: 'Validation failed', description: msg });
      } finally {
        setIsValidating(false);
      }
    },
    [user, business, activeBranchValid, selectedBranch, showToast]
  );

  const handleConfirmStamp = async (payload: {
    purchaseReference: string;
    purchaseAmount: number | null;
    staffNote: string;
  }) => {
    if (!user || !business || !selectedBranch || !pendingToken || !validatedSession) return;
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

      setValidatedSession(null);
      setPendingToken(null);
      setSuccessResult(result);
      showToast({
        type: 'success',
        title: result.is_completed ? 'Stamp Card Completed!' : 'Stamp Added Successfully!',
        description: `${result.transaction.customer_display_name} now has ${result.current_stamps}/${result.required_stamps} stamps.`,
      });
      void loadRecent();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not record digital stamp.';
      setConfirmError(msg);
      showToast({ type: 'error', title: 'Stamp not recorded', description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelConfirmation = () => {
    if (isSubmitting) return;
    setValidatedSession(null);
    setPendingToken(null);
    setConfirmError(null);
    setIdempotencyKey('');
  };

  const handleScanNext = () => {
    setSuccessResult(null);
    setValidatedSession(null);
    setPendingToken(null);
    setScanError(null);
    setConfirmError(null);
    setIdempotencyKey('');
  };

  const staffDisplayName = profile?.full_name || user?.email?.split('@')[0] || 'Team Member';

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'QR Scanner' },
      ]}
    >
      <div className="space-y-6">
        <PageHeader
          title="Scan Customer QR"
          description="Scan a customer's loyalty card to record an eligible purchase stamp."
          action={
            <div className="flex flex-wrap items-center gap-2">
              {isLocalMode && (
                <span className="inline-flex items-center rounded-full border border-[#F5B942]/60 bg-[#FFFBEB] dark:bg-[#2B1F0A] px-3 py-1 text-xs font-semibold text-[#92400E] dark:text-[#F5B942]">
                  Development Mode — Local Data
                </span>
              )}
              <Link to="/business/rewards/redeem">
                <Button variant="primary" size="sm">
                  Redeem Reward
                </Button>
              </Link>
              <Link to="/business/scanner/history">
                <Button variant="outline" size="sm" leftIcon={<History className="w-4 h-4" />}>
                  Stamp History
                </Button>
              </Link>
            </div>
          }
        />

        <ScannerPermissionGuard requiredPermissions={['scanner.access', 'stamps.issue']}>
          {/* Business / Staff Identity Bar */}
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
                  Signed-In Staff
                </p>
                <p className="text-sm font-bold text-[#0F1F1A] dark:text-[#F1F6F3] truncate">
                  {staffDisplayName}
                </p>
              </div>
            </div>
          </div>

          <ScannerBranchSelector disabled={Boolean(validatedSession) || isSubmitting} />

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
                <p className="font-bold">Could not validate customer card</p>
                <p className="text-xs leading-relaxed">{scanError}</p>
              </div>
            </div>
          )}

          {successResult ? (
            <StampSuccessScreen
              result={successResult}
              businessLogoUrl={business?.logo_url}
              onScanNext={handleScanNext}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-5">
                <ScannerCameraView
                  disabled={scannerBlocked}
                  onDecoded={(decoded) => void handleValidateInput(decoded, 'qr')}
                />

                <ManualCodeEntry
                  disabled={!activeBranchValid || Boolean(validatedSession)}
                  isValidating={isValidating}
                  onSubmitCode={(code) => void handleValidateInput(code, 'manual')}
                />
              </div>

              {/* Recent Stamp Activity */}
              <div className="lg:col-span-5 rounded-[24px] border border-[#E5EAE6] dark:border-[#1E332B] bg-white dark:bg-[#111E19] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ReceiptText className="w-4 h-4 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
                    <h2 className="text-base font-bold text-[#0F1F1A] dark:text-[#F1F6F3]">
                      Recent Stamp Activity
                    </h2>
                  </div>
                  <Link
                    to="/business/scanner/history"
                    className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
                  >
                    View all
                  </Link>
                </div>

                {recentError ? (
                  <p className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">{recentError}</p>
                ) : recentTransactions.length === 0 ? (
                  <p className="text-xs text-[#5B6B64] dark:text-[#98ABA3] py-6 text-center">
                    No stamp transactions recorded yet for this branch. Scan a customer’s QR code after an eligible purchase.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                    {recentTransactions.map((tx) => {
                      const isReversal = tx.transaction_type === 'STAMP_REVERSED';
                      return (
                        <Link
                          key={tx.id}
                          to={`/business/scanner/transactions/${tx.id}`}
                          className="flex items-start justify-between gap-3 py-3 hover:bg-[#F7F9F7] dark:hover:bg-[#162721] -mx-2 px-2 rounded-xl transition-colors"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-semibold text-[#0F1F1A] dark:text-[#F1F6F3] truncate">
                              {tx.customer_display_name}
                            </p>
                            <p className="text-xs text-[#5B6B64] dark:text-[#98ABA3] truncate">
                              {tx.campaign_name}
                            </p>
                            <p className="text-[11px] font-mono text-[#64748B] dark:text-[#7E968C]">
                              {tx.transaction_ref} · {formatShortTime(tx.created_at)}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 text-xs font-extrabold tabular-nums px-2 py-0.5 rounded-full ${
                              isReversal
                                ? 'bg-[#FEF2F2] text-[#DC2626] dark:bg-[#2A1414] dark:text-[#F87171]'
                                : 'bg-[#D1FAE5] text-[#064E3B] dark:bg-[#1A3B2E] dark:text-[#A7F3D0]'
                            }`}
                          >
                            {isReversal ? '-1' : '+1'}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          <StampConfirmationDialog
            session={validatedSession}
            isSubmitting={isSubmitting}
            error={confirmError}
            onCancel={handleCancelConfirmation}
            onConfirm={(payload) => void handleConfirmStamp(payload)}
          />
        </ScannerPermissionGuard>
      </div>
    </BusinessDashboardLayout>
  );
}
