import type { User } from 'firebase/auth';
import type { AuthenticatedUser } from '../types/auth';

/** Exact custom claim key required for Super Admin access. */
export const TELLERBUD_ROLE_CLAIM = 'tellerbudRole' as const;

/** Exact custom claim value required for Super Admin access. */
export const SUPER_ADMIN_CLAIM_VALUE = 'superAdmin' as const;

export type SuperAdminAuthRejectionReason =
  | 'unverified_email'
  | 'missing_claim'
  | 'wrong_claim'
  | 'business_owner'
  | 'forged_stored_role'
  | 'not_signed_in';

export type SuperAdminAuthResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; reason: SuperAdminAuthRejectionReason; message: string };

function initialsFromName(fullName: string, email: string): string {
  const fromName = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
  if (fromName) return fromName;
  return (email[0] || 'A').toUpperCase();
}

/**
 * Pure claim/email gate for Super Admin. Used by AuthContext and unit tests.
 * Accepts only tellerbudRole === "superAdmin" after a force-refreshed token.
 */
export function evaluateSuperAdminAccess(input: {
  emailVerified: boolean;
  claims: Record<string, unknown>;
  uid: string;
  email: string | null;
  displayName?: string | null;
}): SuperAdminAuthResult {
  if (!input.emailVerified) {
    return {
      ok: false,
      reason: 'unverified_email',
      message: 'Verify your email address before signing in as TellerBud Admin.',
    };
  }

  const roleClaim = input.claims[TELLERBUD_ROLE_CLAIM];

  if (roleClaim === undefined || roleClaim === null || roleClaim === '') {
    return {
      ok: false,
      reason: 'missing_claim',
      message: 'This account is not authorised for the TellerBud Admin portal.',
    };
  }

  if (roleClaim !== SUPER_ADMIN_CLAIM_VALUE) {
    // Distinct reason when the claim looks like a business-owner style role.
    const normalized =
      typeof roleClaim === 'string' ? roleClaim.toLowerCase() : String(roleClaim);
    const reason: SuperAdminAuthRejectionReason =
      normalized.includes('business') || normalized.includes('owner')
        ? 'business_owner'
        : 'wrong_claim';

    return {
      ok: false,
      reason,
      message: 'This account is not authorised for the TellerBud Admin portal.',
    };
  }

  const email = (input.email || '').trim().toLowerCase();
  const fullName =
    (input.displayName || '').trim() ||
    email.split('@')[0] ||
    'TellerBud Admin';

  const user: AuthenticatedUser = {
    uid: input.uid,
    fullName,
    email,
    role: 'super_admin',
    roleLabel: 'TellerBud Admin',
    initials: initialsFromName(fullName, email),
    accountStatus: 'Active',
    authSource: 'firebase',
  };

  return { ok: true, user };
}

/**
 * Session restore from browser storage must never mint a Super Admin session.
 * Returns a business-portal user when the payload is valid; otherwise null.
 */
export function restoreNonSuperAdminSessionFromStorage(
  raw: unknown
): AuthenticatedUser | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const candidate = raw as Partial<AuthenticatedUser> & { role?: string };

  if (candidate.role === 'super_admin') {
    // Explicit rejection path for forged / stale Super Admin storage.
    return null;
  }

  if (
    candidate.role !== 'business_owner' &&
    candidate.role !== 'business_admin'
  ) {
    return null;
  }

  if (
    typeof candidate.uid !== 'string' ||
    typeof candidate.email !== 'string' ||
    typeof candidate.fullName !== 'string'
  ) {
    return null;
  }

  return {
    uid: candidate.uid,
    fullName: candidate.fullName,
    email: candidate.email,
    role: candidate.role,
    roleLabel:
      candidate.roleLabel ||
      (candidate.role === 'business_owner' ? 'Business Owner' : 'Business Admin'),
    businessId: candidate.businessId,
    businessName: candidate.businessName,
    initials:
      candidate.initials ||
      initialsFromName(candidate.fullName, candidate.email),
    accountStatus: candidate.accountStatus || 'Active',
    authSource: 'local',
  };
}

/** True when a stored payload attempted to assert Super Admin. */
export function isForgedSuperAdminStorage(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  return (raw as { role?: string }).role === 'super_admin';
}

export function mapFirebaseUserToSuperAdminEvaluation(
  firebaseUser: User,
  claims: Record<string, unknown>
): SuperAdminAuthResult {
  return evaluateSuperAdminAccess({
    emailVerified: firebaseUser.emailVerified,
    claims,
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    displayName: firebaseUser.displayName,
  });
}

export function superAdminRejectionMessage(
  reason: SuperAdminAuthRejectionReason
): string {
  switch (reason) {
    case 'unverified_email':
      return 'Verify your email address before signing in as TellerBud Admin.';
    case 'forged_stored_role':
      return 'Stored Super Admin sessions are not accepted. Sign in again.';
    case 'not_signed_in':
      return 'Sign in required.';
    case 'business_owner':
    case 'missing_claim':
    case 'wrong_claim':
    default:
      return 'This account is not authorised for the TellerBud Admin portal.';
  }
}
