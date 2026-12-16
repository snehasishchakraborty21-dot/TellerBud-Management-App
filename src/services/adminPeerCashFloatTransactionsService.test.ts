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

import {
  getAdminCompletedPeerCashFloatTransaction,
  listAdminCompletedPeerCashFloatTransactionsPage,
} from './adminPeerCashFloatTransactionsService';
import { OWNER_PEER_CF_RECEIPT_NOTE } from '../types/businessOwnerPeerCashFloatTransactions';

const TXN = {
  transactionId: 'peer_cash_float:TB-ATL-000001',
  requestId: 'TB-ATL-000001',
  source: 'peer_cash_float',
  status: 'completed',
  requestType: 'float',
  amountNgwee: 150000,
  amount: '1500.00',
  currency: 'ZMW',
  completedAt: '2026-08-14T10:00:00.000Z',
  vendorType: 'mno',
  vendorName: 'MTN',
  vendorCode: 'mtn',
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
    storeName: 'Other Store',
    boothId: null,
    boothName: 'Booth A',
    businessId: 'TB-BIZ-000099',
  },
  receipt: {
    receivedFullAmount: true,
    amount: '1500.00',
    amountNgwee: 150000,
    currency: 'ZMW',
    recordedAt: '2026-08-14T09:55:00.000Z',
    confirmedByPublicAgentId: 'TB-AGT-000001',
    vendorType: 'mno',
    vendorName: 'MTN',
    vendorCode: 'mtn',
  },
  receiptNote: OWNER_PEER_CF_RECEIPT_NOTE,
};

describe('adminPeerCashFloatTransactionsService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'sa-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with explicit businessId, type, Lusaka dates, and pageToken', async () => {
    mockCallable.mockResolvedValue({
      data: { transactions: [TXN], nextPageToken: 'tok-2' },
    });
    const page = await listAdminCompletedPeerCashFloatTransactionsPage({
      businessId: 'TB-BIZ-000001',
      requestType: 'float',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listAdminCompletedPeerCashFloatTransactions'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      businessId: 'TB-BIZ-000001',
      requestType: 'float',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(page.transactions).toHaveLength(1);
    expect(page.nextPageToken).toBe('tok-2');
  });

  it('gets detail by businessId + requestId — never Owner callables', async () => {
    mockCallable.mockResolvedValue({ data: { transaction: TXN } });
    const res = await getAdminCompletedPeerCashFloatTransaction({
      businessId: 'TB-BIZ-000001',
      requestId: 'peer_cash_float:TB-ATL-000001',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getAdminCompletedPeerCashFloatTransaction'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      businessId: 'TB-BIZ-000001',
      requestId: 'TB-ATL-000001',
    });
    expect(res.transaction.requestId).toBe('TB-ATL-000001');
    expect(JSON.stringify(mockHttpsCallable.mock.calls)).not.toMatch(
      /listBusinessOwnerCompletedPeerCashFloat|getBusinessOwnerCompletedPeerCashFloat/
    );
  });

  it('rejects invalid businessId and inverted date range', async () => {
    await expect(
      listAdminCompletedPeerCashFloatTransactionsPage({
        businessId: 'BIZ-DEMO',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    await expect(
      listAdminCompletedPeerCashFloatTransactionsPage({
        businessId: 'TB-BIZ-000001',
        fromDate: '2026-08-14',
        toDate: '2026-08-01',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('clamps pageSize to 50 and rejects ranges over 93 days', async () => {
    mockCallable.mockResolvedValue({
      data: { transactions: [], nextPageToken: null },
    });
    await listAdminCompletedPeerCashFloatTransactionsPage({
      businessId: 'TB-BIZ-000001',
      pageSize: 80,
    });
    expect(mockCallable).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 50, businessId: 'TB-BIZ-000001' })
    );
    await expect(
      listAdminCompletedPeerCashFloatTransactionsPage({
        businessId: 'TB-BIZ-000001',
        fromDate: '2026-01-01',
        toDate: '2026-04-10',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
  });

  it('maps unauthenticated when signed-out', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: null });
    await expect(
      listAdminCompletedPeerCashFloatTransactionsPage({
        businessId: 'TB-BIZ-000001',
      })
    ).rejects.toMatchObject({ kind: 'unauthenticated' });
  });
});
