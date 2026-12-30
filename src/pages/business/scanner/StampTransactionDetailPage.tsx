import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ReceiptText, RotateCcw, ShieldCheck } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { ScannerPermissionGuard } from '@/src/components/stamp/ScannerPermissionGuard';
import { StampReversalDialog } from '@/src/components/stamp/StampReversalDialog';
import { EmptyState, LoadingSpinner, PageHeader } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import {
  fetchBusinessStampHistory,
  getStampTransactionByIdSync,
} from '@/src/services/stamp/stampHistoryService';
import { isTransactionAlreadyReversedSync } from '@/src/services/stamp/stampProgressService';
import { reverseLoyaltyStamp } from '@/src/services/stamp/stampReversalService';
import { getStampDataMode, readLocalStampStore } from '@/src/services/stamp/stampStorage';
import { resolveActorBusinessAccess } from '@/src/services/businessStore';
import type { LoyaltyStampTransaction } from '@/src/types/stamp';

function formatManila(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-PH', {
      timeZone: 'Asia/Manila',
      dateStyle: 'full',
      timeStyle: 'medium',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function StampTransactionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, business, roles } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();
  const isLocalMode = getStampDataMode() === 'local';

  const [loading, setLoading] = useState(true);
  const [tx, setTx] = useState<LoyaltyStampTransaction | null>(null);
  const [alreadyReversed, setAlreadyReversed] = useState(false);
  const [reversalEntry, setReversalEntry] = useState<LoyaltyStampTransaction | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isReversing, setIsReversing] = useState(false);
  const [reversalError, setReversalError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Stamp Transaction Details | SulitNgani',
    description: 'Inspect an immutable digital stamp ledger record.',
    noIndex: true,
  });

  const canReverse = (() => {
    if (!user || !business) return false;
    if (!isLocalMode) {
      return roles.includes('business_owner') || roles.includes('staff');
    }
    try {
      const access = resolveActorBusinessAccess(user.id, business.id);
      return access.isOwner || access.permissions.includes('stamps.reverse');
    } catch {
      return false;
    }
  })();

  const load = useCallback(async () => {
    if (!user || !business || !id) return;
    setLoading(true);
    try {
      if (isLocalMode) {
        const found = getStampTransactionByIdSync({
          actorId: user.id,
          businessId: business.id,
          transactionId: id,
        });
        setTx(found);
        if (found) {
          const store = readLocalStampStore();
          setAlreadyReversed(isTransactionAlreadyReversedSync(found.id, store));
          const rev = store.transactions.find(
            (r) =>
              r.transaction_type === 'STAMP_REVERSED' &&
              r.original_transaction_id === found.id
          );
          setReversalEntry(rev || null);
        } else {
          setAlreadyReversed(false);
          setReversalEntry(null);
        }
      } else {
        const res = await fetchBusinessStampHistory({
          actorId: user.id,
          businessId: business.id,
          filters: { page: 1, pageSize: 100 },
        });
        const found = res.items.find((r) => r.id === id) || null;
        setTx(found);
        if (found) {
          const rev = res.items.find(
            (r) =>
              r.transaction_type === 'STAMP_REVERSED' &&
              r.original_transaction_id === found.id
          );
          setAlreadyReversed(Boolean(rev));
          setReversalEntry(rev || null);
        }
      }
    } catch {
      setTx(null);
    } finally {
      setLoading(false);
    }
  }, [user, business, id, isLocalMode]);

  useEffect(() => {
    void load();
  }, [load, db]);

  const handleConfirmReversal = async (reason: string) => {
    if (!user || !business || !tx) return;
    setIsReversing(true);
    setReversalError(null);
    try {
      const res = await reverseLoyaltyStamp({
        actorId: user.id,
        businessId: business.id,
        originalTransactionId: tx.id,
        reason,
      });
      setDialogOpen(false);
      showToast({
        type: 'success',
        title: 'Stamp reversed',
        description: `Compensating ledger entry ${res.reversal_transaction.transaction_ref} recorded.`,
      });
      void load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reverse stamp transaction.';
      setReversalError(msg);
      showToast({ type: 'error', title: 'Reversal failed', description: msg });
    } finally {
      setIsReversing(false);
    }
  };

  const isIssued = tx?.transaction_type === 'STAMP_ISSUED';

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'QR Scanner', to: '/business/scanner' },
        { label: 'Stamp History', to: '/business/scanner/history' },
        { label: tx?.transaction_ref || 'Transaction' },
      ]}
    >
      <div className="space-y-6 max-w-3xl">
        <PageHeader
          title={tx ? `Transaction ${tx.transaction_ref}` : 'Stamp Transaction'}
          description="Immutable ledger record for customer stamp auditability."
          action={
            <Link to="/business/scanner/history">
              <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                Back to History
              </Button>
            </Link>
          }
        />

        <ScannerPermissionGuard requiredPermissions={['stamps.history.view', 'stamps.audit.view']}>
          {loading ? (
            <div className="py-12 flex justify-center">
              <LoadingSpinner label="Loading transaction..." />
            </div>
          ) : !tx ? (
            <EmptyState
              icon={<ReceiptText className="w-6 h-6" />}
              title="Transaction not found"
              description="This stamp transaction does not exist or falls outside your authorized branch scope."
            />
          ) : (
            <div className="space-y-5">
              <div className="rounded-[24px] border border-[#E5EAE6] dark:border-[#1E332B] bg-white dark:bg-[#111E19] p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EEF2EF] dark:border-[#1E312A]">
                  <div>
                    <p className="text-xs font-medium text-[#5B6B64] dark:text-[#98ABA3]">
                      Ledger Reference
                    </p>
                    <p className="font-mono text-xl font-extrabold text-[#0F1F1A] dark:text-[#F1F6F3]">
                      {tx.transaction_ref}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold tabular-nums ${
                        isIssued
                          ? 'bg-[#D1FAE5] text-[#064E3B] dark:bg-[#1A3B2E] dark:text-[#A7F3D0]'
                          : 'bg-[#FEF2F2] text-[#DC2626] dark:bg-[#2A1414] dark:text-[#F87171]'
                      }`}
                    >
                      {isIssued ? 'STAMP ISSUED (+1)' : 'STAMP REVERSED (-1)'}
                    </span>
                    {isIssued && alreadyReversed && (
                      <span className="inline-flex items-center rounded-full bg-[#FEF2F2] text-[#991B1B] dark:bg-[#2A1414] dark:text-[#FCA5A5] px-3 py-1 text-xs font-bold">
                        Reversed
                      </span>
                    )}
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">Customer</dt>
                    <dd className="font-bold text-[#0F1F1A] dark:text-[#F1F6F3]">
                      {tx.customer_display_name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">Campaign</dt>
                    <dd className="font-semibold text-[#0F1F1A] dark:text-[#F1F6F3]">
                      {tx.campaign_name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">Business</dt>
                    <dd className="font-semibold text-[#0F1F1A] dark:text-[#F1F6F3]">
                      {tx.business_name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">Branch</dt>
                    <dd className="font-semibold text-[#0F1F1A] dark:text-[#F1F6F3]">
                      {tx.branch_name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">Recorded By</dt>
                    <dd className="font-semibold text-[#0F1F1A] dark:text-[#F1F6F3]">
                      {tx.actor_name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">Timestamp (Asia/Manila)</dt>
                    <dd className="font-semibold text-[#0F1F1A] dark:text-[#F1F6F3] tabular-nums">
                      {formatManila(tx.created_at)}
                    </dd>
                  </div>
                  {tx.purchase_amount !== null && (
                    <div>
                      <dt className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">
                        Staff-Entered Purchase Amount
                      </dt>
                      <dd className="font-semibold text-[#0F1F1A] dark:text-[#F1F6F3] tabular-nums">
                        ₱{tx.purchase_amount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                      </dd>
                    </div>
                  )}
                  {tx.purchase_reference && (
                    <div>
                      <dt className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">
                        Receipt / Reference
                      </dt>
                      <dd className="font-mono font-semibold text-[#0F1F1A] dark:text-[#F1F6F3]">
                        {tx.purchase_reference}
                      </dd>
                    </div>
                  )}
                  {tx.staff_note && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">Staff Note</dt>
                      <dd className="font-medium text-[#0F1F1A] dark:text-[#F1F6F3]">
                        {tx.staff_note}
                      </dd>
                    </div>
                  )}
                  {tx.reversal_reason && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-[#DC2626] dark:text-[#F87171]">Reversal Reason</dt>
                      <dd className="font-semibold text-[#991B1B] dark:text-[#FCA5A5]">
                        {tx.reversal_reason}
                      </dd>
                    </div>
                  )}
                </dl>

                {reversalEntry && (
                  <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#2A1414] p-4 text-xs space-y-1">
                    <p className="font-bold text-[#991B1B] dark:text-[#FCA5A5]">
                      Compensating reversal recorded: {reversalEntry.transaction_ref}
                    </p>
                    <p className="text-[#7F1D1D] dark:text-[#FECACA]">
                      Reversed by {reversalEntry.actor_name} on {formatManila(reversalEntry.created_at)}. Reason: {reversalEntry.reversal_reason}
                    </p>
                  </div>
                )}

                <div className="flex items-center gap-2 rounded-xl bg-[#F7F9F7] dark:bg-[#0B1512] border border-[#E5EAE6] dark:border-[#1E332B] px-3.5 py-2.5 text-xs text-[#5B6B64] dark:text-[#98ABA3]">
                  <ShieldCheck className="w-4 h-4 text-[#087F5B] dark:text-[#34D399] shrink-0" aria-hidden="true" />
                  <span>
                    Ledger entries are append-only and cannot be edited or deleted. Corrections use compensating reversal entries.
                  </span>
                </div>

                {isIssued && !alreadyReversed && canReverse && (
                  <div className="pt-2 flex justify-end">
                    <Button
                      type="button"
                      variant="destructive"
                      leftIcon={<RotateCcw className="w-4 h-4" />}
                      onClick={() => {
                        setReversalError(null);
                        setDialogOpen(true);
                      }}
                    >
                      Request Stamp Reversal
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          <StampReversalDialog
            transaction={dialogOpen ? tx : null}
            isSubmitting={isReversing}
            error={reversalError}
            onCancel={() => !isReversing && setDialogOpen(false)}
            onConfirm={(reason) => void handleConfirmReversal(reason)}
          />
        </ScannerPermissionGuard>
      </div>
    </BusinessDashboardLayout>
  );
}
