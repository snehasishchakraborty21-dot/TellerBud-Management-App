/**
 * Business Admin read-only completed Owner→Agent Cash/Float DTOs
 * (listBusinessAdminCompletedCashFloatTransactions /
 *  getBusinessAdminCompletedCashFloatTransaction).
 *
 * Wire shape mirrors Owner completed Cash/Float transactions. BA service/authorization stay separate.
 * Never send businessId — scope is the signed-in BA session.
 */

export type {
  OwnerCashFloatTxnRequestType,
  OwnerCashFloatTxnVendorType,
  OwnerCashFloatTxnFulfilmentMethod,
  BusinessOwnerCompletedCashFloatTransactionView as BusinessAdminCompletedCashFloatTransactionView,
  ListBusinessOwnerCompletedCashFloatTransactionsResponse as ListBusinessAdminCompletedCashFloatTransactionsResponse,
  GetBusinessOwnerCompletedCashFloatTransactionResponse as GetBusinessAdminCompletedCashFloatTransactionResponse,
} from './businessOwnerCashFloatTransactions';

export {
  OWNER_CF_TXN_SOURCE as BA_CF_TXN_SOURCE,
  OWNER_CF_TXN_STATUS_COMPLETED as BA_CF_TXN_STATUS_COMPLETED,
  OWNER_CF_TXN_TYPE_CASH as BA_CF_TXN_TYPE_CASH,
  OWNER_CF_TXN_TYPE_FLOAT as BA_CF_TXN_TYPE_FLOAT,
  OWNER_CF_TXN_REQUEST_TYPES as BA_CF_TXN_REQUEST_TYPES,
  OWNER_CF_TXN_METHOD_PHYSICAL as BA_CF_TXN_METHOD_PHYSICAL,
  OWNER_CF_TXN_METHOD_MANUAL_FLOAT as BA_CF_TXN_METHOD_MANUAL_FLOAT,
  OWNER_CF_TXN_FULFILMENT_METHODS as BA_CF_TXN_FULFILMENT_METHODS,
  OWNER_CF_TXN_RECEIPT_NOTE as BA_CF_TXN_RECEIPT_NOTE,
  OWNER_CF_TXN_UI_STATUS as BA_CF_TXN_UI_STATUS,
  OWNER_CF_TXN_STATUS_DESCRIPTION as BA_CF_TXN_STATUS_DESCRIPTION,
  OWNER_CF_TXN_REQUEST_ID_PATTERN as BA_CF_TXN_REQUEST_ID_PATTERN,
  DEFAULT_OWNER_CF_TXN_PAGE_SIZE as DEFAULT_BA_CF_TXN_PAGE_SIZE,
  MAX_OWNER_CF_TXN_PAGE_SIZE as MAX_BA_CF_TXN_PAGE_SIZE,
  MAX_OWNER_CF_TXN_DATE_RANGE_DAYS as MAX_BA_CF_TXN_DATE_RANGE_DAYS,
} from './businessOwnerCashFloatTransactions';

import type { OwnerCashFloatTxnRequestType } from './businessOwnerCashFloatTransactions';

export interface ListBusinessAdminCompletedCashFloatTransactionsInput {
  requestType?: OwnerCashFloatTxnRequestType | null;
  /** Africa/Lusaka civil date YYYY-MM-DD inclusive start. */
  fromDate?: string | null;
  /** Africa/Lusaka civil date YYYY-MM-DD inclusive end. */
  toDate?: string | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessAdminCashFloatTxnErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminCashFloatTxnError {
  kind: BusinessAdminCashFloatTxnErrorKind;
  message: string;
  code?: string;
}