import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminCashFloatError,
  parseGetBusinessAdminCashFloatRequestResponse,
  parseListBusinessAdminCashFloatRequestsResponse,
} from '../auth/businessAdminCashFloat';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminCashFloatError,
  GetBusinessAdminCashFloatRequestResponse,
  ListBusinessAdminCashFloatRequestsInput,
  ListBusinessAdminCashFloatRequestsResponse,
  OwnerCashFloatRequestStatus,
  OwnerCashFloatRequestType,
} from '../types/businessAdminCashFloat';
import {
  BA_CASH_FLOAT_REQUEST_ID_PATTERN,
  BA_CASH_FLOAT_REQUEST_STATUSES,
  BA_CASH_FLOAT_REQUEST_TYPES,
  DEFAULT_BA_CASH_FLOAT_PAGE_SIZE,
  MAX_BA_CASH_FLOAT_PAGE_SIZE,
} from '../types/businessAdminCashFloat';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Cash / Float monitoring requires a live Business Admin session.',
    } satisfies BusinessAdminCashFloatError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to view Cash / Float requests.',
      code: 'unauthenticated',
    } satisfies BusinessAdminCashFloatError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_CASH_FLOAT_PAGE_SIZE, 1),
    MAX_BA_CASH_FLOAT_PAGE_SIZE
  );
}

function normalizeOptionalStatus(
  status: OwnerCashFloatRequestStatus | null | undefined
): OwnerCashFloatRequestStatus | null {
  if (status === null || status === undefined) return null;
  if (!(BA_CASH_FLOAT_REQUEST_STATUSES as readonly string[]).includes(status)) {
    throw {
      kind: 'invalid_argument',
      message:
        'status must be pending_review, approved, rejected, owner_fulfilled, or completed.',
    } satisfies BusinessAdminCashFloatError;
  }
  return status;
}

function normalizeOptionalRequestType(
  type: OwnerCashFloatRequestType | null | undefined
): OwnerCashFloatRequestType | null {
  if (type === null || type === undefined) return null;
  if (!(BA_CASH_FLOAT_REQUEST_TYPES as readonly string[]).includes(type)) {
    throw {
      kind: 'invalid_argument',
      message: 'requestType must be cash or float.',
    } satisfies BusinessAdminCashFloatError;
  }
  return type;
}

/**
 * Business Admin: one page of `listBusinessAdminCashFloatRequests`.
 * Never sends businessId. Never uses Owner approve/reject/fulfil callables.
 */
export async function listBusinessAdminCashFloatRequestsPage(
  input?: ListBusinessAdminCashFloatRequestsInput
): Promise<ListBusinessAdminCashFloatRequestsResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    const status = normalizeOptionalStatus(input?.status);
    const requestType = normalizeOptionalRequestType(input?.requestType);
    if (status !== null) payload.status = status;
    if (requestType !== null) payload.requestType = requestType;
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessAdminCashFloatRequests'
    );
    const result = await callable(payload);
    return parseListBusinessAdminCashFloatRequestsResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminCashFloatError(err);
  }
}

/** Business Admin: `getBusinessAdminCashFloatRequest` by requestId only. */
export async function getBusinessAdminCashFloatRequest(
  requestId: string
): Promise<GetBusinessAdminCashFloatRequestResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const id = requestId.trim();
    if (!BA_CASH_FLOAT_REQUEST_ID_PATTERN.test(id)) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId format is invalid.',
      } satisfies BusinessAdminCashFloatError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminCashFloatRequest'
    );
    const result = await callable({ requestId: id });
    return parseGetBusinessAdminCashFloatRequestResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminCashFloatError(err);
  }
}
