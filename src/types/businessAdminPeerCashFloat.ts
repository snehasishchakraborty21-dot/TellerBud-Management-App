/**
 * Business Admin read-only peer Cash/Float REQUEST monitoring DTOs
 * (listBusinessAdminPeerCashFloatRequests / getBusinessAdminPeerCashFloatRequest).
 *
 * Scope: requester-business session only — “Requests from your business.”
 * A matched Agent from this business on another business’s request does not
 * appear here. Read-only — no match/dispatch/offer/cancel/receipt actions.
 *
 * Distinct from completed-transaction tab modules
 * (businessAdminPeerCashFloatTransactions*).
 */

export const BA_PEER_CF_REQ_STATUS_SEARCHING = 'searching' as const;
export const BA_PEER_CF_REQ_STATUS_MATCHED = 'matched' as const;
export const BA_PEER_CF_REQ_STATUS_IN_PROGRESS = 'in_progress' as const;
export const BA_PEER_CF_REQ_STATUS_COMPLETED = 'completed' as const;
export const BA_PEER_CF_REQ_STATUS_TIMED_OUT = 'timed_out' as const;
export const BA_PEER_CF_REQ_STATUS_CANCELLED = 'cancelled' as const;
export const BA_PEER_CF_REQ_STATUS_NO_AGENT = 'no_agent_available' as const;

export const BA_PEER_CF_REQ_STATUSES = [
  BA_PEER_CF_REQ_STATUS_SEARCHING,
  BA_PEER_CF_REQ_STATUS_MATCHED,
  BA_PEER_CF_REQ_STATUS_IN_PROGRESS,
  BA_PEER_CF_REQ_STATUS_COMPLETED,
  BA_PEER_CF_REQ_STATUS_TIMED_OUT,
  BA_PEER_CF_REQ_STATUS_CANCELLED,
  BA_PEER_CF_REQ_STATUS_NO_AGENT,
] as const;

export type BaPeerCashFloatRequestStatus =
  (typeof BA_PEER_CF_REQ_STATUSES)[number];

export const BA_PEER_CF_REQ_TYPE_CASH = 'cash' as const;
export const BA_PEER_CF_REQ_TYPE_FLOAT = 'float' as const;

export const BA_PEER_CF_REQ_TYPES = [
  BA_PEER_CF_REQ_TYPE_CASH,
  BA_PEER_CF_REQ_TYPE_FLOAT,
] as const;

export type BaPeerCashFloatRequestType = (typeof BA_PEER_CF_REQ_TYPES)[number];

export type BaPeerCashFloatVendorType = 'mno' | 'bank';

export const BA_PEER_CF_REQ_ID_PATTERN = /^TB-ATL-\d{6,10}$/;

export const DEFAULT_BA_PEER_CF_REQ_PAGE_SIZE = 20;
export const MAX_BA_PEER_CF_REQ_PAGE_SIZE = 50;

export const BA_PEER_CF_REQ_RECEIPT_NOTE =
  'Receipt fields attest that the requester Agent confirmed receiving the full amount. This is not a wallet transfer or independently verified provider settlement.' as const;

export interface BaPeerCashFloatParticipantView {
  publicAgentId: string;
  displayName: string | null;
  storeId: string | null;
  storeName: string | null;
  boothId: string | null;
  boothName: string | null;
  businessId: string | null;
}

export interface BaPeerCashFloatReceiptView {
  receivedFullAmount: true;
  amount: string;
  amountNgwee: number;
  currency: 'ZMW';
  recordedAt: string;
  confirmedByPublicAgentId: string;
  vendorType: BaPeerCashFloatVendorType | null;
  vendorName: string | null;
  vendorCode: string | null;
}

export interface BusinessAdminPeerCashFloatRequestView {
  requestId: string;
  status: BaPeerCashFloatRequestStatus;
  requestType: BaPeerCashFloatRequestType;
  amount: string;
  amountNgwee: number;
  currency: 'ZMW';
  vendorType: BaPeerCashFloatVendorType | null;
  vendorName: string | null;
  vendorCode: string | null;
  requester: BaPeerCashFloatParticipantView;
  /** Null before match — never invent a matched Agent. */
  matchedAgent: BaPeerCashFloatParticipantView | null;
  createdAt: string;
  matchedAt: string | null;
  inProgressAt: string | null;
  completedAt: string | null;
  timedOutAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  cancelledByPublicAgentId: string | null;
  noAgentAvailableAt: string | null;
  /**
   * Present only when status is completed and the server returned a valid
   * receipt. Null for completed-without-receipt; never invented for other statuses.
   */
  receipt: BaPeerCashFloatReceiptView | null;
  receiptNote: typeof BA_PEER_CF_REQ_RECEIPT_NOTE | null;
}

export interface ListBusinessAdminPeerCashFloatRequestsResponse {
  requests: BusinessAdminPeerCashFloatRequestView[];
  nextPageToken: string | null;
}

export interface GetBusinessAdminPeerCashFloatRequestResponse {
  request: BusinessAdminPeerCashFloatRequestView;
}

export interface ListBusinessAdminPeerCashFloatRequestsInput {
  status?: BaPeerCashFloatRequestStatus | null;
  requestType?: BaPeerCashFloatRequestType | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessAdminPeerCashFloatErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminPeerCashFloatError {
  kind: BusinessAdminPeerCashFloatErrorKind;
  message: string;
  code?: string;
}
