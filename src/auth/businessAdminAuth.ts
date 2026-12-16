import type { AuthenticatedUser } from '../types/auth';
import type {
  BusinessAdminAuthError,
  BusinessAdminAuthErrorKind,
  BusinessAdminChangePasscodeError,
  BusinessAdminChangePasscodeErrorKind,
  BusinessAdminSession,
  BusinessAdminSessionAdmin,
  BusinessAdminSessionBusiness,
  ChangeBusinessAdminPasscodeResponse,
  SignInBusinessAdminResponse,
} from '../types/businessAdminAuth';
import {
  BUSINESS_ADMIN_STAFF_ID_PATTERN,
  MAX_BUSINESS_ADMIN_PASSCODE_DIGITS,
  MIN_BUSINESS_ADMIN_PASSCODE_DIGITS,
} from '../types/businessStaff';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function initialsFromName(fullName: string, email: string): string {
  const fromName = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
  if (fromName) return fromName;
  return (email[0] || 'BA').toUpperCase();
}

function normalizeAccountStatus(
  value: unknown
): BusinessAdminSessionAdmin['accountStatus'] {
  const raw = asTrimmedString(value).toLowerCase();
  if (raw === 'suspended') return 'Suspended';
  if (raw === 'pending') return 'Pending';
  return 'Active';
}

function parseAdmin(
  raw: Record<string, unknown>
): BusinessAdminSessionAdmin | null {
  const publicBusinessAdminId = asTrimmedString(raw.publicBusinessAdminId);
  const staffId = asTrimmedString(raw.staffId);
  const resolvedId =
    publicBusinessAdminId ||
    staffId ||
    asTrimmedString(raw.businessAdminId) ||
    asTrimmedString(raw.id);
  const displayName = asTrimmedString(raw.displayName);
  const legacyName =
    asTrimmedString(raw.fullName) ||
    asTrimmedString(raw.name) ||
    [asTrimmedString(raw.firstName), asTrimmedString(raw.lastName)]
      .filter(Boolean)
      .join(' ');
  const fullName = displayName || legacyName;
  const email = asTrimmedString(raw.email).toLowerCase();
  const canonicalDisplayNameOnly =
    displayName !== '' && legacyName === '' && !asRecord(raw.admin);

  if (publicBusinessAdminId && staffId && publicBusinessAdminId !== staffId) {
    return null;
  }

  if (canonicalDisplayNameOnly) {
    if (!publicBusinessAdminId || !staffId) {
      return null;
    }
    if (asTrimmedString(raw.role) !== 'business_admin') {
      return null;
    }
    if (!asTrimmedString(raw.accountStatus) && !asTrimmedString(raw.status)) {
      return null;
    }
  } else if (
    Object.prototype.hasOwnProperty.call(raw, 'role') &&
    asTrimmedString(raw.role) !== 'business_admin'
  ) {
    return null;
  }

  if (!resolvedId || !fullName) {
    return null;
  }

  const statusSource = raw.accountStatus ?? raw.status;
  if (
    statusSource !== undefined &&
    statusSource !== null &&
    typeof statusSource !== 'string'
  ) {
    return null;
  }

  return {
    publicBusinessAdminId: publicBusinessAdminId || resolvedId,
    fullName,
    email:
      email ||
      `${(publicBusinessAdminId || resolvedId).toLowerCase()}@tellerbud.local`,
    accountStatus: normalizeAccountStatus(statusSource ?? 'Active'),
  };
}

function parseBusiness(
  raw: Record<string, unknown>
): BusinessAdminSessionBusiness | null {
  const businessId =
    asTrimmedString(raw.businessId) || asTrimmedString(raw.id);
  const businessName =
    asTrimmedString(raw.businessName) ||
    asTrimmedString(raw.name) ||
    asTrimmedString(raw.tradingName);

  if (!businessId || !businessName) {
    return null;
  }

  return { businessId, businessName };
}

/**
 * Parses `getBusinessAdminSession` payload into BA + Business details.
 * Accepts nested `{ admin, business }` / `{ staff, business }` or flat fields.
 */
