/**
 * Business Admin read-only completed Cash Pickup transaction DTOs
 * (listBusinessAdminCashPickupTransactions / getBusinessAdminCashPickupTransaction).
 *
 * Wire shape mirrors Owner Cash Pickup completed transactions. BA service/authorization stay separate.
 * Never send businessId — scope is the signed-in BA session.
 */

export type {
  OwnerCashPickupTxnTransactionType,
  OwnerCashPickupTxnVendorType,
  BusinessOwnerCashPickupTransactionView as BusinessAdminCashPickupTransactionView,
  ListBusinessOwnerCashPickupTransactionsResponse as ListBusinessAdminCashPickupTransactionsResponse,
  GetBusinessOwnerCashPickupTransactionResponse as GetBusinessAdminCashPickupTransactionResponse,
} from './businessOwnerCashPickupTransactions';

export {
  OWNER_CP_TXN_SOURCE as BA_CP_TXN_SOURCE,
  OWNER_CP_TXN_SERVICE_TYPE as BA_CP_TXN_SERVICE_TYPE,
  OWNER_CP_TXN_STATUS_COMPLETED as BA_CP_TXN_STATUS_COMPLETED,
  OWNER_CP_TXN_FEE_FIELDS_NOTE as BA_CP_TXN_FEE_FIELDS_NOTE,
  OWNER_CP_TXN_UI_STATUS as BA_CP_TXN_UI_STATUS,
  OWNER_CP_TXN_STATUS_DESCRIPTION as BA_CP_TXN_STATUS_DESCRIPTION,
  OWNER_CP_TXN_TX_DEPOSIT as BA_CP_TXN_TX_DEPOSIT,
  OWNER_CP_TXN_TX_WITHDRAWAL as BA_CP_TXN_TX_WITHDRAWAL,
  OWNER_CP_TXN_TX_PURCHASE as BA_CP_TXN_TX_PURCHASE,
  OWNER_CP_TXN_TRANSACTION_TYPES as BA_CP_TXN_TRANSACTION_TYPES,
  DEFAULT_OWNER_CP_TXN_PAGE_SIZE as DEFAULT_BA_CP_TXN_PAGE_SIZE,
  MAX_OWNER_CP_TXN_PAGE_SIZE as MAX_BA_CP_TXN_PAGE_SIZE,
  MAX_OWNER_CP_TXN_DATE_RANGE_DAYS as MAX_BA_CP_TXN_DATE_RANGE_DAYS,
} from './businessOwnerCashPickupTransactions';

export interface ListBusinessAdminCashPickupTransactionsInput {
  /** Africa/Lusaka civil date YYYY-MM-DD inclusive start. */
  fromDate?: string | null;
  /** Africa/Lusaka civil date YYYY-MM-DD inclusive end. */
  toDate?: string | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessAdminCashPickupTxnErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminCashPickupTxnError {
  kind: BusinessAdminCashPickupTxnErrorKind;
  message: string;
  code?: string;
}