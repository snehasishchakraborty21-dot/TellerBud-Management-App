import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminDashboardSummaryError,
  parseGetBusinessAdminDashboardSummaryResponse,
} from '../auth/businessAdminDashboardSummary';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminDashboardSummaryError,
  GetBusinessAdminDashboardSummaryResponse,
} from '../types/businessAdminDashboardSummary';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Dashboard summary requires a live Business Admin session.',
    } satisfies BusinessAdminDashboardSummaryError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to view the dashboard summary.',
      code: 'unauthenticated',
    } satisfies BusinessAdminDashboardSummaryError;
  }
}

/**
 * Business Admin: `getBusinessAdminDashboardSummary` with empty payload.
 * Maps the backend count fields onto the existing dashboard cards.
 * Business identity is not taken from this response.
 * Never uses Owner dashboard aggregations, Super Admin metrics, or mockAdminService.
 */
export async function getBusinessAdminDashboardSummary(): Promise<GetBusinessAdminDashboardSummaryResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminDashboardSummary'
    );
    const result = await callable({});
    return parseGetBusinessAdminDashboardSummaryResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminDashboardSummaryError(err);
  }
}
