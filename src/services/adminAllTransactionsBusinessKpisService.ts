import { httpsCallable } from 'firebase/functions';
import {
  buildAdminAllTransactionsBusinessKpisPayload,
  canGetAdminAllTransactionsBusinessKpis,
  mapAdminAllTxnKpisError,
  parseGetAdminAllTransactionsBusinessKpisResponse,
} from '../auth/adminAllTransactionsBusinessKpis';
import { areLiveAdminAllTransactionsBusinessKpisEnabled } from '../config/liveAdminAllTransactionsBusinessKpis';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminAllTxnKpisError,
  GetAdminAllTransactionsBusinessKpisInput,
  GetAdminAllTransactionsBusinessKpisResponse,
} from '../types/adminAllTransactionsBusinessKpis';

const CALLABLE_TIMEOUT_MS = 60_000;

async function assertSignedInAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. All Transactions KPIs require a live Super Admin session.',
    } satisfies AdminAllTxnKpisError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as a Super Admin to view All Transactions.',
      code: 'unauthenticated',
    } satisfies AdminAllTxnKpisError;
  }
}

export async function getAdminAllTransactionsBusinessKpis(
  input: GetAdminAllTransactionsBusinessKpisInput
): Promise<GetAdminAllTransactionsBusinessKpisResponse> {
  try {
    if (!areLiveAdminAllTransactionsBusinessKpisEnabled()) {
      throw {
        kind: 'service_unavailable',
        message: 'All Transactions KPIs are switched off.',
      } satisfies AdminAllTxnKpisError;
    }
    await assertSignedInAdminSession();
    const fromDate = input.fromDate.trim();
    const toDate = input.toDate.trim();
    if (!canGetAdminAllTransactionsBusinessKpis({ fromDate, toDate })) {
      throw {
        kind: 'invalid_argument',
        message:
          'All Transactions KPIs require both Lusaka dates and a span of at most 93 days.',
      } satisfies AdminAllTxnKpisError;
    }

    const payload = buildAdminAllTransactionsBusinessKpisPayload({
      ...input,
      fromDate,
      toDate,
    });
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminAllTransactionsBusinessKpis',
      { timeout: CALLABLE_TIMEOUT_MS }
    );
    const result = await callable(payload);
    return parseGetAdminAllTransactionsBusinessKpisResponse(result.data, {
      source: input.source,
      fromDate,
      toDate,
      transactionType: input.transactionType ?? null,
      requestType: input.requestType ?? null,
      status: input.status ?? null,
    });
  } catch (err) {
    throw mapAdminAllTxnKpisError(err);
  }
}
