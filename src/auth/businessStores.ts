import type {
  ArchiveBusinessStoreResponse,
  BusinessStoreListItem,
  BusinessStoresError,
  BusinessStoresErrorDetails,
  BusinessStoresErrorKind,
  CreateBusinessStoreResponse,
  ListBusinessStoresResponse,
  ListPublicOperatingCitiesResponse,
  PublicOperatingCity,
  StoreArchiveBlockerReason,
  UpdateBusinessStoreChanges,
  UpdateBusinessStoreResponse,
} from '../types/businessStores';
import {
  BUSINESS_STORE_ID_PATTERN,
  MAX_STORE_ADDRESS_LENGTH,
  MAX_STORE_ARCHIVE_REASON_LENGTH,
  MAX_STORE_NAME_LENGTH,
  STORE_ARCHIVE_BLOCKER_REASONS,
} from '../types/businessStores';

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

function readNonNegativeInt(value: unknown): number {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) {
    return value;
  }
  return 0;
}

/** True when value is a non-negative safe integer concurrency version. */
export function isValidStoreVersion(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
  );
}

/**
 * Require authoritative version from a live Store response.
 * Backend maps legacy docs to 0 explicitly — never invent 0 on the client.
 */
export function readRequiredStoreVersion(value: unknown): number {
  if (isValidStoreVersion(value)) {
    return value;
  }
  throw {
    kind: 'service_unavailable',
    message:
      'Store response was missing a valid version. Refresh and try again.',
  } satisfies BusinessStoresError;
}

/** Optional parse for error details only — never for expectedVersion. */
export function readOptionalStoreVersion(value: unknown): number | null {
  return isValidStoreVersion(value) ? value : null;
}

export function normalizeStoreName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizeStoreAddress(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/**
 * Build allowlisted store changes — only fields that differ from the loaded
 * record. Never includes cityName or province.
 */
export function buildOwnerStoreUpdateChanges(input: {
  loaded: Pick<
    BusinessStoreListItem,
    'storeName' | 'cityId' | 'physicalAddress'
  >;
  storeName: string;
  cityId: string;
  physicalAddress: string;
}): UpdateBusinessStoreChanges {
  const changes: UpdateBusinessStoreChanges = {};
  const nextName = normalizeStoreName(input.storeName);
  const nextCityId = input.cityId.trim();
  const nextAddress = normalizeStoreAddress(input.physicalAddress);
  const loadedName = normalizeStoreName(input.loaded.storeName || '');
  const loadedCityId = (input.loaded.cityId || '').trim();
  const loadedAddress = normalizeStoreAddress(
    input.loaded.physicalAddress || ''
  );

  if (nextName !== loadedName) {
    changes.storeName = nextName;
  }
  if (nextCityId !== loadedCityId) {
    changes.cityId = nextCityId;
  }
  if (nextAddress !== loadedAddress) {
    changes.physicalAddress = nextAddress;
  }
  return changes;
}

export function ownerStoreUpdateChangesAreEmpty(
  changes: UpdateBusinessStoreChanges
): boolean {
  return (
    changes.storeName === undefined &&
    changes.cityId === undefined &&
    changes.physicalAddress === undefined
  );
}

/** Ambiguous-network reconcile: intended allowlisted fields match saved row. */
export function storeMatchesIntendedUpdate(input: {
  saved: BusinessStoreListItem;
  intended: UpdateBusinessStoreChanges;
}): boolean {
  const { saved, intended } = input;
  if (
    intended.storeName !== undefined &&
    normalizeStoreName(saved.storeName) !== normalizeStoreName(intended.storeName)
  ) {
    return false;
  }
  if (
    intended.cityId !== undefined &&
    (saved.cityId || '').trim() !== intended.cityId.trim()
  ) {
    return false;
  }
  if (
    intended.physicalAddress !== undefined &&
    normalizeStoreAddress(saved.physicalAddress || '') !==
      normalizeStoreAddress(intended.physicalAddress)
  ) {
    return false;
  }
  return true;
}

export function isStaleStoreVersionError(err: BusinessStoresError): boolean {
  return (
    err.kind === 'aborted' &&
    (err.details?.reason === 'stale_store_version' ||
      /store changed/i.test(err.message))
  );
}

export function businessStoresErrorMessage(
  kind: BusinessStoresErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to manage stores.';
    case 'permission':
      return 'This account is not authorised to manage stores.';
    case 'not_found':
      return 'Store or business was not found.';
    case 'failed_precondition':
      return 'Stores cannot be loaded or updated in the current business state.';
    case 'invalid_argument':
      return 'Invalid store request.';
    case 'aborted':
      return 'Store changed since this request was prepared. Refresh and try again.';
    case 'service_unavailable':
      return 'Stores are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to update stores right now. Please try again.';
  }
}

