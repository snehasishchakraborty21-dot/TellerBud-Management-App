import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminCashPickupTxnError,
  parseGetBusinessAdminCashPickupTransactionResponse,
  parseListBusinessAdminCashPickupTransactionsResponse,
  resolveBaCashPickupTxnRequestId,
} from '../auth/businessAdminCashPickupTransactions';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminCashPickupTxnError,
  GetBusinessAdminCashPickupTransactionResponse,
  ListBusinessAdminCashPickupTransactionsInput,
  ListBusinessAdminCashPickupTransactionsResponse,
} from '../types/businessAdminCashPickupTransactions';
import {
  DEFAULT_BA_CP_TXN_PAGE_SIZE,
  MAX_BA_CP_TXN_DATE_RANGE_DAYS,
  MAX_BA_CP_TXN_PAGE_SIZE,
} from '../types/businessAdminCashPickupTransactions';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Completed Cash Pickup transactions require a live Business Admin session.',
    } satisfies BusinessAdminCashPickupTxnError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to view completed Cash Pickup transactions.',
      code: 'unauthenticated',
    } satisfies BusinessAdminCashPickupTxnError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_CP_TXN_PAGE_SIZE, 1),
    MAX_BA_CP_TXN_PAGE_SIZE
  );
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
    } satisfies BusinessAdminCashPickupTxnError;
  }
  return trimmed;
}

function assertDateRange(fromDate: string | null, toDate: string | null): void {
  if (fromDate && toDate && fromDate > toDate) {
    throw {
      kind: 'invalid_argument',
      message: 'fromDate must be on or before toDate.',
    } satisfies BusinessAdminCashPickupTxnError;
  }
  if (fromDate && toDate) {
    const start = Date.parse(`${fromDate}T00:00:00Z`);
    const end = Date.parse(`${toDate}T00:00:00Z`);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      const spanDays = Math.floor((end - start) / 86_400_000) + 1;
      if (spanDays > MAX_BA_CP_TXN_DATE_RANGE_DAYS) {
        throw {
          kind: 'invalid_argument',
          message: `Date range cannot exceed ${MAX_BA_CP_TXN_DATE_RANGE_DAYS} days.`,
        } satisfies BusinessAdminCashPickupTxnError;
      }
    }
  }
}

/**
 * Business Admin: one page of `listBusinessAdminCashPickupTransactions`.
 * Never sends businessId — scope is session-owned.
 * Never uses Owner or Super Admin Cash Pickup callables.
 */
export async function listBusinessAdminCashPickupTransactionsPage(
  input?: ListBusinessAdminCashPickupTransactionsInput
): Promise<ListBusinessAdminCashPickupTransactionsResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const fromDate = normalizeOptionalCivilDate(input?.fromDate, 'fromDate');
    const toDate = normalizeOptionalCivilDate(input?.toDate, 'toDate');
    assertDateRange(fromDate, toDate);

    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    if (fromDate !== null) payload.fromDate = fromDate;
    if (toDate !== null) payload.toDate = toDate;
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessAdminCashPickupTransactions'
    );
    const result = await callable(payload);
    return parseListBusinessAdminCashPickupTransactionsResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminCashPickupTxnError(err);
  }
}

/** Business Admin: `getBusinessAdminCashPickupTransaction` by requestId only. */
export async function getBusinessAdminCashPickupTransaction(
  requestIdOrRouteParam: string
): Promise<GetBusinessAdminCashPickupTransactionResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const requestId = resolveBaCashPickupTxnRequestId(requestIdOrRouteParam);
    if (!requestId) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId is required.',
      } satisfies BusinessAdminCashPickupTxnError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminCashPickupTransaction'
    );
    const result = await callable({ requestId });
    return parseGetBusinessAdminCashPickupTransactionResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminCashPickupTxnError(err);
  }
}