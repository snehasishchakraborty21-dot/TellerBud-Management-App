/**
 * Business Owner read-only completed peer Cash/Float DTOs
 * (listBusinessOwnerCompletedPeerCashFloat /
 *  getBusinessOwnerCompletedPeerCashFloat).
 *
 * Scope: businesses/{session.businessId}/agentPeerCashFloatRequests only
 * (requester-business). A matched Agent from another business does not grant
 * that Owner access. Completed = Agent receipt attestation — not a wallet
 * transfer or independently verified provider settlement.
 */

export const OWNER_PEER_CF_SOURCE = 'peer_cash_float' as const;
export const OWNER_PEER_CF_STATUS_COMPLETED = 'completed' as const;

export const OWNER_PEER_CF_TYPE_CASH = 'cash' as const;
export const OWNER_PEER_CF_TYPE_FLOAT = 'float' as const;

export const OWNER_PEER_CF_REQUEST_TYPES = [
  OWNER_PEER_CF_TYPE_CASH,
  OWNER_PEER_CF_TYPE_FLOAT,
] as const;

export type OwnerPeerCashFloatRequestType =
  (typeof OWNER_PEER_CF_REQUEST_TYPES)[number];

export type OwnerPeerCashFloatVendorType = 'mno' | 'bank';

export const OWNER_PEER_CF_RECEIPT_NOTE =
  'Receipt fields attest that the requester Agent confirmed receiving the full amount. This is not a wallet transfer or provider settlement.' as const;

export const OWNER_PEER_CF_UI_STATUS = 'Completed' as const;

export const OWNER_PEER_CF_STATUS_DESCRIPTION =
  'Completed is an Agent receipt attestation for this peer Cash/Float request. It is not a wallet transfer or independently verified provider settlement.' as const;

export const OWNER_PEER_CF_REQUEST_ID_PATTERN = /^TB-ATL-\d{6,10}$/;

export const DEFAULT_OWNER_PEER_CF_PAGE_SIZE = 20;
export const MAX_OWNER_PEER_CF_PAGE_SIZE = 50;
export const MAX_OWNER_PEER_CF_DATE_RANGE_DAYS = 93;

export interface OwnerPeerCashFloatParticipantView {
  publicAgentId: string;
  displayName: string | null;
  storeId: string | null;
  storeName: string | null;
  boothId: string | null;
  boothName: string | null;
  /** Present for matched Agent when saved at accept; null for requester. */
  businessId: string | null;
}

export interface OwnerPeerCashFloatReceiptView {
  receivedFullAmount: true;
  amount: string;
  amountNgwee: number;
  currency: 'ZMW';
  recordedAt: string;
  confirmedByPublicAgentId: string;
  vendorType: OwnerPeerCashFloatVendorType | null;
  vendorName: string | null;
  vendorCode: string | null;
}

export interface BusinessOwnerCompletedPeerCashFloatView {
  transactionId: string;
  requestId: string;
  source: typeof OWNER_PEER_CF_SOURCE;
  status: typeof OWNER_PEER_CF_STATUS_COMPLETED;
  requestType: OwnerPeerCashFloatRequestType;
  amount: string;
  amountNgwee: number;
  currency: 'ZMW';
  completedAt: string;
  vendorType: OwnerPeerCashFloatVendorType | null;
  vendorName: string | null;
  vendorCode: string | null;
  requester: OwnerPeerCashFloatParticipantView;
  matchedAgent: OwnerPeerCashFloatParticipantView;
  receipt: OwnerPeerCashFloatReceiptView;
  receiptNote: typeof OWNER_PEER_CF_RECEIPT_NOTE;
}

export interface ListBusinessOwnerCompletedPeerCashFloatResponse {
  transactions: BusinessOwnerCompletedPeerCashFloatView[];
  nextPageToken: string | null;
}

export interface GetBusinessOwnerCompletedPeerCashFloatResponse {
  transaction: BusinessOwnerCompletedPeerCashFloatView;
}

export interface ListBusinessOwnerCompletedPeerCashFloatInput {
  requestType?: OwnerPeerCashFloatRequestType | null;
  fromDate?: string | null;
  toDate?: string | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessOwnerPeerCashFloatTxnErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerPeerCashFloatTxnError {
  kind: BusinessOwnerPeerCashFloatTxnErrorKind;
  message: string;
  code?: string;
}
