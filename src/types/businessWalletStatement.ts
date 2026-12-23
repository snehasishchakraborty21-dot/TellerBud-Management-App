/** Live Business Wallet financial statements (us-central1 callables). */

import { ADMIN_BUSINESS_ID_PATTERN } from './adminBusinesses';
import type { BusinessWalletLedgerRole } from './businessWalletLedger';

export const BUSINESS_WALLET_STATEMENT_BUSINESS_ID_PATTERN =
  ADMIN_BUSINESS_ID_PATTERN;

export const BUSINESS_WALLET_STATEMENT_TIME_ZONE = 'Africa/Lusaka' as const;
export const MAX_BUSINESS_WALLET_STATEMENT_INCLUSIVE_DAYS = 93;
export const MAX_BUSINESS_WALLET_STATEMENT_ROWS = 500;
export const MAX_BUSINESS_WALLET_STATEMENT_PDF_PAGES = 40;
export const MAX_MANUAL_BUSINESS_CREDIT_NGWEE = 500_000;

export const BUSINESS_WALLET_STATEMENT_FORMATS = ['pdf', 'csv'] as const;
export type BusinessWalletStatementFormat =
  (typeof BUSINESS_WALLET_STATEMENT_FORMATS)[number];

export type BusinessWalletStatementRole = BusinessWalletLedgerRole;

export const BUSINESS_WALLET_STATEMENT_FAILURES = [
  'invalid_request',
  'invalid_date_range',
  'future_dates',
  'period_before_wallet_provisioning',
  'wallet_not_provisioned',
  'wallet_unavailable',
  'incomplete_history',
  'missing_receipt_evidence',
  'unsupported_activity',
  'ambiguous_chronology',
  'invalid_financial_balances',
  'excessive_transaction_volume',
  'excessive_lifetime_history',
  'oversized_response',
  'generation_deadline',
  'snapshot_unavailable',
  'audit_persistence_failure',
  'authentication_failure',
  'changed_business_membership',
  'permission_denied',
  'business_not_found',
] as const;

export type BusinessWalletStatementFailure =
  (typeof BUSINESS_WALLET_STATEMENT_FAILURES)[number];

export type BusinessWalletStatementErrorKind =
  | BusinessWalletStatementFailure
  | 'network'
  | 'pdf_render'
  | 'csv_render'
  | 'pdf_page_limit'
  | 'stale_session'
  | 'unknown';

export interface BusinessWalletStatementError {
  kind: BusinessWalletStatementErrorKind;
  message: string;
  code?: string;
}

export interface BusinessWalletStatementRequest {
  fromDate: string;
  toDate: string;
  format: BusinessWalletStatementFormat;
}

export interface BusinessWalletStatementEntry {
  entryId: string;
  createdAt: string;
  type: 'manual_credit';
  direction: 'credit';
  amountNgwee: number;
  settledBalanceNgweeAfter: number;
  heldBalanceNgweeAfter: number;
  availableBalanceNgweeAfter: number;
  /** Super Admin only. */
  reason?: string;
}

export interface BusinessWalletStatementSuccess {
  generationId: string;
  businessId: string;
  tradingName: string | null;
  legalBusinessName: string | null;
  format: BusinessWalletStatementFormat;
  currency: 'ZMW';
  timeZone: typeof BUSINESS_WALLET_STATEMENT_TIME_ZONE;
  fromDate: string;
  toDate: string;
  effectiveFromAt: string;
  effectiveToAt: string;
  effectiveToInclusive: boolean;
  financialCutoffAt: string;
  generatedAt: string;
  partialCurrentDay: boolean;
  statementEligibility: 'eligible';
  historyCompleteness: 'provable_complete';
  openingSettledBalanceNgwee: number;
  openingHeldBalanceNgwee: number;
  openingAvailableBalanceNgwee: number;
  totalCreditsNgwee: number;
  totalDebitsNgwee: null;
  totalHoldsNgwee: null;
  totalReleasesNgwee: null;
  debitTotalApplicability: 'not_applicable';
  holdMovementApplicability: 'not_applicable';
  releaseMovementApplicability: 'not_applicable';
  transactionCount: number;
  entries: BusinessWalletStatementEntry[];
  closingSettledBalanceNgwee: number;
  closingHeldBalanceNgwee: number;
  closingAvailableBalanceNgwee: number;
}

export const BUSINESS_WALLET_STATEMENT_RESPONSE_KEYS = [
  'generationId',
  'businessId',
  'tradingName',
  'legalBusinessName',
  'format',
  'currency',
  'timeZone',
  'fromDate',
  'toDate',
  'effectiveFromAt',
  'effectiveToAt',
  'effectiveToInclusive',
  'financialCutoffAt',
  'generatedAt',
  'partialCurrentDay',
  'statementEligibility',
  'historyCompleteness',
  'openingSettledBalanceNgwee',
  'openingHeldBalanceNgwee',
  'openingAvailableBalanceNgwee',
  'totalCreditsNgwee',
  'totalDebitsNgwee',
  'totalHoldsNgwee',
  'totalReleasesNgwee',
  'debitTotalApplicability',
  'holdMovementApplicability',
  'releaseMovementApplicability',
  'transactionCount',
  'entries',
  'closingSettledBalanceNgwee',
  'closingHeldBalanceNgwee',
  'closingAvailableBalanceNgwee',
] as const;

export const BUSINESS_WALLET_STATEMENT_ENTRY_KEYS = [
  'entryId',
  'createdAt',
  'type',
  'direction',
  'amountNgwee',
  'settledBalanceNgweeAfter',
  'heldBalanceNgweeAfter',
  'availableBalanceNgweeAfter',
] as const;

export interface BusinessWalletStatementFile {
  format: BusinessWalletStatementFormat;
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
}
