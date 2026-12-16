import { httpsCallable } from 'firebase/functions';
import {
  mapAdminRevenueSplitError,
  parseGetAdminRevenueSplitSettingsResponse,
} from '../auth/adminRevenueSplit';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminRevenueSplitError,
  GetAdminRevenueSplitSettingsResponse,
} from '../types/adminRevenueSplit';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Cash Pickup fee configuration requires a live Super Admin session.',
    } satisfies AdminRevenueSplitError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to view Cash Pickup fee configuration.',
      code: 'unauthenticated',
    } satisfies AdminRevenueSplitError;
  }
}

/**
 * Super Admin: `getAdminRevenueSplitSettings` (us-central1).
 * Empty-request allowlist only — never send prototype write fields.
 */
export async function getAdminRevenueSplitSettings(): Promise<GetAdminRevenueSplitSettingsResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminRevenueSplitSettings'
    );
    const result = await callable({});
    return parseGetAdminRevenueSplitSettingsResponse(result.data);
  } catch (err) {
    throw mapAdminRevenueSplitError(err);
  }
}
