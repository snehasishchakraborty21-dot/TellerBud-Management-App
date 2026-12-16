import type {
  BusinessAdminStoreView,
  BusinessAdminStoresError,
  BusinessAdminStoresErrorKind,
  GetBusinessAdminStoreResponse,
  ListBusinessAdminStoresResponse,
} from '../types/businessAdminStores';
import {
  BA_STORE_ID_PATTERN,
  BA_STORE_STATUSES,
  type BusinessAdminStoreStatus,
} from '../types/businessAdminStores';

function readBusinessAdminStoreStatus(
  value: unknown
): BusinessAdminStoreStatus | null {
  if (typeof value !== 'string') return null;
  if ((BA_STORE_STATUSES as readonly string[]).includes(value)) {
    return value as BusinessAdminStoreStatus;
  }
  return null;
}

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

/** Null when omitted — never invent a device/booth/staff total. */
function readOptionalNonNegativeInt(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) {
    return value;
  }
  return null;
}

/** Required concurrency version — backend maps legacy docs to 0 explicitly. */
function readRequiredBaStoreVersion(value: unknown): number | null {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) {
    return value;
  }
  return null;
}

export function businessAdminStoresErrorMessage(
  kind: BusinessAdminStoresErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view Stores & Booths.';
    case 'permission':
      return 'This account is not authorised to view stores for this Business.';
    case 'not_found':
      return 'Store was not found for this Business Admin.';
    case 'invalid_argument':
      return 'Invalid store directory request.';
    case 'failed_precondition':
      return 'Stores cannot be loaded in the current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Stores are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load stores right now. Please try again.';
  }
}

export function mapBusinessAdminStoresError(
  err: unknown
): BusinessAdminStoresError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminStoresError).message === 'string'
  ) {
    return err as BusinessAdminStoresError;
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

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: businessAdminStoresErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminStoresErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminStoresErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminStoresErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminStoresErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    /network|unavailable/i.test(messageFromServer)
  ) {
    return {
      kind: 'service_unavailable',
      message: businessAdminStoresErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminStoresErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseBusinessAdminStoreView(
  value: unknown
): BusinessAdminStoreView | null {
  const root = asRecord(value);
  if (!root) return null;

  const storeId = asTrimmedString(root.storeId);
  const storeName = asTrimmedString(root.storeName);
  if (!storeId || !BA_STORE_ID_PATTERN.test(storeId) || !storeName) {
    return null;
  }

  const storeNumber = asTrimmedString(root.storeNumber) || storeId;
  const storeCode = asTrimmedString(root.storeCode) || storeNumber;
  const status = readBusinessAdminStoreStatus(root.status);
  if (status === null) {
    return null;
  }
  const version = readRequiredBaStoreVersion(root.version);
  if (version === null) {
    return null;
  }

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
    boothCount: readOptionalNonNegativeInt(root.boothCount),
    assignedStaffCount: readOptionalNonNegativeInt(root.assignedStaffCount),
    assignedDeviceCount: readOptionalNonNegativeInt(root.assignedDeviceCount),
    version,
    createdAt: readNullableString(root.createdAt),
  };
}

export function parseListBusinessAdminStoresResponse(
  data: unknown
): ListBusinessAdminStoresResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.stores)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessAdminStores response.',
    } satisfies BusinessAdminStoresError;
  }
  const stores: BusinessAdminStoreView[] = [];
  for (const item of root.stores) {
    const mapped = parseBusinessAdminStoreView(item);
    if (mapped) stores.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { stores, nextPageToken };
}

export function parseGetBusinessAdminStoreResponse(
  data: unknown
): GetBusinessAdminStoreResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminStore response.',
    } satisfies BusinessAdminStoresError;
  }
  const store = parseBusinessAdminStoreView(root.store);
  if (!store) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminStore response.',
    } satisfies BusinessAdminStoresError;
  }
  return { store };
}

export function formatBaStoreDeviceCount(
  count: number | null | undefined
): string {
  if (count === null || count === undefined) return '—';
  return String(count);
}

export const LIVE_BA_STORES_SCOPE_LABEL =
  'Stores & Booths directory for your Business';

export const LIVE_BA_STORES_READ_ONLY_NOTE =
  'Read-only directory. Create, edit, delete, assign staff, and device actions are not available here.';
