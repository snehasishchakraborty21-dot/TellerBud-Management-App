/**
 * Super Admin read-only completed Cash Pickup DTOs
 * (listAdminCompletedCashPickupTransactions /
 *  getAdminCompletedCashPickupTransaction).
 *
 * View shape matches Owner completed Cash Pickup. Scope requires an explicit
 * businessId from listAdminBusinesses — never inferred from an Agent.
 * Fees/shares are saved request values — not paid earnings.
 */

import type {
  BusinessOwnerCashPickupTransactionView,
} from './businessOwnerCashPickupTransactions';
import {
  DEFAULT_OWNER_CP_TXN_PAGE_SIZE,
  MAX_OWNER_CP_TXN_DATE_RANGE_DAYS,
  MAX_OWNER_CP_TXN_PAGE_SIZE,
  OWNER_CP_TXN_FEE_FIELDS_NOTE,
  OWNER_CP_TXN_STATUS_DESCRIPTION,
  OWNER_CP_TXN_UI_STATUS,
} from './businessOwnerCashPickupTransactions';
import { ADMIN_BUSINESS_ID_PATTERN } from './adminBusinesses';

export type AdminCompletedCashPickupTransactionView =
  BusinessOwnerCashPickupTransactionView;

export const ADMIN_CP_TXN_FEE_FIELDS_NOTE = OWNER_CP_TXN_FEE_FIELDS_NOTE;
export const ADMIN_CP_TXN_UI_STATUS = OWNER_CP_TXN_UI_STATUS;
export const ADMIN_CP_TXN_STATUS_DESCRIPTION = OWNER_CP_TXN_STATUS_DESCRIPTION;

export const DEFAULT_ADMIN_CP_TXN_PAGE_SIZE = DEFAULT_OWNER_CP_TXN_PAGE_SIZE;
export const MAX_ADMIN_CP_TXN_PAGE_SIZE = MAX_OWNER_CP_TXN_PAGE_SIZE;
export const MAX_ADMIN_CP_TXN_DATE_RANGE_DAYS = MAX_OWNER_CP_TXN_DATE_RANGE_DAYS;

export { ADMIN_BUSINESS_ID_PATTERN };

export interface ListAdminCompletedCashPickupTransactionsResponse {
  transactions: AdminCompletedCashPickupTransactionView[];
  nextPageToken: string | null;
}

export interface GetAdminCompletedCashPickupTransactionResponse {
  transaction: AdminCompletedCashPickupTransactionView;
}

export interface ListAdminCompletedCashPickupTransactionsInput {
  businessId: string;
  fromDate?: string | null;
  toDate?: string | null;
  pageSize?: number;
  pageToken?: string | null;
}

export interface GetAdminCompletedCashPickupTransactionInput {
  businessId: string;
  requestId: string;
}

export type AdminCashPickupTxnErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'business_not_found'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface AdminCashPickupTxnError {
  kind: AdminCashPickupTxnErrorKind;
  message: string;
  code?: string;
}
