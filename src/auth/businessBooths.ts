import type {
  ArchiveBusinessBoothResponse,
  BoothArchiveBlockerReason,
  BusinessBoothListItem,
  BusinessBoothsError,
  BusinessBoothsErrorDetails,
  BusinessBoothsErrorKind,
  CreateBusinessBoothResponse,
  ListBusinessBoothsResponse,
  UpdateBusinessBoothChanges,
  UpdateBusinessBoothResponse,
} from '../types/businessBooths';
import {
  BOOTH_ARCHIVE_BLOCKER_REASONS,
  BUSINESS_BOOTH_ID_PATTERN,
  MAX_BOOTH_ARCHIVE_REASON_LENGTH,
  MAX_BOOTH_NAME_LENGTH,
} from '../types/businessBooths';
import { BUSINESS_STORE_ID_PATTERN } from '../types/businessStores';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNullableString(value: unknown): string | null {
  const trimmed = asTrimmedString(value);
  return trimmed === '' ? null : trimmed;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => asTrimmedString(item))
    .filter((item) => item !== '');
}

/** True when value is a non-negative safe integer concurrency version. */
export function isValidBoothVersion(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
  );
}

/**
 * Require authoritative version from a live Booth response.
 * Backend maps legacy docs to 0 explicitly — never invent 0 on the client.
 */
export function readRequiredBoothVersion(value: unknown): number {
  if (isValidBoothVersion(value)) {
    return value;
  }
  throw {
    kind: 'service_unavailable',
    message:
      'Booth response was missing a valid version. Refresh and try again.',
  } satisfies BusinessBoothsError;
}

/** Optional parse for error details only — never for expectedVersion. */
export function readOptionalBoothVersion(value: unknown): number | null {
  return isValidBoothVersion(value) ? value : null;
}

export function normalizeBoothName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Build allowlisted booth changes — boothName only when it differs. */
export function buildOwnerBoothUpdateChanges(input: {
  loaded: Pick<BusinessBoothListItem, 'boothName'>;
  boothName: string;
}): UpdateBusinessBoothChanges {
  const changes: UpdateBusinessBoothChanges = {};
  const nextName = normalizeBoothName(input.boothName);
  const loadedName = normalizeBoothName(input.loaded.boothName || '');
  if (nextName !== loadedName) {
    changes.boothName = nextName;
  }
  return changes;
}

export function ownerBoothUpdateChangesAreEmpty(
  changes: UpdateBusinessBoothChanges
): boolean {
  return changes.boothName === undefined;
}

export function boothMatchesIntendedUpdate(input: {
  saved: BusinessBoothListItem;
  intended: UpdateBusinessBoothChanges;
}): boolean {
  const { saved, intended } = input;
  if (
    intended.boothName !== undefined &&
    normalizeBoothName(saved.boothName) !==
      normalizeBoothName(intended.boothName)
  ) {
    return false;
  }
  return true;
}

export function isStaleBoothVersionError(err: BusinessBoothsError): boolean {
  return (
    err.kind === 'aborted' &&
    (err.details?.reason === 'stale_booth_version' ||
      /booth changed/i.test(err.message))
  );
}

export function businessBoothsErrorMessage(
  kind: BusinessBoothsErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to manage booths.';
    case 'permission':
      return 'This account is not authorised to manage booths.';
    case 'not_found':
      return 'Booth or parent store was not found.';
    case 'failed_precondition':
      return 'Booths cannot be loaded or updated for this store right now.';
    case 'invalid_argument':
      return 'Invalid booth request.';
    case 'aborted':
      return 'Booth changed since this request was prepared. Refresh and try again.';
    case 'service_unavailable':
      return 'Booths are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to update booths right now. Please try again.';
  }
}

