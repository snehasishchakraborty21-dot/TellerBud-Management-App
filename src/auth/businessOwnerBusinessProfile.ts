import type {
  BusinessOwnerAddressContactSource,
  BusinessOwnerBusinessProfileError,
  BusinessOwnerBusinessProfileErrorKind,
  BusinessOwnerBusinessProfileView,
  BusinessOwnerContactSource,
  GetBusinessOwnerBusinessProfileResponse,
  OwnerProfileChanges,
  OwnerProfileEditableField,
  UpdateBusinessOwnerBusinessProfileResponse,
} from '../types/businessOwnerBusinessProfile';
import {
  OWNER_ADDRESS_CONTACT_SOURCES,
  OWNER_BUSINESS_ID_PATTERN,
  OWNER_CONTACT_SOURCES,
  OWNER_PROFILE_AREA_MAX_LENGTH,
  OWNER_PROFILE_CITY_MAX_LENGTH,
  OWNER_PROFILE_EDITABLE_FIELDS,
  OWNER_PROFILE_EMAIL_MAX_LENGTH,
  OWNER_PROFILE_PRIMARY_CONTACT_MAX_LENGTH,
  OWNER_PROFILE_PROVINCE_MAX_LENGTH,
  OWNER_PROFILE_STREET_MAX_LENGTH,
} from '../types/businessOwnerBusinessProfile';
import {
  isExactZambiaE164Phone,
  normalizeZambiaPhoneInput,
} from '../utils/walletCreditUtils';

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

/**
 * Profile revision from server. Missing/invalid → 0 (initial revision).
 * Never invent a higher local revision for writes.
 */
export function readProfileRevision(value: unknown): number {
  const parsed = readNonNegativeInt(value);
  return parsed === null ? 0 : parsed;
}

function isOwnerContactSource(
  value: string
): value is BusinessOwnerContactSource {
  return (OWNER_CONTACT_SOURCES as readonly string[]).includes(value);
}

function isAddressContactSource(
  value: string
): value is BusinessOwnerAddressContactSource {
  return (OWNER_ADDRESS_CONTACT_SOURCES as readonly string[]).includes(value);
}

export function businessOwnerBusinessProfileErrorMessage(
  kind: BusinessOwnerBusinessProfileErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to manage Business Profile.';
    case 'permission':
      return 'This account is not authorised to manage Business Profile for this Business.';
    case 'not_found':
      return 'Business Profile was not found for this Business Owner.';
    case 'invalid_argument':
      return 'Invalid Business Profile request.';
    case 'failed_precondition':
      return 'Business Profile cannot be updated in its current state. Refresh and try again.';
    case 'aborted':
      return 'Business Profile was updated elsewhere. Refresh, review the current saved values, then save again. Your draft was kept.';
    case 'service_unavailable':
      return 'Business Profile is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load or update Business Profile right now. Please try again.';
  }
}

export function mapBusinessOwnerBusinessProfileError(
  err: unknown
): BusinessOwnerBusinessProfileError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerBusinessProfileError).message === 'string'
  ) {
    return err as BusinessOwnerBusinessProfileError;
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
      message: businessOwnerBusinessProfileErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessOwnerBusinessProfileErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessOwnerBusinessProfileErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessOwnerBusinessProfileErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'aborted' ||
    /stale|revision|concurrent|aborted/i.test(messageFromServer)
  ) {
    return {
      kind: 'aborted',
      message:
        messageFromServer.trim() ||
        businessOwnerBusinessProfileErrorMessage('aborted'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message:
        messageFromServer.trim() ||
        businessOwnerBusinessProfileErrorMessage('failed_precondition'),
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
      message: businessOwnerBusinessProfileErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessOwnerBusinessProfileErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function isAmbiguousOwnerProfileNetworkError(
  err: BusinessOwnerBusinessProfileError
): boolean {
  return (
    err.kind === 'service_unavailable' ||
    err.kind === 'unknown' ||
    err.code === 'deadline-exceeded' ||
    err.code === 'unavailable' ||
    err.code === 'internal'
  );
}

/**
 * Strict allowlisted parse. Returns null for unmappable shapes.
 * Never invents currency, timezone, logo, or contact defaults.
 */
export function parseBusinessOwnerBusinessProfileView(
  value: unknown
): BusinessOwnerBusinessProfileView | null {
  const root = asRecord(value);
  if (!root) return null;

  const businessId = asTrimmedString(root.businessId);
  const businessName = asTrimmedString(root.businessName);
  const accountStatus = asTrimmedString(root.accountStatus);
  if (
    !businessId ||
    !OWNER_BUSINESS_ID_PATTERN.test(businessId) ||
    !businessName ||
    !accountStatus
  ) {
    return null;
  }

  const ownerContactSourceRaw = asTrimmedString(root.ownerContactSource);
  const ownerContactSource: BusinessOwnerContactSource =
    ownerContactSourceRaw && isOwnerContactSource(ownerContactSourceRaw)
      ? ownerContactSourceRaw
      : 'unavailable';

  const addressContactSourceRaw = asTrimmedString(root.addressContactSource);
  const addressContactSource: BusinessOwnerAddressContactSource =
    addressContactSourceRaw && isAddressContactSource(addressContactSourceRaw)
      ? addressContactSourceRaw
      : 'unavailable';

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
    alternativePhone: readNullableString(root.alternativePhone),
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
    ownerPublicId: readNullableString(root.ownerPublicId),
    ownerName: readNullableString(root.ownerName),
    ownerPhone: readNullableString(root.ownerPhone),
    ownerEmail: readNullableString(root.ownerEmail),
    ownerContactSource,
    addressContactSource,
    onboardingSnapshotNote: readNullableString(root.onboardingSnapshotNote),
    onboardingApplicationId: readNullableString(root.onboardingApplicationId),
    profileRevision: readProfileRevision(root.profileRevision),
    profileUpdatedAt: readNullableString(root.profileUpdatedAt),
    updatedAt: readNullableString(root.updatedAt),
  };
}

export function parseGetBusinessOwnerBusinessProfileResponse(
  data: unknown
): GetBusinessOwnerBusinessProfileResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerBusinessProfile response.',
    } satisfies BusinessOwnerBusinessProfileError;
  }
  const profile = parseBusinessOwnerBusinessProfileView(root.profile);
  if (!profile) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerBusinessProfile response.',
    } satisfies BusinessOwnerBusinessProfileError;
  }
  return { profile };
}

