import type {
  BusinessAdminBusinessProfileError,
  BusinessAdminBusinessProfileErrorKind,
  BusinessAdminBusinessProfileView,
  BusinessAdminOwnerContactSource,
  GetBusinessAdminBusinessProfileResponse,
} from '../types/businessAdminBusinessProfile';
import {
  BA_BUSINESS_ID_PATTERN,
  BA_OWNER_CONTACT_SOURCES,
} from '../types/businessAdminBusinessProfile';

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
  const out: string[] = [];
  for (const item of value) {
    const s = asTrimmedString(item);
    if (s) out.push(s);
  }
  return out;
}

function readStringRecord(value: unknown): Record<string, string> {
  const root = asRecord(value);
  if (!root) return {};
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(root)) {
    const k = key.trim();
    const v = asTrimmedString(raw);
    if (k && v) out[k] = v;
  }
  return out;
}

function readNonNegativeInt(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    return null;
  }
  return value;
}

const INVALID_OWNER_FIELD = Symbol('invalid-owner-field');

/**
 * Nested ownerName / ownerEmail may be a string or null.
 * Missing keys stay null. Other types are malformed.
 */
function readNullableOwnerField(
  value: unknown
): string | null | typeof INVALID_OWNER_FIELD {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return INVALID_OWNER_FIELD;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * Owner public ID, name, and email come from profile.owner.
 * owner === null is a valid absent Owner. A missing object, a non-object,
 * or a malformed required public ID fails the profile.
 */
function readNestedOwner(value: unknown): {
  ownerPublicId: string | null;
  ownerName: string | null;
  ownerEmail: string | null;
} | null {
  if (value === null) {
    return { ownerPublicId: null, ownerName: null, ownerEmail: null };
  }
  const owner = asRecord(value);
  if (!owner) return null;
  if (typeof owner.ownerPublicId !== 'string') return null;
  const ownerPublicId = owner.ownerPublicId.trim();
  if (!ownerPublicId) return null;
  const ownerName = readNullableOwnerField(owner.ownerName);
  const ownerEmail = readNullableOwnerField(owner.ownerEmail);
  if (
    ownerName === INVALID_OWNER_FIELD ||
    ownerEmail === INVALID_OWNER_FIELD
  ) {
    return null;
  }
  return { ownerPublicId, ownerName, ownerEmail };
}

function isOwnerContactSource(
  value: string
): value is BusinessAdminOwnerContactSource {
  return (BA_OWNER_CONTACT_SOURCES as readonly string[]).includes(value);
}

export function businessAdminBusinessProfileErrorMessage(
  kind: BusinessAdminBusinessProfileErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view Business Profile.';
    case 'permission':
      return 'This account is not authorised to view Business Profile for this Business.';
    case 'not_found':
      return 'Business Profile was not found for this Business Admin.';
    case 'invalid_argument':
      return 'Invalid Business Profile request.';
    case 'failed_precondition':
      return 'Business Profile cannot be loaded in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Business Profile is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Business Profile right now. Please try again.';
  }
}

