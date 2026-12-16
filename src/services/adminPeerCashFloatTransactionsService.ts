import { httpsCallable } from 'firebase/functions';
import {
  assertAdminPeerCashFloatBusinessId,
  mapAdminPeerCashFloatTxnError,
  parseGetAdminCompletedPeerCashFloatTransactionResponse,
  parseListAdminCompletedPeerCashFloatTransactionsResponse,
  resolveAdminPeerCashFloatTxnRequestId,
} from '../auth/adminPeerCashFloatTransactions';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminPeerCashFloatRequestType,
  AdminPeerCashFloatTxnError,
  GetAdminCompletedPeerCashFloatTransactionInput,
  GetAdminCompletedPeerCashFloatTransactionResponse,
  ListAdminCompletedPeerCashFloatTransactionsInput,
  ListAdminCompletedPeerCashFloatTransactionsResponse,
} from '../types/adminPeerCashFloatTransactions';
import {
  DEFAULT_ADMIN_PEER_CF_PAGE_SIZE,
  MAX_ADMIN_PEER_CF_DATE_RANGE_DAYS,
  MAX_ADMIN_PEER_CF_PAGE_SIZE,
} from '../types/adminPeerCashFloatTransactions';
import { OWNER_PEER_CF_REQUEST_TYPES } from '../types/businessOwnerPeerCashFloatTransactions';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

async function assertSignedInAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Completed Agent Liquidity requires a live Super Admin session.',
    } satisfies AdminPeerCashFloatTxnError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a Super Admin to view completed Agent Liquidity transactions.',
      code: 'unauthenticated',
    } satisfies AdminPeerCashFloatTxnError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_ADMIN_PEER_CF_PAGE_SIZE, 1),
    MAX_ADMIN_PEER_CF_PAGE_SIZE
  );
}

function normalizeOptionalRequestType(
  type: AdminPeerCashFloatRequestType | null | undefined
): AdminPeerCashFloatRequestType | null {
  if (type === null || type === undefined) return null;
  if (!(OWNER_PEER_CF_REQUEST_TYPES as readonly string[]).includes(type)) {
    throw {
      kind: 'invalid_argument',
      message: 'requestType must be cash or float.',
    } satisfies AdminPeerCashFloatTxnError;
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
    } satisfies AdminPeerCashFloatTxnError;
  }
  return trimmed;
}

function assertDateRange(fromDate: string | null, toDate: string | null): void {
  if (fromDate && toDate && fromDate > toDate) {
    throw {
      kind: 'invalid_argument',
      message: 'fromDate must be on or before toDate.',
    } satisfies AdminPeerCashFloatTxnError;
  }
  if (fromDate && toDate) {
    const start = Date.parse(`${fromDate}T00:00:00Z`);
    const end = Date.parse(`${toDate}T00:00:00Z`);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      const spanDays = Math.floor((end - start) / 86_400_000) + 1;
      if (spanDays > MAX_ADMIN_PEER_CF_DATE_RANGE_DAYS) {
        throw {
          kind: 'invalid_argument',
          message: `Date range cannot exceed ${MAX_ADMIN_PEER_CF_DATE_RANGE_DAYS} days.`,
        } satisfies AdminPeerCashFloatTxnError;
      }
    }
  }
}

/**
 * Super Admin: one page of `listAdminCompletedPeerCashFloatTransactions`.
 * Requires explicit businessId — never Owner-scoped callables.
 */
export async function listAdminCompletedPeerCashFloatTransactionsPage(
  input: ListAdminCompletedPeerCashFloatTransactionsInput
): Promise<ListAdminCompletedPeerCashFloatTransactionsResponse> {
  try {
    await assertSignedInAdminSession();
    const businessId = assertAdminPeerCashFloatBusinessId(input.businessId);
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
      'listAdminCompletedPeerCashFloatTransactions'
    );
    const result = await callable(payload);
    return parseListAdminCompletedPeerCashFloatTransactionsResponse(result.data);
  } catch (err) {
    throw mapAdminPeerCashFloatTxnError(err);
  }
}

/** Super Admin: `getAdminCompletedPeerCashFloatTransaction` by businessId + requestId. */
export async function getAdminCompletedPeerCashFloatTransaction(
  input: GetAdminCompletedPeerCashFloatTransactionInput
): Promise<GetAdminCompletedPeerCashFloatTransactionResponse> {
  try {
    await assertSignedInAdminSession();
    const businessId = assertAdminPeerCashFloatBusinessId(input.businessId);
    const requestId = resolveAdminPeerCashFloatTxnRequestId(input.requestId);
    if (!requestId) {
      throw {
        kind: 'invalid_argument',
        message: 'requestId is required.',
      } satisfies AdminPeerCashFloatTxnError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminCompletedPeerCashFloatTransaction'
    );
    const result = await callable({ businessId, requestId });
    return parseGetAdminCompletedPeerCashFloatTransactionResponse(result.data);
  } catch (err) {
    throw mapAdminPeerCashFloatTxnError(err);
  }
}
