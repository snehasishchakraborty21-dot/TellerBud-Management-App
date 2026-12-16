/**
 * Super Admin read-only completed Owner→Agent Cash/Float DTOs
 * (listAdminCompletedCashFloatTransactions /
 *  getAdminCompletedCashFloatTransaction).
 *
 * View shape matches Owner completed CF. Scope requires an explicit
 * businessId from listAdminBusinesses — never inferred from Agent
 * employment. approved / owner_fulfilled / rejected alone are outside
 * this completed tab. Receipt attestation is not a wallet debit or
 * provider settlement.
 */

import type {
  BusinessOwnerCompletedCashFloatTransactionView,
  OwnerCashFloatTxnRequestType,
} from './businessOwnerCashFloatTransactions';
import {
  DEFAULT_OWNER_CF_TXN_PAGE_SIZE,
  MAX_OWNER_CF_TXN_DATE_RANGE_DAYS,
  MAX_OWNER_CF_TXN_PAGE_SIZE,
  OWNER_CF_TXN_RECEIPT_NOTE,
  OWNER_CF_TXN_REQUEST_ID_PATTERN,
  OWNER_CF_TXN_STATUS_DESCRIPTION,
  OWNER_CF_TXN_UI_STATUS,
} from './businessOwnerCashFloatTransactions';
import { ADMIN_BUSINESS_ID_PATTERN } from './adminBusinesses';

export type AdminCompletedCashFloatTransactionView =
  BusinessOwnerCompletedCashFloatTransactionView;

export type AdminCashFloatTxnRequestType = OwnerCashFloatTxnRequestType;

export const ADMIN_CF_TXN_RECEIPT_NOTE = OWNER_CF_TXN_RECEIPT_NOTE;
export const ADMIN_CF_TXN_UI_STATUS = OWNER_CF_TXN_UI_STATUS;
export const ADMIN_CF_TXN_STATUS_DESCRIPTION = OWNER_CF_TXN_STATUS_DESCRIPTION;
export const ADMIN_CF_TXN_REQUEST_ID_PATTERN = OWNER_CF_TXN_REQUEST_ID_PATTERN;

export const DEFAULT_ADMIN_CF_TXN_PAGE_SIZE = DEFAULT_OWNER_CF_TXN_PAGE_SIZE;
export const MAX_ADMIN_CF_TXN_PAGE_SIZE = MAX_OWNER_CF_TXN_PAGE_SIZE;
export const MAX_ADMIN_CF_TXN_DATE_RANGE_DAYS =
  MAX_OWNER_CF_TXN_DATE_RANGE_DAYS;

export { ADMIN_BUSINESS_ID_PATTERN };

export interface ListAdminCompletedCashFloatTransactionsResponse {
  transactions: AdminCompletedCashFloatTransactionView[];
  nextPageToken: string | null;
}

export interface GetAdminCompletedCashFloatTransactionResponse {
  transaction: AdminCompletedCashFloatTransactionView;
}

export interface ListAdminCompletedCashFloatTransactionsInput {
  businessId: string;
  requestType?: AdminCashFloatTxnRequestType | null;
  fromDate?: string | null;
  toDate?: string | null;
  pageSize?: number;
  pageToken?: string | null;
}

export interface GetAdminCompletedCashFloatTransactionInput {
  businessId: string;
  requestId: string;
}

export type AdminCashFloatTxnErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'business_not_found'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface AdminCashFloatTxnError {
  kind: AdminCashFloatTxnErrorKind;
  message: string;
  code?: string;
}
