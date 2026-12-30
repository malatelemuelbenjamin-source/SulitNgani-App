import { mapAuthError, supabase } from '@/src/lib/supabase/client';
import { resolveActorBusinessAccess } from '@/src/services/businessStore';
import { getStampDataMode, readLocalStampStore } from '@/src/services/stamp/stampStorage';
import type { LoyaltyStampTransaction, StampHistoryFilters } from '@/src/types/stamp';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

export interface PaginatedStampHistory {
  items: LoyaltyStampTransaction[];
  total: number;
  page: number;
  pageSize: number;
}

function applyFilters(
  list: LoyaltyStampTransaction[],
  filters: StampHistoryFilters
): PaginatedStampHistory {
  const q = (filters.search || '').trim().toLowerCase();
  const filtered = list.filter((t) => {
    if (filters.branchId && filters.branchId !== 'all' && t.branch_id !== filters.branchId) {
      return false;
    }
    if (
      filters.campaignId &&
      filters.campaignId !== 'all' &&
      t.campaign_id !== filters.campaignId
    ) {
      return false;
    }
    if (filters.actorId && filters.actorId !== 'all' && t.actor_id !== filters.actorId) {
      return false;
    }
    if (
      filters.transactionType &&
      filters.transactionType !== 'all' &&
      t.transaction_type !== filters.transactionType
    ) {
      return false;
    }
    if (filters.dateFrom) {
      const fromMs = new Date(filters.dateFrom).getTime();
      if (new Date(t.created_at).getTime() < fromMs) return false;
    }
    if (filters.dateTo) {
      const toMs = new Date(filters.dateTo).getTime() + 86_399_999;
      if (new Date(t.created_at).getTime() > toMs) return false;
    }
    if (q) {
      const hay = `${t.transaction_ref} ${t.customer_display_name} ${t.campaign_name} ${t.branch_name} ${t.purchase_reference || ''} ${t.actor_name}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = filtered.sort((a, b) => b.created_at.localeCompare(a.created_at));
  const pageSize = Math.max(1, Math.min(100, filters.pageSize ?? 15));
  const page = Math.max(1, filters.page ?? 1);
  const start = (page - 1) * pageSize;

  return {
    items: sorted.slice(start, start + pageSize),
    total: sorted.length,
    page,
    pageSize,
  };
}

export async function fetchBusinessStampHistory(params: {
  actorId: string;
  businessId: string;
  filters?: StampHistoryFilters;
}): Promise<PaginatedStampHistory> {
  const filters = params.filters ?? {};
  if (getStampDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_business_stamp_history', {
      p_business_id: params.businessId,
      p_branch_id: filters.branchId && filters.branchId !== 'all' ? filters.branchId : null,
      p_campaign_id:
        filters.campaignId && filters.campaignId !== 'all' ? filters.campaignId : null,
      p_actor_id: filters.actorId && filters.actorId !== 'all' ? filters.actorId : null,
      p_transaction_type:
        filters.transactionType && filters.transactionType !== 'all'
          ? filters.transactionType
          : null,
      p_search: filters.search?.trim() || null,
      p_date_from: filters.dateFrom || null,
      p_date_to: filters.dateTo || null,
      p_page: filters.page ?? 1,
      p_page_size: filters.pageSize ?? 15,
    });
    if (error) throw new Error(mapAuthError(error));
    return data as PaginatedStampHistory;
  }

  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (
    !access.isOwner &&
    !access.permissions.includes('stamps.history.view') &&
    !access.permissions.includes('stamps.audit.view')
  ) {
    throw new Error('You do not have permission to view stamp transaction history.');
  }

  const store = readLocalStampStore();
  let scoped = store.transactions.filter((t) => t.business_id === params.businessId);
  if (!access.isOwner && access.staffRecord) {
    scoped = scoped.filter((t) =>
      access.staffRecord!.assigned_branch_ids.includes(t.branch_id)
    );
  }
  return applyFilters(scoped, filters);
}

export async function fetchCustomerStampHistory(params: {
  customerId: string;
  walletCardId?: string;
}): Promise<LoyaltyStampTransaction[]> {
  if (getStampDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_customer_stamp_history', {
      p_wallet_card_id: params.walletCardId ?? null,
    });
    if (error) throw new Error(mapAuthError(error));
    return (data || []) as LoyaltyStampTransaction[];
  }

  const store = readLocalStampStore();
  return store.transactions
    .filter((t) => {
      if (t.customer_id !== params.customerId) return false;
      if (params.walletCardId && t.wallet_card_id !== params.walletCardId) return false;
      return true;
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getStampTransactionByIdSync(params: {
  actorId: string;
  businessId: string;
  transactionId: string;
}): LoyaltyStampTransaction | null {
  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (
    !access.isOwner &&
    !access.permissions.includes('stamps.history.view') &&
    !access.permissions.includes('stamps.audit.view')
  ) {
    return null;
  }
  const store = readLocalStampStore();
  const tx = store.transactions.find(
    (t) => t.id === params.transactionId && t.business_id === params.businessId
  );
  if (!tx) return null;
  if (
    !access.isOwner &&
    access.staffRecord &&
    !access.staffRecord.assigned_branch_ids.includes(tx.branch_id)
  ) {
    return null;
  }
  return tx;
}
