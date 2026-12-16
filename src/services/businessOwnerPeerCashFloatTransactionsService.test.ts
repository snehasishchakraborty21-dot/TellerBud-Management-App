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
  getBusinessOwnerCompletedPeerCashFloat,
  listBusinessOwnerCompletedPeerCashFloatPage,
} from './businessOwnerPeerCashFloatTransactionsService';
import { OWNER_PEER_CF_RECEIPT_NOTE } from '../types/businessOwnerPeerCashFloatTransactions';

const TXN = {
  transactionId: 'peer_cash_float:TB-ATL-000001',
  requestId: 'TB-ATL-000001',
  source: 'peer_cash_float',
  status: 'completed',
  requestType: 'cash',
  amountNgwee: 100000,
  amount: '1000.00',
  currency: 'ZMW',
  completedAt: '2026-08-14T10:00:00.000Z',
  vendorType: null,
  vendorName: null,
  vendorCode: null,
  requester: {
    publicAgentId: 'TB-AGT-000001',
    displayName: 'Requester Agent',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: 'TB-BTH-000001',
    boothName: 'Counter 1',
    businessId: 'TB-BIZ-000001',
  },
  matchedAgent: {
    publicAgentId: 'TB-AGT-000099',
    displayName: 'Matched Agent',
    storeId: null,
    storeName: null,
    boothId: null,
    boothName: null,
    businessId: 'TB-BIZ-000099',
  },
  receipt: {
    receivedFullAmount: true,
    amount: '1000.00',
    amountNgwee: 100000,
    currency: 'ZMW',
    recordedAt: '2026-08-14T09:55:00.000Z',
    confirmedByPublicAgentId: 'TB-AGT-000001',
    vendorType: null,
    vendorName: null,
    vendorCode: null,
  },
  receiptNote: OWNER_PEER_CF_RECEIPT_NOTE,
};

describe('businessOwnerPeerCashFloatTransactionsService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'owner-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with type/date filters and pageToken — never businessId', async () => {
    mockCallable.mockResolvedValue({
      data: { transactions: [TXN], nextPageToken: 'tok-2' },
    });
    const page = await listBusinessOwnerCompletedPeerCashFloatPage({
      requestType: 'cash',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessOwnerCompletedPeerCashFloat'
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
      listBusinessOwnerCompletedPeerCashFloatPage({ fromDate: '14-08-2026' })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();

    mockCallable.mockResolvedValue({ data: { transaction: TXN } });
    const res = await getBusinessOwnerCompletedPeerCashFloat(
      'peer_cash_float:TB-ATL-000001'
    );
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessOwnerCompletedPeerCashFloat'
    );
    expect(mockCallable).toHaveBeenCalledWith({ requestId: 'TB-ATL-000001' });
    expect(res.transaction.requestId).toBe('TB-ATL-000001');

    mockCallable.mockRejectedValue({
      code: 'functions/not-found',
      message: 'Peer Cash/Float transaction was not found.',
    });
    await expect(
      getBusinessOwnerCompletedPeerCashFloat('TB-ATL-009999')
    ).rejects.toMatchObject({ kind: 'not_found' });
  });
});
