/**
 * Business Admin read-only store directory DTOs
 * (listBusinessAdminStores / getBusinessAdminStore).
 *
 * Device placement counts only when returned by the server (nullable).
 * Never send businessId — session scope.
 */

export const BA_STORE_STATUS_ACTIVE = 'Active' as const;
export const BA_STORE_STATUS_INACTIVE = 'Inactive' as const;
export const BA_STORE_STATUS_ARCHIVED = 'Archived' as const;

export const BA_STORE_STATUSES = [
  BA_STORE_STATUS_ACTIVE,
  BA_STORE_STATUS_INACTIVE,
  BA_STORE_STATUS_ARCHIVED,
] as const;

export type BusinessAdminStoreStatus = (typeof BA_STORE_STATUSES)[number];

export const DEFAULT_BA_STORES_PAGE_SIZE = 20;
export const MAX_BA_STORES_PAGE_SIZE = 50;

export const BA_STORE_ID_PATTERN = /^TB-STR-\d{6}$/;

export interface BusinessAdminStoreView {
  storeId: string;
  storeName: string;
  storeNumber: string;
  storeCode: string;
  cityId: string | null;
  cityName: string | null;
  province: string | null;
  physicalAddress: string | null;
  status: BusinessAdminStoreStatus | string;
  boothCount: number | null;
  assignedStaffCount: number | null;
  /** Null when server omitted device placement — do not invent 0. */
  assignedDeviceCount: number | null;
  /**
   * Optimistic concurrency version from BA list/get (22K.1+).
   * Backend maps legacy docs to 0 explicitly.
   */
  version: number;
  createdAt: string | null;
}

export interface ListBusinessAdminStoresResponse {
  stores: BusinessAdminStoreView[];
  nextPageToken: string | null;
}

export interface GetBusinessAdminStoreResponse {
  store: BusinessAdminStoreView;
}

export interface ListBusinessAdminStoresInput {
  status?: BusinessAdminStoreStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessAdminStoresErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminStoresError {
  kind: BusinessAdminStoresErrorKind;
  message: string;
  code?: string;
}
