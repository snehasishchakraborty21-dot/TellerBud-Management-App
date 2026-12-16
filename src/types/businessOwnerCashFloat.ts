/**
 * Business Owner Cash / Float review + fulfilment DTOs
 * (list / get / approve / reject / reportBusinessOwnerCashFloatFulfilment).
 *
 * Backend statuses are snake_case. Approval records a decision only.
 * Owner fulfilment asserts physical Cash handover or manual Float transfer
 * of the saved amount — not payment/provider verification or Agent receipt.
 */

export const OWNER_CASH_FLOAT_STATUS_PENDING_REVIEW = 'pending_review' as const;
export const OWNER_CASH_FLOAT_STATUS_APPROVED = 'approved' as const;
export const OWNER_CASH_FLOAT_STATUS_REJECTED = 'rejected' as const;
export const OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED =
  'owner_fulfilled' as const;
export const OWNER_CASH_FLOAT_STATUS_COMPLETED = 'completed' as const;

export type OwnerCashFloatRequestStatus =
  | typeof OWNER_CASH_FLOAT_STATUS_PENDING_REVIEW
  | typeof OWNER_CASH_FLOAT_STATUS_APPROVED
  | typeof OWNER_CASH_FLOAT_STATUS_REJECTED
  | typeof OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED
  | typeof OWNER_CASH_FLOAT_STATUS_COMPLETED;

export type OwnerCashFloatRequestType = 'cash' | 'float';

export const OWNER_CASH_FLOAT_FULFILMENT_METHOD_CASH =
  'physical_cash_handover' as const;
export const OWNER_CASH_FLOAT_FULFILMENT_METHOD_FLOAT =
  'manual_float_transfer' as const;

export type OwnerCashFloatFulfilmentMethod =
  | typeof OWNER_CASH_FLOAT_FULFILMENT_METHOD_CASH
  | typeof OWNER_CASH_FLOAT_FULFILMENT_METHOD_FLOAT;

export const OWNER_CASH_FLOAT_REQUEST_ID_PATTERN = /^TB-CFR-\d{6,10}$/;

export const OWNER_CASH_FLOAT_REJECTION_REASON_MIN_LENGTH = 1;
export const OWNER_CASH_FLOAT_REJECTION_REASON_MAX_LENGTH = 2000;

export const OWNER_CASH_FLOAT_MANUAL_REFERENCE_MAX_LENGTH = 128;

export const DEFAULT_OWNER_CASH_FLOAT_PAGE_SIZE = 20;
export const MAX_OWNER_CASH_FLOAT_PAGE_SIZE = 50;

export interface OwnerCashFloatOwnerFulfilmentView {
  deliveredFullAmount: true;
  amountNgwee: number;
  amount: string;
  currency: 'ZMW';
  requestType: OwnerCashFloatRequestType;
  method: OwnerCashFloatFulfilmentMethod;
  manualReference: string | null;
  reportedAt: string;
  reportedByOwnerId: string;
  vendorType: 'mno' | 'bank' | null;
  vendorName: string | null;
  vendorCode: string | null;
}

export interface OwnerCashFloatAgentReceiptView {
  receivedFullAmount: true;
  amountNgwee: number;
  amount: string;
  currency: 'ZMW';
  requestType: OwnerCashFloatRequestType;
  confirmedAt: string;
  confirmedByPublicAgentId: string;
  vendorType: 'mno' | 'bank' | null;
  vendorName: string | null;
  vendorCode: string | null;
}

export interface OwnerCashFloatRequestListItem {
  requestId: string;
  status: OwnerCashFloatRequestStatus;
  requestType: OwnerCashFloatRequestType;
  amountNgwee: number;
  /** Exact two-decimal ZMW string. */
  amount: string;
  currency: 'ZMW';
  businessId: string;
  recipientOwnerId: string;
  createdByPublicAgentId: string;
  agentDisplayName: string;
  storeId: string;
  boothId: string;
  storeName: string | null;
  boothName: string | null;
  servicePointName: string | null;
  vendorType: 'mno' | 'bank' | null;
  vendorName: string | null;
  vendorCode: string | null;
  createdAt: string;
  /** ISO decision time; null while pending_review. */
  decidedAt: string | null;
  decidedByOwnerId: string | null;
  /** Rejection text; null unless status is rejected. */
  rejectionReason: string | null;
  /** Present for owner_fulfilled and completed. */
  ownerFulfilment: OwnerCashFloatOwnerFulfilmentView | null;
  /** Present only when status is completed. */
  agentReceipt: OwnerCashFloatAgentReceiptView | null;
}

export interface ListBusinessOwnerCashFloatRequestsResponse {
  requests: OwnerCashFloatRequestListItem[];
  nextPageToken: string | null;
}

export interface GetBusinessOwnerCashFloatRequestResponse {
  request: OwnerCashFloatRequestListItem;
}

export interface DecideBusinessOwnerCashFloatRequestResponse {
  requestId: string;
  status:
    | typeof OWNER_CASH_FLOAT_STATUS_APPROVED
    | typeof OWNER_CASH_FLOAT_STATUS_REJECTED;
  requestType: OwnerCashFloatRequestType;
  amountNgwee: number;
  amount: string;
  currency: 'ZMW';
  businessId: string;
  recipientOwnerId: string;
  /** False when an identical retry matched the saved decision. */
  created: boolean;
  decidedAt: string;
  rejectionReason: string | null;
}

export interface ReportBusinessOwnerCashFloatFulfilmentResponse {
  requestId: string;
  status: typeof OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED;
  requestType: OwnerCashFloatRequestType;
  amountNgwee: number;
  amount: string;
  currency: 'ZMW';
  businessId: string;
  recipientOwnerId: string;
  /** False on identical retry. */
  created: boolean;
  reportedAt: string;
  method: OwnerCashFloatFulfilmentMethod;
  manualReference: string | null;
}

export type BusinessOwnerCashFloatErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'conflicting_decision'
  | 'conflicting_fulfilment'
  | 'not_pending_review'
  | 'not_approved'
  | 'already_completed'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerCashFloatError {
  kind: BusinessOwnerCashFloatErrorKind;
  message: string;
  code?: string;
  /** Backend details.reason when present. */
  reason?: string;
  /** Current request status from a conflict detail, if any. */
  currentStatus?: string | null;
}
