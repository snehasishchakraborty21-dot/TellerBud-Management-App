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
  getBusinessOwnerCompletedCashFloatTransaction,
  listBusinessOwnerCompletedCashFloatTransactionsPage,
} from './businessOwnerCashFloatTransactionsService';
import { OWNER_CF_TXN_RECEIPT_NOTE } from '../types/businessOwnerCashFloatTransactions';

const TXN = {
  transactionId: 'owner_cash_float:TB-CFR-000001',
  requestId: 'TB-CFR-000001',
  source: 'owner_cash_float',
  status: 'completed',
  requestType: 'cash',
  amountNgwee: 100000,
  amount: '1000.00',
  currency: 'ZMW',
  completedAt: '2026-08-14T12:00:00.000Z',
  vendorType: null,
  vendorName: null,
  vendorCode: null,
  agent: {
    publicAgentId: 'TB-AGT-000001',
    displayName: 'Booth Agent',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: 'TB-BTH-000001',
    boothName: 'Counter 1',
    servicePointName: null,
  },
  ownerFulfilment: {
    deliveredFullAmount: true,
    amount: '1000.00',
    amountNgwee: 100000,
    currency: 'ZMW',
    requestType: 'cash',
    method: 'physical_cash_handover',
    manualReference: null,
    reportedAt: '2026-08-14T11:00:00.000Z',
    reportedByOwnerId: 'owner-1',
    vendorType: null,
    vendorName: null,
    vendorCode: null,
  },
  agentReceipt: {
    receivedFullAmount: true,
    amount: '1000.00',
    amountNgwee: 100000,
    currency: 'ZMW',
    requestType: 'cash',
    confirmedAt: '2026-08-14T11:30:00.000Z',
    confirmedByPublicAgentId: 'TB-AGT-000001',
    vendorType: null,
    vendorName: null,
    vendorCode: null,
  },
  receiptNote: OWNER_CF_TXN_RECEIPT_NOTE,
};

describe('businessOwnerCashFloatTransactionsService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'owner-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with type/date filters — never businessId', async () => {
    mockCallable.mockResolvedValue({
      data: { transactions: [TXN], nextPageToken: 'tok-2' },
    });
    const page = await listBusinessOwnerCompletedCashFloatTransactionsPage({
      requestType: 'cash',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessOwnerCompletedCashFloatTransactions'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      requestType: 'cash',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(page.transactions).toHaveLength(1);
  });

  it('rejects invalid dates and gets by requestId only', async () => {
    await expect(
      listBusinessOwnerCompletedCashFloatTransactionsPage({
        fromDate: '14-08-2026',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();

    mockCallable.mockResolvedValue({ data: { transaction: TXN } });
    const res = await getBusinessOwnerCompletedCashFloatTransaction(
      'owner_cash_float:TB-CFR-000001'
    );
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessOwnerCompletedCashFloatTransaction'
    );
    expect(mockCallable).toHaveBeenCalledWith({ requestId: 'TB-CFR-000001' });
    expect(res.transaction.requestId).toBe('TB-CFR-000001');

    mockCallable.mockRejectedValue({
      code: 'functions/not-found',
      message: 'Owner Cash/Float transaction was not found.',
    });
    await expect(
      getBusinessOwnerCompletedCashFloatTransaction('TB-CFR-009999')
    ).rejects.toMatchObject({ kind: 'not_found' });
  });
});
