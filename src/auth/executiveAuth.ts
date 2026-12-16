import type { User } from 'firebase/auth';
import type { AuthenticatedUser } from '../types/auth';
import { EXECUTIVE_CLAIM_VALUE } from './businessOnboardingExecutive';
import { TELLERBUD_ROLE_CLAIM } from './superAdminAuth';

export type ExecutiveAuthRejectionReason =
  | 'missing_claim'
  | 'wrong_claim'
  | 'not_signed_in';

export type ExecutiveAuthResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; reason: ExecutiveAuthRejectionReason; message: string };

function initialsFromName(fullName: string, email: string): string {
  const fromName = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
  if (fromName) return fromName;
  return (email[0] || 'E').toUpperCase();
}

/**
 * Pure claim gate for Executive portal. Accepts only tellerbudRole === "executive".
 * Super Admin and Owner claims are rejected (kept separate).
 */
export function evaluateExecutiveAccess(input: {
  claims: Record<string, unknown>;
  uid: string;
  email: string | null;
  displayName?: string | null;
}): ExecutiveAuthResult {
  const roleClaim = input.claims[TELLERBUD_ROLE_CLAIM];

  if (roleClaim === undefined || roleClaim === null || roleClaim === '') {
    return {
      ok: false,
      reason: 'missing_claim',
      message: 'This account is not authorised for the Executive tablet portal.',
    };
  }

  if (roleClaim !== EXECUTIVE_CLAIM_VALUE) {
    return {
      ok: false,
      reason: 'wrong_claim',
      message: 'This account is not authorised for the Executive tablet portal.',
    };
  }

  const email = (input.email || '').trim().toLowerCase();
  const fullName =
    (input.displayName || '').trim() ||
    email.split('@')[0] ||
    'TellerBud Executive';

  return {
    ok: true,
    user: {
      uid: input.uid,
      fullName,
      email,
      role: 'executive',
      roleLabel: 'TellerBud Executive',
      initials: initialsFromName(fullName, email),
      accountStatus: 'Active',
      authSource: 'firebase',
    },
  };
}

export async function resolveFirebaseExecutive(
  firebaseUser: User
): Promise<ExecutiveAuthResult> {
  const tokenResult = await firebaseUser.getIdTokenResult(true);
  return evaluateExecutiveAccess({
    claims: tokenResult.claims as Record<string, unknown>,
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    displayName: firebaseUser.displayName,
  });
}
