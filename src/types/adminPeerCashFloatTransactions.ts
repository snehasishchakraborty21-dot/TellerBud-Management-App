/**
 * Super Admin read-only completed peer Cash/Float DTOs
 * (listAdminCompletedPeerCashFloatTransactions /
 *  getAdminCompletedPeerCashFloatTransaction).
 *
 * View shape matches Owner completed peer CF. Scope requires an explicit
 * businessId from listAdminBusinesses — requester-business only. A matched
 * Agent from that business does not make another requester's request appear.
 * Receipt attests full amount — not a wallet transfer or provider settlement.
 */

import type {
  BusinessOwnerCompletedPeerCashFloatView,
  OwnerPeerCashFloatRequestType,
} from './businessOwnerPeerCashFloatTransactions';
import {
  DEFAULT_OWNER_PEER_CF_PAGE_SIZE,
  MAX_OWNER_PEER_CF_DATE_RANGE_DAYS,
  MAX_OWNER_PEER_CF_PAGE_SIZE,
  OWNER_PEER_CF_RECEIPT_NOTE,
  OWNER_PEER_CF_REQUEST_ID_PATTERN,
  OWNER_PEER_CF_STATUS_DESCRIPTION,
  OWNER_PEER_CF_UI_STATUS,
} from './businessOwnerPeerCashFloatTransactions';
import { ADMIN_BUSINESS_ID_PATTERN } from './adminBusinesses';

export type AdminCompletedPeerCashFloatView =
  BusinessOwnerCompletedPeerCashFloatView;

export type AdminPeerCashFloatRequestType = OwnerPeerCashFloatRequestType;

export const ADMIN_PEER_CF_RECEIPT_NOTE = OWNER_PEER_CF_RECEIPT_NOTE;
export const ADMIN_PEER_CF_UI_STATUS = OWNER_PEER_CF_UI_STATUS;
export const ADMIN_PEER_CF_STATUS_DESCRIPTION = OWNER_PEER_CF_STATUS_DESCRIPTION;
export const ADMIN_PEER_CF_REQUEST_ID_PATTERN = OWNER_PEER_CF_REQUEST_ID_PATTERN;

export const DEFAULT_ADMIN_PEER_CF_PAGE_SIZE = DEFAULT_OWNER_PEER_CF_PAGE_SIZE;
export const MAX_ADMIN_PEER_CF_PAGE_SIZE = MAX_OWNER_PEER_CF_PAGE_SIZE;
export const MAX_ADMIN_PEER_CF_DATE_RANGE_DAYS =
  MAX_OWNER_PEER_CF_DATE_RANGE_DAYS;

export { ADMIN_BUSINESS_ID_PATTERN };

export interface ListAdminCompletedPeerCashFloatTransactionsResponse {
  transactions: AdminCompletedPeerCashFloatView[];
  nextPageToken: string | null;
}

export interface GetAdminCompletedPeerCashFloatTransactionResponse {
  transaction: AdminCompletedPeerCashFloatView;
}

export interface ListAdminCompletedPeerCashFloatTransactionsInput {
  businessId: string;
  requestType?: AdminPeerCashFloatRequestType | null;
  fromDate?: string | null;
  toDate?: string | null;
  pageSize?: number;
  pageToken?: string | null;
}

export interface GetAdminCompletedPeerCashFloatTransactionInput {
  businessId: string;
  requestId: string;
}

export type AdminPeerCashFloatTxnErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'business_not_found'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface AdminPeerCashFloatTxnError {
  kind: AdminPeerCashFloatTxnErrorKind;
  message: string;
  code?: string;
}