export function parseBusinessAdminSession(data: unknown): BusinessAdminSession {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message:
        'Business Admin portal is temporarily unavailable. Please try again shortly.',
    } satisfies BusinessAdminAuthError;
  }

  const adminRaw =
    asRecord(root.admin) ?? asRecord(root.staff) ?? asRecord(root.owner) ?? root;
  const businessRaw = asRecord(root.business) ?? root;

  const admin = parseAdmin(adminRaw);
  const business = parseBusiness(businessRaw);

  if (!admin || !business) {
    throw {
      kind: 'service_unavailable',
      message:
        'Business Admin session response was incomplete. Please try again shortly.',
    } satisfies BusinessAdminAuthError;
  }

  if (
    Object.prototype.hasOwnProperty.call(businessRaw, 'businessStatus') &&
    asTrimmedString(businessRaw.businessStatus).toLowerCase() !== 'active'
  ) {
    throw {
      kind: 'missing_access',
      message:
        'This Business Admin account is not active for portal access.',
    } satisfies BusinessAdminAuthError;
  }

  if (admin.accountStatus !== 'Active') {
    throw {
      kind: 'missing_access',
      message:
        'This Business Admin account is not active for portal access.',
    } satisfies BusinessAdminAuthError;
  }

  return { admin, business };
}

/** Extracts customToken only — never logs or persists the value. */
export function parseSignInBusinessAdminResponse(
  data: unknown
): SignInBusinessAdminResponse {
  const root = asRecord(data);
  const customToken = asTrimmedString(root?.customToken);

  if (!customToken) {
    throw {
      kind: 'service_unavailable',
      message:
        'Business Admin portal is temporarily unavailable. Please try again shortly.',
    } satisfies BusinessAdminAuthError;
  }

  return { customToken };
}

/**
 * Maps a confirmed BA session into AuthenticatedUser.
 * Role and businessId come only from the session — never from client claims.
 */
export function mapBusinessAdminSessionToAuthenticatedUser(
  session: BusinessAdminSession,
  firebaseUid: string
): AuthenticatedUser {
  const { admin, business } = session;
  return {
    uid: firebaseUid,
    fullName: admin.fullName,
    email: admin.email,
    role: 'business_admin',
    roleLabel: 'Business Admin',
    businessId: business.businessId,
    businessName: business.businessName,
    businessAdminId: admin.publicBusinessAdminId,
    initials: initialsFromName(admin.fullName, admin.email),
    accountStatus: admin.accountStatus,
    authSource: 'firebase',
  };
}

export function businessAdminAuthErrorMessage(
  kind: BusinessAdminAuthErrorKind
): string {
  switch (kind) {
    case 'invalid_credentials':
      return 'Invalid Business Admin phone or passcode.';
    case 'throttled':
      return 'Too many sign-in attempts. Wait a moment and try again.';
    case 'missing_access':
      return 'This account does not have access to the Business Admin portal.';
    case 'service_unavailable':
      return 'Business Admin portal is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to sign in right now. Please try again.';
  }
}

/**
 * Maps Firebase callable / Auth failures to BA portal UI messages.
 * Never includes passcode or custom token material.
 */
