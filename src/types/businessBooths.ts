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
  /**
   * Optimistic concurrency version from list/create/update (22K.1+).
   * Backend maps legacy docs to 0 explicitly — never invent on the client.
   */
  version: number;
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

/** Allowlisted booth edit fields — boothName only. */
export interface UpdateBusinessBoothChanges {
  boothName?: string;
}

export interface UpdateBusinessBoothInput {
  storeId: string;
  boothId: string;
  expectedVersion: number;
  changes: UpdateBusinessBoothChanges;
}

export interface UpdateBusinessBoothResponse {
  booth: BusinessBoothListItem;
  version: number;
  /** False when submitted changes already match the saved Booth (retry). */
  created: boolean;
}

export interface ArchiveBusinessBoothInput {
  storeId: string;
  boothId: string;
  expectedVersion: number;
  reason: string;
}

export interface ArchiveBusinessBoothResponse {
  booth: BusinessBoothListItem;
  version: number;
  status: 'Archived';
  /** False when the Booth was already Archived (idempotent retry). */
  created: boolean;
}

/** Canonical Booth ID: TB-BTH-###### */
export const BUSINESS_BOOTH_ID_PATTERN = /^TB-BTH-\d{6}$/;

export const MAX_BOOTH_NAME_LENGTH = 200;
export const MAX_BOOTH_ARCHIVE_REASON_LENGTH = 500;

export const BOOTH_ARCHIVE_BLOCKER_REASONS = [
  'booth_has_assigned_staff',
  'booth_has_active_devices',
] as const;

export type BoothArchiveBlockerReason =
  (typeof BOOTH_ARCHIVE_BLOCKER_REASONS)[number];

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

export interface BusinessBoothsErrorDetails {
  reason?: string;
  boothId?: string;
  storeId?: string;
  expectedVersion?: number;
  currentVersion?: number;
  deviceId?: string;
}

export interface BusinessBoothsError {
  kind: BusinessBoothsErrorKind;
  message: string;
  code?: string;
  details?: BusinessBoothsErrorDetails;
}
