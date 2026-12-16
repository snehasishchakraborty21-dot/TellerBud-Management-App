import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminCashPickupError,
  parseGetBusinessAdminCashPickupRequestResponse,
  parseListBusinessAdminCashPickupRequestsResponse,
} from '../auth/businessAdminCashPickup';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminCashPickupError,
  GetBusinessAdminCashPickupRequestResponse,
  ListBusinessAdminCashPickupRequestsInput,
  ListBusinessAdminCashPickupRequestsResponse,
  OwnerCashPickupMonitorStatus,
} from '../types/businessAdminCashPickup';
import {
  BA_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
  BA_CASH_PICKUP_STATUS_COMPLETED,
  DEFAULT_BA_CASH_PICKUP_PAGE_SIZE,
  MAX_BA_CASH_PICKUP_PAGE_SIZE,
} from '../types/businessAdminCashPickup';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Cash Pickup monitoring requires a live Business Admin session.',
    } satisfies BusinessAdminCashPickupError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to view assigned Cash Pickup requests.',
      code: 'unauthenticated',
    } satisfies BusinessAdminCashPickupError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_CASH_PICKUP_PAGE_SIZE, 1),
    MAX_BA_CASH_PICKUP_PAGE_SIZE
  );
}

function normalizeOptionalStatus(
  status: OwnerCashPickupMonitorStatus | null | undefined
): OwnerCashPickupMonitorStatus | null {
  if (status === null || status === undefined) return null;
  if (
    status !== BA_CASH_PICKUP_STATUS_AGENT_ASSIGNED &&
    status !== BA_CASH_PICKUP_STATUS_COMPLETED
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'status must be agent_assigned or completed.',
    } satisfies BusinessAdminCashPickupError;
  }
  return status;
}

/**
 * Business Admin: one page of `listBusinessAdminCashPickupRequests`.
 * Never sends businessId — scope is session-owned.
 * Never uses Owner or Super Admin Cash Pickup callables.
 */
export async function listBusinessAdminCashPickupRequestsPage(
  input?: ListBusinessAdminCashPickupRequestsInput
): Promise<ListBusinessAdminCashPickupRequestsResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    const status = normalizeOptionalStatus(input?.status);
    if (status !== null) payload.status = status;
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessAdminCashPickupRequests'
    );
    const result = await callable(payload);
    return parseListBusinessAdminCashPickupRequestsResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminCashPickupError(err);
  }
}

/** Business Admin: `getBusinessAdminCashPickupRequest` by requestId only. */
export async function getBusinessAdminCashPickupRequest(
  requestId: string
): Promise<GetBusinessAdminCashPickupRequestResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const id = requestId.trim();
    if (!id) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId is required.',
      } satisfies BusinessAdminCashPickupError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminCashPickupRequest'
    );
    const result = await callable({ requestId: id });
    return parseGetBusinessAdminCashPickupRequestResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminCashPickupError(err);
  }
}