export function mapBusinessAdminAuthError(err: unknown): BusinessAdminAuthError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminAuthError).message === 'string'
  ) {
    return err as BusinessAdminAuthError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const normalized = code.replace(/^functions\//, '').replace(/^auth\//, '');

  if (
    normalized === 'unauthenticated' ||
    normalized === 'not-found' ||
    normalized === 'invalid-argument' ||
    normalized === 'wrong-password' ||
    normalized === 'user-not-found' ||
    normalized === 'invalid-custom-token' ||
    normalized === 'custom-token-mismatch'
  ) {
    return {
      kind: 'invalid_credentials',
      code: normalized || code,
      message: businessAdminAuthErrorMessage('invalid_credentials'),
    };
  }

  if (
    normalized === 'permission-denied' ||
    normalized === 'failed-precondition'
  ) {
    return {
      kind: 'missing_access',
      code: normalized || code,
      message: businessAdminAuthErrorMessage('missing_access'),
    };
  }

  if (
    normalized === 'resource-exhausted' ||
    normalized === 'too-many-requests'
  ) {
    return {
      kind: 'throttled',
      code: normalized || code,
      message: businessAdminAuthErrorMessage('throttled'),
    };
  }

  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'internal'
  ) {
    return {
      kind: 'service_unavailable',
      code: normalized || code,
      message: businessAdminAuthErrorMessage('service_unavailable'),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message: businessAdminAuthErrorMessage('unknown'),
  };
}

/** True when the sign-in identifier looks like a canonical BA Staff ID. */
export function looksLikeBusinessAdminStaffId(value: string): boolean {
  return BUSINESS_ADMIN_STAFF_ID_PATTERN.test(value.trim());
}

const BUSINESS_ADMIN_LOGIN_PHONE_PATTERN = /^\+260\d{9}$/;

/**
 * Normalize a Business Admin login phone to +260XXXXXXXXX.
 * Accepts +260 and the local forms already supported by signInBusinessAdmin:
 * spaces, hyphens, parentheses, 00 prefix, leading 0, and 260 without +.
 * Returns null when the value is not a supported Zambia number.
 */
export function normalizeBusinessAdminLoginPhone(value: string): string | null {
  let digits = value.trim().replace(/[\s\-()]/g, '');
  if (digits === '') return null;
  if (digits.startsWith('00')) {
    digits = `+${digits.slice(2)}`;
  }
  if (/^0\d{9}$/.test(digits)) {
    digits = `+260${digits.slice(1)}`;
  } else if (/^260\d{9}$/.test(digits)) {
    digits = `+${digits}`;
  }
  if (!BUSINESS_ADMIN_LOGIN_PHONE_PATTERN.test(digits)) return null;
  return digits;
}

export function isValidBusinessAdminLoginPhone(value: string): boolean {
  return normalizeBusinessAdminLoginPhone(value) !== null;
}

/** Owner-created Business Admin passcode: 5–12 digits, leading zeros kept. */
export function isValidBusinessAdminLoginPasscode(value: string): boolean {
  return isValidBusinessAdminSelfServicePasscode(value);
}

/** BA self-service passcode — 5–12 digits only (never Agent 4-digit). */
export function isValidBusinessAdminSelfServicePasscode(value: string): boolean {
  return new RegExp(
    `^\\d{${MIN_BUSINESS_ADMIN_PASSCODE_DIGITS},${MAX_BUSINESS_ADMIN_PASSCODE_DIGITS}}$`
  ).test(value);
}

export const BA_PASSCODE_CHANGED_SIGN_IN_NOTICE =
  'Passcode updated. Sign in with your new passcode.';

export const BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE =
  'Passcode change could not be confirmed. Sign in with your new passcode. If that fails, ask your Business Owner to use administrative Reset Passcode.';

/**
 * Armed only for BA self-service passcode sign-out.
 * The shared Owner/BA Staff Directory guard otherwise sends a signed-out
 * session to the Owner login and can replace this handoff.
 */
let businessAdminPasscodeSignOutNotice: string | null = null;

export function beginBusinessAdminPasscodeSignOut(notice: string): void {
  const trimmed = notice.trim();
  businessAdminPasscodeSignOutNotice = trimmed || null;
}

export function peekBusinessAdminPasscodeSignOut(): string | null {
  return businessAdminPasscodeSignOutNotice;
}

export function clearBusinessAdminPasscodeSignOut(): void {
  businessAdminPasscodeSignOutNotice = null;
}

export function businessAdminChangePasscodeErrorMessage(
  kind: BusinessAdminChangePasscodeErrorKind
): string {
  switch (kind) {
    case 'wrong_current':
      return 'Current passcode is incorrect. Try again.';
    case 'lockout':
      return 'Too many passcode change attempts. Wait a moment and try again.';
    case 'invalid_argument':
      return `Enter a valid current passcode and a different new passcode (${MIN_BUSINESS_ADMIN_PASSCODE_DIGITS}–${MAX_BUSINESS_ADMIN_PASSCODE_DIGITS} digits).`;
    case 'inactive_session':
      return 'Your Business Admin session is no longer active. Sign in again.';
    case 'service_unavailable':
      return 'Passcode change is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to change passcode right now. Please try again.';
  }
}

/**
 * Maps changeBusinessAdminPasscode failures to clear UI states.
 * Never surfaces hashes, tokens, or account internals.
 */
export function mapBusinessAdminChangePasscodeError(
  err: unknown
): BusinessAdminChangePasscodeError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminChangePasscodeError).message === 'string' &&
    [
      'wrong_current',
      'lockout',
      'invalid_argument',
      'inactive_session',
      'service_unavailable',
      'unknown',
    ].includes(String((err as BusinessAdminChangePasscodeError).kind))
  ) {
    return err as BusinessAdminChangePasscodeError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const messageFromServer =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';
  const normalized = code.replace(/^functions\//, '').replace(/^auth\//, '');
  const combined = `${normalized} ${messageFromServer}`.toLowerCase();

  if (
    normalized === 'resource-exhausted' ||
    normalized === 'too-many-requests' ||
    /lockout|too many|throttl|rate.?limit/.test(combined)
  ) {
    return {
      kind: 'lockout',
      code: normalized || code || undefined,
      message: businessAdminChangePasscodeErrorMessage('lockout'),
    };
  }

  if (
    /wrong.?current|current.?passcode|incorrect.?current|invalid.?current/.test(
      combined
    ) ||
    normalized === 'wrong-password'
  ) {
    return {
      kind: 'wrong_current',
      code: normalized || code || undefined,
      message: businessAdminChangePasscodeErrorMessage('wrong_current'),
    };
  }

  if (
    normalized === 'unauthenticated' ||
    /inactive|revoked|session.?expired|not.?active|suspended/.test(combined)
  ) {
    return {
      kind: 'inactive_session',
      code: normalized || code || undefined,
      message: businessAdminChangePasscodeErrorMessage('inactive_session'),
    };
  }

  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      code: normalized || code || undefined,
      message: businessAdminChangePasscodeErrorMessage('invalid_argument'),
    };
  }

  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'internal' ||
    /network|unavailable|timeout|deadline/.test(combined)
  ) {
    return {
      kind: 'service_unavailable',
      code: normalized || code || undefined,
      message: businessAdminChangePasscodeErrorMessage('service_unavailable'),
    };
  }

  if (normalized === 'permission-denied' || normalized === 'failed-precondition') {
    // Prefer wrong-current over generic access when message hints at passcode.
    if (/passcode|password|credential/.test(combined)) {
      return {
        kind: 'wrong_current',
        code: normalized || code || undefined,
        message: businessAdminChangePasscodeErrorMessage('wrong_current'),
      };
    }
    return {
      kind: 'inactive_session',
      code: normalized || code || undefined,
      message: businessAdminChangePasscodeErrorMessage('inactive_session'),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message: businessAdminChangePasscodeErrorMessage('unknown'),
  };
}

