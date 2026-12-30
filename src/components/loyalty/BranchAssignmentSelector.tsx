import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, Info, PauseCircle } from 'lucide-react';
import { cn } from '@/src/lib/utilities/helpers';
import type { EnrichedBranch } from '@/src/contexts/BranchContext';
import type { BranchAssignmentMode } from '@/src/types/loyalty';

export function BranchAssignmentSelector({
  branches,
  mode,
  selectedBranchIds,
  error,
  disabled = false,
  onChangeMode,
  onChangeBranchIds,
}: {
  branches: EnrichedBranch[];
  mode: BranchAssignmentMode;
  selectedBranchIds: string[];
  error?: string;
  disabled?: boolean;
  onChangeMode: (next: BranchAssignmentMode) => void;
  onChangeBranchIds: (ids: string[]) => void;
}) {
  const activeBranches = branches.filter((b) => b.meta.status === 'active' && b.is_active);
  const activeIds = activeBranches.map((b) => b.id);

  const handleModeSelect = (nextMode: BranchAssignmentMode) => {
    if (disabled) return;
    onChangeMode(nextMode);
    if (nextMode === 'all_active') {
      onChangeBranchIds(activeIds);
    } else if (nextMode === 'single') {
      const keep = selectedBranchIds.find((id) => activeIds.includes(id));
      onChangeBranchIds(keep ? [keep] : activeIds[0] ? [activeIds[0]] : []);
    } else {
      onChangeBranchIds(selectedBranchIds.filter((id) => activeIds.includes(id)));
    }
  };

  const toggleBranch = (branchId: string) => {
    if (disabled) return;
    if (mode === 'single') {
      onChangeBranchIds([branchId]);
      return;
    }
    if (selectedBranchIds.includes(branchId)) {
      onChangeBranchIds(selectedBranchIds.filter((id) => id !== branchId));
    } else {
      onChangeBranchIds([...selectedBranchIds, branchId]);
    }
  };

  if (branches.length === 0) {
    return (
      <div className="p-6 rounded-[14px] border border-dashed border-[#CFD9D2] dark:border-[#284037] bg-[#FAFBF9] dark:bg-[#0F1C18] text-center space-y-2">
        <Building2 className="w-6 h-6 mx-auto text-[#087F5B] dark:text-[#34D399]" />
        <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
          No branches found for this business
        </p>
        <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
          Create at least one active branch before publishing a loyalty campaign. You can still save this campaign as a draft.
        </p>
        <Link
          to="/business/branches/new"
          className="inline-block text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline pt-1"
        >
          Add your first branch
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {(
          [
            {
              key: 'all_active',
              title: 'All Active Branches',
              desc: `Snapshot of ${activeBranches.length} active branch${activeBranches.length === 1 ? '' : 'es'}`,
            },
            {
              key: 'selected',
              title: 'Selected Branches',
              desc: 'Pick specific participating branches',
            },
            {
              key: 'single',
              title: 'Single Branch',
              desc: 'Run campaign at one location only',
            },
          ] as const
        ).map((opt) => (
          <button
            key={opt.key}
            type="button"
            disabled={disabled}
            onClick={() => handleModeSelect(opt.key)}
            className={cn(
              'text-left p-3.5 rounded-[12px] border transition-colors cursor-pointer disabled:opacity-55',
              mode === opt.key
                ? 'border-[#087F5B] bg-[#D1FAE5]/25 dark:border-[#34D399] dark:bg-[#132920]'
                : 'border-[#E2E8E4] dark:border-[#233830] hover:border-[#087F5B]/50'
            )}
          >
            <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">{opt.title}</p>
            <p className="text-xs text-[#64748B] dark:text-[#94ABA0] mt-0.5">{opt.desc}</p>
          </button>
        ))}
      </div>

      {mode === 'all_active' && (
        <div className="flex items-start gap-2.5 p-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#FAFBF9] dark:bg-[#0F1C18] text-xs text-[#475569] dark:text-[#CBD5E1]">
          <Info className="w-4 h-4 text-[#087F5B] shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            All-branch assignment saves an explicit snapshot of your current active branches. Future branches added later are not enrolled automatically without an authorized update.
          </p>
        </div>
      )}

      <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A] border border-[#E2E8E4] dark:border-[#233830] rounded-[12px] overflow-hidden">
        {branches.map((branch) => {
          const isActive = branch.meta.status === 'active' && branch.is_active;
          const isChecked = selectedBranchIds.includes(branch.id);
          const inputDisabled = disabled || !isActive || mode === 'all_active';

          return (
            <label
              key={branch.id}
              className={cn(
                'flex items-center justify-between gap-3 px-4 py-3 text-sm bg-white dark:bg-[#14231E]',
                isActive && !disabled && mode !== 'all_active' && 'cursor-pointer hover:bg-[#FAFBF9] dark:hover:bg-[#172822]',
                !isActive && 'opacity-60'
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <input
                  type={mode === 'single' ? 'radio' : 'checkbox'}
                  name="campaign-branch-selection"
                  checked={isChecked}
                  disabled={inputDisabled}
                  onChange={() => toggleBranch(branch.id)}
                  className="w-4 h-4 accent-[#087F5B] shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0] truncate">
                    {branch.branch_name}
                    {branch.meta.is_main_branch ? ' · Main' : ''}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94ABA0] truncate">
                    {branch.municipality}
                    {branch.meta.barangay ? ` · Brgy. ${branch.meta.barangay}` : ''}
                  </p>
                </div>
              </div>
              {isActive ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] dark:text-[#4ADE80] shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Active</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B] dark:text-[#94ABA0] shrink-0">
                  <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Inactive</span>
                </span>
              )}
            </label>
          );
        })}
      </div>

      {error && <p className="text-xs text-[#DC2626] dark:text-[#F87171]">{error}</p>}
    </div>
  );
}
