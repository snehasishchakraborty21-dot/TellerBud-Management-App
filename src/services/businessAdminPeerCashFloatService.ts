import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminPeerCashFloatError,
  parseGetBusinessAdminPeerCashFloatRequestResponse,
  parseListBusinessAdminPeerCashFloatRequestsResponse,
} from '../auth/businessAdminPeerCashFloat';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BaPeerCashFloatRequestStatus,
  BaPeerCashFloatRequestType,
  BusinessAdminPeerCashFloatError,
  GetBusinessAdminPeerCashFloatRequestResponse,
  ListBusinessAdminPeerCashFloatRequestsInput,
  ListBusinessAdminPeerCashFloatRequestsResponse,
} from '../types/businessAdminPeerCashFloat';
import {
  BA_PEER_CF_REQ_ID_PATTERN,
  BA_PEER_CF_REQ_STATUSES,
  BA_PEER_CF_REQ_TYPES,
  DEFAULT_BA_PEER_CF_REQ_PAGE_SIZE,
  MAX_BA_PEER_CF_REQ_PAGE_SIZE,
} from '../types/businessAdminPeerCashFloat';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Agent Liquidity monitoring requires a live Business Admin session.',
    } satisfies BusinessAdminPeerCashFloatError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to view Agent-to-Agent Liquidity requests.',
      code: 'unauthenticated',
    } satisfies BusinessAdminPeerCashFloatError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_PEER_CF_REQ_PAGE_SIZE, 1),
    MAX_BA_PEER_CF_REQ_PAGE_SIZE
  );
}

function normalizeOptionalStatus(
  status: BaPeerCashFloatRequestStatus | null | undefined
): BaPeerCashFloatRequestStatus | null {
  if (status === null || status === undefined) return null;
  if (!(BA_PEER_CF_REQ_STATUSES as readonly string[]).includes(status)) {
    throw {
      kind: 'invalid_argument',
      message:
        'status must be searching, matched, in_progress, completed, timed_out, cancelled, or no_agent_available.',
    } satisfies BusinessAdminPeerCashFloatError;
  }
  return status;
}

function normalizeOptionalRequestType(
  type: BaPeerCashFloatRequestType | null | undefined
): BaPeerCashFloatRequestType | null {
  if (type === null || type === undefined) return null;
  if (!(BA_PEER_CF_REQ_TYPES as readonly string[]).includes(type)) {
    throw {
      kind: 'invalid_argument',
      message: 'requestType must be cash or float.',
    } satisfies BusinessAdminPeerCashFloatError;
  }
  return type;
}

/**
 * Business Admin: one page of `listBusinessAdminPeerCashFloatRequests`.
 * Never sends businessId. Never uses Owner/SA/Agent peer callables.
 */
export async function listBusinessAdminPeerCashFloatRequestsPage(
  input?: ListBusinessAdminPeerCashFloatRequestsInput
): Promise<ListBusinessAdminPeerCashFloatRequestsResponse> {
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
      'listBusinessAdminPeerCashFloatRequests'
    );
    const result = await callable(payload);
    return parseListBusinessAdminPeerCashFloatRequestsResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminPeerCashFloatError(err);
  }
}

/** Business Admin: `getBusinessAdminPeerCashFloatRequest` by requestId only. */
export async function getBusinessAdminPeerCashFloatRequest(
  requestId: string
): Promise<GetBusinessAdminPeerCashFloatRequestResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const id = requestId.trim();
    if (!BA_PEER_CF_REQ_ID_PATTERN.test(id)) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId format is invalid.',
      } satisfies BusinessAdminPeerCashFloatError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminPeerCashFloatRequest'
    );
    const result = await callable({ requestId: id });
    return parseGetBusinessAdminPeerCashFloatRequestResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminPeerCashFloatError(err);
  }
}
