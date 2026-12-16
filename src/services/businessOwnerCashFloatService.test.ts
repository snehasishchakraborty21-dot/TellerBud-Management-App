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
  approveBusinessOwnerCashFloatRequest,
  approveBusinessOwnerCashFloatRequestWithReconcile,
  getBusinessOwnerCashFloatRequest,
  listBusinessOwnerCashFloatRequestsPage,
  rejectBusinessOwnerCashFloatRequest,
  rejectBusinessOwnerCashFloatRequestWithReconcile,
  reportBusinessOwnerCashFloatFulfilment,
  reportBusinessOwnerCashFloatFulfilmentWithReconcile,
} from './businessOwnerCashFloatService';

const LIST_ITEM = {
  requestId: 'TB-CFR-000001',
  status: 'pending_review',
  requestType: 'cash',
  amountNgwee: 10000,
  amount: '100.00',
  currency: 'ZMW',
  businessId: 'TB-BIZ-009901',
  recipientOwnerId: 'TB-BOO-009901',
  createdByPublicAgentId: 'TB-AGT-000001',
  agentDisplayName: 'Synth BoothAgent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: null,
  boothName: null,
  servicePointName: null,
  vendorType: null,
  vendorName: null,
  vendorCode: null,
  createdAt: '2026-12-05T10:00:00.000Z',
  decidedAt: null,
  decidedByOwnerId: null,
  rejectionReason: null,
  ownerFulfilment: null,
  agentReceipt: null,
};