export function mapBusinessAdminBusinessProfileError(
  err: unknown
): BusinessAdminBusinessProfileError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminBusinessProfileError).message === 'string'
  ) {
    return err as BusinessAdminBusinessProfileError;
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
      message: businessAdminBusinessProfileErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminBusinessProfileErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminBusinessProfileErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminBusinessProfileErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminBusinessProfileErrorMessage('failed_precondition'),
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
      message: businessAdminBusinessProfileErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminBusinessProfileErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

/**
 * Strict allowlisted parse. Returns null for unmappable shapes.
 * Never invents currency, timezone, logo, or contact defaults.
 */
export function parseBusinessAdminBusinessProfileView(
  value: unknown
): BusinessAdminBusinessProfileView | null {
  const root = asRecord(value);
  if (!root) return null;

  const businessId = asTrimmedString(root.businessId);
  const businessName = asTrimmedString(root.businessName);
  const accountStatus = asTrimmedString(root.accountStatus);
  if (
    !businessId ||
    !BA_BUSINESS_ID_PATTERN.test(businessId) ||
    !businessName ||
    !accountStatus
  ) {
    return null;
  }

  const ownerContactSourceRaw = asTrimmedString(root.ownerContactSource);
  const ownerContactSource: BusinessAdminOwnerContactSource =
    ownerContactSourceRaw && isOwnerContactSource(ownerContactSourceRaw)
      ? ownerContactSourceRaw
      : 'unavailable';

  const nestedOwner = readNestedOwner(root.owner);
  if (!nestedOwner) return null;

  return {
    businessId,
    businessName,
    accountStatus,
    businessType: readNullableString(root.businessType),
    registrationNumber: readNullableString(root.registrationNumber),
    tradingName: readNullableString(root.tradingName),
    legalBusinessName: readNullableString(root.legalBusinessName),
    dateRegistered: readNullableString(root.dateRegistered),
    accountCreationDate: readNullableString(root.accountCreationDate),
    primaryContactPerson: readNullableString(root.primaryContactPerson),
    businessPhone: readNullableString(root.businessPhone),
    businessEmail: readNullableString(root.businessEmail),
    streetAddress: readNullableString(root.streetAddress),
    area: readNullableString(root.area),
    city: readNullableString(root.city),
    province: readNullableString(root.province),
    country: readNullableString(root.country),
    operatingCurrency: readNullableString(root.operatingCurrency),
    timeZone: readNullableString(root.timeZone),
    logoUrl: readNullableString(root.logoUrl),
    logoInitials: readNullableString(root.logoInitials),
    operatingCities: readStringArray(root.operatingCities),
    cityLocations: readStringRecord(root.cityLocations),
    registeredAgentCount: readNonNegativeInt(root.registeredAgentCount),
    ownerPublicId: nestedOwner.ownerPublicId,
    ownerName: nestedOwner.ownerName,
    ownerPhone: null,
    ownerEmail: nestedOwner.ownerEmail,
    ownerContactSource,
    onboardingSnapshotNote: readNullableString(root.onboardingSnapshotNote),
    onboardingApplicationId: readNullableString(root.onboardingApplicationId),
    updatedAt: readNullableString(root.updatedAt),
  };
}

export function parseGetBusinessAdminBusinessProfileResponse(
  data: unknown
): GetBusinessAdminBusinessProfileResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminBusinessProfile response.',
    } satisfies BusinessAdminBusinessProfileError;
  }
  const profile = parseBusinessAdminBusinessProfileView(root.profile);
  if (!profile) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminBusinessProfile response.',
    } satisfies BusinessAdminBusinessProfileError;
  }
  return { profile };
}

/** Display helper — null/blank → Unavailable; never invent defaults. */
export function formatBaProfileField(
  value: string | number | null | undefined
): string {
  if (value === null || value === undefined) return 'Unavailable';
  if (typeof value === 'number') return String(value);
  const trimmed = value.trim();
  return trimmed === '' ? 'Unavailable' : trimmed;
}

export function baOwnerContactSourceLabel(
  source: BusinessAdminOwnerContactSource
): string {
  switch (source) {
    case 'business_record':
      return 'From the current Business record';
    case 'onboarding_snapshot':
      return 'From the verified onboarding snapshot';
    case 'unavailable':
      return 'Owner contact unavailable';
    default:
      return 'Owner contact unavailable';
  }
}

export const LIVE_BA_BUSINESS_PROFILE_SCOPE_LABEL =
  'Business Profile for your Business Admin session.';

export const LIVE_BA_BUSINESS_PROFILE_READ_ONLY_NOTE =
  'Read-only — editing, logo upload, and updateBusinessProfile are not available for Business Admin.';

export const LIVE_BA_BUSINESS_PROFILE_AGENT_COUNT_NOTE =
  'Registered Agent count is a staff count for this Business, not an online or active-Agent metric.';
