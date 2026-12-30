import React from 'react';
import { Link } from 'react-router-dom';
import { Award, CheckCircle2, QrCode, ReceiptText, Sparkles } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import type { IssueStampResult } from '@/src/types/stamp';

interface StampSuccessScreenProps {
  result: IssueStampResult;
  businessLogoUrl?: string | null;
  onScanNext: () => void;
}

function formatManilaTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-PH', {
      timeZone: 'Asia/Manila',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function StampSuccessScreen({
  result,
  businessLogoUrl,
  onScanNext,
}: StampSuccessScreenProps) {
  const { transaction, current_stamps, required_stamps, is_completed, idempotent_replay } = result;

  return (
    <div className="rounded-[24px] border border-[#A7F3D0] dark:border-[#1F4A3A] bg-white dark:bg-[#111E19] p-6 sm:p-8 text-center space-y-6 shadow-sm">
      <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
        <div
          className="absolute inset-0 rounded-full bg-[#D1FAE5] dark:bg-[#064E3B] motion-safe:animate-ping opacity-35"
          aria-hidden="true"
        />
        <div className="relative w-16 h-16 rounded-full bg-[#087F5B] text-white flex items-center justify-center shadow-lg">
          {is_completed ? (
            <Award className="w-8 h-8 text-[#F5B942]" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <h2 className="text-2xl font-extrabold text-[#064E3B] dark:text-[#F1F6F3]">
          Stamp Added Successfully!
        </h2>
        <p className="text-sm text-[#5B6B64] dark:text-[#98ABA3]">
          {idempotent_replay
            ? 'This confirmation was already recorded safely — no duplicate stamp was added.'
            : is_completed
              ? 'This loyalty card is now complete! Reward redemption will be available in a future update.'
              : 'The customer’s digital loyalty card has been updated.'}
        </p>
      </div>

      {is_completed && (
        <div className="inline-flex items-center gap-2 rounded-full bg-[#FFFBEB] dark:bg-[#2B1F0A] border border-[#F5B942]/60 px-4 py-1.5 text-xs font-bold text-[#92400E] dark:text-[#F5B942]">
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          Stamp Card Completed ({current_stamps} / {required_stamps})
        </div>
      )}

      <div className="mx-auto max-w-md rounded-2xl border border-[#E5EAE6] dark:border-[#1E332B] bg-[#F7F9F7] dark:bg-[#0B1512] p-4 text-left space-y-3">
        <div className="flex items-center gap-3 pb-3 border-b border-[#E5EAE6] dark:border-[#1E332B]">
          {businessLogoUrl && (
            <img
              src={businessLogoUrl}
              alt={transaction.business_name}
              className="w-10 h-10 rounded-xl object-cover border border-[#E5EAE6] dark:border-[#1E332B]"
            />
          )}
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#0F1F1A] dark:text-[#F1F6F3] truncate">
              {transaction.customer_display_name}
            </p>
            <p className="text-xs text-[#5B6B64] dark:text-[#98ABA3] truncate">
              {transaction.campaign_name}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <dt className="text-[#5B6B64] dark:text-[#98ABA3]">Updated Progress</dt>
            <dd className="font-extrabold text-[#087F5B] dark:text-[#34D399] tabular-nums">
              {current_stamps} / {required_stamps} stamps
            </dd>
          </div>
          <div>
            <dt className="text-[#5B6B64] dark:text-[#98ABA3]">Branch</dt>
            <dd className="font-semibold text-[#0F1F1A] dark:text-[#F1F6F3]">
              {transaction.branch_name}
            </dd>
          </div>
          <div>
            <dt className="text-[#5B6B64] dark:text-[#98ABA3]">Transaction Ref</dt>
            <dd className="font-mono font-bold text-[#0F1F1A] dark:text-[#F1F6F3]">
              {transaction.transaction_ref}
            </dd>
          </div>
          <div>
            <dt className="text-[#5B6B64] dark:text-[#98ABA3]">Timestamp (PHT)</dt>
            <dd className="font-semibold text-[#0F1F1A] dark:text-[#F1F6F3]">
              {formatManilaTime(transaction.created_at)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
        <Button
          type="button"
          variant="primary"
          onClick={onScanNext}
          className="flex-1 min-h-[48px]"
        >
          <QrCode className="w-4 h-4" aria-hidden="true" />
          Scan Next Customer
        </Button>
        <Link to={`/business/scanner/transactions/${transaction.id}`} className="flex-1">
          <Button type="button" variant="outline" className="w-full min-h-[48px]">
            <ReceiptText className="w-4 h-4" aria-hidden="true" />
            View Transaction
          </Button>
        </Link>
      </div>
    </div>
  );
}
