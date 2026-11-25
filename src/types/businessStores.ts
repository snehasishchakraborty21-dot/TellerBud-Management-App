import type { StoreStatus } from './organization';

/** List/create row from us-central1 business store callables. */
export interface BusinessStoreListItem {
  storeId: string;
  storeName: string;
  storeNumber: string;
  storeCode: string;
  cityId: string | null;
  cityName: string | null;
  province: string | null;
  physicalAddress: string | null;
  status: StoreStatus | string;
  boothCount: number;
  assignedStaffCount: number;
  /** Live count from listBusinessStores (devices currently placed under the Store). */
  assignedDeviceCount: number;
  createdAt: string | null;
}

export interface ListBusinessStoresResponse {
  stores: BusinessStoreListItem[];
  nextPageToken: string | null;
}

export interface CreateBusinessStoreResponse {
  store: BusinessStoreListItem;
}

export interface CreateBusinessStoreInput {
  storeName: string;
  cityId: string;
  physicalAddress: string;
}

/** Canonical Store ID: TB-STR-###### */
export const BUSINESS_STORE_ID_PATTERN = /^TB-STR-\d{6}$/;

export const DEFAULT_BUSINESS_STORES_PAGE_SIZE = 20;
export const MAX_BUSINESS_STORES_PAGE_SIZE = 50;

export type BusinessStoresErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'aborted'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessStoresError {
  kind: BusinessStoresErrorKind;
  message: string;
  code?: string;
}

/** Public picker city from listPublicOperatingCities. */
export interface PublicOperatingCity {
  cityId: string;
  cityName: string;
  province: string | null;
}

export interface ListPublicOperatingCitiesResponse {
  cities: PublicOperatingCity[];
}