function parseBoothsErrorDetails(
  value: unknown
): BusinessBoothsErrorDetails | undefined {
  const root = asRecord(value);
  if (!root) return undefined;
  const reason = asTrimmedString(root.reason) || undefined;
  const boothId = asTrimmedString(root.boothId) || undefined;
  const storeId = asTrimmedString(root.storeId) || undefined;
  const deviceId = asTrimmedString(root.deviceId) || undefined;
  const expectedVersion = readOptionalBoothVersion(root.expectedVersion);
  const currentVersion = readOptionalBoothVersion(root.currentVersion);
  if (
    !reason &&
    !boothId &&
    !storeId &&
    !deviceId &&
    expectedVersion === null &&
    currentVersion === null
  ) {
    return undefined;
  }
  return {
    reason,
    boothId,
    storeId,
    deviceId,
    expectedVersion: expectedVersion ?? undefined,
    currentVersion: currentVersion ?? undefined,
  };
}

export function normalizeBoothArchiveReason(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function assertValidBoothArchiveReason(reason: string): string {
  const normalized = normalizeBoothArchiveReason(reason);
  if (!normalized) {
    throw {
      kind: 'invalid_argument',
      message: 'reason is required.',
    } satisfies BusinessBoothsError;
  }
  if (normalized.length > MAX_BOOTH_ARCHIVE_REASON_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: 'reason is too long.',
    } satisfies BusinessBoothsError;
  }
  return normalized;
}

export function isBoothArchiveBlockerReason(
  value: string | undefined
): value is BoothArchiveBlockerReason {
  return (
    !!value &&
    (BOOTH_ARCHIVE_BLOCKER_REASONS as readonly string[]).includes(value)
  );
}

export function describeBoothArchiveBlocker(err: BusinessBoothsError): {
  message: string;
  reviewPath: string;
  reviewLabel: string;
} | null {
  const reason = err.details?.reason;
  if (!isBoothArchiveBlockerReason(reason) && err.kind !== 'failed_precondition') {
    return null;
  }
  const code = reason || '';
  if (
    code === 'booth_has_assigned_staff' ||
    /assigned staff/i.test(err.message)
  ) {
    return {
      message:
        err.message ||
        'Cannot archive a Booth that still has assigned staff. Unassign Agents from this Booth first.',
      reviewPath: '/business-owner/organization/users',
      reviewLabel: 'Review Users & Roles',
    };
  }
  if (
    code === 'booth_has_active_devices' ||
    /active devices/i.test(err.message)
  ) {
    return {
      message:
        err.message ||
        'Cannot archive a Booth that still has active devices. Unmap devices from Agents at this Booth first.',
      reviewPath: '/business-owner/organization/devices',
      reviewLabel: 'Review Device Management',
    };
  }
  if (err.kind === 'failed_precondition') {
    return {
      message: err.message,
      reviewPath: '/business-owner/organization/stores',
      reviewLabel: 'Review Stores & Booths',
    };
  }
  return null;
}

/**
 * Parse archiveBusinessBooth response.
 * Prefer top-level version/status; never infer Archived from row absence.
 */
export function parseArchiveBusinessBoothResponse(
  data: unknown
): ArchiveBusinessBoothResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty archive booth response.',
    } satisfies BusinessBoothsError;
  }
  const booth = parseBusinessBoothListItem(root.booth);
  const topVersion = readRequiredBoothVersion(root.version);
  const status = asTrimmedString(root.status);
  if (status !== 'Archived' && booth.status !== 'Archived') {
    throw {
      kind: 'service_unavailable',
      message: 'Archive booth response did not confirm Archived status.',
    } satisfies BusinessBoothsError;
  }
  const created = root.created === true;
  return {
    booth: { ...booth, status: 'Archived', version: topVersion },
    version: topVersion,
    status: 'Archived',
    created,
  };
}

export function boothIsArchivedStatus(
  booth: Pick<BusinessBoothListItem, 'status'>
): boolean {
  return asTrimmedString(booth.status) === 'Archived';
}

export function canOwnerArchiveBooth(
  booth: Pick<BusinessBoothListItem, 'status'>
): boolean {
  return asTrimmedString(booth.status) === 'Active';
}

