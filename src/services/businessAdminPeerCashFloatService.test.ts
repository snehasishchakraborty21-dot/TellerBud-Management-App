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
  getBusinessAdminPeerCashFloatRequest,
  listBusinessAdminPeerCashFloatRequestsPage,
} from './businessAdminPeerCashFloatService';

const ROW = {
  requestId: 'TB-ATL-000001',
  status: 'searching',
  requestType: 'cash',
  amount: '1500.00',
  amountNgwee: 150000,
  currency: 'ZMW',
  vendorType: null,
  vendorName: null,
  vendorCode: null,
  requester: {
    publicAgentId: 'TB-AGT-000001',
    displayName: 'Requester One',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: 'TB-BTH-000001',
    boothName: 'Counter 1',
    businessId: 'TB-BIZ-000001',
  },
  matchedAgent: null,
  createdAt: '2026-08-14T10:00:00.000Z',
  matchedAt: null,
  inProgressAt: null,
  completedAt: null,
  timedOutAt: null,
  cancelledAt: null,
  cancellationReason: null,
  cancelledByPublicAgentId: null,
  noAgentAvailableAt: null,
  receipt: null,
};

describe('businessAdminPeerCashFloatService BA-only callables', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'ba-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with status/type filters — never businessId or Owner/SA/Agent callables', async () => {
    mockCallable.mockResolvedValue({
      data: { requests: [ROW], nextPageToken: 'tok-2' },
    });
    const page = await listBusinessAdminPeerCashFloatRequestsPage({
      status: 'matched',
      requestType: 'float',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessAdminPeerCashFloatRequests'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      status: 'matched',
      requestType: 'float',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(page.requests).toHaveLength(1);

    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names).not.toContain('listBusinessOwnerCompletedPeerCashFloat');
    expect(names).not.toContain(
      'listAdminCompletedPeerCashFloatTransactions'
    );
    expect(names).not.toContain('listAgentPeerCashFloatRequests');
    expect(names).not.toContain('matchPeerCashFloatRequest');
    expect(names).not.toContain('cancelPeerCashFloatRequest');
  });

  it('rejects invalid status/type client-side', async () => {
    await expect(
      listBusinessAdminPeerCashFloatRequestsPage({
        status: 'Matching' as never,
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    await expect(
      listBusinessAdminPeerCashFloatRequestsPage({
        requestType: 'wallet' as never,
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('gets by requestId only via BA callable', async () => {
    mockCallable.mockResolvedValue({ data: { request: ROW } });
    const res = await getBusinessAdminPeerCashFloatRequest('TB-ATL-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessAdminPeerCashFloatRequest'
    );
    expect(mockCallable).toHaveBeenCalledWith({ requestId: 'TB-ATL-000001' });
    expect(res.request.requestId).toBe('TB-ATL-000001');
    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names).not.toContain('getBusinessOwnerCompletedPeerCashFloat');
    expect(names).not.toContain('getAdminCompletedPeerCashFloatTransaction');
  });
});