export function parseChangeBusinessAdminPasscodeResponse(
  data: unknown
): ChangeBusinessAdminPasscodeResponse {
  const root =
    data && typeof data === 'object' && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null;
  if (!root || root.passcodeChanged !== true) {
    throw {
      kind: 'service_unavailable',
      message: businessAdminChangePasscodeErrorMessage('service_unavailable'),
    } satisfies BusinessAdminChangePasscodeError;
  }
  return { passcodeChanged: true };
}

/**
 * Client-side validation for BA self-service change.
 * Returns a user-facing message or null when valid.
 * Never logs or returns the passcode values.
 */
export function validateBusinessAdminChangePasscodeFields(input: {
  currentPasscode: string;
  newPasscode: string;
  confirmPasscode: string;
}): string | null {
  const { currentPasscode, newPasscode, confirmPasscode } = input;
  if (!isValidBusinessAdminSelfServicePasscode(currentPasscode)) {
    return `Current passcode must be ${MIN_BUSINESS_ADMIN_PASSCODE_DIGITS}–${MAX_BUSINESS_ADMIN_PASSCODE_DIGITS} digits.`;
  }
  if (!isValidBusinessAdminSelfServicePasscode(newPasscode)) {
    return `New passcode must be ${MIN_BUSINESS_ADMIN_PASSCODE_DIGITS}–${MAX_BUSINESS_ADMIN_PASSCODE_DIGITS} digits.`;
  }
  if (newPasscode !== confirmPasscode) {
    return 'New passcode confirmation does not match.';
  }
  if (newPasscode === currentPasscode) {
    return 'New passcode must be different from the current passcode.';
  }
  return null;
}