export function parseUpdateBusinessOwnerBusinessProfileResponse(
  data: unknown
): UpdateBusinessOwnerBusinessProfileResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid updateBusinessOwnerBusinessProfile response.',
    } satisfies BusinessOwnerBusinessProfileError;
  }
  const profile = parseBusinessOwnerBusinessProfileView(root.profile);
  if (!profile) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid updateBusinessOwnerBusinessProfile response.',
    } satisfies BusinessOwnerBusinessProfileError;
  }
  return { profile };
}

/** Display helper — null/blank → Unavailable; never invent defaults. */
export function formatOwnerProfileField(
  value: string | number | null | undefined
): string {
  if (value === null || value === undefined) return 'Unavailable';
  if (typeof value === 'number') return String(value);
  const trimmed = value.trim();
  return trimmed === '' ? 'Unavailable' : trimmed;
}

export function ownerContactSourceLabel(
  source: BusinessOwnerContactSource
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

export function addressContactSourceLabel(
  source: BusinessOwnerAddressContactSource
): string {
  switch (source) {
    case 'business_record':
      return 'Contact & address from the saved Business record';
    case 'onboarding_snapshot':
      return 'Contact & address from the verified onboarding snapshot (onboarding records are not edited by this save)';
    case 'unavailable':
      return 'Contact & address source unavailable';
    default:
      return 'Contact & address source unavailable';
  }
}

/** Normalize Zambia phone to +260XXXXXXXXX; blank → null. */
export function normalizeOwnerProfilePhone(
  raw: string | null | undefined
): string | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = normalizeZambiaPhoneInput(trimmed);
  return isExactZambiaE164Phone(normalized) ? normalized : normalized;
}

export function isValidOwnerProfilePhone(raw: string): boolean {
  const normalized = normalizeZambiaPhoneInput(raw.trim());
  return isExactZambiaE164Phone(normalized);
}

