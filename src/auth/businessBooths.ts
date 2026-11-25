import type {
  BusinessBoothListItem,
  BusinessBoothsError,
  BusinessBoothsErrorKind,
  CreateBusinessBoothResponse,
  ListBusinessBoothsResponse,
} from '../types/businessBooths';
import { BUSINESS_BOOTH_ID_PATTERN } from '../types/businessBooths';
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
      return 'Booths cannot be loaded or created for this store right now.';
    case 'invalid_argument':
      return 'Invalid booth request.';
    case 'aborted':
      return 'Booth creation collided. Please try again.';
    case 'service_unavailable':
      return 'Booths are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to update booths right now. Please try again.';
  }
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
  };
}
