import type { BoothStatus } from './organization';

/** List/create row from us-central1 business booth callables. */
export interface BusinessBoothListItem {
  boothId: string;
  storeId: string;
  storeName: string | null;
  boothName: string;
  boothNumber: string;
  status: BoothStatus | string;
  assignedStaffNames: string[];
  assignedStaffIds: string[];
  /** Labels from listBusinessBooths for devices currently at this Booth. */
  assignedDeviceNames: string[];
  /** Canonical device IDs from listBusinessBooths — use `.length` for the count. */
  assignedDeviceIds: string[];
  createdAt: string | null;
}

export interface ListBusinessBoothsResponse {
  booths: BusinessBoothListItem[];
  nextPageToken: string | null;
}

export interface CreateBusinessBoothResponse {
  booth: BusinessBoothListItem;
}

export interface CreateBusinessBoothInput {
  storeId: string;
  boothName: string;
}

/** Canonical Booth ID: TB-BTH-###### */
export const BUSINESS_BOOTH_ID_PATTERN = /^TB-BTH-\d{6}$/;

export const DEFAULT_BUSINESS_BOOTHS_PAGE_SIZE = 20;
export const MAX_BUSINESS_BOOTHS_PAGE_SIZE = 50;

export type BusinessBoothsErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'aborted'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessBoothsError {
  kind: BusinessBoothsErrorKind;
  message: string;
  code?: string;
}
