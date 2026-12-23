/** Live Business Wallet Ledger (us-central1 ledger callables). */

import { ADMIN_BUSINESS_ID_PATTERN } from './adminBusinesses';

export const BUSINESS_WALLET_LEDGER_BUSINESS_ID_PATTERN = ADMIN_BUSINESS_ID_PATTERN;

export const DEFAULT_BUSINESS_WALLET_LEDGER_PAGE_SIZE = 20;
export const MAX_BUSINESS_WALLET_LEDGER_PAGE_SIZE = 50;
export const MAX_MANUAL_BUSINESS_CREDIT_NGWEE = 500_000;

export const BUSINESS_WALLET_LEDGER_PROVISIONING_STATES = [
  'provisioned',
  'not_provisioned',
  'unavailable',
] as const;

export type BusinessWalletLedgerProvisioningState =
  (typeof BUSINESS_WALLET_LEDGER_PROVISIONING_STATES)[number];

export const BUSINESS_WALLET_LEDGER_STATUSES = [
  'ok',
  'empty',
  'incomplete_history',
  'unsupported_ledger_activity',
] as const;

export type BusinessWalletLedgerStatus =
  (typeof BUSINESS_WALLET_LEDGER_STATUSES)[number];

export const BUSINESS_WALLET_LEDGER_HISTORY_COMPLETENESS = [
  'not_established',
] as const;

export type BusinessWalletLedgerHistoryCompleteness =
  (typeof BUSINESS_WALLET_LEDGER_HISTORY_COMPLETENESS)[number];

export type BusinessWalletLedgerRole =
  | 'super_admin'
  | 'business_owner'
  | 'business_admin';

export interface SupportedBusinessWalletLedgerEntry {
  entryId: string;
  type: 'manual_credit';
  direction: 'credit';
  amountNgwee: number;
  createdAt: string;
  settledBalanceNgweeAfter: number;
  heldBalanceNgweeAfter: number;
  availableBalanceNgweeAfter: number;
  /** Super Admin only. Omitted for Owner and Business Admin. */
  reason?: string;
}

export interface UnsupportedBusinessWalletLedgerEntry {
  entryId: string;
  type: 'unsupported';
  direction: null;
  amountNgwee: null;
  createdAt: string | null;
  settledBalanceNgweeAfter: null;
  heldBalanceNgweeAfter: null;
  availableBalanceNgweeAfter: null;
}

export type BusinessWalletLedgerEntry =
  | SupportedBusinessWalletLedgerEntry
  | UnsupportedBusinessWalletLedgerEntry;

export interface ListBusinessWalletLedgerResponse {
  businessId: string;
  walletProvisioningState: BusinessWalletLedgerProvisioningState;
  ledgerStatus: BusinessWalletLedgerStatus;
  historyCompleteness: BusinessWalletLedgerHistoryCompleteness;
  currency: 'ZMW';
  entries: BusinessWalletLedgerEntry[];
  nextPageToken: string | null;
}

export interface BusinessWalletLedgerListFilters {
  fromDate?: string | null;
  toDate?: string | null;
  pageSize?: number;
  pageToken?: string | null;
}

export interface AdminBusinessWalletLedgerListRequest
  extends BusinessWalletLedgerListFilters {
  businessId: string;
}

export type BusinessWalletLedgerErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessWalletLedgerError {
  kind: BusinessWalletLedgerErrorKind;
  message: string;
  code?: string;
}

export const BUSINESS_WALLET_LEDGER_RESPONSE_KEYS = [
  'businessId',
  'walletProvisioningState',
  'ledgerStatus',
  'historyCompleteness',
  'currency',
  'entries',
  'nextPageToken',
] as const;

export const SUPPORTED_BUSINESS_WALLET_LEDGER_ENTRY_KEYS = [
  'entryId',
  'type',
  'direction',
  'amountNgwee',
  'createdAt',
  'settledBalanceNgweeAfter',
  'heldBalanceNgweeAfter',
  'availableBalanceNgweeAfter',
] as const;

export const UNSUPPORTED_BUSINESS_WALLET_LEDGER_ENTRY_KEYS = [
  'entryId',
  'type',
  'direction',
  'amountNgwee',
  'createdAt',
  'settledBalanceNgweeAfter',
  'heldBalanceNgweeAfter',
  'availableBalanceNgweeAfter',
] as const;
