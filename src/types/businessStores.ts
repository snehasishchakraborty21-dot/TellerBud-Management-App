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
  /**
   * Optimistic concurrency version from list/create/update (22K.1+).
   * Backend maps legacy docs to 0 explicitly — never invent on the client.
   */
  version: number;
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

/** Allowlisted store edit fields — never cityName/province. */
export interface UpdateBusinessStoreChanges {
  storeName?: string;
  cityId?: string;
  physicalAddress?: string;
}

export interface UpdateBusinessStoreInput {
  storeId: string;
  expectedVersion: number;
  changes: UpdateBusinessStoreChanges;
}

export interface UpdateBusinessStoreResponse {
  store: BusinessStoreListItem;
  version: number;
  /** False when submitted changes already match the saved Store (retry). */
  created: boolean;
}

export interface ArchiveBusinessStoreInput {
  storeId: string;
  expectedVersion: number;
  reason: string;
}

export interface ArchiveBusinessStoreResponse {
  store: BusinessStoreListItem;
  version: number;
  status: 'Archived';
  /** False when the Store was already Archived (idempotent retry). */
  created: boolean;
}

/** Canonical Store ID: TB-STR-###### */
export const BUSINESS_STORE_ID_PATTERN = /^TB-STR-\d{6}$/;

export const MAX_STORE_NAME_LENGTH = 200;
export const MAX_STORE_ADDRESS_LENGTH = 500;
export const MAX_STORE_ARCHIVE_REASON_LENGTH = 500;

export const STORE_ARCHIVE_BLOCKER_REASONS = [
  'store_has_active_booths',
  'store_has_assigned_staff',
  'store_has_active_devices',
] as const;

export type StoreArchiveBlockerReason =
  (typeof STORE_ARCHIVE_BLOCKER_REASONS)[number];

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

export interface BusinessStoresErrorDetails {
  reason?: string;
  storeId?: string;
  expectedVersion?: number;
  currentVersion?: number;
  deviceId?: string;
  activeBoothCount?: number;
}

export interface BusinessStoresError {
  kind: BusinessStoresErrorKind;
  message: string;
  code?: string;
  details?: BusinessStoresErrorDetails;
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
