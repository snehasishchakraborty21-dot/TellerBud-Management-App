import { httpsCallable } from 'firebase/functions';
import {
  mapAdminDashboardSummaryError,
  parseGetAdminDashboardSummaryResponse,
} from '../auth/adminDashboardSummary';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminDashboardSummaryError,
  GetAdminDashboardSummaryResponse,
} from '../types/adminDashboardSummary';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Dashboard summary requires a live Super Admin session.',
    } satisfies AdminDashboardSummaryError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to view the dashboard summary.',
      code: 'unauthenticated',
    } satisfies AdminDashboardSummaryError;
  }
}

/**
 * Super Admin: `getAdminDashboardSummary` (us-central1).
 * Empty-request allowlist only — never send filters or mock fallbacks.
 */
export async function getAdminDashboardSummary(): Promise<GetAdminDashboardSummaryResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminDashboardSummary'
    );
    const result = await callable({});
    return parseGetAdminDashboardSummaryResponse(result.data);
  } catch (err) {
    throw mapAdminDashboardSummaryError(err);
  }
}
