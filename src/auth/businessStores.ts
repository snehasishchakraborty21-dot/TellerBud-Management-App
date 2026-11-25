import type {
  BusinessStoreListItem,
  BusinessStoresError,
  BusinessStoresErrorKind,
  CreateBusinessStoreResponse,
  ListBusinessStoresResponse,
  ListPublicOperatingCitiesResponse,
  PublicOperatingCity,
} from '../types/businessStores';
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

function readNonNegativeInt(value: unknown): number {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) {
    return value;
  }
  return 0;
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
      return 'Stores cannot be loaded or created in the current business state.';
    case 'invalid_argument':
      return 'Invalid store request.';
    case 'aborted':
      return 'Store creation collided. Please try again.';
    case 'service_unavailable':
      return 'Stores are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to update stores right now. Please try again.';
  }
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

  const storeNumber =
    asTrimmedString(root.storeNumber) || storeId;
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
  };
}
