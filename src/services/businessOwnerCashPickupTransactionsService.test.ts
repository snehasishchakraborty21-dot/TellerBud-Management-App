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
    currentUser: { uid: 'owner-uid' },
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

import {
  getBusinessOwnerCashPickupTransaction,
  listBusinessOwnerCashPickupTransactionsPage,
} from './businessOwnerCashPickupTransactionsService';
import { OWNER_CP_TXN_FEE_FIELDS_NOTE } from '../types/businessOwnerCashPickupTransactions';

const TXN = {
  transactionId: 'cash_pickup:req-done-1',
  requestId: 'req-done-1',
  source: 'cash_pickup',
  serviceType: 'cashPickup',
  status: 'completed',
  transactionType: 'withdrawal',
  vendorType: 'mno',
  vendorName: 'MTN',
  vendorCode: 'mtn',
  amountNgwee: 500000,
  amount: '5000.00',
  currency: 'ZMW',
  completedAt: '2026-08-14T10:00:00.000Z',
  assigned: {
    publicAgentId: 'TB-AGT-000001',
    agentDisplayName: 'Synth BoothAgent',
    businessId: 'TB-BIZ-000001',
    businessName: 'Live Agency',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: 'TB-BTH-000001',
    boothName: 'Counter 1',
    servicePointLabel: null,
    assignedAt: '2026-08-14T09:00:00.000Z',
  },
  reservationFee: '50.00',
  agentVisibleShare: '35.00',
  feeFieldsNote: OWNER_CP_TXN_FEE_FIELDS_NOTE,
};

describe('businessOwnerCashPickupTransactionsService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'owner-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with Lusaka date filters and pageToken — never businessId', async () => {
    mockCallable.mockResolvedValue({
      data: { transactions: [TXN], nextPageToken: 'tok-2' },
    });
    const page = await listBusinessOwnerCashPickupTransactionsPage({
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessOwnerCashPickupTransactions'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(page.transactions).toHaveLength(1);
    expect(page).not.toHaveProperty('total');
  });

  it('rejects invalid date filters and oversized ranges client-side', async () => {
    await expect(
      listBusinessOwnerCashPickupTransactionsPage({ fromDate: '14-08-2026' })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    await expect(
      listBusinessOwnerCashPickupTransactionsPage({
        fromDate: '2026-01-01',
        toDate: '2026-06-01',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('gets by requestId only and maps not-found', async () => {
    mockCallable.mockResolvedValue({ data: { transaction: TXN } });
    const res = await getBusinessOwnerCashPickupTransaction(
      'cash_pickup:req-done-1'
    );
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessOwnerCashPickupTransaction'
    );
    expect(mockCallable).toHaveBeenCalledWith({ requestId: 'req-done-1' });
    expect(res.transaction.requestId).toBe('req-done-1');

    mockCallable.mockRejectedValue({
      code: 'functions/not-found',
      message: 'Cash Pickup transaction was not found.',
    });
    await expect(
      getBusinessOwnerCashPickupTransaction('req-missing')
    ).rejects.toMatchObject({ kind: 'not_found' });
  });
});
