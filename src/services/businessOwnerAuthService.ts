import { httpsCallable } from 'firebase/functions';
import { signInWithCustomToken, type User } from 'firebase/auth';
import {
  mapBusinessOwnerAuthError,
  mapBusinessOwnerSessionToAuthenticatedUser,
  parseBusinessOwnerSession,
  parseSignInBusinessOwnerResponse,
} from '../auth/businessOwnerAuth';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type { AuthenticatedUser } from '../types/auth';
import type {
  BusinessOwnerSession,
  SignInBusinessOwnerRequest,
} from '../types/businessOwnerAuth';

/**
 * Calls `signInBusinessOwner` with { businessOwnerId, passcode }.
 * Returns only the custom token string — callers must not log or persist it.
 */
export async function requestBusinessOwnerCustomToken(
  businessOwnerId: string,
  passcode: string
): Promise<string> {
  if (!isFirebaseClientConfigured()) {
    throw mapBusinessOwnerAuthError({
      kind: 'service_unavailable',
      message:
        'Owner portal is temporarily unavailable. Please try again shortly.',
    });
  }

  const payload: SignInBusinessOwnerRequest = {
    businessOwnerId: businessOwnerId.trim(),
    passcode,
  };

  try {
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'signInBusinessOwner'
    );
    const result = await callable(payload);
    const { customToken } = parseSignInBusinessOwnerResponse(result.data);
    return customToken;
  } catch (err) {
    throw mapBusinessOwnerAuthError(err);
  }
}

/** Calls authenticated `getBusinessOwnerSession` with an empty payload. */
export async function fetchBusinessOwnerSession(): Promise<BusinessOwnerSession> {
  if (!isFirebaseClientConfigured()) {
    throw mapBusinessOwnerAuthError({
      kind: 'service_unavailable',
      message:
        'Owner portal is temporarily unavailable. Please try again shortly.',
    });
  }

  try {
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOwnerSession'
    );
    const result = await callable({});
    return parseBusinessOwnerSession(result.data);
  } catch (err) {
    throw mapBusinessOwnerAuthError(err);
  }
}

/**
 * Signs into Firebase Auth with a custom token, then confirms Owner access
 * via `getBusinessOwnerSession`. Does not store the token or passcode.
 */
export async function signInBusinessOwnerWithPasscode(
  businessOwnerId: string,
  passcode: string
): Promise<AuthenticatedUser> {
  const customToken = await requestBusinessOwnerCustomToken(
    businessOwnerId,
    passcode
  );

  let firebaseUser: User;
  try {
    const credential = await signInWithCustomToken(
      getFirebaseAuth(),
      customToken
    );
    firebaseUser = credential.user;
  } catch (err) {
    throw mapBusinessOwnerAuthError(err);
  }

  const session = await fetchBusinessOwnerSession();
  return mapBusinessOwnerSessionToAuthenticatedUser(
    session,
    firebaseUser.uid
  );
}

/**
 * Confirms an existing Firebase Auth user for the Owner portal.
 * Used after sign-in and when restoring a Firebase session on refresh.
 */
export async function resolveBusinessOwnerSessionForUser(
  firebaseUser: User
): Promise<AuthenticatedUser> {
  const session = await fetchBusinessOwnerSession();
  return mapBusinessOwnerSessionToAuthenticatedUser(
    session,
    firebaseUser.uid
  );
}
