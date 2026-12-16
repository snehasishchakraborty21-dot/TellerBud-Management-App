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
  getAdminCompletedCashPickupTransaction,
  listAdminCompletedCashPickupTransactionsPage,
} from './adminCashPickupTransactionsService';
import { ADMIN_CP_TXN_FEE_FIELDS_NOTE } from '../types/adminCashPickupTransactions';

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
  feeFieldsNote: ADMIN_CP_TXN_FEE_FIELDS_NOTE,
};

describe('adminCashPickupTransactionsService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'sa-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with explicit businessId, Lusaka dates, and pageToken', async () => {
    mockCallable.mockResolvedValue({
      data: { transactions: [TXN], nextPageToken: 'tok-2' },
    });
    const page = await listAdminCompletedCashPickupTransactionsPage({
      businessId: 'TB-BIZ-000001',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listAdminCompletedCashPickupTransactions'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      businessId: 'TB-BIZ-000001',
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
    const res = await getAdminCompletedCashPickupTransaction({
      businessId: 'TB-BIZ-000001',
      requestId: 'cash_pickup:req-done-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getAdminCompletedCashPickupTransaction'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      businessId: 'TB-BIZ-000001',
      requestId: 'req-done-1',
    });
    expect(res.transaction.requestId).toBe('req-done-1');
    expect(JSON.stringify(mockHttpsCallable.mock.calls)).not.toMatch(
      /listBusinessOwnerCashPickup|getBusinessOwnerCashPickup/
    );
  });

  it('rejects invalid businessId and inverted date range', async () => {
    await expect(
      listAdminCompletedCashPickupTransactionsPage({
        businessId: 'BIZ-DEMO',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    await expect(
      listAdminCompletedCashPickupTransactionsPage({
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
    await listAdminCompletedCashPickupTransactionsPage({
      businessId: 'TB-BIZ-000001',
      pageSize: 80,
    });
    expect(mockCallable).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 50, businessId: 'TB-BIZ-000001' })
    );
    await expect(
      listAdminCompletedCashPickupTransactionsPage({
        businessId: 'TB-BIZ-000001',
        fromDate: '2026-01-01',
        toDate: '2026-04-10',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
  });

  it('maps unauthenticated when signed-out', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: null });
    await expect(
      listAdminCompletedCashPickupTransactionsPage({
        businessId: 'TB-BIZ-000001',
      })
    ).rejects.toMatchObject({ kind: 'unauthenticated' });
  });
});
