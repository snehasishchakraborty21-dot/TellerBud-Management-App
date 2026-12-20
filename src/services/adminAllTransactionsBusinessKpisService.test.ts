import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockCallable,
  mockHttpsCallable,
  mockGetFirebaseAuth,
  mockGetFirebaseFunctions,
  mockIsFirebaseClientConfigured,
  mockAreKpisEnabled,
} = vi.hoisted(() => {
  const mockCallable = vi.fn();
  const mockHttpsCallable = vi.fn(
    (_functions: unknown, _name: string) => mockCallable
  );
  const mockGetFirebaseAuth = vi.fn(() => ({
    currentUser: { uid: 'sa-uid' },
  }));
  const mockGetFirebaseFunctions = vi.fn(() => ({ region: 'us-central1' }));
  const mockIsFirebaseClientConfigured = vi.fn(() => true);
  const mockAreKpisEnabled = vi.fn(() => true);
  return {
    mockCallable,
    mockHttpsCallable,
    mockGetFirebaseAuth,
    mockGetFirebaseFunctions,
    mockIsFirebaseClientConfigured,
    mockAreKpisEnabled,
  };
});

vi.mock('firebase/functions', () => ({
  httpsCallable: mockHttpsCallable,
}));

vi.mock('../lib/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
  getFirebaseFunctions: () => mockGetFirebaseFunctions(),
  isFirebaseClientConfigured: () => mockIsFirebaseClientConfigured(),
}));

vi.mock('../config/liveAdminAllTransactionsBusinessKpis', () => ({
  LIVE_ADMIN_ALL_TXN_BUSINESS_KPIS_DEPLOYED: true,
  areLiveAdminAllTransactionsBusinessKpisEnabled: () => mockAreKpisEnabled(),
}));

import { getAdminAllTransactionsBusinessKpis } from './adminAllTransactionsBusinessKpisService';
import {
  ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  ADMIN_ALL_TXN_SOURCE_WALK_IN,
} from '../types/adminAllTransactionsBusinessRows';
import {
  ADMIN_ALL_TXN_KPI_CP_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_CP_AMOUNT_NOTE,
  ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_NOTE,
} from '../types/adminAllTransactionsBusinessKpis';

const unavailableCount = (reason: string) => ({
  state: 'unavailable' as const,
  reason,
});

function kpiResponse(overrides: Record<string, unknown> = {}) {
  return {
    source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
    fromDate: '2026-08-01',
    toDate: '2026-08-14',
    timeZone: 'Africa/Lusaka',
    transactionType: null,
    requestType: null,
    status: null,
    dateField: 'completedAtIso',
    countKind: 'completed',
    amountField: 'reservationAmountNgwee',
    amountLabel: ADMIN_ALL_TXN_KPI_CP_AMOUNT_LABEL,
    amountNote: ADMIN_ALL_TXN_KPI_CP_AMOUNT_NOTE,
    directoryOrder: 'activatedAtIsoDescBusinessIdDesc',
    scanDirectoryDocumentLimit: 500,
    scanMatchingDocumentLimit: 2000,
    scanDocumentLimitPerBusiness: 500,
    scanRequestDocumentLimit: 2500,
    scanDeadlineMs: 45000,
    eligibleBusinessCount: 1,
    sourceCount: { state: 'complete', count: 0 },
    sourceAmount: {
      state: 'complete',
      amountNgwee: 0,
      amount: '0.00',
      currency: 'ZMW',
    },
    excludedUnmappableCount: 0,
    totalTransactions: unavailableCount('total unavailable'),
    pendingOrProcessing: unavailableCount('pending unavailable'),
    failedOrCancelled: unavailableCount('failed unavailable'),
    ...overrides,
  };
}

describe('getAdminAllTransactionsBusinessKpis', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'sa-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
    mockAreKpisEnabled.mockReturnValue(true);
  });

  it('calls getAdminAllTransactionsBusinessKpis with the released allowlist', async () => {
    mockCallable.mockResolvedValue({
      data: kpiResponse({
        source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
        dateField: 'recordedAtIso',
        countKind: 'recorded',
        amountField: 'amountNgwee',
        amountLabel: ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_LABEL,
        amountNote: ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_NOTE,
        transactionType: 'deposit',
        status: 'Active',
      }),
    });
    await getAdminAllTransactionsBusinessKpis({
      source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      transactionType: 'deposit',
      status: 'Active',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      { region: 'us-central1' },
      'getAdminAllTransactionsBusinessKpis',
      { timeout: 60000 }
    );
    expect(mockCallable).toHaveBeenCalledWith({
      source: 'recordedWalkIn',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      transactionType: 'deposit',
      status: 'Active',
    });
  });

  it('does not call the callable when dates are missing, overlong, or the gate is off', async () => {
    await expect(
      getAdminAllTransactionsBusinessKpis({
        source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
        fromDate: '2026-08-01',
        toDate: '',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    await expect(
      getAdminAllTransactionsBusinessKpis({
        source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
        fromDate: '2026-01-01',
        toDate: '2026-04-04',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    mockAreKpisEnabled.mockReturnValue(false);
    await expect(
      getAdminAllTransactionsBusinessKpis({
        source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
      })
    ).rejects.toMatchObject({ kind: 'service_unavailable' });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('rejects a timeout or mismatched response', async () => {
    mockCallable.mockRejectedValue({ code: 'deadline-exceeded' });
    await expect(
      getAdminAllTransactionsBusinessKpis({
        source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
      })
    ).rejects.toMatchObject({ kind: 'service_unavailable' });

    mockCallable.mockResolvedValue({
      data: kpiResponse({ toDate: '2026-08-15' }),
    });
    await expect(
      getAdminAllTransactionsBusinessKpis({
        source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
  });
});
