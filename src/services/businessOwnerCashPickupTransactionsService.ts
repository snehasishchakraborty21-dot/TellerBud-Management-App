import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOwnerCashPickupTxnError,
  parseGetBusinessOwnerCashPickupTransactionResponse,
  parseListBusinessOwnerCashPickupTransactionsResponse,
  resolveOwnerCashPickupTxnRequestId,
} from '../auth/businessOwnerCashPickupTransactions';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOwnerCashPickupTxnError,
  GetBusinessOwnerCashPickupTransactionResponse,
  ListBusinessOwnerCashPickupTransactionsInput,
  ListBusinessOwnerCashPickupTransactionsResponse,
} from '../types/businessOwnerCashPickupTransactions';
import {
  DEFAULT_OWNER_CP_TXN_PAGE_SIZE,
  MAX_OWNER_CP_TXN_DATE_RANGE_DAYS,
  MAX_OWNER_CP_TXN_PAGE_SIZE,
} from '../types/businessOwnerCashPickupTransactions';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Completed Cash Pickup transactions require a live Business Owner session.',
    } satisfies BusinessOwnerCashPickupTxnError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Owner to view completed Cash Pickup transactions.',
      code: 'unauthenticated',
    } satisfies BusinessOwnerCashPickupTxnError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_OWNER_CP_TXN_PAGE_SIZE, 1),
    MAX_OWNER_CP_TXN_PAGE_SIZE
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
    } satisfies BusinessOwnerCashPickupTxnError;
  }
  return trimmed;
}

function assertDateRange(fromDate: string | null, toDate: string | null): void {
  if (fromDate && toDate && fromDate > toDate) {
    throw {
      kind: 'invalid_argument',
      message: 'fromDate must be on or before toDate.',
    } satisfies BusinessOwnerCashPickupTxnError;
  }
  if (fromDate && toDate) {
    const start = Date.parse(`${fromDate}T00:00:00Z`);
    const end = Date.parse(`${toDate}T00:00:00Z`);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      const spanDays = Math.floor((end - start) / 86_400_000) + 1;
      if (spanDays > MAX_OWNER_CP_TXN_DATE_RANGE_DAYS) {
        throw {
          kind: 'invalid_argument',
          message: `Date range cannot exceed ${MAX_OWNER_CP_TXN_DATE_RANGE_DAYS} days.`,
        } satisfies BusinessOwnerCashPickupTxnError;
      }
    }
  }
}

/**
 * Business Owner: one page of `listBusinessOwnerCashPickupTransactions`.
 * Never sends businessId — scope is server-owned session.businessId.
 * Response has no totals; never invent page-sum KPIs client-side.
 */
export async function listBusinessOwnerCashPickupTransactionsPage(
  input?: ListBusinessOwnerCashPickupTransactionsInput
): Promise<ListBusinessOwnerCashPickupTransactionsResponse> {
  try {
    await assertSignedInOwnerSession();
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
      'listBusinessOwnerCashPickupTransactions'
    );
    const result = await callable(payload);
    return parseListBusinessOwnerCashPickupTransactionsResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerCashPickupTxnError(err);
  }
}

/** Business Owner: `getBusinessOwnerCashPickupTransaction` by requestId only. */
export async function getBusinessOwnerCashPickupTransaction(
  requestIdOrRouteParam: string
): Promise<GetBusinessOwnerCashPickupTransactionResponse> {
  try {
    await assertSignedInOwnerSession();
    const requestId = resolveOwnerCashPickupTxnRequestId(requestIdOrRouteParam);
    if (!requestId) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId is required.',
      } satisfies BusinessOwnerCashPickupTxnError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOwnerCashPickupTransaction'
    );
    const result = await callable({ requestId });
    return parseGetBusinessOwnerCashPickupTransactionResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerCashPickupTxnError(err);
  }
}