export function parseBusinessBoothListItem(
  value: unknown
): BusinessBoothListItem {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Booth payload was malformed.',
    } satisfies BusinessBoothsError;
  }

  const boothId = asTrimmedString(root.boothId);
  const boothName = asTrimmedString(root.boothName);
  const storeId = asTrimmedString(root.storeId);
  if (
    !boothId ||
    !BUSINESS_BOOTH_ID_PATTERN.test(boothId) ||
    !boothName ||
    !storeId ||
    !BUSINESS_STORE_ID_PATTERN.test(storeId)
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Booth response was missing a valid boothId, storeId, or boothName.',
    } satisfies BusinessBoothsError;
  }

  const boothNumber = asTrimmedString(root.boothNumber) || boothId;
  const status = asTrimmedString(root.status) || 'Active';

  return {
    boothId,
    storeId,
    storeName: readNullableString(root.storeName),
    boothName,
    boothNumber,
    status,
    assignedStaffNames: readStringArray(root.assignedStaffNames),
    assignedStaffIds: readStringArray(root.assignedStaffIds),
    assignedDeviceNames: readStringArray(root.assignedDeviceNames),
    assignedDeviceIds: readStringArray(root.assignedDeviceIds),
    version: readRequiredBoothVersion(root.version),
    createdAt: readNullableString(root.createdAt),
  };
}

export function parseListBusinessBoothsResponse(
  data: unknown
): ListBusinessBoothsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.booths)) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid booths list response.',
    } satisfies BusinessBoothsError;
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;

  return {
    booths: root.booths.map((item) => parseBusinessBoothListItem(item)),
    nextPageToken,
  };
}

export function parseCreateBusinessBoothResponse(
  data: unknown
): CreateBusinessBoothResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty create booth response.',
    } satisfies BusinessBoothsError;
  }
  return { booth: parseBusinessBoothListItem(root.booth) };
}

/**
 * Parse updateBusinessBooth response.
 * Attaches top-level `version` onto the booth row when the nested item omits it.
 */
export function parseUpdateBusinessBoothResponse(
  data: unknown
): UpdateBusinessBoothResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty update booth response.',
    } satisfies BusinessBoothsError;
  }
  const booth = parseBusinessBoothListItem(root.booth);
  const topVersion = readRequiredBoothVersion(root.version);
  const created = root.created === true;
  return {
    booth: { ...booth, version: topVersion },
    version: topVersion,
    created,
  };
}

export function assertValidBoothUpdateFieldLengths(input: {
  boothName?: string;
}): void {
  if (
    input.boothName !== undefined &&
    normalizeBoothName(input.boothName).length > MAX_BOOTH_NAME_LENGTH
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'boothName is too long.',
    } satisfies BusinessBoothsError;
  }
}

export function mapBusinessBoothsError(err: unknown): BusinessBoothsError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessBoothsError).message === 'string'
  ) {
    return err as BusinessBoothsError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const messageFromServer =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';
  const normalized = code.replace(/^functions\//, '');
  const detailsRaw =
    err && typeof err === 'object' && 'details' in err
      ? (err as { details?: unknown }).details
      : undefined;
  const details = parseBoothsErrorDetails(detailsRaw);

  const kindMap: Record<string, BusinessBoothsErrorKind> = {
    unauthenticated: 'unauthenticated',
    'permission-denied': 'permission',
    'not-found': 'not_found',
    'failed-precondition': 'failed_precondition',
    'invalid-argument': 'invalid_argument',
    aborted: 'aborted',
    unavailable: 'service_unavailable',
    internal: 'service_unavailable',
    'deadline-exceeded': 'service_unavailable',
    'resource-exhausted': 'service_unavailable',
  };

  const kind = kindMap[normalized] || 'unknown';
  return {
    kind,
    code: normalized || code || undefined,
    message:
      messageFromServer ||
      businessBoothsErrorMessage(kind === 'unknown' ? 'unknown' : kind),
    details,
  };
}
