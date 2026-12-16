import { httpsCallable } from 'firebase/functions';
import {
  mapAdminCashPickupError,
  parseGetAdminCashPickupRequestResponse,
  parseListAdminCashPickupRequestsResponse,
} from '../auth/adminCashPickup';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminCashPickupError,
  AdminCashPickupMonitorStatus,
  GetAdminCashPickupRequestResponse,
  ListAdminCashPickupRequestsInput,
  ListAdminCashPickupRequestsResponse,
} from '../types/adminCashPickup';
import {
  ADMIN_CASH_PICKUP_MONITOR_STATUSES,
  DEFAULT_ADMIN_CASH_PICKUP_PAGE_SIZE,
  MAX_ADMIN_CASH_PICKUP_PAGE_SIZE,
} from '../types/adminCashPickup';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Cash Pickup monitoring requires a live Super Admin session.',
    } satisfies AdminCashPickupError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to view Cash Pickup requests.',
      code: 'unauthenticated',
    } satisfies AdminCashPickupError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_ADMIN_CASH_PICKUP_PAGE_SIZE, 1),
    MAX_ADMIN_CASH_PICKUP_PAGE_SIZE
  );
}

function normalizeOptionalStatus(
  status: AdminCashPickupMonitorStatus | null | undefined
): AdminCashPickupMonitorStatus | null {
  if (status === null || status === undefined) return null;
  if (
    !(ADMIN_CASH_PICKUP_MONITOR_STATUSES as readonly string[]).includes(status)
  ) {
    throw {
      kind: 'invalid_argument',
      message:
        'status must be awaiting_agent, agent_assigned, completed, cancelled, or expired.',
    } satisfies AdminCashPickupError;
  }
  return status;
}

/**
 * Super Admin: one page of `listAdminCashPickupRequests`.
 * Never sends businessId or role — scope is requireSuperAdmin.
 */
export async function listAdminCashPickupRequestsPage(
  input?: ListAdminCashPickupRequestsInput
): Promise<ListAdminCashPickupRequestsResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    const status = normalizeOptionalStatus(input?.status);
    if (status !== null) payload.status = status;
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listAdminCashPickupRequests'
    );
    const result = await callable(payload);
    return parseListAdminCashPickupRequestsResponse(result.data);
  } catch (err) {
    throw mapAdminCashPickupError(err);
  }
}

/** Super Admin: `getAdminCashPickupRequest` by requestId only. */
export async function getAdminCashPickupRequest(
  requestId: string
): Promise<GetAdminCashPickupRequestResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const id = requestId.trim();
    if (!id) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId is required.',
      } satisfies AdminCashPickupError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminCashPickupRequest'
    );
    const result = await callable({ requestId: id });
    return parseGetAdminCashPickupRequestResponse(result.data);
  } catch (err) {
    throw mapAdminCashPickupError(err);
  }
}