function parseStoresErrorDetails(
  value: unknown
): BusinessStoresErrorDetails | undefined {
  const root = asRecord(value);
  if (!root) return undefined;
  const reason = asTrimmedString(root.reason) || undefined;
  const storeId = asTrimmedString(root.storeId) || undefined;
  const deviceId = asTrimmedString(root.deviceId) || undefined;
  const expectedVersion = readOptionalStoreVersion(root.expectedVersion);
  const currentVersion = readOptionalStoreVersion(root.currentVersion);
  const activeBoothCount =
    typeof root.activeBoothCount === 'number' &&
    Number.isSafeInteger(root.activeBoothCount) &&
    root.activeBoothCount >= 0
      ? root.activeBoothCount
      : undefined;
  if (
    !reason &&
    !storeId &&
    !deviceId &&
    expectedVersion === null &&
    currentVersion === null &&
    activeBoothCount === undefined
  ) {
    return undefined;
  }
  return {
    reason,
    storeId,
    deviceId,
    expectedVersion: expectedVersion ?? undefined,
    currentVersion: currentVersion ?? undefined,
    activeBoothCount,
  };
}

export function normalizeStoreArchiveReason(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function assertValidStoreArchiveReason(reason: string): string {
  const normalized = normalizeStoreArchiveReason(reason);
  if (!normalized) {
    throw {
      kind: 'invalid_argument',
      message: 'reason is required.',
    } satisfies BusinessStoresError;
  }
  if (normalized.length > MAX_STORE_ARCHIVE_REASON_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: 'reason is too long.',
    } satisfies BusinessStoresError;
  }
  return normalized;
}

export function isStoreArchiveBlockerReason(
  value: string | undefined
): value is StoreArchiveBlockerReason {
  return (
    !!value &&
    (STORE_ARCHIVE_BLOCKER_REASONS as readonly string[]).includes(value)
  );
}

export function describeStoreArchiveBlocker(err: BusinessStoresError): {
  message: string;
  reviewPath: string;
  reviewLabel: string;
} | null {
  const reason = err.details?.reason;
  if (!isStoreArchiveBlockerReason(reason) && err.kind !== 'failed_precondition') {
    return null;
  }
  const code = reason || '';
  if (
    code === 'store_has_active_booths' ||
    /active Booths/i.test(err.message)
  ) {
    return {
      message:
        err.message ||
        'Cannot archive a Store that still has active Booths. Archive every Booth under this Store first.',
      reviewPath: '/business-owner/organization/stores',
      reviewLabel: 'Review Booths under this Store',
    };
  }
  if (
    code === 'store_has_assigned_staff' ||
    /assigned staff/i.test(err.message)
  ) {
    return {
      message:
        err.message ||
        'Cannot archive a Store that still has assigned staff. Unassign Agents from this Store first.',
      reviewPath: '/business-owner/organization/users',
      reviewLabel: 'Review Users & Roles',
    };
  }
  if (
    code === 'store_has_active_devices' ||
    /active devices/i.test(err.message)
  ) {
    return {
      message:
        err.message ||
        'Cannot archive a Store that still has active devices. Unmap devices from Agents at this Store first.',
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
 * Parse archiveBusinessStore response.
 * Prefer top-level version/status; never infer Archived from row absence.
 */
export function parseArchiveBusinessStoreResponse(
  data: unknown
): ArchiveBusinessStoreResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty archive store response.',
    } satisfies BusinessStoresError;
  }
  const store = parseBusinessStoreListItem(root.store);
  const topVersion = readRequiredStoreVersion(root.version);
  const status = asTrimmedString(root.status);
  if (status !== 'Archived' && store.status !== 'Archived') {
    throw {
      kind: 'service_unavailable',
      message: 'Archive store response did not confirm Archived status.',
    } satisfies BusinessStoresError;
  }
  const created = root.created === true;
  return {
    store: { ...store, status: 'Archived', version: topVersion },
    version: topVersion,
    status: 'Archived',
    created,
  };
}

/** Ambiguous-network reconcile: saved row must already be Archived. */
export function storeIsArchivedStatus(
  store: Pick<BusinessStoreListItem, 'status'>
): boolean {
  return asTrimmedString(store.status) === 'Archived';
}

