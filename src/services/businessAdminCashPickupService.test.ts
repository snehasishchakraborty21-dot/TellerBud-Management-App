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
    currentUser: { uid: 'ba-uid' },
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
  getBusinessAdminCashPickupRequest,
  listBusinessAdminCashPickupRequestsPage,
} from './businessAdminCashPickupService';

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

describe('businessAdminCashPickupService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'ba-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with optional status filter — never businessId or Owner callables', async () => {
    mockCallable.mockResolvedValue({
      data: { requests: [LIST_ITEM], nextPageToken: 'tok-2' },
    });
    const page = await listBusinessAdminCashPickupRequestsPage({
      status: 'agent_assigned',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessAdminCashPickupRequests'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      status: 'agent_assigned',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(page.requests).toHaveLength(1);
    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names).not.toContain('listBusinessOwnerCashPickupRequests');
    expect(names).not.toContain('listAdminCashPickupRequests');
  });

  it('rejects invalid status client-side', async () => {
    await expect(
      listBusinessAdminCashPickupRequestsPage({
        status: 'awaiting_agent' as never,
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('gets by requestId only and maps not-found', async () => {
    mockCallable.mockResolvedValue({ data: { request: LIST_ITEM } });
    const res = await getBusinessAdminCashPickupRequest('TB-CPR-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessAdminCashPickupRequest'
    );
    expect(mockCallable).toHaveBeenCalledWith({ requestId: 'TB-CPR-000001' });
    expect(res.request.requestId).toBe('TB-CPR-000001');

    mockCallable.mockRejectedValue({ code: 'functions/not-found' });
    await expect(
      getBusinessAdminCashPickupRequest('TB-CPR-missing')
    ).rejects.toMatchObject({ kind: 'not_found' });
  });
});
