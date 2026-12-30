import React, { useMemo } from 'react';
import { MapPin, AlertTriangle } from 'lucide-react';
import { useBranchContext } from '@/src/contexts/BranchContext';

interface ScannerBranchSelectorProps {
  disabled?: boolean;
}

/**
 * Requires staff/owners to explicitly choose an active authorized branch
 * before camera scanning or manual code validation can proceed.
 */
export function ScannerBranchSelector({ disabled = false }: ScannerBranchSelectorProps) {
  const { selectedBranchId, setSelectedBranchId, authorizedBranches } = useBranchContext();

  const activeBranches = useMemo(
    () => authorizedBranches.filter((b) => b.is_active),
    [authorizedBranches]
  );

  const selectedIsValid =
    selectedBranchId !== 'all' && activeBranches.some((b) => b.id === selectedBranchId);

  return (
    <div className="rounded-[20px] border border-[#E5EAE6] dark:border-[#1E332B] bg-white dark:bg-[#111E19] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="scanner-branch-select"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#0F1F1A] dark:text-[#F1F6F3]"
        >
          <MapPin className="w-4 h-4 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
          Active Scanning Branch
        </label>
        {selectedIsValid ? (
          <span className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399]">
            Branch selected
          </span>
        ) : (
          <span className="text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
            Selection required
          </span>
        )}
      </div>

      {activeBranches.length === 0 ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] dark:border-[#78350F] dark:bg-[#2B1F0A] p-3 text-xs text-[#92400E] dark:text-[#FDE68A]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            No active authorized branches are assigned to your account. Ask your business owner to assign you to an active branch before scanning.
          </p>
        </div>
      ) : (
        <select
          id="scanner-branch-select"
          value={selectedIsValid ? selectedBranchId : ''}
          onChange={(e) => setSelectedBranchId(e.target.value || 'all')}
          disabled={disabled}
          className="w-full min-h-[44px] rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3.5 text-sm font-medium text-[#0F1F1A] dark:text-[#F1F6F3] focus:outline-none focus:ring-2 focus:ring-[#087F5B] disabled:opacity-60"
        >
          <option value="">Select a branch to start scanning...</option>
          {activeBranches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.branch_name} — {branch.municipality}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
