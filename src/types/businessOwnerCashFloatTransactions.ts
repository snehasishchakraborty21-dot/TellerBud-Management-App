/**
 * Business Owner read-only completed Owner→Agent Cash/Float DTOs
 * (listBusinessOwnerCompletedCashFloatTransactions /
 *  getBusinessOwnerCompletedCashFloatTransaction).
 *
 * Scope: businesses/{session.businessId}/ownerCashFloatRequests only.
 * Completed requires Owner fulfilment + Agent full-amount receipt.
 * approved / owner_fulfilled alone are outside this completed tab.
 * Receipt attestation is not a wallet debit or provider settlement.
 */

export const OWNER_CF_TXN_SOURCE = 'owner_cash_float' as const;
export const OWNER_CF_TXN_STATUS_COMPLETED = 'completed' as const;

export const OWNER_CF_TXN_TYPE_CASH = 'cash' as const;
export const OWNER_CF_TXN_TYPE_FLOAT = 'float' as const;

export const OWNER_CF_TXN_REQUEST_TYPES = [
  OWNER_CF_TXN_TYPE_CASH,
  OWNER_CF_TXN_TYPE_FLOAT,
] as const;

export type OwnerCashFloatTxnRequestType =
  (typeof OWNER_CF_TXN_REQUEST_TYPES)[number];

export type OwnerCashFloatTxnVendorType = 'mno' | 'bank';

export const OWNER_CF_TXN_METHOD_PHYSICAL =
  'physical_cash_handover' as const;
export const OWNER_CF_TXN_METHOD_MANUAL_FLOAT =
  'manual_float_transfer' as const;

export const OWNER_CF_TXN_FULFILMENT_METHODS = [
  OWNER_CF_TXN_METHOD_PHYSICAL,
  OWNER_CF_TXN_METHOD_MANUAL_FLOAT,
] as const;

export type OwnerCashFloatTxnFulfilmentMethod =
  (typeof OWNER_CF_TXN_FULFILMENT_METHODS)[number];

export const OWNER_CF_TXN_RECEIPT_NOTE =
  'Agent receipt fields attest that the submitting Agent confirmed receiving the full amount after Owner fulfilment. This is not proof of a wallet debit or provider settlement.' as const;

export const OWNER_CF_TXN_UI_STATUS = 'Completed' as const;

export const OWNER_CF_TXN_STATUS_DESCRIPTION =
  'Completed means Owner fulfilment and Agent full-amount receipt are both recorded. approved and owner_fulfilled alone are outside this completed transactions tab. Receipt attestation is not a wallet debit or independently verified provider settlement.' as const;

export const OWNER_CF_TXN_REQUEST_ID_PATTERN = /^TB-CFR-\d{6,10}$/;

export const DEFAULT_OWNER_CF_TXN_PAGE_SIZE = 20;
export const MAX_OWNER_CF_TXN_PAGE_SIZE = 50;
export const MAX_OWNER_CF_TXN_DATE_RANGE_DAYS = 93;

export interface OwnerCompletedCashFloatAgentView {
  publicAgentId: string;
  displayName: string | null;
  storeId: string | null;
  storeName: string | null;
  boothId: string | null;
  boothName: string | null;
  servicePointName: string | null;
}

export interface OwnerCompletedCashFloatFulfilmentView {
  deliveredFullAmount: true;
  amount: string;
  amountNgwee: number;
  currency: 'ZMW';
  requestType: OwnerCashFloatTxnRequestType;
  method: OwnerCashFloatTxnFulfilmentMethod;
  manualReference: string | null;
  reportedAt: string;
  reportedByOwnerId: string;
  vendorType: OwnerCashFloatTxnVendorType | null;
  vendorName: string | null;
  vendorCode: string | null;
}

export interface OwnerCompletedCashFloatReceiptView {
  receivedFullAmount: true;
  amount: string;
  amountNgwee: number;
  currency: 'ZMW';
  requestType: OwnerCashFloatTxnRequestType;
  confirmedAt: string;
  confirmedByPublicAgentId: string;
  vendorType: OwnerCashFloatTxnVendorType | null;
  vendorName: string | null;
  vendorCode: string | null;
}

export interface BusinessOwnerCompletedCashFloatTransactionView {
  transactionId: string;
  requestId: string;
  source: typeof OWNER_CF_TXN_SOURCE;
  status: typeof OWNER_CF_TXN_STATUS_COMPLETED;
  requestType: OwnerCashFloatTxnRequestType;
  amount: string;
  amountNgwee: number;
  currency: 'ZMW';
  completedAt: string;
  vendorType: OwnerCashFloatTxnVendorType | null;
  vendorName: string | null;
  vendorCode: string | null;
  agent: OwnerCompletedCashFloatAgentView;
  ownerFulfilment: OwnerCompletedCashFloatFulfilmentView;
  agentReceipt: OwnerCompletedCashFloatReceiptView;
  receiptNote: typeof OWNER_CF_TXN_RECEIPT_NOTE;
}

export interface ListBusinessOwnerCompletedCashFloatTransactionsResponse {
  transactions: BusinessOwnerCompletedCashFloatTransactionView[];
  nextPageToken: string | null;
}

export interface GetBusinessOwnerCompletedCashFloatTransactionResponse {
  transaction: BusinessOwnerCompletedCashFloatTransactionView;
}

export interface ListBusinessOwnerCompletedCashFloatTransactionsInput {
  requestType?: OwnerCashFloatTxnRequestType | null;
  fromDate?: string | null;
  toDate?: string | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessOwnerCashFloatTxnErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerCashFloatTxnError {
  kind: BusinessOwnerCashFloatTxnErrorKind;
  message: string;
  code?: string;
}
