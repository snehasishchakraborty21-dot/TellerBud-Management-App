/**
 * Business Admin read-only completed peer Cash/Float DTOs
 * (listBusinessAdminCompletedPeerCashFloat / getBusinessAdminCompletedPeerCashFloat).
 *
 * Wire shape mirrors Owner peer completed transactions. BA service/authorization stay separate.
 * Never send businessId — scope is the signed-in BA session.
 */

export type {
  OwnerPeerCashFloatRequestType,
  OwnerPeerCashFloatVendorType,
  BusinessOwnerCompletedPeerCashFloatView as BusinessAdminCompletedPeerCashFloatView,
  ListBusinessOwnerCompletedPeerCashFloatResponse as ListBusinessAdminCompletedPeerCashFloatResponse,
  GetBusinessOwnerCompletedPeerCashFloatResponse as GetBusinessAdminCompletedPeerCashFloatResponse,
} from './businessOwnerPeerCashFloatTransactions';

export {
  OWNER_PEER_CF_SOURCE as BA_PEER_CF_SOURCE,
  OWNER_PEER_CF_STATUS_COMPLETED as BA_PEER_CF_STATUS_COMPLETED,
  OWNER_PEER_CF_TYPE_CASH as BA_PEER_CF_TYPE_CASH,
  OWNER_PEER_CF_TYPE_FLOAT as BA_PEER_CF_TYPE_FLOAT,
  OWNER_PEER_CF_REQUEST_TYPES as BA_PEER_CF_REQUEST_TYPES,
  OWNER_PEER_CF_RECEIPT_NOTE as BA_PEER_CF_RECEIPT_NOTE,
  OWNER_PEER_CF_UI_STATUS as BA_PEER_CF_UI_STATUS,
  OWNER_PEER_CF_STATUS_DESCRIPTION as BA_PEER_CF_STATUS_DESCRIPTION,
  OWNER_PEER_CF_REQUEST_ID_PATTERN as BA_PEER_CF_REQUEST_ID_PATTERN,
  DEFAULT_OWNER_PEER_CF_PAGE_SIZE as DEFAULT_BA_PEER_CF_PAGE_SIZE,
  MAX_OWNER_PEER_CF_PAGE_SIZE as MAX_BA_PEER_CF_PAGE_SIZE,
  MAX_OWNER_PEER_CF_DATE_RANGE_DAYS as MAX_BA_PEER_CF_DATE_RANGE_DAYS,
} from './businessOwnerPeerCashFloatTransactions';

import type { OwnerPeerCashFloatRequestType } from './businessOwnerPeerCashFloatTransactions';

export interface ListBusinessAdminCompletedPeerCashFloatInput {
  requestType?: OwnerPeerCashFloatRequestType | null;
  /** Africa/Lusaka civil date YYYY-MM-DD inclusive start. */
  fromDate?: string | null;
  /** Africa/Lusaka civil date YYYY-MM-DD inclusive end. */
  toDate?: string | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessAdminPeerCashFloatTxnErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminPeerCashFloatTxnError {
  kind: BusinessAdminPeerCashFloatTxnErrorKind;
  message: string;
  code?: string;
}