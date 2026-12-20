import type {
  AdminAllTransactionsSource,
  AdminAllTxnAmountMetric,
  AdminAllTxnBusinessStatus,
  AdminAllTxnCountMetric,
  AdminAllTxnRequestType,
  AdminAllTxnRowsError,
  AdminAllTxnWalkInType,
} from './adminAllTransactionsBusinessRows';
import { ADMIN_ALL_TXN_TIME_ZONE } from './adminAllTransactionsBusinessRows';

export const MAX_ADMIN_ALL_TXN_KPI_DATE_RANGE_DAYS = 93;
export const MAX_ADMIN_ALL_TXN_KPI_DIRECTORY_DOCUMENTS = 500;
export const MAX_ADMIN_ALL_TXN_KPI_SCAN_DOCUMENTS_PER_BUSINESS = 500;
export const MAX_ADMIN_ALL_TXN_KPI_MATCHING_DOCUMENTS = 2000;
export const MAX_ADMIN_ALL_TXN_KPI_REQUEST_DOCUMENTS = 2500;
export const ADMIN_ALL_TXN_KPI_SCAN_DEADLINE_MS = 45000;
export const ADMIN_ALL_TXN_KPI_DATE_MEANING =
  'currentStatusEnteredDuringWindow' as const;

export type AdminAllTxnKpiCountMetric =
  | { state: 'complete'; count: number }
  | { state: 'unavailable'; reason: string }
  | { state: 'not_applicable'; reason: string };

export const ADMIN_ALL_TXN_KPI_CP_AMOUNT_LABEL =
  'OTC principal: stored reservationAmountNgwee';
export const ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_LABEL =
  'Recorded Walk-In amount: stored amountNgwee';
export const ADMIN_ALL_TXN_KPI_PEER_AMOUNT_LABEL =
  'Peer Cash/Float request amount: stored amountNgwee';
export const ADMIN_ALL_TXN_KPI_OWNER_AMOUNT_LABEL =
  'Owner Cash/Float request amount: stored amountNgwee';

export const ADMIN_ALL_TXN_KPI_CP_AMOUNT_NOTE =
  'Sum of stored reservationAmountNgwee on mapper-accepted completed ' +
  'Cash Pickup requests across every eligible Business, attributed ' +
  'by the immutable assigned Business snapshot. This is OTC ' +
  'principal, not the Reservation Fee, settled volume, or revenue.';
export const ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_NOTE =
  'Sum of stored amountNgwee on mapper-accepted recorded Walk-In ' +
  'rows across every eligible Business. Walk-In activity is ' +
  'Agent-reported and not provider-verified. This is not settled ' +
  'volume or revenue.';
export const ADMIN_ALL_TXN_KPI_PEER_AMOUNT_NOTE =
  'Sum of stored request amountNgwee on mapper-accepted completed ' +
  'peer Cash/Float requests under each requester Business. The Agent ' +
  'receipt is an attestation, not a wallet transfer or settlement. ' +
  'This is not settled volume or revenue.';
export const ADMIN_ALL_TXN_KPI_OWNER_AMOUNT_NOTE =
  'Sum of stored request amountNgwee on mapper-accepted completed ' +
  'Owner-to-Agent Cash/Float requests. Owner fulfilment and Agent ' +
  'receipt are completion gates, not a wallet debit or settlement. ' +
  'This is not settled volume or revenue.';

export interface GetAdminAllTransactionsBusinessKpisInput {
  source: AdminAllTransactionsSource;
  fromDate: string;
  toDate: string;
  transactionType?: AdminAllTxnWalkInType | null;
  requestType?: AdminAllTxnRequestType | null;
  status?: AdminAllTxnBusinessStatus | null;
}

export interface GetAdminAllTransactionsBusinessKpisResponse {
  source: AdminAllTransactionsSource;
  fromDate: string;
  toDate: string;
  timeZone: typeof ADMIN_ALL_TXN_TIME_ZONE;
  transactionType: AdminAllTxnWalkInType | null;
  requestType: AdminAllTxnRequestType | null;
  status: AdminAllTxnBusinessStatus | null;
  dateField: 'completedAtIso' | 'recordedAtIso';
  dateMeaning: typeof ADMIN_ALL_TXN_KPI_DATE_MEANING | null;
  countKind: 'completed' | 'recorded';
  amountField: 'reservationAmountNgwee' | 'amountNgwee';
  amountLabel: string;
  amountNote: string;
  directoryOrder: 'activatedAtIsoDescBusinessIdDesc';
  scanDirectoryDocumentLimit: number;
  scanMatchingDocumentLimit: number;
  scanDocumentLimitPerBusiness: number;
  scanRequestDocumentLimit: number;
  scanDeadlineMs: number;
  eligibleBusinessCount: number | null;
  sourceCount: AdminAllTxnCountMetric;
  sourceAmount: AdminAllTxnAmountMetric;
  excludedUnmappableCount: number | null;
  totalTransactions: AdminAllTxnKpiCountMetric;
  pendingOrProcessing: AdminAllTxnKpiCountMetric;
  failedOrCancelled: AdminAllTxnKpiCountMetric;
}

export type AdminAllTxnKpisError = AdminAllTxnRowsError;
