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
  getAdminCompletedCashFloatTransaction,
  listAdminCompletedCashFloatTransactionsPage,
} from './adminCashFloatTransactionsService';
import { OWNER_CF_TXN_RECEIPT_NOTE } from '../types/businessOwnerCashFloatTransactions';

const TXN = {
  transactionId: 'owner_cash_float:TB-CFR-000001',
  requestId: 'TB-CFR-000001',
  source: 'owner_cash_float',
  status: 'completed',
  requestType: 'float',
  amountNgwee: 200000,
  amount: '2000.00',
  currency: 'ZMW',
  completedAt: '2026-08-14T12:00:00.000Z',
  vendorType: 'mno',
  vendorName: 'Airtel',
  vendorCode: 'airtel',
  agent: {
    publicAgentId: 'TB-AGT-000001',
    displayName: 'Booth Agent',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: null,
    boothName: null,
    servicePointName: null,
  },
  ownerFulfilment: {
    deliveredFullAmount: true,
    amount: '2000.00',
    amountNgwee: 200000,
    currency: 'ZMW',
    requestType: 'float',
    method: 'manual_float_transfer',
    manualReference: 'REF-OWN-1',
    reportedAt: '2026-08-14T11:00:00.000Z',
    reportedByOwnerId: 'owner-1',
    vendorType: 'mno',
    vendorName: 'Airtel',
    vendorCode: 'airtel',
  },
  agentReceipt: {
    receivedFullAmount: true,
    amount: '2000.00',
    amountNgwee: 200000,
    currency: 'ZMW',
    requestType: 'float',
    confirmedAt: '2026-08-14T11:30:00.000Z',
    confirmedByPublicAgentId: 'TB-AGT-000001',
    vendorType: 'mno',
    vendorName: 'Airtel',
    vendorCode: 'airtel',
  },
  receiptNote: OWNER_CF_TXN_RECEIPT_NOTE,
};

describe('adminCashFloatTransactionsService callable contracts', () => {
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
    const page = await listAdminCompletedCashFloatTransactionsPage({
      businessId: 'TB-BIZ-000001',
      requestType: 'float',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listAdminCompletedCashFloatTransactions'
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
    const res = await getAdminCompletedCashFloatTransaction({
      businessId: 'TB-BIZ-000001',
      requestId: 'owner_cash_float:TB-CFR-000001',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getAdminCompletedCashFloatTransaction'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      businessId: 'TB-BIZ-000001',
      requestId: 'TB-CFR-000001',
    });
    expect(res.transaction.requestId).toBe('TB-CFR-000001');
    expect(JSON.stringify(mockHttpsCallable.mock.calls)).not.toMatch(
      /listBusinessOwnerCompletedCashFloat|getBusinessOwnerCompletedCashFloat/
    );
  });

  it('rejects invalid businessId and inverted date range', async () => {
    await expect(
      listAdminCompletedCashFloatTransactionsPage({
        businessId: 'BIZ-DEMO',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    await expect(
      listAdminCompletedCashFloatTransactionsPage({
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
    await listAdminCompletedCashFloatTransactionsPage({
      businessId: 'TB-BIZ-000001',
      pageSize: 80,
    });
    expect(mockCallable).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 50, businessId: 'TB-BIZ-000001' })
    );
    await expect(
      listAdminCompletedCashFloatTransactionsPage({
        businessId: 'TB-BIZ-000001',
        fromDate: '2026-01-01',
        toDate: '2026-04-10',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
  });

  it('maps unauthenticated when signed-out', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: null });
    await expect(
      listAdminCompletedCashFloatTransactionsPage({
        businessId: 'TB-BIZ-000001',
      })
    ).rejects.toMatchObject({ kind: 'unauthenticated' });
  });
});
