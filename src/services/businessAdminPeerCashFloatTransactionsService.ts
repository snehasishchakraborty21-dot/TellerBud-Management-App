import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminPeerCashFloatTxnError,
  parseGetBusinessAdminCompletedPeerCashFloatResponse,
  parseListBusinessAdminCompletedPeerCashFloatResponse,
  resolveBaPeerCashFloatRequestId,
} from '../auth/businessAdminPeerCashFloatTransactions';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminPeerCashFloatTxnError,
  GetBusinessAdminCompletedPeerCashFloatResponse,
  ListBusinessAdminCompletedPeerCashFloatInput,
  ListBusinessAdminCompletedPeerCashFloatResponse,
  OwnerPeerCashFloatRequestType,
} from '../types/businessAdminPeerCashFloatTransactions';
import {
  BA_PEER_CF_REQUEST_TYPES,
  DEFAULT_BA_PEER_CF_PAGE_SIZE,
  MAX_BA_PEER_CF_DATE_RANGE_DAYS,
  MAX_BA_PEER_CF_PAGE_SIZE,
} from '../types/businessAdminPeerCashFloatTransactions';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Completed Agent Liquidity requires a live Business Admin session.',
    } satisfies BusinessAdminPeerCashFloatTxnError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to view completed Agent Liquidity transactions.',
      code: 'unauthenticated',
    } satisfies BusinessAdminPeerCashFloatTxnError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_PEER_CF_PAGE_SIZE, 1),
    MAX_BA_PEER_CF_PAGE_SIZE
  );
}

function normalizeOptionalRequestType(
  type: OwnerPeerCashFloatRequestType | null | undefined
): OwnerPeerCashFloatRequestType | null {
  if (type === null || type === undefined) return null;
  if (!(BA_PEER_CF_REQUEST_TYPES as readonly string[]).includes(type)) {
    throw {
      kind: 'invalid_argument',
      message: 'requestType must be cash or float.',
    } satisfies BusinessAdminPeerCashFloatTxnError;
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
    } satisfies BusinessAdminPeerCashFloatTxnError;
  }
  return trimmed;
}

function assertDateRange(fromDate: string | null, toDate: string | null): void {
  if (fromDate && toDate && fromDate > toDate) {
    throw {
      kind: 'invalid_argument',
      message: 'fromDate must be on or before toDate.',
    } satisfies BusinessAdminPeerCashFloatTxnError;
  }
  if (fromDate && toDate) {
    const start = Date.parse(`${fromDate}T00:00:00Z`);
    const end = Date.parse(`${toDate}T00:00:00Z`);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      const spanDays = Math.floor((end - start) / 86_400_000) + 1;
      if (spanDays > MAX_BA_PEER_CF_DATE_RANGE_DAYS) {
        throw {
          kind: 'invalid_argument',
          message: `Date range cannot exceed ${MAX_BA_PEER_CF_DATE_RANGE_DAYS} days.`,
        } satisfies BusinessAdminPeerCashFloatTxnError;
      }
    }
  }
}

/**
 * Business Admin: one page of `listBusinessAdminCompletedPeerCashFloat`.
 * Never sends businessId — scope is session-owned.
 * Never uses Owner or Super Admin peer Cash/Float callables.
 */
export async function listBusinessAdminCompletedPeerCashFloatPage(
  input?: ListBusinessAdminCompletedPeerCashFloatInput
): Promise<ListBusinessAdminCompletedPeerCashFloatResponse> {
  try {
    await assertSignedInBusinessAdminSession();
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
      'listBusinessAdminCompletedPeerCashFloat'
    );
    const result = await callable(payload);
    return parseListBusinessAdminCompletedPeerCashFloatResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminPeerCashFloatTxnError(err);
  }
}

/** Business Admin: `getBusinessAdminCompletedPeerCashFloat` by requestId. */
export async function getBusinessAdminCompletedPeerCashFloat(
  requestIdOrRouteParam: string
): Promise<GetBusinessAdminCompletedPeerCashFloatResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const requestId = resolveBaPeerCashFloatRequestId(requestIdOrRouteParam);
    if (!requestId) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId format is invalid.',
      } satisfies BusinessAdminPeerCashFloatTxnError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminCompletedPeerCashFloat'
    );
    const result = await callable({ requestId });
    return parseGetBusinessAdminCompletedPeerCashFloatResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminPeerCashFloatTxnError(err);
  }
}