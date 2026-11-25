import type { AuthenticatedUser } from '../types/auth';
import type {
  BusinessOwnerAuthError,
  BusinessOwnerAuthErrorKind,
  BusinessOwnerSession,
  BusinessOwnerSessionBusiness,
  BusinessOwnerSessionOwner,
  SignInBusinessOwnerResponse,
} from '../types/businessOwnerAuth';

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
  return (email[0] || 'BO').toUpperCase();
}

function normalizeAccountStatus(
  value: unknown
): BusinessOwnerSessionOwner['accountStatus'] {
  const raw = asTrimmedString(value).toLowerCase();
  if (raw === 'suspended') return 'Suspended';
  if (raw === 'pending') return 'Pending';
  return 'Active';
}

function parseOwner(raw: Record<string, unknown>): BusinessOwnerSessionOwner | null {
  const businessOwnerId =
    asTrimmedString(raw.businessOwnerId) ||
    asTrimmedString(raw.ownerId) ||
    asTrimmedString(raw.id);
  const fullName =
    asTrimmedString(raw.fullName) ||
    asTrimmedString(raw.ownerFullName) ||
    asTrimmedString(raw.name);
  const email = asTrimmedString(raw.email).toLowerCase();

  if (!businessOwnerId || !fullName || !email) {
    return null;
  }

  return {
    businessOwnerId,
    fullName,
    email,
    accountStatus: normalizeAccountStatus(
      raw.accountStatus ?? raw.status ?? 'Active'
    ),
  };
}

function parseBusiness(
  raw: Record<string, unknown>
): BusinessOwnerSessionBusiness | null {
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
 * Parses `getBusinessOwnerSession` payload into Owner + Business details.
 * Accepts nested `{ owner, business }` or a flat object with the same fields.
 */
export function parseBusinessOwnerSession(data: unknown): BusinessOwnerSession {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message:
        'Owner portal is temporarily unavailable. Please try again shortly.',
    } satisfies BusinessOwnerAuthError;
  }

  const ownerRaw = asRecord(root.owner) ?? root;
  const businessRaw = asRecord(root.business) ?? root;

  const owner = parseOwner(ownerRaw);
  const business = parseBusiness(businessRaw);

  if (!owner || !business) {
    throw {
      kind: 'service_unavailable',
      message:
        'Owner session response was incomplete. Please try again shortly.',
    } satisfies BusinessOwnerAuthError;
  }

  return { owner, business };
}

/** Extracts customToken only — never logs or persists the value. */
export function parseSignInBusinessOwnerResponse(
  data: unknown
): SignInBusinessOwnerResponse {
  const root = asRecord(data);
  const customToken = asTrimmedString(root?.customToken);

  if (!customToken) {
    throw {
      kind: 'service_unavailable',
      message:
        'Owner portal is temporarily unavailable. Please try again shortly.',
    } satisfies BusinessOwnerAuthError;
  }

  return { customToken };
}

export function mapBusinessOwnerSessionToAuthenticatedUser(
  session: BusinessOwnerSession,
  firebaseUid: string
): AuthenticatedUser {
  const { owner, business } = session;
  return {
    uid: firebaseUid,
    fullName: owner.fullName,
    email: owner.email,
    role: 'business_owner',
    roleLabel: 'Business Owner',
    businessId: business.businessId,
    businessName: business.businessName,
    initials: initialsFromName(owner.fullName, owner.email),
    accountStatus: owner.accountStatus,
    authSource: 'firebase',
    businessOwnerId: owner.businessOwnerId,
  };
}

export function businessOwnerAuthErrorMessage(
  kind: BusinessOwnerAuthErrorKind
): string {
  switch (kind) {
    case 'invalid_credentials':
      return 'Invalid Business Owner ID or passcode.';
    case 'throttled':
      return 'Too many sign-in attempts. Wait a moment and try again.';
    case 'missing_access':
      return 'This account does not have access to the Business Owner portal.';
    case 'service_unavailable':
      return 'Owner portal is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to sign in right now. Please try again.';
  }
}

/**
 * Maps Firebase callable / Auth failures to Owner portal UI messages.
 * Never includes passcode or custom token material.
 */
export function mapBusinessOwnerAuthError(err: unknown): BusinessOwnerAuthError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerAuthError).message === 'string'
  ) {
    return err as BusinessOwnerAuthError;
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
      message: businessOwnerAuthErrorMessage('invalid_credentials'),
    };
  }

  if (
    normalized === 'resource-exhausted' ||
    normalized === 'too-many-requests'
  ) {
    return {
      kind: 'throttled',
      code: normalized || code,
      message: businessOwnerAuthErrorMessage('throttled'),
    };
  }

  if (
    normalized === 'permission-denied' ||
    normalized === 'failed-precondition'
  ) {
    return {
      kind: 'missing_access',
      code: normalized || code,
      message: businessOwnerAuthErrorMessage('missing_access'),
    };
  }

  if (
    normalized === 'unavailable' ||
    normalized === 'internal' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'aborted'
  ) {
    return {
      kind: 'service_unavailable',
      code: normalized || code,
      message: businessOwnerAuthErrorMessage('service_unavailable'),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message: businessOwnerAuthErrorMessage('unknown'),
  };
}
