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
  getBusinessAdminCashFloatRequest,
  listBusinessAdminCashFloatRequestsPage,
} from './businessAdminCashFloatService';

const ROW = {
  requestId: 'TB-CFR-000001',
  status: 'pending_review',
  requestType: 'cash',
  amountNgwee: 250000,
  amount: '2500.00',
  currency: 'ZMW',
  businessId: 'TB-BIZ-000001',
  recipientOwnerId: 'owner-1',
  createdByPublicAgentId: 'TB-AGT-000001',
  agentDisplayName: 'Synth BoothAgent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Counter 1',
  servicePointName: null,
  vendorType: null,
  vendorName: null,
  vendorCode: null,
  createdAt: '2026-08-14T10:00:00.000Z',
  decidedAt: null,
  decidedByOwnerId: null,
  rejectionReason: null,
  ownerFulfilment: null,
  agentReceipt: null,
};

describe('businessAdminCashFloatService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'ba-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with status/type filters — never businessId or Owner mutation callables', async () => {
    mockCallable.mockResolvedValue({
      data: { requests: [ROW], nextPageToken: 'tok-2' },
    });
    const page = await listBusinessAdminCashFloatRequestsPage({
      status: 'owner_fulfilled',
      requestType: 'float',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessAdminCashFloatRequests'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      status: 'owner_fulfilled',
      requestType: 'float',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(page.requests).toHaveLength(1);
    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names).not.toContain('listBusinessOwnerCashFloatRequests');
    expect(names).not.toContain('approveBusinessOwnerCashFloatRequest');
    expect(names).not.toContain('rejectBusinessOwnerCashFloatRequest');
    expect(names).not.toContain('reportBusinessOwnerCashFloatFulfilment');
  });

  it('rejects invalid status/type client-side', async () => {
    await expect(
      listBusinessAdminCashFloatRequestsPage({
        status: 'processing' as never,
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    await expect(
      listBusinessAdminCashFloatRequestsPage({
        requestType: 'wallet' as never,
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('gets by requestId only', async () => {
    mockCallable.mockResolvedValue({ data: { request: ROW } });
    const res = await getBusinessAdminCashFloatRequest('TB-CFR-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessAdminCashFloatRequest'
    );
    expect(mockCallable).toHaveBeenCalledWith({ requestId: 'TB-CFR-000001' });
    expect(res.request.requestId).toBe('TB-CFR-000001');
  });
});
