/**
 * Super Admin read-only Walk-In activity DTOs
 * (listAdminWalkInRecords / getAdminWalkInRecord).
 *
 * businessId is a mandatory query target (must exist in the business
 * directory). Authorization is requireSuperAdmin — never Owner session scope.
 * Same privacy-minimized view as Owner Walk-In reads.
 */

import type {
  BusinessOwnerWalkInError,
  BusinessOwnerWalkInErrorKind,
  BusinessOwnerWalkInRecordView,
  GetBusinessOwnerWalkInRecordResponse,
  ListBusinessOwnerWalkInRecordsResponse,
  OwnerWalkInTransactionType,
} from './businessOwnerWalkIn';
import {
  DEFAULT_OWNER_WALK_IN_PAGE_SIZE,
  MAX_OWNER_WALK_IN_DATE_RANGE_DAYS,
  MAX_OWNER_WALK_IN_PAGE_SIZE,
  OWNER_WALK_IN_ID_PATTERN,
  OWNER_WALK_IN_TRANSACTION_TYPES,
  OWNER_WALK_IN_TX_DEPOSIT,
  OWNER_WALK_IN_TX_PURCHASE,
  OWNER_WALK_IN_TX_WITHDRAWAL,
  OWNER_WALK_IN_UI_STATUS,
} from './businessOwnerWalkIn';
import { ADMIN_BUSINESS_ID_PATTERN } from './adminBusinesses';

export type AdminWalkInRecordView = BusinessOwnerWalkInRecordView;

export type ListAdminWalkInRecordsResponse =
  ListBusinessOwnerWalkInRecordsResponse;

export type GetAdminWalkInRecordResponse = GetBusinessOwnerWalkInRecordResponse;

export interface ListAdminWalkInRecordsInput {
  /** Required — never inferred from employment. */
  businessId: string;
  transactionType?: OwnerWalkInTransactionType | null;
  fromDate?: string | null;
  toDate?: string | null;
  pageSize?: number;
  pageToken?: string | null;
}

export interface GetAdminWalkInRecordInput {
  businessId: string;
  walkInId: string;
}

export type AdminWalkInErrorKind =
  | BusinessOwnerWalkInErrorKind
  | 'business_not_found';

export interface AdminWalkInError {
  kind: AdminWalkInErrorKind;
  message: string;
  code?: string;
}

export {
  ADMIN_BUSINESS_ID_PATTERN,
  DEFAULT_OWNER_WALK_IN_PAGE_SIZE as DEFAULT_ADMIN_WALK_IN_PAGE_SIZE,
  MAX_OWNER_WALK_IN_PAGE_SIZE as MAX_ADMIN_WALK_IN_PAGE_SIZE,
  MAX_OWNER_WALK_IN_DATE_RANGE_DAYS as MAX_ADMIN_WALK_IN_DATE_RANGE_DAYS,
  OWNER_WALK_IN_ID_PATTERN as ADMIN_WALK_IN_ID_PATTERN,
  OWNER_WALK_IN_TRANSACTION_TYPES as ADMIN_WALK_IN_TRANSACTION_TYPES,
  OWNER_WALK_IN_TX_DEPOSIT as ADMIN_WALK_IN_TX_DEPOSIT,
  OWNER_WALK_IN_TX_WITHDRAWAL as ADMIN_WALK_IN_TX_WITHDRAWAL,
  OWNER_WALK_IN_TX_PURCHASE as ADMIN_WALK_IN_TX_PURCHASE,
  OWNER_WALK_IN_UI_STATUS as ADMIN_WALK_IN_UI_STATUS,
};

export type { OwnerWalkInTransactionType, BusinessOwnerWalkInError };
