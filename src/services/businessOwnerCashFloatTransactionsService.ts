import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOwnerCashFloatTxnError,
  parseGetBusinessOwnerCompletedCashFloatTransactionResponse,
  parseListBusinessOwnerCompletedCashFloatTransactionsResponse,
  resolveOwnerCashFloatTxnRequestId,
} from '../auth/businessOwnerCashFloatTransactions';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOwnerCashFloatTxnError,
  GetBusinessOwnerCompletedCashFloatTransactionResponse,
  ListBusinessOwnerCompletedCashFloatTransactionsInput,
  ListBusinessOwnerCompletedCashFloatTransactionsResponse,
  OwnerCashFloatTxnRequestType,
} from '../types/businessOwnerCashFloatTransactions';
import {
  DEFAULT_OWNER_CF_TXN_PAGE_SIZE,
  MAX_OWNER_CF_TXN_DATE_RANGE_DAYS,
  MAX_OWNER_CF_TXN_PAGE_SIZE,
  OWNER_CF_TXN_REQUEST_TYPES,
} from '../types/businessOwnerCashFloatTransactions';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Completed Owner Cash/Float requires a live Business Owner session.',
    } satisfies BusinessOwnerCashFloatTxnError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Owner to view completed Owner Cash/Float transactions.',
      code: 'unauthenticated',
    } satisfies BusinessOwnerCashFloatTxnError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_OWNER_CF_TXN_PAGE_SIZE, 1),
    MAX_OWNER_CF_TXN_PAGE_SIZE
  );
}

function normalizeOptionalRequestType(
  type: OwnerCashFloatTxnRequestType | null | undefined
): OwnerCashFloatTxnRequestType | null {
  if (type === null || type === undefined) return null;
  if (!(OWNER_CF_TXN_REQUEST_TYPES as readonly string[]).includes(type)) {
    throw {
      kind: 'invalid_argument',
      message: 'requestType must be cash or float.',
    } satisfies BusinessOwnerCashFloatTxnError;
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
    } satisfies BusinessOwnerCashFloatTxnError;
  }
  return trimmed;
}

function assertDateRange(fromDate: string | null, toDate: string | null): void {
  if (fromDate && toDate && fromDate > toDate) {
    throw {
      kind: 'invalid_argument',
      message: 'fromDate must be on or before toDate.',
    } satisfies BusinessOwnerCashFloatTxnError;
  }
  if (fromDate && toDate) {
    const start = Date.parse(`${fromDate}T00:00:00Z`);
    const end = Date.parse(`${toDate}T00:00:00Z`);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      const spanDays = Math.floor((end - start) / 86_400_000) + 1;
      if (spanDays > MAX_OWNER_CF_TXN_DATE_RANGE_DAYS) {
        throw {
          kind: 'invalid_argument',
          message: `Date range cannot exceed ${MAX_OWNER_CF_TXN_DATE_RANGE_DAYS} days.`,
        } satisfies BusinessOwnerCashFloatTxnError;
      }
    }
  }
}

/**
 * Business Owner: one page of `listBusinessOwnerCompletedCashFloatTransactions`.
 * Never sends businessId — scope is server session only.
 */
export async function listBusinessOwnerCompletedCashFloatTransactionsPage(
  input?: ListBusinessOwnerCompletedCashFloatTransactionsInput
): Promise<ListBusinessOwnerCompletedCashFloatTransactionsResponse> {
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
      'listBusinessOwnerCompletedCashFloatTransactions'
    );
    const result = await callable(payload);
    return parseListBusinessOwnerCompletedCashFloatTransactionsResponse(
      result.data
    );
  } catch (err) {
    throw mapBusinessOwnerCashFloatTxnError(err);
  }
}

/** Business Owner: `getBusinessOwnerCompletedCashFloatTransaction` by requestId. */
export async function getBusinessOwnerCompletedCashFloatTransaction(
  requestIdOrRouteParam: string
): Promise<GetBusinessOwnerCompletedCashFloatTransactionResponse> {
  try {
    await assertSignedInOwnerSession();
    const requestId = resolveOwnerCashFloatTxnRequestId(requestIdOrRouteParam);
    if (!requestId) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId format is invalid.',
      } satisfies BusinessOwnerCashFloatTxnError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOwnerCompletedCashFloatTransaction'
    );
    const result = await callable({ requestId });
    return parseGetBusinessOwnerCompletedCashFloatTransactionResponse(
      result.data
    );
  } catch (err) {
    throw mapBusinessOwnerCashFloatTxnError(err);
  }
}
