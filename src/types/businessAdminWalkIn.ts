/**
 * Business Admin read-only Walk-In activity DTOs
 * (listBusinessAdminWalkInRecords / getBusinessAdminWalkInRecord).
 *
 * Wire shape mirrors Owner Walk-In. BA service/authorization stay separate.
 * Never send businessId — scope is the signed-in BA session.
 * Status remains `recorded` (Agent-reported, unverified). Not completed/settled.
 */

export type {
  OwnerWalkInTransactionType,
  OwnerWalkInVendorType,
  BusinessOwnerWalkInRecordView as BusinessAdminWalkInRecordView,
  ListBusinessOwnerWalkInRecordsResponse as ListBusinessAdminWalkInRecordsResponse,
  GetBusinessOwnerWalkInRecordResponse as GetBusinessAdminWalkInRecordResponse,
} from './businessOwnerWalkIn';

export {
  OWNER_WALK_IN_STATUS_RECORDED as BA_WALK_IN_STATUS_RECORDED,
  OWNER_WALK_IN_ACTIVITY_KIND as BA_WALK_IN_ACTIVITY_KIND,
  OWNER_WALK_IN_PROVIDER_VERIFICATION_UNVERIFIED as BA_WALK_IN_PROVIDER_VERIFICATION_UNVERIFIED,
  OWNER_WALK_IN_STATUS_LABEL as BA_WALK_IN_STATUS_LABEL,
  OWNER_WALK_IN_STATUS_DESCRIPTION as BA_WALK_IN_STATUS_DESCRIPTION,
  OWNER_WALK_IN_UI_STATUS as BA_WALK_IN_UI_STATUS,
  OWNER_WALK_IN_TX_DEPOSIT as BA_WALK_IN_TX_DEPOSIT,
  OWNER_WALK_IN_TX_WITHDRAWAL as BA_WALK_IN_TX_WITHDRAWAL,
  OWNER_WALK_IN_TX_PURCHASE as BA_WALK_IN_TX_PURCHASE,
  OWNER_WALK_IN_TRANSACTION_TYPES as BA_WALK_IN_TRANSACTION_TYPES,
  DEFAULT_OWNER_WALK_IN_PAGE_SIZE as DEFAULT_BA_WALK_IN_PAGE_SIZE,
  MAX_OWNER_WALK_IN_PAGE_SIZE as MAX_BA_WALK_IN_PAGE_SIZE,
  MAX_OWNER_WALK_IN_DATE_RANGE_DAYS as MAX_BA_WALK_IN_DATE_RANGE_DAYS,
  OWNER_WALK_IN_ID_PATTERN as BA_WALK_IN_ID_PATTERN,
} from './businessOwnerWalkIn';

import type { OwnerWalkInTransactionType } from './businessOwnerWalkIn';

export interface ListBusinessAdminWalkInRecordsInput {
  transactionType?: OwnerWalkInTransactionType | null;
  /** Africa/Lusaka civil date YYYY-MM-DD inclusive start. */
  fromDate?: string | null;
  /** Africa/Lusaka civil date YYYY-MM-DD inclusive end. */
  toDate?: string | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessAdminWalkInErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminWalkInError {
  kind: BusinessAdminWalkInErrorKind;
  message: string;
  code?: string;
}
