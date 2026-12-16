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
  getAdminCashPickupRequest,
  listAdminCashPickupRequestsPage,
} from './adminCashPickupService';

const LIST_ITEM = {
  requestId: 'TB-CPR-000100',
  serviceType: 'cashPickup',
  transactionType: 'withdrawal',
  currency: 'ZMW',
  amount: '500.00',
  reservationFee: '10.00',
  vendorType: 'mno',
  vendorName: 'MTN',
  vendorCode: 'mtn',
  status: 'awaiting_agent',
  acceptanceDeadlinePassed: false,
  hasProviderConfirmation: false,
  providerConfirmationNote: 'Agent-entered only.',
  holdState: 'held',
  assignment: {
    state: 'unassigned',
    publicAgentId: null,
    agentDisplayName: null,
    businessId: null,
    businessName: null,
    storeId: null,
    storeName: null,
    boothId: null,
    boothName: null,
    servicePointLabel: null,
    assignedAt: null,
    businessUnknownNote: null,
  },
  dispatch: {
    ledgerStatus: null,
    summary: 'pending',
    note: 'Dispatch ledger note.',
  },
  createdAt: '2026-12-06T09:00:00.000Z',
  assignedAt: null,
  cancelledAt: null,
  expiredAt: null,
  completedAt: null,
};

describe('adminCashPickupService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'sa-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with optional status, pageSize, pageToken — never businessId', async () => {
    mockCallable.mockResolvedValue({
      data: { requests: [LIST_ITEM], nextPageToken: 'tok-2' },
    });
    const page = await listAdminCashPickupRequestsPage({
      status: 'awaiting_agent',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listAdminCashPickupRequests'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      status: 'awaiting_agent',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(page.nextPageToken).toBe('tok-2');
  });

  it('omits null status for All and rejects unsupported filters', async () => {
    mockCallable.mockResolvedValue({
      data: { requests: [], nextPageToken: null },
    });
    await listAdminCashPickupRequestsPage({ pageSize: 10 });
    expect(mockCallable).toHaveBeenCalledWith({ pageSize: 10 });

    await expect(
      listAdminCashPickupRequestsPage({
        status: 'Finding an Agent' as never,
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
  });

  it('gets by requestId only and maps ambiguous/not-found', async () => {
    mockCallable.mockResolvedValue({ data: { request: LIST_ITEM } });
    await getAdminCashPickupRequest('TB-CPR-000100');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getAdminCashPickupRequest'
    );
    expect(mockCallable).toHaveBeenCalledWith({ requestId: 'TB-CPR-000100' });

    mockCallable.mockRejectedValue({
      code: 'functions/failed-precondition',
      message: 'ambiguous',
      details: { reason: 'ambiguous_request_id' },
    });
    await expect(
      getAdminCashPickupRequest('TB-CPR-AMBIG')
    ).rejects.toMatchObject({ kind: 'ambiguous_request_id' });

    mockCallable.mockRejectedValue({
      code: 'functions/not-found',
      message: 'not found',
    });
    await expect(
      getAdminCashPickupRequest('TB-CPR-MISSING')
    ).rejects.toMatchObject({ kind: 'not_found' });
  });
});
