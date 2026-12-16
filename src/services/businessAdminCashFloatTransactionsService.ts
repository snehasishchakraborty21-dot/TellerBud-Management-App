import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminCashFloatTxnError,
  parseGetBusinessAdminCompletedCashFloatTransactionResponse,
  parseListBusinessAdminCompletedCashFloatTransactionsResponse,
  resolveBaCashFloatTxnRequestId,
} from '../auth/businessAdminCashFloatTransactions';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminCashFloatTxnError,
  GetBusinessAdminCompletedCashFloatTransactionResponse,
  ListBusinessAdminCompletedCashFloatTransactionsInput,
  ListBusinessAdminCompletedCashFloatTransactionsResponse,
  OwnerCashFloatTxnRequestType,
} from '../types/businessAdminCashFloatTransactions';
import {
  BA_CF_TXN_REQUEST_TYPES,
  DEFAULT_BA_CF_TXN_PAGE_SIZE,
  MAX_BA_CF_TXN_DATE_RANGE_DAYS,
  MAX_BA_CF_TXN_PAGE_SIZE,
} from '../types/businessAdminCashFloatTransactions';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Completed Owner Cash/Float requires a live Business Admin session.',
    } satisfies BusinessAdminCashFloatTxnError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to view completed Owner Cash/Float transactions.',
      code: 'unauthenticated',
    } satisfies BusinessAdminCashFloatTxnError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_CF_TXN_PAGE_SIZE, 1),
    MAX_BA_CF_TXN_PAGE_SIZE
  );
}

function normalizeOptionalRequestType(
  type: OwnerCashFloatTxnRequestType | null | undefined
): OwnerCashFloatTxnRequestType | null {
  if (type === null || type === undefined) return null;
  if (!(BA_CF_TXN_REQUEST_TYPES as readonly string[]).includes(type)) {
    throw {
      kind: 'invalid_argument',
      message: 'requestType must be cash or float.',
    } satisfies BusinessAdminCashFloatTxnError;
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
    } satisfies BusinessAdminCashFloatTxnError;
  }
  return trimmed;
}

function assertDateRange(fromDate: string | null, toDate: string | null): void {
  if (fromDate && toDate && fromDate > toDate) {
    throw {
      kind: 'invalid_argument',
      message: 'fromDate must be on or before toDate.',
    } satisfies BusinessAdminCashFloatTxnError;
  }
  if (fromDate && toDate) {
    const start = Date.parse(`${fromDate}T00:00:00Z`);
    const end = Date.parse(`${toDate}T00:00:00Z`);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      const spanDays = Math.floor((end - start) / 86_400_000) + 1;
      if (spanDays > MAX_BA_CF_TXN_DATE_RANGE_DAYS) {
        throw {
          kind: 'invalid_argument',
          message: `Date range cannot exceed ${MAX_BA_CF_TXN_DATE_RANGE_DAYS} days.`,
        } satisfies BusinessAdminCashFloatTxnError;
      }
    }
  }
}

/**
 * Business Admin: one page of `listBusinessAdminCompletedCashFloatTransactions`.
 * Never sends businessId — scope is session-owned.
 * Never uses Owner or Super Admin Cash/Float callables.
 */
export async function listBusinessAdminCompletedCashFloatTransactionsPage(
  input?: ListBusinessAdminCompletedCashFloatTransactionsInput
): Promise<ListBusinessAdminCompletedCashFloatTransactionsResponse> {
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
      'listBusinessAdminCompletedCashFloatTransactions'
    );
    const result = await callable(payload);
    return parseListBusinessAdminCompletedCashFloatTransactionsResponse(
      result.data
    );
  } catch (err) {
    throw mapBusinessAdminCashFloatTxnError(err);
  }
}

/** Business Admin: `getBusinessAdminCompletedCashFloatTransaction` by requestId. */
export async function getBusinessAdminCompletedCashFloatTransaction(
  requestIdOrRouteParam: string
): Promise<GetBusinessAdminCompletedCashFloatTransactionResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const requestId = resolveBaCashFloatTxnRequestId(requestIdOrRouteParam);
    if (!requestId) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId format is invalid.',
      } satisfies BusinessAdminCashFloatTxnError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminCompletedCashFloatTransaction'
    );
    const result = await callable({ requestId });
    return parseGetBusinessAdminCompletedCashFloatTransactionResponse(
      result.data
    );
  } catch (err) {
    throw mapBusinessAdminCashFloatTxnError(err);
  }
}