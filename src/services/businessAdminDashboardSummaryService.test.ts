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

import { getBusinessAdminDashboardSummary } from './businessAdminDashboardSummaryService';

const SUMMARY = {
  registeredAgentCount: 3,
  openWorkShiftCount: { state: 'complete', count: 0, reason: null },
  assignedCashPickupAgentAssignedCount: {
    state: 'complete',
    count: 1,
    reason: null,
  },
  ownerCashFloatPendingReviewCount: {
    state: 'complete',
    count: 2,
    reason: null,
  },
  ownerCashFloatOwnerFulfilledCount: {
    state: 'complete',
    count: 0,
    reason: null,
  },
  peerCashFloatSearchingCount: { state: 'complete', count: 0, reason: null },
  peerCashFloatMatchedCount: { state: 'complete', count: 0, reason: null },
  peerCashFloatInProgressCount: { state: 'complete', count: 0, reason: null },
};

describe('businessAdminDashboardSummaryService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'ba-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('calls getBusinessAdminDashboardSummary with empty payload — never Owner/SA/mock', async () => {
    mockCallable.mockResolvedValue({ data: { summary: SUMMARY } });
    const res = await getBusinessAdminDashboardSummary();
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessAdminDashboardSummary'
    );
    expect(mockCallable).toHaveBeenCalledWith({});
    expect(res.summary.registeredAgentCount.count).toBe(3);
    expect(res.summary.openAttendanceShifts.count).toBe(0);
    expect(res.summary.assignedCashPickup.count).toBe(1);
    expect(res.summary.businessId).toBe('');
    expect(res.summary.businessName).toBeNull();

    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names).not.toContain('getBusinessOwnerDashboardSummary');
    expect(names).not.toContain('getOperationalMetrics');
    expect(names).not.toContain('listAllBusinessOwnerCashFloatRequests');
    expect(names).not.toContain('getBusinessAdminBusinessProfile');
  });

  it('accepts an empty business with valid zero counts', async () => {
    mockCallable.mockResolvedValue({
      data: {
        summary: {
          registeredAgentCount: 0,
          openWorkShiftCount: { state: 'complete', count: 0 },
          assignedCashPickupAgentAssignedCount: { state: 'complete', count: 0 },
          ownerCashFloatPendingReviewCount: { state: 'complete', count: 0 },
          ownerCashFloatOwnerFulfilledCount: { state: 'complete', count: 0 },
          peerCashFloatSearchingCount: { state: 'complete', count: 0 },
          peerCashFloatMatchedCount: { state: 'complete', count: 0 },
          peerCashFloatInProgressCount: { state: 'complete', count: 0 },
        },
      },
    });
    const res = await getBusinessAdminDashboardSummary();
    expect(res.summary.registeredAgentCount).toEqual({
      state: 'complete',
      count: 0,
      reason: null,
    });
    expect(res.summary.openAttendanceShifts.count).toBe(0);
    expect(res.summary.peerLiquidityInProgress.count).toBe(0);
  });

  it('rejects a malformed summary response instead of showing zero', async () => {
    mockCallable.mockResolvedValue({
      data: {
        summary: {
          ...SUMMARY,
          registeredAgentCount: -1,
        },
      },
    });
    await expect(getBusinessAdminDashboardSummary()).rejects.toMatchObject({
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminDashboardSummary response.',
    });

    mockCallable.mockResolvedValue({
      data: {
        summary: {
          registeredAgentCount: 3,
          openAttendanceShifts: { state: 'complete', count: 0 },
        },
      },
    });
    await expect(getBusinessAdminDashboardSummary()).rejects.toMatchObject({
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminDashboardSummary response.',
    });
  });

  it('requires a signed-in session', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: null });
    await expect(getBusinessAdminDashboardSummary()).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });
});
