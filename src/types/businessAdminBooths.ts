/**
 * Business Admin read-only booth directory DTOs
 * (listBusinessAdminBooths / getBusinessAdminBooth).
 *
 * Booths are always scoped to a parent storeId.
 * Device placement only when returned by the server.
 * Never send businessId — session scope.
 */

export const BA_BOOTH_STATUS_ACTIVE = 'Active' as const;
export const BA_BOOTH_STATUS_INACTIVE = 'Inactive' as const;
export const BA_BOOTH_STATUS_ARCHIVED = 'Archived' as const;

export const BA_BOOTH_STATUSES = [
  BA_BOOTH_STATUS_ACTIVE,
  BA_BOOTH_STATUS_INACTIVE,
  BA_BOOTH_STATUS_ARCHIVED,
] as const;

export type BusinessAdminBoothStatus = (typeof BA_BOOTH_STATUSES)[number];

export const DEFAULT_BA_BOOTHS_PAGE_SIZE = 20;
export const MAX_BA_BOOTHS_PAGE_SIZE = 50;

export const BA_BOOTH_ID_PATTERN = /^TB-BTH-\d{6}$/;

export interface BusinessAdminBoothView {
  boothId: string;
  storeId: string;
  storeName: string | null;
  boothName: string;
  boothNumber: string;
  status: BusinessAdminBoothStatus | string;
  assignedStaffNames: string[];
  assignedStaffIds: string[];
  /** Null when server omitted device placement fields. */
  assignedDeviceNames: string[] | null;
  assignedDeviceIds: string[] | null;
  /**
   * Optimistic concurrency version from BA list/get (22K.1+).
   * Backend maps legacy docs to 0 explicitly.
   */
  version: number;
  createdAt: string | null;
}

export interface ListBusinessAdminBoothsResponse {
  booths: BusinessAdminBoothView[];
  nextPageToken: string | null;
}

export interface GetBusinessAdminBoothResponse {
  booth: BusinessAdminBoothView;
}

export interface ListBusinessAdminBoothsInput {
  storeId: string;
  status?: BusinessAdminBoothStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export interface GetBusinessAdminBoothInput {
  storeId: string;
  boothId: string;
}

export type BusinessAdminBoothsErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminBoothsError {
  kind: BusinessAdminBoothsErrorKind;
  message: string;
  code?: string;
}
