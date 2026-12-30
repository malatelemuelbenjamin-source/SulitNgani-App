import { readLocalStampStore } from '@/src/services/stamp/stampStorage';
import type { StampProgressSummary } from '@/src/types/stamp';

/**
 * Computes verified stamp progress strictly from immutable stamp ledger entries.
 * Never trusts client-stored counters. Clamps result to [0, requiredStamps].
 */
export function computeWalletProgressFromLedger(
  walletCardId: string,
  requiredStamps: number,
  store = readLocalStampStore()
): StampProgressSummary {
  const safeRequired = Math.max(1, Math.floor(requiredStamps));
  let totalIssued = 0;
  let totalReversed = 0;
  let net = 0;

  for (const tx of store.transactions) {
    if (tx.wallet_card_id !== walletCardId) continue;
    if (tx.transaction_type === 'STAMP_ISSUED') {
      totalIssued += Math.abs(tx.stamp_delta);
      net += tx.stamp_delta;
    } else if (tx.transaction_type === 'STAMP_REVERSED') {
      totalReversed += Math.abs(tx.stamp_delta);
      net += tx.stamp_delta; // negative delta
    }
  }

  const collected = Math.max(0, Math.min(safeRequired, net));
  const progressPct = Math.round((collected / safeRequired) * 100);

  return {
    wallet_card_id: walletCardId,
    collected_stamps: collected,
    required_stamps: safeRequired,
    progress_percentage: progressPct,
    is_completed: collected >= safeRequired,
    total_issued: totalIssued,
    total_reversed: totalReversed,
  };
}

export function isTransactionAlreadyReversedSync(
  originalTransactionId: string,
  store = readLocalStampStore()
): boolean {
  return store.transactions.some(
    (tx) =>
      tx.transaction_type === 'STAMP_REVERSED' &&
      tx.original_transaction_id === originalTransactionId
  );
}
