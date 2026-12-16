import { httpsCallable } from 'firebase/functions';
import {
  assertAdminCashFloatBusinessId,
  mapAdminCashFloatTxnError,
  parseGetAdminCompletedCashFloatTransactionResponse,
  parseListAdminCompletedCashFloatTransactionsResponse,
  resolveAdminCashFloatTxnRequestId,
} from '../auth/adminCashFloatTransactions';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminCashFloatTxnError,
  AdminCashFloatTxnRequestType,
  GetAdminCompletedCashFloatTransactionInput,
  GetAdminCompletedCashFloatTransactionResponse,
  ListAdminCompletedCashFloatTransactionsInput,
  ListAdminCompletedCashFloatTransactionsResponse,
} from '../types/adminCashFloatTransactions';
import {
  DEFAULT_ADMIN_CF_TXN_PAGE_SIZE,
  MAX_ADMIN_CF_TXN_DATE_RANGE_DAYS,
  MAX_ADMIN_CF_TXN_PAGE_SIZE,
} from '../types/adminCashFloatTransactions';
import { OWNER_CF_TXN_REQUEST_TYPES } from '../types/businessOwnerCashFloatTransactions';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

async function assertSignedInAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Completed Owner Cash/Float requires a live Super Admin session.',
    } satisfies AdminCashFloatTxnError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a Super Admin to view completed Owner Cash/Float transactions.',
      code: 'unauthenticated',
    } satisfies AdminCashFloatTxnError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_ADMIN_CF_TXN_PAGE_SIZE, 1),
    MAX_ADMIN_CF_TXN_PAGE_SIZE
  );
}

function normalizeOptionalRequestType(
  type: AdminCashFloatTxnRequestType | null | undefined
): AdminCashFloatTxnRequestType | null {
  if (type === null || type === undefined) return null;
  if (!(OWNER_CF_TXN_REQUEST_TYPES as readonly string[]).includes(type)) {
    throw {
      kind: 'invalid_argument',
      message: 'requestType must be cash or float.',
    } satisfies AdminCashFloatTxnError;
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
    } satisfies AdminCashFloatTxnError;
  }
  return trimmed;
}

function assertDateRange(fromDate: string | null, toDate: string | null): void {
  if (fromDate && toDate && fromDate > toDate) {
    throw {
      kind: 'invalid_argument',
      message: 'fromDate must be on or before toDate.',
    } satisfies AdminCashFloatTxnError;
  }
  if (fromDate && toDate) {
    const start = Date.parse(`${fromDate}T00:00:00Z`);
    const end = Date.parse(`${toDate}T00:00:00Z`);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      const spanDays = Math.floor((end - start) / 86_400_000) + 1;
      if (spanDays > MAX_ADMIN_CF_TXN_DATE_RANGE_DAYS) {
        throw {
          kind: 'invalid_argument',
          message: `Date range cannot exceed ${MAX_ADMIN_CF_TXN_DATE_RANGE_DAYS} days.`,
        } satisfies AdminCashFloatTxnError;
      }
    }
  }
}

/**
 * Super Admin: one page of `listAdminCompletedCashFloatTransactions`.
 * Requires explicit businessId — never Owner-scoped callables.
 */
export async function listAdminCompletedCashFloatTransactionsPage(
  input: ListAdminCompletedCashFloatTransactionsInput
): Promise<ListAdminCompletedCashFloatTransactionsResponse> {
  try {
    await assertSignedInAdminSession();
    const businessId = assertAdminCashFloatBusinessId(input.businessId);
    const requestType = normalizeOptionalRequestType(input.requestType);
    const fromDate = normalizeOptionalCivilDate(input.fromDate, 'fromDate');
    const toDate = normalizeOptionalCivilDate(input.toDate, 'toDate');
    assertDateRange(fromDate, toDate);

    const payload: Record<string, unknown> = {
      businessId,
      pageSize: clampPageSize(input.pageSize),
    };
    if (requestType !== null) payload.requestType = requestType;
    if (fromDate !== null) payload.fromDate = fromDate;
    if (toDate !== null) payload.toDate = toDate;
    if (input.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listAdminCompletedCashFloatTransactions'
    );
    const result = await callable(payload);
    return parseListAdminCompletedCashFloatTransactionsResponse(result.data);
  } catch (err) {
    throw mapAdminCashFloatTxnError(err);
  }
}

/** Super Admin: `getAdminCompletedCashFloatTransaction` by businessId + requestId. */
export async function getAdminCompletedCashFloatTransaction(
  input: GetAdminCompletedCashFloatTransactionInput
): Promise<GetAdminCompletedCashFloatTransactionResponse> {
  try {
    await assertSignedInAdminSession();
    const businessId = assertAdminCashFloatBusinessId(input.businessId);
    const requestId = resolveAdminCashFloatTxnRequestId(input.requestId);
    if (!requestId) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId is required.',
      } satisfies AdminCashFloatTxnError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminCompletedCashFloatTransaction'
    );
    const result = await callable({ businessId, requestId });
    return parseGetAdminCompletedCashFloatTransactionResponse(result.data);
  } catch (err) {
    throw mapAdminCashFloatTxnError(err);
  }
}
