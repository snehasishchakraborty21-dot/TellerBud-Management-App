import { httpsCallable } from 'firebase/functions';
import {
  canListAdminAllTransactionsBusinessRows,
  clampAdminAllTxnPageSize,
  mapAdminAllTxnRowsError,
  parseListAdminAllTransactionsBusinessRowsResponse,
} from '../auth/adminAllTransactionsBusinessRows';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminAllTxnRowsError,
  ListAdminAllTransactionsBusinessRowsInput,
  ListAdminAllTransactionsBusinessRowsResponse,
} from '../types/adminAllTransactionsBusinessRows';
import {
  ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_WALK_IN,
} from '../types/adminAllTransactionsBusinessRows';

const CALLABLE_TIMEOUT_MS = 60_000;

async function assertSignedInAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. All Transactions requires a live Super Admin session.',
    } satisfies AdminAllTxnRowsError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as a Super Admin to view All Transactions.',
      code: 'unauthenticated',
    } satisfies AdminAllTxnRowsError;
  }
}

export async function listAdminAllTransactionsBusinessRowsPage(
  input: ListAdminAllTransactionsBusinessRowsInput
): Promise<ListAdminAllTransactionsBusinessRowsResponse> {
  try {
    await assertSignedInAdminSession();
    const fromDate = input.fromDate.trim();
    const toDate = input.toDate.trim();
    if (!canListAdminAllTransactionsBusinessRows({ fromDate, toDate })) {
      throw {
        kind: 'invalid_argument',
        message:
          'All Transactions requires both Lusaka dates and a span of at most 93 days.',
      } satisfies AdminAllTxnRowsError;
    }

    const pageSize = clampAdminAllTxnPageSize(input.pageSize);
    const payload: Record<string, unknown> = {
      source: input.source,
      fromDate,
      toDate,
      pageSize,
    };
    if (
      input.source === ADMIN_ALL_TXN_SOURCE_WALK_IN &&
      input.transactionType
    ) {
      payload.transactionType = input.transactionType;
    }
    if (
      (input.source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
        input.source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT) &&
      input.requestType
    ) {
      payload.requestType = input.requestType;
    }
    if (input.status) payload.status = input.status;
    if (input.pageToken) payload.pageToken = input.pageToken;

    if (
      input.source === ADMIN_ALL_TXN_SOURCE_CASH_PICKUP &&
      (input.transactionType || input.requestType)
    ) {
      throw {
        kind: 'invalid_argument',
        message: 'Completed Cash Pickup does not accept a type filter.',
      } satisfies AdminAllTxnRowsError;
    }

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listAdminAllTransactionsBusinessRows',
      { timeout: CALLABLE_TIMEOUT_MS }
    );
    const result = await callable(payload);
    return parseListAdminAllTransactionsBusinessRowsResponse(result.data, {
      source: input.source,
      fromDate,
      toDate,
      transactionType:
        input.source === ADMIN_ALL_TXN_SOURCE_WALK_IN
          ? input.transactionType ?? null
          : null,
      requestType:
        input.source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
        input.source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT
          ? input.requestType ?? null
          : null,
      status: input.status ?? null,
      pageSize,
      pageToken: input.pageToken ?? null,
    });
  } catch (err) {
    throw mapAdminAllTxnRowsError(err);
  }
}
