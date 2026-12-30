import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useBusinessStore } from '@/src/hooks/useBusinessStore';
import { getBranchMetadata } from '@/src/services/businessStore';
import type { BranchMetadata, BusinessBranch } from '@/src/types/database';

export interface EnrichedBranch extends BusinessBranch {
  meta: BranchMetadata;
}

interface BranchContextValue {
  selectedBranchId: string; // 'all' or branch.id
  setSelectedBranchId: (id: string) => void;
  authorizedBranches: EnrichedBranch[];
  selectedBranch: EnrichedBranch | null;
}

const STORAGE_KEY = 'sulitngani-selected-branch-v1';

const BranchContext = createContext<BranchContextValue | null>(null);

export function BranchProvider({ children }: { children: React.ReactNode }) {
  const { user, business } = useAuth();
  const db = useLocalDb();
  const bStore = useBusinessStore();

  const [selectedBranchId, setSelectedBranchIdState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || 'all';
    } catch {
      return 'all';
    }
  });

  const authorizedBranches: EnrichedBranch[] = (() => {
    if (!business) return [];
    const allBizBranches = db.branches
      .filter((b) => b.business_id === business.id)
      .map((b, idx) => ({
        ...b,
        meta: getBranchMetadata(bStore, b.id, business.id, idx === 0),
      }));

    // Business owners access all their branches; staff see only assigned branches
    if (user && business.owner_id === user.id) {
      return allBizBranches;
    }
    const staff = bStore.staff_records.find(
      (s) => s.business_id === business.id && s.user_id === user?.id && s.status === 'active'
    );
    if (!staff) return [];
    return allBizBranches.filter((b) => staff.assigned_branch_ids.includes(b.id));
  })();

  const setSelectedBranchId = (id: string) => {
    setSelectedBranchIdState(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (
      selectedBranchId !== 'all' &&
      !authorizedBranches.some((b) => b.id === selectedBranchId)
    ) {
      setSelectedBranchIdState('all');
    }
  }, [authorizedBranches, selectedBranchId]);

  const selectedBranch =
    selectedBranchId === 'all'
      ? null
      : authorizedBranches.find((b) => b.id === selectedBranchId) || null;

  return (
    <BranchContext.Provider
      value={{
        selectedBranchId,
        setSelectedBranchId,
        authorizedBranches,
        selectedBranch,
      }}
    >
      {children}
    </BranchContext.Provider>
  );
}

export function useBranchContext() {
  const ctx = useContext(BranchContext);
  if (!ctx) {
    return {
      selectedBranchId: 'all',
      setSelectedBranchId: () => undefined,
      authorizedBranches: [] as EnrichedBranch[],
      selectedBranch: null as EnrichedBranch | null,
    };
  }
  return ctx;
}
