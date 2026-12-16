/**
 * Business Owner read-only completed Cash Pickup transaction DTOs
 * (listBusinessOwnerCashPickupTransactions /
 *  getBusinessOwnerCashPickupTransaction).
 *
 * Scope: completed Cash Pickup requests assigned to session.businessId only.
 * Fees/shares are saved request values — not paid earnings or commission
 * settlement. No Walk-In / peer / Owner Cash-Float merge, totals, export,
 * or mutations.
 */

export const OWNER_CP_TXN_SOURCE = 'cash_pickup' as const;
export const OWNER_CP_TXN_SERVICE_TYPE = 'cashPickup' as const;
export const OWNER_CP_TXN_STATUS_COMPLETED = 'completed' as const;

export const OWNER_CP_TXN_FEE_FIELDS_NOTE =
  'reservationFee and agentVisibleShare are values saved on the request at fee capture. They are not paid earnings or commission settlement.' as const;

/** Explicit UI status — request completion, not provider settlement. */
export const OWNER_CP_TXN_UI_STATUS = 'Completed' as const;

export const OWNER_CP_TXN_STATUS_DESCRIPTION =
  'Cash Pickup request completion state. An Agent-entered provider confirmation is not independent provider settlement.' as const;

export const OWNER_CP_TXN_TX_DEPOSIT = 'deposit' as const;
export const OWNER_CP_TXN_TX_WITHDRAWAL = 'withdrawal' as const;
export const OWNER_CP_TXN_TX_PURCHASE = 'purchase' as const;

export const OWNER_CP_TXN_TRANSACTION_TYPES = [
  OWNER_CP_TXN_TX_DEPOSIT,
  OWNER_CP_TXN_TX_WITHDRAWAL,
  OWNER_CP_TXN_TX_PURCHASE,
] as const;

export type OwnerCashPickupTxnTransactionType =
  (typeof OWNER_CP_TXN_TRANSACTION_TYPES)[number];

export type OwnerCashPickupTxnVendorType = 'mno' | 'bank';

export const DEFAULT_OWNER_CP_TXN_PAGE_SIZE = 20;
export const MAX_OWNER_CP_TXN_PAGE_SIZE = 50;
/** Inclusive civil-day span (fromDate..toDate) cap. */
export const MAX_OWNER_CP_TXN_DATE_RANGE_DAYS = 93;

export interface BusinessOwnerCashPickupTransactionAssignedView {
  publicAgentId: string;
  agentDisplayName: string | null;
  businessId: string;
  businessName: string | null;
  storeId: string;
  storeName: string | null;
  boothId: string;
  boothName: string | null;
  servicePointLabel: string | null;
  assignedAt: string;
}

export interface BusinessOwnerCashPickupTransactionView {
  transactionId: string;
  requestId: string;
  source: typeof OWNER_CP_TXN_SOURCE;
  serviceType: typeof OWNER_CP_TXN_SERVICE_TYPE;
  status: typeof OWNER_CP_TXN_STATUS_COMPLETED;
  transactionType: OwnerCashPickupTxnTransactionType;
  vendorType: OwnerCashPickupTxnVendorType;
  vendorName: string;
  vendorCode: string;
  amount: string;
  amountNgwee: number;
  currency: 'ZMW';
  completedAt: string;
  assigned: BusinessOwnerCashPickupTransactionAssignedView;
  /** Saved reservation fee as ZMW string, when present. */
  reservationFee: string | null;
  /** Saved agent-visible share as ZMW string, when present. */
  agentVisibleShare: string | null;
  feeFieldsNote: typeof OWNER_CP_TXN_FEE_FIELDS_NOTE;
}

export interface ListBusinessOwnerCashPickupTransactionsResponse {
  transactions: BusinessOwnerCashPickupTransactionView[];
  nextPageToken: string | null;
}

export interface GetBusinessOwnerCashPickupTransactionResponse {
  transaction: BusinessOwnerCashPickupTransactionView;
}

export interface ListBusinessOwnerCashPickupTransactionsInput {
  /** Africa/Lusaka civil date YYYY-MM-DD inclusive start. */
  fromDate?: string | null;
  /** Africa/Lusaka civil date YYYY-MM-DD inclusive end. */
  toDate?: string | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessOwnerCashPickupTxnErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerCashPickupTxnError {
  kind: BusinessOwnerCashPickupTxnErrorKind;
  message: string;
  code?: string;
}
