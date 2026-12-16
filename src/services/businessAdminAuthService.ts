import { httpsCallable } from 'firebase/functions';
import { signInWithCustomToken, signOut, type User } from 'firebase/auth';
import {
  mapBusinessAdminAuthError,
  mapBusinessAdminSessionToAuthenticatedUser,
  normalizeBusinessAdminLoginPhone,
  parseBusinessAdminSession,
  parseSignInBusinessAdminResponse,
} from '../auth/businessAdminAuth';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type { AuthenticatedUser } from '../types/auth';
import type {
  BusinessAdminSession,
  SignInBusinessAdminRequest,
} from '../types/businessAdminAuth';

/**
 * Calls `signInBusinessAdmin` with phone + Owner-created passcode.
 * Returns only the custom token string — callers must not log or persist it.
 * Does not send a Business Admin ID or client businessId.
 */
export async function requestBusinessAdminCustomToken(
  phone: string,
  passcode: string
): Promise<string> {
  if (!isFirebaseClientConfigured()) {
    throw mapBusinessAdminAuthError({
      kind: 'service_unavailable',
      message:
        'Business Admin portal is temporarily unavailable. Please try again shortly.',
    });
  }

  const normalizedPhone = normalizeBusinessAdminLoginPhone(phone);
  if (!normalizedPhone) {
    throw mapBusinessAdminAuthError({
      kind: 'invalid_credentials',
      message: 'Invalid Business Admin phone or passcode.',
    });
  }

  const payload: SignInBusinessAdminRequest = {
    phone: normalizedPhone,
    passcode,
  };

  try {
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'signInBusinessAdmin'
    );
    const result = await callable(payload);
    const { customToken } = parseSignInBusinessAdminResponse(result.data);
    return customToken;
  } catch (err) {
    throw mapBusinessAdminAuthError(err);
  }
}

/** Calls authenticated `getBusinessAdminSession` with an empty payload. */
export async function fetchBusinessAdminSession(): Promise<BusinessAdminSession> {
  if (!isFirebaseClientConfigured()) {
    throw mapBusinessAdminAuthError({
      kind: 'service_unavailable',
      message:
        'Business Admin portal is temporarily unavailable. Please try again shortly.',
    });
  }

  try {
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminSession'
    );
    const result = await callable({});
    return parseBusinessAdminSession(result.data);
  } catch (err) {
    throw mapBusinessAdminAuthError(err);
  }
}

/**
 * Signs into Firebase Auth with a custom token, then confirms BA access
 * via `getBusinessAdminSession`. Does not store the token or passcode.
 * Clears any stale local Firebase user before exchanging a new custom token
 * (e.g. after self-service passcode change revoked the prior session).
 */
export async function signInBusinessAdminWithPasscode(
  phone: string,
  passcode: string
): Promise<AuthenticatedUser> {
  try {
    await signOut(getFirebaseAuth());
  } catch {
    /* ignore — ensure a clean Auth slot before custom-token exchange */
  }

  const customToken = await requestBusinessAdminCustomToken(phone, passcode);

  let firebaseUser: User;
  try {
    const credential = await signInWithCustomToken(
      getFirebaseAuth(),
      customToken
    );
    firebaseUser = credential.user;
  } catch (err) {
    throw mapBusinessAdminAuthError(err);
  }

  const session = await fetchBusinessAdminSession();
  return mapBusinessAdminSessionToAuthenticatedUser(
    session,
    firebaseUser.uid
  );
}

/**
 * Confirms an existing Firebase Auth user for the Business Admin portal.
 * Used after sign-in and when restoring a Firebase session on refresh.
 */
export async function resolveBusinessAdminSessionForUser(
  firebaseUser: User
): Promise<AuthenticatedUser> {
  const session = await fetchBusinessAdminSession();
  return mapBusinessAdminSessionToAuthenticatedUser(
    session,
    firebaseUser.uid
  );
}