export function isValidOwnerProfileEmail(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export type OwnerProfileFormValues = Record<OwnerProfileEditableField, string>;

export type OwnerProfileFieldErrors = Partial<
  Record<OwnerProfileEditableField, string>
>;

export function ownerProfileFormFromView(
  profile: BusinessOwnerBusinessProfileView
): OwnerProfileFormValues {
  return {
    primaryContactPerson: profile.primaryContactPerson ?? '',
    businessPhone: profile.businessPhone ?? '',
    businessEmail: profile.businessEmail ?? '',
    alternativePhone: profile.alternativePhone ?? '',
    streetAddress: profile.streetAddress ?? '',
    area: profile.area ?? '',
    city: profile.city ?? '',
    province: profile.province ?? '',
  };
}

function normalizeComparable(
  field: OwnerProfileEditableField,
  raw: string
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (field === 'businessPhone' || field === 'alternativePhone') {
    const normalized = normalizeZambiaPhoneInput(trimmed);
    return isExactZambiaE164Phone(normalized) ? normalized : trimmed;
  }
  if (field === 'businessEmail') {
    return trimmed.toLowerCase();
  }
  return trimmed;
}

/**
 * Build allowlisted changes only. Empty draft → null (explicit clear).
 * Unchanged keys are omitted.
 */
export function buildOwnerProfileChanges(
  pristine: OwnerProfileFormValues,
  draft: OwnerProfileFormValues
): OwnerProfileChanges {
  const changes: OwnerProfileChanges = {};
  for (const field of OWNER_PROFILE_EDITABLE_FIELDS) {
    const before = normalizeComparable(field, pristine[field] ?? '');
    const afterRaw = (draft[field] ?? '').trim();
    const after =
      afterRaw === ''
        ? null
        : field === 'businessPhone' || field === 'alternativePhone'
          ? normalizeZambiaPhoneInput(afterRaw)
          : field === 'businessEmail'
            ? afterRaw.toLowerCase()
            : afterRaw;
    if (before !== after) {
      changes[field] = after;
    }
  }
  return changes;
}

export function validateOwnerProfileDraft(
  draft: OwnerProfileFormValues,
  options?: { changesOnly?: OwnerProfileChanges }
): OwnerProfileFieldErrors {
  const errors: OwnerProfileFieldErrors = {};
  const fieldsToCheck: OwnerProfileEditableField[] = options?.changesOnly
    ? (Object.keys(options.changesOnly) as OwnerProfileEditableField[])
    : [...OWNER_PROFILE_EDITABLE_FIELDS];

  for (const field of fieldsToCheck) {
    const raw = (draft[field] ?? '').trim();

    if (field === 'primaryContactPerson') {
      if (raw.length > OWNER_PROFILE_PRIMARY_CONTACT_MAX_LENGTH) {
        errors.primaryContactPerson = `Primary contact must be at most ${OWNER_PROFILE_PRIMARY_CONTACT_MAX_LENGTH} characters.`;
      }
      continue;
    }

    if (field === 'businessPhone') {
      if (raw && !isValidOwnerProfilePhone(raw)) {
        errors.businessPhone =
          'Enter a valid Zambia phone number as +260 followed by nine digits.';
      }
      continue;
    }

    if (field === 'alternativePhone') {
      if (raw && !isValidOwnerProfilePhone(raw)) {
        errors.alternativePhone =
          'Enter a valid Zambia phone number as +260 followed by nine digits, or leave blank to clear.';
      }
      continue;
    }

    if (field === 'businessEmail') {
      if (raw) {
        if (raw.length > OWNER_PROFILE_EMAIL_MAX_LENGTH) {
          errors.businessEmail = `Business email must be at most ${OWNER_PROFILE_EMAIL_MAX_LENGTH} characters.`;
        } else if (!isValidOwnerProfileEmail(raw)) {
          errors.businessEmail = 'Enter a valid email address.';
        }
      }
      continue;
    }

    if (field === 'streetAddress') {
      if (raw.length > OWNER_PROFILE_STREET_MAX_LENGTH) {
        errors.streetAddress = `Street address must be at most ${OWNER_PROFILE_STREET_MAX_LENGTH} characters.`;
      }
      continue;
    }

    if (field === 'area') {
      if (raw.length > OWNER_PROFILE_AREA_MAX_LENGTH) {
        errors.area = `Area must be at most ${OWNER_PROFILE_AREA_MAX_LENGTH} characters.`;
      }
      continue;
    }

    if (field === 'city') {
      if (raw.length > OWNER_PROFILE_CITY_MAX_LENGTH) {
        errors.city = `City must be at most ${OWNER_PROFILE_CITY_MAX_LENGTH} characters.`;
      }
      continue;
    }

    if (field === 'province') {
      if (raw.length > OWNER_PROFILE_PROVINCE_MAX_LENGTH) {
        errors.province = `Province must be at most ${OWNER_PROFILE_PROVINCE_MAX_LENGTH} characters.`;
      }
    }
  }

  return errors;
}

/**
 * After an ambiguous update failure, confirm success only when revision advanced
 * and every intended changed field matches the reread profile (including null clears).
 */
export function reconcileOwnerProfileUpdate(
  previous: BusinessOwnerBusinessProfileView,
  current: BusinessOwnerBusinessProfileView,
  changes: OwnerProfileChanges
): boolean {
  if (current.profileRevision <= previous.profileRevision) {
    return false;
  }
  for (const field of OWNER_PROFILE_EDITABLE_FIELDS) {
    if (!(field in changes)) continue;
    const expected = changes[field] ?? null;
    const actual = current[field] ?? null;
    if (expected !== actual) return false;
  }
  return true;
}

export const LIVE_OWNER_BUSINESS_PROFILE_SCOPE_LABEL =
  'Business Profile for your Business Owner session.';

export const LIVE_OWNER_BUSINESS_PROFILE_READ_ONLY_NOTE =
  'Identity, registration, Owner, currency, timezone, Agent count, and logo are read-only. Contact and address can be edited with Save.';

export const LIVE_OWNER_BUSINESS_PROFILE_EDIT_NOTE =
  'Only contact and address fields can be saved. Logo upload and identity/registration fields are not editable here. Saving writes the Business record — it does not edit onboarding snapshots.';

export const LIVE_OWNER_BUSINESS_PROFILE_AGENT_COUNT_NOTE =
  'Registered Agent count is a staff count for this Business, not an online or active-Agent metric.';
