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
  getBusinessOwnerCashPickupRequest,
  listBusinessOwnerCashPickupRequestsPage,
} from './businessOwnerCashPickupService';

const LIST_ITEM = {
  requestId: 'TB-CPR-000001',
  serviceType: 'cashPickup',
  transactionType: 'withdrawal',
  currency: 'ZMW',
  amount: '250.00',
  reservationFee: '5.00',
  vendorType: 'mno',
  vendorName: 'MTN',
  vendorCode: 'mtn',
  status: 'agent_assigned',
  hasProviderConfirmation: false,
  providerConfirmationNote: 'Agent-entered only.',
  holdState: 'held',
  assigned: {
    publicAgentId: 'TB-AGT-000001',
    agentDisplayName: 'Synth BoothAgent',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: 'TB-BTH-000001',
    boothName: 'Counter 1',
    servicePointLabel: null,
    assignedAt: '2026-12-06T10:00:00.000Z',
  },
  createdAt: '2026-12-06T09:00:00.000Z',
  completedAt: null,
};

describe('businessOwnerCashPickupService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'owner-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with optional status filter, pageSize, and pageToken — never businessId', async () => {
    mockCallable.mockResolvedValue({
      data: { requests: [LIST_ITEM], nextPageToken: 'tok-2' },
    });
    const page = await listBusinessOwnerCashPickupRequestsPage({
      status: 'agent_assigned',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessOwnerCashPickupRequests'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      status: 'agent_assigned',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(page.requests).toHaveLength(1);
    expect(page.nextPageToken).toBe('tok-2');
  });

  it('lists completed filter and omits null status', async () => {
    mockCallable.mockResolvedValue({
      data: { requests: [], nextPageToken: null },
    });
    await listBusinessOwnerCashPickupRequestsPage({
      status: 'completed',
      pageSize: 10,
    });
    expect(mockCallable).toHaveBeenCalledWith({
      status: 'completed',
      pageSize: 10,
    });

    mockCallable.mockClear();
    await listBusinessOwnerCashPickupRequestsPage({ pageSize: 10 });
    expect(mockCallable).toHaveBeenCalledWith({ pageSize: 10 });
  });

  it('rejects unsupported list status filters', async () => {
    await expect(
      listBusinessOwnerCashPickupRequestsPage({
        status: 'Finding an Agent' as never,
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
  });

  it('gets by requestId only', async () => {
    mockCallable.mockResolvedValue({ data: { request: LIST_ITEM } });
    const res = await getBusinessOwnerCashPickupRequest('TB-CPR-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessOwnerCashPickupRequest'
    );
    expect(mockCallable).toHaveBeenCalledWith({ requestId: 'TB-CPR-000001' });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(res.request.requestId).toBe('TB-CPR-000001');
  });

  it('maps not-found for stale/foreign detail', async () => {
    mockCallable.mockRejectedValue({
      code: 'functions/not-found',
      message: 'not found',
    });
    await expect(
      getBusinessOwnerCashPickupRequest('TB-CPR-FOREIGN')
    ).rejects.toMatchObject({ kind: 'not_found' });
  });
});
