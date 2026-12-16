import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOwnerPeerCashFloatTxnError,
  parseGetBusinessOwnerCompletedPeerCashFloatResponse,
  parseListBusinessOwnerCompletedPeerCashFloatResponse,
  resolveOwnerPeerCashFloatRequestId,
} from '../auth/businessOwnerPeerCashFloatTransactions';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOwnerPeerCashFloatTxnError,
  GetBusinessOwnerCompletedPeerCashFloatResponse,
  ListBusinessOwnerCompletedPeerCashFloatInput,
  ListBusinessOwnerCompletedPeerCashFloatResponse,
  OwnerPeerCashFloatRequestType,
} from '../types/businessOwnerPeerCashFloatTransactions';
import {
  DEFAULT_OWNER_PEER_CF_PAGE_SIZE,
  MAX_OWNER_PEER_CF_DATE_RANGE_DAYS,
  MAX_OWNER_PEER_CF_PAGE_SIZE,
  OWNER_PEER_CF_REQUEST_TYPES,
} from '../types/businessOwnerPeerCashFloatTransactions';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Completed Agent Liquidity requires a live Business Owner session.',
    } satisfies BusinessOwnerPeerCashFloatTxnError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Owner to view completed Agent Liquidity transactions.',
      code: 'unauthenticated',
    } satisfies BusinessOwnerPeerCashFloatTxnError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_OWNER_PEER_CF_PAGE_SIZE, 1),
    MAX_OWNER_PEER_CF_PAGE_SIZE
  );
}

function normalizeOptionalRequestType(
  type: OwnerPeerCashFloatRequestType | null | undefined
): OwnerPeerCashFloatRequestType | null {
  if (type === null || type === undefined) return null;
  if (!(OWNER_PEER_CF_REQUEST_TYPES as readonly string[]).includes(type)) {
    throw {
      kind: 'invalid_argument',
      message: 'requestType must be cash or float.',
    } satisfies BusinessOwnerPeerCashFloatTxnError;
  }
  return type;
}

function normalizeOptionalCivilDate(
  value: string | null | undefined,
  field: 'fromDate' | 'toDate'
): string | null {
  if (value === null || value === undefined || value.trim() === '') {
    return null;
  }
  const trimmed = value.trim();
  if (!CIVIL_DATE_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: `${field} must be a Lusaka civil date (YYYY-MM-DD).`,
    } satisfies BusinessOwnerPeerCashFloatTxnError;
  }
  return trimmed;
}

function assertDateRange(fromDate: string | null, toDate: string | null): void {
  if (fromDate && toDate && fromDate > toDate) {
    throw {
      kind: 'invalid_argument',
      message: 'fromDate must be on or before toDate.',
    } satisfies BusinessOwnerPeerCashFloatTxnError;
  }
  if (fromDate && toDate) {
    const start = Date.parse(`${fromDate}T00:00:00Z`);
    const end = Date.parse(`${toDate}T00:00:00Z`);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      const spanDays = Math.floor((end - start) / 86_400_000) + 1;
      if (spanDays > MAX_OWNER_PEER_CF_DATE_RANGE_DAYS) {
        throw {
          kind: 'invalid_argument',
          message: `Date range cannot exceed ${MAX_OWNER_PEER_CF_DATE_RANGE_DAYS} days.`,
        } satisfies BusinessOwnerPeerCashFloatTxnError;
      }
    }
  }
}

/**
 * Business Owner: one page of `listBusinessOwnerCompletedPeerCashFloat`.
 * Never sends businessId — requester-business scope is server session only.
 */
export async function listBusinessOwnerCompletedPeerCashFloatPage(
  input?: ListBusinessOwnerCompletedPeerCashFloatInput
): Promise<ListBusinessOwnerCompletedPeerCashFloatResponse> {
  try {
    await assertSignedInOwnerSession();
    const requestType = normalizeOptionalRequestType(input?.requestType);
    const fromDate = normalizeOptionalCivilDate(input?.fromDate, 'fromDate');
    const toDate = normalizeOptionalCivilDate(input?.toDate, 'toDate');
    assertDateRange(fromDate, toDate);

    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    if (requestType !== null) payload.requestType = requestType;
    if (fromDate !== null) payload.fromDate = fromDate;
    if (toDate !== null) payload.toDate = toDate;
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessOwnerCompletedPeerCashFloat'
    );
    const result = await callable(payload);
    return parseListBusinessOwnerCompletedPeerCashFloatResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerPeerCashFloatTxnError(err);
  }
}

/** Business Owner: `getBusinessOwnerCompletedPeerCashFloat` by requestId. */
export async function getBusinessOwnerCompletedPeerCashFloat(
  requestIdOrRouteParam: string
): Promise<GetBusinessOwnerCompletedPeerCashFloatResponse> {
  try {
    await assertSignedInOwnerSession();
    const requestId = resolveOwnerPeerCashFloatRequestId(requestIdOrRouteParam);
    if (!requestId) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId format is invalid.',
      } satisfies BusinessOwnerPeerCashFloatTxnError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOwnerCompletedPeerCashFloat'
    );
    const result = await callable({ requestId });
    return parseGetBusinessOwnerCompletedPeerCashFloatResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerPeerCashFloatTxnError(err);
  }
}
