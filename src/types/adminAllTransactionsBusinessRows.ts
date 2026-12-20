import { ADMIN_BUSINESS_ID_PATTERN } from './adminBusinesses';

export const ADMIN_ALL_TXN_SOURCE_CASH_PICKUP = 'completedCashPickup' as const;
export const ADMIN_ALL_TXN_SOURCE_WALK_IN = 'recordedWalkIn' as const;
export const ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT =
  'completedPeerCashFloat' as const;
export const ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT =
  'completedOwnerCashFloat' as const;

export type AdminAllTransactionsSource =
  | typeof ADMIN_ALL_TXN_SOURCE_CASH_PICKUP
  | typeof ADMIN_ALL_TXN_SOURCE_WALK_IN
  | typeof ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT
  | typeof ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT;

export const MAX_ADMIN_ALL_TXN_DATE_RANGE_DAYS = 93;
export const DEFAULT_ADMIN_ALL_TXN_PAGE_SIZE = 10;
export const MAX_ADMIN_ALL_TXN_PAGE_SIZE = 20;
export const MAX_ADMIN_ALL_TXN_SCAN_DOCUMENTS_PER_BUSINESS = 500;
export const MAX_ADMIN_ALL_TXN_SCAN_DOCUMENTS_PER_REQUEST = 2000;
export const ADMIN_ALL_TXN_SCAN_DEADLINE_MS = 45000;
export const ADMIN_ALL_TXN_TIME_ZONE = 'Africa/Lusaka';
/** Export reads consecutive listing pages at the contract maximum page size. */
export const ADMIN_ALL_TXN_EXPORT_PAGE_SIZE = MAX_ADMIN_ALL_TXN_PAGE_SIZE;
/** Hard cap on Businesses included in one All Transactions summary export. */
export const MAX_ADMIN_ALL_TXN_EXPORT_BUSINESSES = 500;
/** Hard cap on listing requests for one export, including the completing page. */
export const MAX_ADMIN_ALL_TXN_EXPORT_REQUESTS = 30;
/** Hard wall-clock cap for collecting one export. */
export const MAX_ADMIN_ALL_TXN_EXPORT_MS = 120_000;

export { ADMIN_BUSINESS_ID_PATTERN };

export type AdminAllTxnWalkInType = 'deposit' | 'withdrawal' | 'purchase';
export type AdminAllTxnRequestType = 'cash' | 'float';
export type AdminAllTxnBusinessStatus = 'Active' | 'Suspended';

export type AdminAllTxnCountMetric =
  | { state: 'complete'; count: number }
  | { state: 'unavailable'; reason: string };

export type AdminAllTxnAmountMetric =
  | {
      state: 'complete';
      amountNgwee: number;
      amount: string;
      currency: 'ZMW';
    }
  | { state: 'unavailable'; reason: string };

export interface AdminAllTransactionsBusinessRow {
  businessId: string;
  name: string;
  status: string;
  ownerPublicId: string | null;
  ownerName: string | null;
  ownerEmail: string | null;
  registeredAgentCount: AdminAllTxnCountMetric;
  agentsOnline: AdminAllTxnCountMetric;
  sourceCountKind: 'completed' | 'recorded';
  sourceCount: AdminAllTxnCountMetric;
  sourceAmount: AdminAllTxnAmountMetric;
  excludedUnmappableCount: number | null;
  mixedTransactionCount: AdminAllTxnCountMetric;
  mixedTransactionValue: AdminAllTxnAmountMetric;
  pendingOrProcessing: AdminAllTxnCountMetric;
  failedOrCancelled: AdminAllTxnCountMetric;
  lastActivity: { state: 'unavailable'; reason: string };
}

export interface ListAdminAllTransactionsBusinessRowsResponse {
  source: AdminAllTransactionsSource;
  fromDate: string;
  toDate: string;
  timeZone: typeof ADMIN_ALL_TXN_TIME_ZONE;
  dateField: 'completedAtIso' | 'recordedAtIso';
  amountField: 'reservationAmountNgwee' | 'amountNgwee';
  amountNote: string;
  transactionType: AdminAllTxnWalkInType | null;
  requestType: AdminAllTxnRequestType | null;
  status: AdminAllTxnBusinessStatus | null;
  pageSize: number;
  directoryOrder: 'activatedAtIsoDescBusinessIdDesc';
  scanDocumentLimitPerBusiness: number;
  scanDocumentLimitPerRequest: number;
  scanDeadlineMs: number;
  agentsOnline: AdminAllTxnCountMetric;
  mixedTransactionCount: AdminAllTxnCountMetric;
  mixedTransactionValue: AdminAllTxnAmountMetric;
  pendingOrProcessing: AdminAllTxnCountMetric;
  failedOrCancelled: AdminAllTxnCountMetric;
  lastActivity: { state: 'unavailable'; reason: string };
  businesses: AdminAllTransactionsBusinessRow[];
  nextPageToken: string | null;
}

export interface ListAdminAllTransactionsBusinessRowsInput {
  source: AdminAllTransactionsSource;
  fromDate: string;
  toDate: string;
  transactionType?: AdminAllTxnWalkInType | null;
  requestType?: AdminAllTxnRequestType | null;
  status?: AdminAllTxnBusinessStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type AdminAllTxnRowsErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'invalid_argument'
  | 'service_unavailable'
  | 'unknown';

export interface AdminAllTxnRowsError {
  kind: AdminAllTxnRowsErrorKind;
  message: string;
  code?: string;
}

export interface AdminLiveMonitorScope {
  businessId?: string;
  fromDate?: string;
  toDate?: string;
  requestType?: AdminAllTxnRequestType | null;
  transactionType?: AdminAllTxnWalkInType | null;
  lockBusiness?: boolean;
}
