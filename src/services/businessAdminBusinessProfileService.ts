import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminBusinessProfileError,
  parseGetBusinessAdminBusinessProfileResponse,
} from '../auth/businessAdminBusinessProfile';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminBusinessProfileError,
  GetBusinessAdminBusinessProfileResponse,
} from '../types/businessAdminBusinessProfile';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Business Profile requires a live Business Admin session.',
    } satisfies BusinessAdminBusinessProfileError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to view Business Profile.',
      code: 'unauthenticated',
    } satisfies BusinessAdminBusinessProfileError;
  }
}

/**
 * Business Admin: `getBusinessAdminBusinessProfile` with empty payload.
 * Never uses Owner profile, Super Admin getAdminBusiness, or mockAdminService.
 */
export async function getBusinessAdminBusinessProfile(): Promise<GetBusinessAdminBusinessProfileResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminBusinessProfile'
    );
    const result = await callable({});
    return parseGetBusinessAdminBusinessProfileResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminBusinessProfileError(err);
  }
}