describe('businessOwnerCashFloatService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'owner-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with pageSize and optional pageToken only', async () => {
    mockCallable.mockResolvedValue({
      data: { requests: [LIST_ITEM], nextPageToken: null },
    });
    await listBusinessOwnerCashFloatRequestsPage({
      pageSize: 20,
      pageToken: 'tok',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessOwnerCashFloatRequests'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      pageSize: 20,
      pageToken: 'tok',
    });
  });

  it('gets by requestId only', async () => {
    mockCallable.mockResolvedValue({ data: { request: LIST_ITEM } });
    await getBusinessOwnerCashFloatRequest('TB-CFR-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessOwnerCashFloatRequest'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      requestId: 'TB-CFR-000001',
    });
  });

  it('approves with requestId only', async () => {
    mockCallable.mockResolvedValue({
      data: {
        requestId: 'TB-CFR-000001',
        status: 'approved',
        requestType: 'cash',
        amountNgwee: 10000,
        amount: '100.00',
        currency: 'ZMW',
        businessId: 'TB-BIZ-009901',
        recipientOwnerId: 'TB-BOO-009901',
        created: true,
        decidedAt: '2026-12-05T11:00:00.000Z',
        rejectionReason: null,
      },
    });
    const result = await approveBusinessOwnerCashFloatRequest('TB-CFR-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'approveBusinessOwnerCashFloatRequest'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      requestId: 'TB-CFR-000001',
    });
    expect(result.created).toBe(true);
  });

  it('rejects with trimmed reason and validates length', async () => {
    await expect(
      rejectBusinessOwnerCashFloatRequest('TB-CFR-000001', '   ')
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    mockCallable.mockResolvedValue({
      data: {
        requestId: 'TB-CFR-000001',
        status: 'rejected',
        requestType: 'cash',
        amountNgwee: 10000,
        amount: '100.00',
        currency: 'ZMW',
        businessId: 'TB-BIZ-009901',
        recipientOwnerId: 'TB-BOO-009901',
        created: true,
        decidedAt: '2026-12-05T11:00:00.000Z',
        rejectionReason: 'No float available today',
      },
    });
    await rejectBusinessOwnerCashFloatRequest(
      'TB-CFR-000001',
      '  No float available today  '
    );
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'rejectBusinessOwnerCashFloatRequest'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      requestId: 'TB-CFR-000001',
      reason: 'No float available today',
    });
  });

  it('requires a signed-in Owner session', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: null });
    await expect(
      listBusinessOwnerCashFloatRequestsPage()
    ).rejects.toMatchObject({ kind: 'unauthenticated' });
  });

  it('reports fulfilment with deliveredFullAmount true and optional trimmed reference', async () => {
    mockCallable.mockResolvedValue({
      data: {
        requestId: 'TB-CFR-000001',
        status: 'owner_fulfilled',
        requestType: 'cash',
        amountNgwee: 10000,
        amount: '100.00',
        currency: 'ZMW',
        businessId: 'TB-BIZ-009901',
        recipientOwnerId: 'TB-BOO-009901',
        created: true,
        reportedAt: '2026-12-05T12:00:00.000Z',
        method: 'physical_cash_handover',
        manualReference: 'desk-42',
      },
    });
    const result = await reportBusinessOwnerCashFloatFulfilment(
      'TB-CFR-000001',
      { manualReference: '  desk-42  ' }
    );
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'reportBusinessOwnerCashFloatFulfilment'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      requestId: 'TB-CFR-000001',
      deliveredFullAmount: true,
      manualReference: 'desk-42',
    });
    expect(result.created).toBe(true);
    expect(result.status).toBe('owner_fulfilled');
  });

  it('omits blank manualReference and rejects overlong references', async () => {
    mockCallable.mockResolvedValue({
      data: {
        requestId: 'TB-CFR-000001',
        status: 'owner_fulfilled',
        requestType: 'cash',
        amountNgwee: 10000,
        amount: '100.00',
        currency: 'ZMW',
        businessId: 'TB-BIZ-009901',
        recipientOwnerId: 'TB-BOO-009901',
        created: true,
        reportedAt: '2026-12-05T12:00:00.000Z',
        method: 'physical_cash_handover',
        manualReference: null,
      },
    });
    await reportBusinessOwnerCashFloatFulfilment('TB-CFR-000001', {
      manualReference: '   ',
    });
    expect(mockCallable).toHaveBeenCalledWith({
      requestId: 'TB-CFR-000001',
      deliveredFullAmount: true,
    });

    await expect(
      reportBusinessOwnerCashFloatFulfilment('TB-CFR-000001', {
        manualReference: 'x'.repeat(129),
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
  });
});

describe('decide reconciliation', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockImplementation(
      ((_functions: unknown, name: string) => {
        return (...args: unknown[]) =>
          mockCallable({ __name: name, args });
      }) as typeof mockHttpsCallable
    );
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'owner-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('reconciles approve when the network fails but status is already approved', async () => {
    mockCallable.mockImplementation(async (call: { __name: string }) => {
      if (call.__name === 'approveBusinessOwnerCashFloatRequest') {
        const err = Object.assign(new Error('deadline'), {
          code: 'functions/deadline-exceeded',
        });
        throw err;
      }
      if (call.__name === 'getBusinessOwnerCashFloatRequest') {
        return {
          data: {
            request: {
              ...LIST_ITEM,
              status: 'approved',
              decidedAt: '2026-12-05T11:00:00.000Z',
              decidedByOwnerId: 'TB-BOO-009901',
            },
          },
        };
      }
      throw new Error(`unexpected ${call.__name}`);
    });

    const outcome =
      await approveBusinessOwnerCashFloatRequestWithReconcile('TB-CFR-000001');
    expect(outcome.kind).toBe('reconciled');
    if (outcome.kind === 'reconciled') {
      expect(outcome.request.status).toBe('approved');
    }
  });

  it('returns conflict with refreshed request on conflicting_decision', async () => {
    mockCallable.mockImplementation(async (call: { __name: string }) => {
      if (call.__name === 'rejectBusinessOwnerCashFloatRequest') {
        const err = Object.assign(
          new Error('This request already has a conflicting Owner decision.'),
          {
            code: 'functions/failed-precondition',
            details: {
              reason: 'conflicting_decision',
              requestId: 'TB-CFR-000001',
              status: 'approved',
            },
          }
        );
        throw err;
      }
      if (call.__name === 'getBusinessOwnerCashFloatRequest') {
        return {
          data: {
            request: {
              ...LIST_ITEM,
              status: 'approved',
              decidedAt: '2026-12-05T11:00:00.000Z',
              decidedByOwnerId: 'TB-BOO-009901',
            },
          },
        };
      }
      throw new Error(`unexpected ${call.__name}`);
    });

    const outcome = await rejectBusinessOwnerCashFloatRequestWithReconcile(
      'TB-CFR-000001',
      'Too late'
    );
    expect(outcome.kind).toBe('conflict');
    if (outcome.kind === 'conflict') {
      expect(outcome.error.kind).toBe('conflicting_decision');
      expect(outcome.request?.status).toBe('approved');
    }
  });
});

