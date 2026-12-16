import { httpsCallable } from 'firebase/functions';
import {
  assertAdminCashPickupBusinessId,
  mapAdminCashPickupTxnError,
  parseGetAdminCompletedCashPickupTransactionResponse,
  parseListAdminCompletedCashPickupTransactionsResponse,
  resolveAdminCashPickupTxnRequestId,
} from '../auth/adminCashPickupTransactions';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminCashPickupTxnError,
  GetAdminCompletedCashPickupTransactionInput,
  GetAdminCompletedCashPickupTransactionResponse,
  ListAdminCompletedCashPickupTransactionsInput,
  ListAdminCompletedCashPickupTransactionsResponse,
} from '../types/adminCashPickupTransactions';
import {
  DEFAULT_ADMIN_CP_TXN_PAGE_SIZE,
  MAX_ADMIN_CP_TXN_DATE_RANGE_DAYS,
  MAX_ADMIN_CP_TXN_PAGE_SIZE,
} from '../types/adminCashPickupTransactions';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

async function assertSignedInAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Completed Cash Pickup requires a live Super Admin session.',
    } satisfies AdminCashPickupTxnError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a Super Admin to view completed Cash Pickup transactions.',
      code: 'unauthenticated',
    } satisfies AdminCashPickupTxnError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_ADMIN_CP_TXN_PAGE_SIZE, 1),
    MAX_ADMIN_CP_TXN_PAGE_SIZE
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
    } satisfies AdminCashPickupTxnError;
  }
  return trimmed;
}

function assertDateRange(fromDate: string | null, toDate: string | null): void {
  if (fromDate && toDate && fromDate > toDate) {
    throw {
      kind: 'invalid_argument',
      message: 'fromDate must be on or before toDate.',
    } satisfies AdminCashPickupTxnError;
  }
  if (fromDate && toDate) {
    const start = Date.parse(`${fromDate}T00:00:00Z`);
    const end = Date.parse(`${toDate}T00:00:00Z`);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      const spanDays = Math.floor((end - start) / 86_400_000) + 1;
      if (spanDays > MAX_ADMIN_CP_TXN_DATE_RANGE_DAYS) {
        throw {
          kind: 'invalid_argument',
          message: `Date range cannot exceed ${MAX_ADMIN_CP_TXN_DATE_RANGE_DAYS} days.`,
        } satisfies AdminCashPickupTxnError;
      }
    }
  }
}

/**
 * Super Admin: one page of `listAdminCompletedCashPickupTransactions`.
 * Requires explicit businessId — never Owner-scoped callables.
 */
export async function listAdminCompletedCashPickupTransactionsPage(
  input: ListAdminCompletedCashPickupTransactionsInput
): Promise<ListAdminCompletedCashPickupTransactionsResponse> {
  try {
    await assertSignedInAdminSession();
    const businessId = assertAdminCashPickupBusinessId(input.businessId);
    const fromDate = normalizeOptionalCivilDate(input.fromDate, 'fromDate');
    const toDate = normalizeOptionalCivilDate(input.toDate, 'toDate');
    assertDateRange(fromDate, toDate);

    const payload: Record<string, unknown> = {
      businessId,
      pageSize: clampPageSize(input.pageSize),
    };
    if (fromDate !== null) payload.fromDate = fromDate;
    if (toDate !== null) payload.toDate = toDate;
    if (input.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listAdminCompletedCashPickupTransactions'
    );
    const result = await callable(payload);
    return parseListAdminCompletedCashPickupTransactionsResponse(result.data);
  } catch (err) {
    throw mapAdminCashPickupTxnError(err);
  }
}

/** Super Admin: `getAdminCompletedCashPickupTransaction` by businessId + requestId. */
export async function getAdminCompletedCashPickupTransaction(
  input: GetAdminCompletedCashPickupTransactionInput
): Promise<GetAdminCompletedCashPickupTransactionResponse> {
  try {
    await assertSignedInAdminSession();
    const businessId = assertAdminCashPickupBusinessId(input.businessId);
    const requestId = resolveAdminCashPickupTxnRequestId(input.requestId);
    if (!requestId) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId is required.',
      } satisfies AdminCashPickupTxnError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminCompletedCashPickupTransaction'
    );
    const result = await callable({ businessId, requestId });
    return parseGetAdminCompletedCashPickupTransactionResponse(result.data);
  } catch (err) {
    throw mapAdminCashPickupTxnError(err);
  }
}