export function canOwnerArchiveStore(
  store: Pick<BusinessStoreListItem, 'status'>
): boolean {
  return asTrimmedString(store.status) === 'Active';
}

export function parseBusinessStoreListItem(
  value: unknown
): BusinessStoreListItem {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Store payload was malformed.',
    } satisfies BusinessStoresError;
  }

  const storeId = asTrimmedString(root.storeId);
  const storeName = asTrimmedString(root.storeName);
  if (!storeId || !BUSINESS_STORE_ID_PATTERN.test(storeId) || !storeName) {
    throw {
      kind: 'service_unavailable',
      message: 'Store response was missing a valid storeId or storeName.',
    } satisfies BusinessStoresError;
  }

  const storeNumber = asTrimmedString(root.storeNumber) || storeId;
  const storeCode = asTrimmedString(root.storeCode) || storeNumber;
  const status = asTrimmedString(root.status) || 'Active';

  return {
    storeId,
    storeName,
    storeNumber,
    storeCode,
    cityId: readNullableString(root.cityId),
    cityName: readNullableString(root.cityName),
    province: readNullableString(root.province),
    physicalAddress: readNullableString(root.physicalAddress),
    status,
    boothCount: readNonNegativeInt(root.boothCount),
    assignedStaffCount: readNonNegativeInt(root.assignedStaffCount),
    assignedDeviceCount: readNonNegativeInt(root.assignedDeviceCount),
    version: readRequiredStoreVersion(root.version),
    createdAt: readNullableString(root.createdAt),
  };
}

export function parseListBusinessStoresResponse(
  data: unknown
): ListBusinessStoresResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.stores)) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid stores list response.',
    } satisfies BusinessStoresError;
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;

  return {
    stores: root.stores.map((item) => parseBusinessStoreListItem(item)),
    nextPageToken,
  };
}

export function parseCreateBusinessStoreResponse(
  data: unknown
): CreateBusinessStoreResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty create store response.',
    } satisfies BusinessStoresError;
  }
  return { store: parseBusinessStoreListItem(root.store) };
}

/**
 * Parse updateBusinessStore response.
 * Attaches top-level `version` onto the store row when the nested item omits it.
 */
export function parseUpdateBusinessStoreResponse(
  data: unknown
): UpdateBusinessStoreResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty update store response.',
    } satisfies BusinessStoresError;
  }
  const store = parseBusinessStoreListItem(root.store);
  const topVersion = readRequiredStoreVersion(root.version);
  const created = root.created === true;
  return {
    store: { ...store, version: topVersion },
    version: topVersion,
    created,
  };
}

export function parsePublicOperatingCity(value: unknown): PublicOperatingCity {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Operating city payload was malformed.',
    } satisfies BusinessStoresError;
  }
  const cityId = asTrimmedString(root.cityId);
  const cityName = asTrimmedString(root.cityName);
  if (!cityId || !cityName) {
    throw {
      kind: 'service_unavailable',
      message: 'Operating city was missing cityId or cityName.',
    } satisfies BusinessStoresError;
  }
  return {
    cityId,
    cityName,
    province: readNullableString(root.province),
  };
}

export function parseListPublicOperatingCitiesResponse(
  data: unknown
): ListPublicOperatingCitiesResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.cities)) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid public operating cities response.',
    } satisfies BusinessStoresError;
  }
  return {
    cities: root.cities.map((item) => parsePublicOperatingCity(item)),
  };
}

export function assertValidStoreUpdateFieldLengths(input: {
  storeName?: string;
  physicalAddress?: string;
}): void {
  if (
    input.storeName !== undefined &&
    normalizeStoreName(input.storeName).length > MAX_STORE_NAME_LENGTH
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'storeName is too long.',
    } satisfies BusinessStoresError;
  }
  if (
    input.physicalAddress !== undefined &&
    normalizeStoreAddress(input.physicalAddress).length >
      MAX_STORE_ADDRESS_LENGTH
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'physicalAddress is too long.',
    } satisfies BusinessStoresError;
  }
}

export function mapBusinessStoresError(err: unknown): BusinessStoresError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessStoresError).message === 'string'
  ) {
    return err as BusinessStoresError;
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
  const details = parseStoresErrorDetails(detailsRaw);

  const kindMap: Record<string, BusinessStoresErrorKind> = {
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
      businessStoresErrorMessage(kind === 'unknown' ? 'unknown' : kind),
    details,
  };
}