describe('fulfilment reconciliation', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockImplementation(
      ((_functions: unknown, name: string) => {
        return (...args: unknown[]) =>
          mockCallable({ __name: name, args });
      }) as typeof mockHttpsCallable
    );
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'owner-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('reconciles report when network fails but owner_fulfilled already matches', async () => {
    mockCallable.mockImplementation(async (call: { __name: string }) => {
      if (call.__name === 'reportBusinessOwnerCashFloatFulfilment') {
        throw Object.assign(new Error('deadline'), {
          code: 'functions/deadline-exceeded',
        });
      }
      if (call.__name === 'getBusinessOwnerCashFloatRequest') {
        return {
          data: {
            request: {
              ...LIST_ITEM,
              status: 'owner_fulfilled',
              decidedAt: '2026-12-05T11:00:00.000Z',
              decidedByOwnerId: 'TB-BOO-009901',
              ownerFulfilment: {
                deliveredFullAmount: true,
                amountNgwee: 10000,
                amount: '100.00',
                currency: 'ZMW',
                requestType: 'cash',
                method: 'physical_cash_handover',
                manualReference: 'desk-42',
                reportedAt: '2026-12-05T12:00:00.000Z',
                reportedByOwnerId: 'TB-BOO-009901',
                vendorType: null,
                vendorName: null,
                vendorCode: null,
              },
            },
          },
        };
      }
      throw new Error(`unexpected ${call.__name}`);
    });

    const outcome = await reportBusinessOwnerCashFloatFulfilmentWithReconcile(
      'TB-CFR-000001',
      { manualReference: 'desk-42' }
    );
    expect(outcome.kind).toBe('reconciled');
    if (outcome.kind === 'reconciled') {
      expect(outcome.request.status).toBe('owner_fulfilled');
    }
  });

  it('returns conflict without false success on conflicting_fulfilment', async () => {
    mockCallable.mockImplementation(async (call: { __name: string }) => {
      if (call.__name === 'reportBusinessOwnerCashFloatFulfilment') {
        throw Object.assign(
          new Error('A conflicting Owner fulfilment already exists.'),
          {
            code: 'functions/failed-precondition',
            details: {
              reason: 'conflicting_fulfilment',
              requestId: 'TB-CFR-000001',
              status: 'owner_fulfilled',
            },
          }
        );
      }
      if (call.__name === 'getBusinessOwnerCashFloatRequest') {
        return {
          data: {
            request: {
              ...LIST_ITEM,
              status: 'owner_fulfilled',
              decidedAt: '2026-12-05T11:00:00.000Z',
              decidedByOwnerId: 'TB-BOO-009901',
              ownerFulfilment: {
                deliveredFullAmount: true,
                amountNgwee: 10000,
                amount: '100.00',
                currency: 'ZMW',
                requestType: 'cash',
                method: 'physical_cash_handover',
                manualReference: 'other-ref',
                reportedAt: '2026-12-05T12:00:00.000Z',
                reportedByOwnerId: 'TB-BOO-009901',
                vendorType: null,
                vendorName: null,
                vendorCode: null,
              },
            },
          },
        };
      }
      throw new Error(`unexpected ${call.__name}`);
    });

    const outcome = await reportBusinessOwnerCashFloatFulfilmentWithReconcile(
      'TB-CFR-000001',
      { manualReference: 'desk-42' }
    );
    expect(outcome.kind).toBe('conflict');
    if (outcome.kind === 'conflict') {
      expect(outcome.error.kind).toBe('conflicting_fulfilment');
      expect(outcome.request?.status).toBe('owner_fulfilled');
    }
  });
});
