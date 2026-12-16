import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOwnerCashPickupError,
  parseGetBusinessOwnerCashPickupRequestResponse,
  parseListBusinessOwnerCashPickupRequestsResponse,
} from '../auth/businessOwnerCashPickup';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOwnerCashPickupError,
  GetBusinessOwnerCashPickupRequestResponse,
  ListBusinessOwnerCashPickupRequestsInput,
  ListBusinessOwnerCashPickupRequestsResponse,
  OwnerCashPickupMonitorStatus,
} from '../types/businessOwnerCashPickup';
import {
  DEFAULT_OWNER_CASH_PICKUP_PAGE_SIZE,
  MAX_OWNER_CASH_PICKUP_PAGE_SIZE,
  OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
  OWNER_CASH_PICKUP_STATUS_COMPLETED,
} from '../types/businessOwnerCashPickup';

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Cash Pickup monitoring requires a live Business Owner session.',
    } satisfies BusinessOwnerCashPickupError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Owner to view assigned Cash Pickup requests.',
      code: 'unauthenticated',
    } satisfies BusinessOwnerCashPickupError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_OWNER_CASH_PICKUP_PAGE_SIZE, 1),
    MAX_OWNER_CASH_PICKUP_PAGE_SIZE
  );
}

function normalizeOptionalStatus(
  status: OwnerCashPickupMonitorStatus | null | undefined
): OwnerCashPickupMonitorStatus | null {
  if (status === null || status === undefined) return null;
  if (
    status !== OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED &&
    status !== OWNER_CASH_PICKUP_STATUS_COMPLETED
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'status must be agent_assigned or completed.',
    } satisfies BusinessOwnerCashPickupError;
  }
  return status;
}

/**
 * Business Owner: one page of `listBusinessOwnerCashPickupRequests`.
 * Never sends businessId — scope is server-owned assignedBusinessId.
 */
export async function listBusinessOwnerCashPickupRequestsPage(
  input?: ListBusinessOwnerCashPickupRequestsInput
): Promise<ListBusinessOwnerCashPickupRequestsResponse> {
  try {
    await assertSignedInOwnerSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    const status = normalizeOptionalStatus(input?.status);
    if (status !== null) payload.status = status;
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessOwnerCashPickupRequests'
    );
    const result = await callable(payload);
    return parseListBusinessOwnerCashPickupRequestsResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerCashPickupError(err);
  }
}

/** Business Owner: `getBusinessOwnerCashPickupRequest` by requestId only. */
export async function getBusinessOwnerCashPickupRequest(
  requestId: string
): Promise<GetBusinessOwnerCashPickupRequestResponse> {
  try {
    await assertSignedInOwnerSession();
    const id = requestId.trim();
    if (!id) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId is required.',
      } satisfies BusinessOwnerCashPickupError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOwnerCashPickupRequest'
    );
    const result = await callable({ requestId: id });
    return parseGetBusinessOwnerCashPickupRequestResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerCashPickupError(err);
  }
}
