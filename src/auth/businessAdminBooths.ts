import type {
  BusinessAdminBoothView,
  BusinessAdminBoothsError,
  BusinessAdminBoothsErrorKind,
  GetBusinessAdminBoothResponse,
  ListBusinessAdminBoothsResponse,
} from '../types/businessAdminBooths';
import {
  BA_BOOTH_ID_PATTERN,
  BA_BOOTH_STATUSES,
  type BusinessAdminBoothStatus,
} from '../types/businessAdminBooths';
import { BA_STORE_ID_PATTERN } from '../types/businessAdminStores';

function readBusinessAdminBoothStatus(
  value: unknown
): BusinessAdminBoothStatus | null {
  if (typeof value !== 'string') return null;
  if ((BA_BOOTH_STATUSES as readonly string[]).includes(value)) {
    return value as BusinessAdminBoothStatus;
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

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => asTrimmedString(item))
    .filter((item) => item !== '');
}

/** Null when both device fields omitted — do not invent empty placement. */
function readOptionalStringArray(value: unknown): string[] | null {
  if (value === null || value === undefined) return null;
  if (!Array.isArray(value)) return null;
  return readStringArray(value);
}

/** Required concurrency version — backend maps legacy docs to 0 explicitly. */
function readRequiredBaBoothVersion(value: unknown): number | null {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) {
    return value;
  }
  return null;
}

export function businessAdminBoothsErrorMessage(
  kind: BusinessAdminBoothsErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view booths.';
    case 'permission':
      return 'This account is not authorised to view booths for this Business.';
    case 'not_found':
      return 'Booth was not found for this Business Admin.';
    case 'invalid_argument':
      return 'Invalid booth directory request.';
    case 'failed_precondition':
      return 'Booths cannot be loaded in the current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Booths are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load booths right now. Please try again.';
  }
}

export function mapBusinessAdminBoothsError(
  err: unknown
): BusinessAdminBoothsError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminBoothsError).message === 'string'
  ) {
    return err as BusinessAdminBoothsError;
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
      message: businessAdminBoothsErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminBoothsErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminBoothsErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminBoothsErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminBoothsErrorMessage('failed_precondition'),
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
      message: businessAdminBoothsErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminBoothsErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseBusinessAdminBoothView(
  value: unknown
): BusinessAdminBoothView | null {
  const root = asRecord(value);
  if (!root) return null;

  const boothId = asTrimmedString(root.boothId);
  const boothName = asTrimmedString(root.boothName);
  const storeId = asTrimmedString(root.storeId);
  if (
    !boothId ||
    !BA_BOOTH_ID_PATTERN.test(boothId) ||
    !boothName ||
    !storeId ||
    !BA_STORE_ID_PATTERN.test(storeId)
  ) {
    return null;
  }

  const hasDeviceIds = 'assignedDeviceIds' in root;
  const hasDeviceNames = 'assignedDeviceNames' in root;
  const assignedDeviceIds = hasDeviceIds
    ? readOptionalStringArray(root.assignedDeviceIds) ?? []
    : null;
  const assignedDeviceNames = hasDeviceNames
    ? readOptionalStringArray(root.assignedDeviceNames) ?? []
    : hasDeviceIds
      ? []
      : null;
  const status = readBusinessAdminBoothStatus(root.status);
  if (status === null) {
    return null;
  }
  const version = readRequiredBaBoothVersion(root.version);
  if (version === null) {
    return null;
  }

  return {
    boothId,
    storeId,
    storeName: readNullableString(root.storeName),
    boothName,
    boothNumber: asTrimmedString(root.boothNumber) || boothId,
    status,
    assignedStaffNames: readStringArray(root.assignedStaffNames),
    assignedStaffIds: readStringArray(root.assignedStaffIds),
    assignedDeviceNames,
    assignedDeviceIds,
    version,
    createdAt: readNullableString(root.createdAt),
  };
}

export function parseListBusinessAdminBoothsResponse(
  data: unknown
): ListBusinessAdminBoothsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.booths)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessAdminBooths response.',
    } satisfies BusinessAdminBoothsError;
  }
  const booths: BusinessAdminBoothView[] = [];
  for (const item of root.booths) {
    const mapped = parseBusinessAdminBoothView(item);
    if (mapped) booths.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { booths, nextPageToken };
}

export function parseGetBusinessAdminBoothResponse(
  data: unknown
): GetBusinessAdminBoothResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminBooth response.',
    } satisfies BusinessAdminBoothsError;
  }
  const booth = parseBusinessAdminBoothView(root.booth);
  if (!booth) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminBooth response.',
    } satisfies BusinessAdminBoothsError;
  }
  return { booth };
}

export function formatBaBoothDeviceCount(
  booth: Pick<BusinessAdminBoothView, 'assignedDeviceIds'>
): string {
  if (booth.assignedDeviceIds === null) return '—';
  return String(booth.assignedDeviceIds.length);
}

export const LIVE_BA_BOOTHS_READ_ONLY_NOTE =
  'Booths are scoped to the selected store. Device placement counts appear only when returned by the server.';
