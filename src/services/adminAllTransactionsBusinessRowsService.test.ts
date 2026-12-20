import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockCallable,
  mockHttpsCallable,
  mockGetFirebaseAuth,
  mockGetFirebaseFunctions,
  mockIsFirebaseClientConfigured,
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
  return {
    mockCallable,
    mockHttpsCallable,
    mockGetFirebaseAuth,
    mockGetFirebaseFunctions,
    mockIsFirebaseClientConfigured,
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

import { listAdminAllTransactionsBusinessRowsPage } from './adminAllTransactionsBusinessRowsService';
import {
  ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  ADMIN_ALL_TXN_SOURCE_WALK_IN,
} from '../types/adminAllTransactionsBusinessRows';

const unavailableCount = (reason = 'unavailable') => ({
  state: 'unavailable' as const,
  reason,
});

function listingResponse() {
  return {
    source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
    fromDate: '2026-08-01',
    toDate: '2026-08-14',
    timeZone: 'Africa/Lusaka',
    dateField: 'recordedAtIso',
    amountField: 'amountNgwee',
    amountNote: 'Recorded Walk-In stored amount.',
    transactionType: 'deposit',
    requestType: null,
    status: 'Active',
    pageSize: 10,
    directoryOrder: 'activatedAtIsoDescBusinessIdDesc',
    scanDocumentLimitPerBusiness: 500,
    scanDocumentLimitPerRequest: 2000,
    scanDeadlineMs: 45000,
    agentsOnline: unavailableCount(),
    mixedTransactionCount: unavailableCount(),
    mixedTransactionValue: { state: 'unavailable', reason: 'unavailable' },
    pendingOrProcessing: unavailableCount(),
    failedOrCancelled: unavailableCount(),
    lastActivity: { state: 'unavailable', reason: 'unavailable' },
    businesses: [],
    nextPageToken: null,
  };
}

describe('listAdminAllTransactionsBusinessRowsPage', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'sa-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('calls the us-central1 listing callable with the released allowlist', async () => {
    mockCallable.mockResolvedValue({ data: listingResponse() });
    await listAdminAllTransactionsBusinessRowsPage({
      source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      transactionType: 'deposit',
      status: 'Active',
      pageSize: 10,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      { region: 'us-central1' },
      'listAdminAllTransactionsBusinessRows',
      { timeout: 60000 }
    );
    expect(mockCallable).toHaveBeenCalledWith({
      source: 'recordedWalkIn',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      pageSize: 10,
      transactionType: 'deposit',
      status: 'Active',
    });
  });

  it('omits unsupported type filters and rejects Cash Pickup type filters', async () => {
    await expect(
      listAdminAllTransactionsBusinessRowsPage({
        source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
        transactionType: 'deposit',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('does not list when a date is missing or the span exceeds 93 days', async () => {
    await expect(
      listAdminAllTransactionsBusinessRowsPage({
        source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
        fromDate: '2026-08-01',
        toDate: '',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    await expect(
      listAdminAllTransactionsBusinessRowsPage({
        source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
        fromDate: '2026-01-01',
        toDate: '2026-04-04',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
