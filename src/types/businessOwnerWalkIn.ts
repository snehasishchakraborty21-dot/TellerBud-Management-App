/**
 * Business Owner read-only Walk-In activity DTOs
 * (listBusinessOwnerWalkInRecords / getBusinessOwnerWalkInRecord).
 *
 * Scope: businesses/{session.businessId}/agentWalkInRecords only.
 * Attribution uses frozen create-time Agent/store/booth fields — never
 * mutable current employment/roster placement.
 *
 * Status remains `recorded` (Agent-reported, unverified). Never map to
 * completed/settled. Amount is Agent-entered activity amount, not settled
 * volume or revenue. No fees, earnings, wallet, SMS/API, export, or mutation.
 */

export const OWNER_WALK_IN_STATUS_RECORDED = 'recorded' as const;
export const OWNER_WALK_IN_ACTIVITY_KIND = 'agent_reported_walk_in' as const;
export const OWNER_WALK_IN_PROVIDER_VERIFICATION_UNVERIFIED =
  'unverified' as const;

export const OWNER_WALK_IN_STATUS_LABEL =
  'Recorded (Agent-reported activity)' as const;
export const OWNER_WALK_IN_STATUS_DESCRIPTION =
  'Agent-reported Walk-In activity. Not provider-verified completion.' as const;

/** Explicit UI status — not completed / settled / provider-confirmed. */
export const OWNER_WALK_IN_UI_STATUS =
  'Recorded — not provider verified' as const;

export const OWNER_WALK_IN_TX_DEPOSIT = 'deposit' as const;
export const OWNER_WALK_IN_TX_WITHDRAWAL = 'withdrawal' as const;
export const OWNER_WALK_IN_TX_PURCHASE = 'purchase' as const;

export const OWNER_WALK_IN_TRANSACTION_TYPES = [
  OWNER_WALK_IN_TX_DEPOSIT,
  OWNER_WALK_IN_TX_WITHDRAWAL,
  OWNER_WALK_IN_TX_PURCHASE,
] as const;

export type OwnerWalkInTransactionType =
  (typeof OWNER_WALK_IN_TRANSACTION_TYPES)[number];

export type OwnerWalkInVendorType = 'mno' | 'bank';

export const DEFAULT_OWNER_WALK_IN_PAGE_SIZE = 20;
export const MAX_OWNER_WALK_IN_PAGE_SIZE = 50;
/** Inclusive civil-day span (fromDate..toDate) cap. */
export const MAX_OWNER_WALK_IN_DATE_RANGE_DAYS = 93;

export const OWNER_WALK_IN_ID_PATTERN = /^TB-WLK-\d{6,10}$/;

export interface BusinessOwnerWalkInRecordView {
  walkInId: string;
  status: typeof OWNER_WALK_IN_STATUS_RECORDED;
  activityKind: typeof OWNER_WALK_IN_ACTIVITY_KIND;
  statusLabel: string;
  statusDescription: string;
  transactionType: OwnerWalkInTransactionType;
  vendorType: OwnerWalkInVendorType;
  vendorName: string;
  vendorCode: string;
  amountNgwee: number;
  /** Decimal ZMW string (Agent-entered activity amount). */
  amount: string;
  currency: 'ZMW';
  publicAgentId: string;
  agentDisplayName: string | null;
  storeId: string;
  storeName: string | null;
  boothId: string;
  boothName: string | null;
  servicePointName: string | null;
  recordedAt: string;
  providerVerificationStatus: typeof OWNER_WALK_IN_PROVIDER_VERIFICATION_UNVERIFIED;
  providerConfirmedAt: null;
}

export interface ListBusinessOwnerWalkInRecordsResponse {
  records: BusinessOwnerWalkInRecordView[];
  nextPageToken: string | null;
}

export interface GetBusinessOwnerWalkInRecordResponse {
  record: BusinessOwnerWalkInRecordView;
}

export interface ListBusinessOwnerWalkInRecordsInput {
  transactionType?: OwnerWalkInTransactionType | null;
  /** Africa/Lusaka civil date YYYY-MM-DD inclusive start. */
  fromDate?: string | null;
  /** Africa/Lusaka civil date YYYY-MM-DD inclusive end. */
  toDate?: string | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessOwnerWalkInErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerWalkInError {
  kind: BusinessOwnerWalkInErrorKind;
  message: string;
  code?: string;
}
