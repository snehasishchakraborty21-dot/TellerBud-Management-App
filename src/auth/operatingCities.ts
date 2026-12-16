import type {
  AdminOperatingCity,
  CanonicalOperatingProvince,
  ListOperatingCitiesResponse,
  MutateOperatingCityResponse,
  OperatingCitiesError,
  OperatingCitiesErrorKind,
} from '../types/operatingCities';
import {
  CANONICAL_OPERATING_PROVINCES,
  OPERATING_CITY_ID_PATTERN,
} from '../types/operatingCities';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function normalizeOperatingCityId(value: string): string {
  return value.trim().toUpperCase();
}

export function isValidOperatingCityId(value: string): boolean {
  return OPERATING_CITY_ID_PATTERN.test(normalizeOperatingCityId(value));
}

export function canonicalOperatingProvince(
  province: string
): CanonicalOperatingProvince | null {
  const collapsed = province.trim().replace(/\s+/g, ' ');
  const key = collapsed.toLowerCase().replace(/\s+/g, '-');
  for (const canonical of CANONICAL_OPERATING_PROVINCES) {
    if (canonical.toLowerCase() === collapsed.toLowerCase()) return canonical;
    if (canonical.toLowerCase() === key) return canonical;
  }
  return null;
}

export function isCanonicalOperatingProvince(
  province: string
): province is CanonicalOperatingProvince {
  return (CANONICAL_OPERATING_PROVINCES as readonly string[]).includes(province);
}

export function operatingCitiesErrorMessage(
  kind: OperatingCitiesErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to manage operating cities.';
    case 'permission':
      return 'This account is not authorised to manage operating cities.';
    case 'not_found':
      return 'Operating city not found.';
    case 'already_exists':
      return 'An active operating city already uses this name, or this city ID already exists.';
    case 'failed_precondition':
      return 'This operating city cannot be updated in its current state.';
    case 'invalid_argument':
      return 'Invalid operating city request.';
    case 'ambiguous':
      return 'The city change could not be confirmed. Refresh and verify the result before retrying.';
    case 'service_unavailable':
      return 'Operating cities are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to update operating cities right now. Please try again.';
  }
}

export function parseAdminOperatingCity(value: unknown): AdminOperatingCity {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Operating city payload was malformed.',
    } satisfies OperatingCitiesError;
  }

  const cityId = normalizeOperatingCityId(asTrimmedString(root.cityId));
  const cityName = asTrimmedString(root.cityName);
  if (!isValidOperatingCityId(cityId) || !cityName) {
    throw {
      kind: 'service_unavailable',
      message: 'Operating city was missing a valid cityId or cityName.',
    } satisfies OperatingCitiesError;
  }

  const provinceRaw = root.province;
  if (
    provinceRaw !== null &&
    provinceRaw !== undefined &&
    typeof provinceRaw !== 'string'
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Operating city province was malformed.',
    } satisfies OperatingCitiesError;
  }
  const province =
    provinceRaw === null || provinceRaw === undefined
      ? null
      : asTrimmedString(provinceRaw) || null;

  if (typeof root.isActive !== 'boolean') {
    throw {
      kind: 'service_unavailable',
      message: 'Operating city was missing isActive.',
    } satisfies OperatingCitiesError;
  }
  const isActive = root.isActive;

  let displayOrder: number | null = null;
  if (root.displayOrder === null || root.displayOrder === undefined) {
    displayOrder = null;
  } else if (
    typeof root.displayOrder === 'number' &&
    Number.isSafeInteger(root.displayOrder)
  ) {
    displayOrder = root.displayOrder;
  } else {
    throw {
      kind: 'service_unavailable',
      message: 'Operating city displayOrder was malformed.',
    } satisfies OperatingCitiesError;
  }

  return { cityId, cityName, province, isActive, displayOrder };
}

export function parseListOperatingCitiesResponse(
  data: unknown
): ListOperatingCitiesResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty operating cities list response.',
    } satisfies OperatingCitiesError;
  }
  if (!Array.isArray(root.cities)) {
    throw {
      kind: 'service_unavailable',
      message: 'Operating cities list was missing cities.',
    } satisfies OperatingCitiesError;
  }
  let nextPageToken: string | null = null;
  if (root.nextPageToken !== undefined && root.nextPageToken !== null) {
    if (typeof root.nextPageToken !== 'string' || root.nextPageToken.trim() === '') {
      throw {
        kind: 'service_unavailable',
        message: 'Operating cities list had an invalid nextPageToken.',
      } satisfies OperatingCitiesError;
    }
    nextPageToken = root.nextPageToken.trim();
  }
  return {
    cities: root.cities.map((item) => parseAdminOperatingCity(item)),
    nextPageToken,
  };
}

export function parseMutateOperatingCityResponse(
  data: unknown
): MutateOperatingCityResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty operating city mutation response.',
    } satisfies OperatingCitiesError;
  }
  return { city: parseAdminOperatingCity(root.city) };
}

export function mapOperatingCitiesError(
  err: unknown,
  options?: { mutation?: boolean }
): OperatingCitiesError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as OperatingCitiesError).message === 'string'
  ) {
    return err as OperatingCitiesError;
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

  if (normalized === 'unauthenticated') {
    return {
      kind: 'unauthenticated',
      code: normalized,
      message: operatingCitiesErrorMessage('unauthenticated'),
    };
  }
  if (normalized === 'permission-denied') {
    return {
      kind: 'permission',
      code: normalized,
      message: operatingCitiesErrorMessage('permission'),
    };
  }
  if (normalized === 'not-found') {
    return {
      kind: 'not_found',
      code: normalized,
      message: messageFromServer || operatingCitiesErrorMessage('not_found'),
    };
  }
  if (normalized === 'already-exists') {
    return {
      kind: 'already_exists',
      code: normalized,
      message:
        messageFromServer || operatingCitiesErrorMessage('already_exists'),
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      code: normalized,
      message:
        messageFromServer ||
        operatingCitiesErrorMessage('failed_precondition'),
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      code: normalized,
      message:
        messageFromServer || operatingCitiesErrorMessage('invalid_argument'),
    };
  }
  const ambiguousCodes = new Set([
    'unavailable',
    'internal',
    'deadline-exceeded',
    'resource-exhausted',
    'cancelled',
    'unknown',
    '',
  ]);
  if (options?.mutation && ambiguousCodes.has(normalized)) {
    return {
      kind: 'ambiguous',
      code: normalized || code || undefined,
      message: operatingCitiesErrorMessage('ambiguous'),
      needsRefresh: true,
    };
  }

  if (
    normalized === 'unavailable' ||
    normalized === 'internal' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'resource-exhausted'
  ) {
    return {
      kind: 'service_unavailable',
      code: normalized,
      message: operatingCitiesErrorMessage('service_unavailable'),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message: messageFromServer || operatingCitiesErrorMessage('unknown'),
  };
}

/** Client-side filter; preserves server list order. */
export function filterOperatingCities(
  cities: AdminOperatingCity[],
  filters: { search: string; status: string; province: string }
): AdminOperatingCity[] {
  const search = filters.search.trim().toLowerCase();
  const province = filters.province.trim().toLowerCase();

  return cities.filter((city) => {
    if (filters.status === 'active' && !city.isActive) return false;
    if (filters.status === 'inactive' && city.isActive) return false;
    if (province && (city.province || '').toLowerCase() !== province) {
      return false;
    }
    if (!search) return true;
    const haystack = `${city.cityId} ${city.cityName} ${city.province || ''}`.toLowerCase();
    return haystack.includes(search);
  });
}
