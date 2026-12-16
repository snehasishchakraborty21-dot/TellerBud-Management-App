/**
 * Business Admin read-only Cash / Float request DTOs
 * (listBusinessAdminCashFloatRequests / getBusinessAdminCashFloatRequest).
 *
 * Wire shape mirrors Owner Cash/Float requests. BA service/authorization stay
 * separate. Never send businessId — scope is the signed-in BA session.
 * Read-only — no approve / reject / Report Fulfilment from BA.
 */

export type {
  OwnerCashFloatRequestStatus,
  OwnerCashFloatRequestType,
  OwnerCashFloatFulfilmentMethod,
  OwnerCashFloatOwnerFulfilmentView as BusinessAdminCashFloatOwnerFulfilmentView,
  OwnerCashFloatAgentReceiptView as BusinessAdminCashFloatAgentReceiptView,
  OwnerCashFloatRequestListItem as BusinessAdminCashFloatRequestView,
  ListBusinessOwnerCashFloatRequestsResponse as ListBusinessAdminCashFloatRequestsResponse,
  GetBusinessOwnerCashFloatRequestResponse as GetBusinessAdminCashFloatRequestResponse,
} from './businessOwnerCashFloat';

export {
  OWNER_CASH_FLOAT_STATUS_PENDING_REVIEW as BA_CASH_FLOAT_STATUS_PENDING_REVIEW,
  OWNER_CASH_FLOAT_STATUS_APPROVED as BA_CASH_FLOAT_STATUS_APPROVED,
  OWNER_CASH_FLOAT_STATUS_REJECTED as BA_CASH_FLOAT_STATUS_REJECTED,
  OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED as BA_CASH_FLOAT_STATUS_OWNER_FULFILLED,
  OWNER_CASH_FLOAT_STATUS_COMPLETED as BA_CASH_FLOAT_STATUS_COMPLETED,
  OWNER_CASH_FLOAT_FULFILMENT_METHOD_CASH as BA_CASH_FLOAT_FULFILMENT_METHOD_CASH,
  OWNER_CASH_FLOAT_FULFILMENT_METHOD_FLOAT as BA_CASH_FLOAT_FULFILMENT_METHOD_FLOAT,
  OWNER_CASH_FLOAT_REQUEST_ID_PATTERN as BA_CASH_FLOAT_REQUEST_ID_PATTERN,
  DEFAULT_OWNER_CASH_FLOAT_PAGE_SIZE as DEFAULT_BA_CASH_FLOAT_PAGE_SIZE,
  MAX_OWNER_CASH_FLOAT_PAGE_SIZE as MAX_BA_CASH_FLOAT_PAGE_SIZE,
} from './businessOwnerCashFloat';

import type {
  OwnerCashFloatRequestStatus,
  OwnerCashFloatRequestType,
} from './businessOwnerCashFloat';

export const BA_CASH_FLOAT_REQUEST_STATUSES = [
  'pending_review',
  'approved',
  'rejected',
  'owner_fulfilled',
  'completed',
] as const satisfies readonly OwnerCashFloatRequestStatus[];

export const BA_CASH_FLOAT_REQUEST_TYPES = ['cash', 'float'] as const satisfies readonly OwnerCashFloatRequestType[];

export interface ListBusinessAdminCashFloatRequestsInput {
  status?: OwnerCashFloatRequestStatus | null;
  requestType?: OwnerCashFloatRequestType | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessAdminCashFloatErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminCashFloatError {
  kind: BusinessAdminCashFloatErrorKind;
  message: string;
  code?: string;
}
