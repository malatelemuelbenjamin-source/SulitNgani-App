export type StampPermissionKey =
  | 'scanner.access'
  | 'scanner.validate'
  | 'stamps.issue'
  | 'stamps.history.view'
  | 'stamps.reverse'
  | 'stamps.audit.view';

export type StampTransactionType = 'STAMP_ISSUED' | 'STAMP_REVERSED';

export interface LoyaltyQrSession {
  id: string;
  token_hash: string;
  manual_code_hash: string;
  customer_id: string;
  wallet_card_id: string;
  campaign_id: string;
  business_id: string;
  expires_at: string;
  consumed_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface GeneratedQrSessionResult {
  session_id: string;
  qr_token: string;
  manual_code: string;
  wallet_card_id: string;
  campaign_id: string;
  business_id: string;
  business_name: string;
  business_logo_url: string | null;
  campaign_name: string;
  expires_at: string;
  validity_seconds: number;
  current_stamps: number;
  required_stamps: number;
  is_completed: boolean;
}

export interface ValidatedQrSessionView {
  session_id: string;
  customer_id: string;
  customer_display_name: string;
  customer_avatar_url: string | null;
  wallet_card_id: string;
  business_id: string;
  business_name: string;
  business_logo_url: string | null;
  branch_id: string;
  branch_name: string;
  campaign_id: string;
  campaign_version_id: string | null;
  campaign_name: string;
  reward_summary: string;
  minimum_purchase_php: number;
  current_stamps: number;
  required_stamps: number;
  after_stamps: number;
  is_completed: boolean;
  expires_at: string;
}

export interface LoyaltyStampTransaction {
  id: string;
  transaction_ref: string;
  business_id: string;
  business_name: string;
  branch_id: string;
  branch_name: string;
  campaign_id: string;
  campaign_name: string;
  campaign_version_id: string | null;
  wallet_card_id: string;
  customer_id: string;
  customer_display_name: string;
  actor_id: string;
  actor_name: string;
  qr_session_id: string | null;
  transaction_type: StampTransactionType;
  stamp_delta: number;
  original_transaction_id: string | null;
  purchase_reference: string | null;
  purchase_amount: number | null;
  staff_note: string | null;
  reversal_reason: string | null;
  idempotency_key: string;
  created_at: string;
}

export interface IssueStampResult {
  transaction: LoyaltyStampTransaction;
  current_stamps: number;
  required_stamps: number;
  progress_percentage: number;
  is_completed: boolean;
  idempotent_replay: boolean;
}

export interface ReverseStampResult {
  reversal_transaction: LoyaltyStampTransaction;
  original_transaction_id: string;
  current_stamps: number;
  required_stamps: number;
  progress_percentage: number;
  is_completed: boolean;
}

export interface StampProgressSummary {
  wallet_card_id: string;
  collected_stamps: number;
  required_stamps: number;
  progress_percentage: number;
  is_completed: boolean;
  total_issued: number;
  total_reversed: number;
}

export interface StampHistoryFilters {
  search?: string;
  branchId?: string;
  campaignId?: string;
  actorId?: string;
  transactionType?: 'all' | StampTransactionType;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export interface StampRateLimitEntry {
  key: string;
  timestamps: number[];
}

export interface StampLocalStore {
  qr_sessions: LoyaltyQrSession[];
  transactions: LoyaltyStampTransaction[];
  rate_limits: StampRateLimitEntry[];
}
