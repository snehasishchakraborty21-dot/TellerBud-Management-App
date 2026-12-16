import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);
const mockCurrentUser = vi.fn(() => ({ uid: 'sa-1' }));

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    mockHttpsCallable(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseFunctions: () => ({}),
  getFirebaseAuth: () => ({
    get currentUser() {
      return mockCurrentUser();
    },
  }),
}));

import { getAdminDashboardSummary } from './adminDashboardSummaryService';

const summaryPayload = {
  summary: {
    businessesActiveCount: {
      state: 'complete',
      count: 2,
      definition: 'Active businesses',
    },
    businessesSuspendedCount: {
      state: 'complete',
      count: 0,
      definition: 'Suspended businesses',
    },
    customersRegistrationIncompleteCount: {
      state: 'complete',
      count: 1,
      definition: 'incomplete',
    },
    customersRegistrationActiveCount: {
      state: 'complete',
      count: 3,
      definition: 'active',
    },
    cashPickupAwaitingAgentCount: {
      state: 'complete',
      count: 4,
      definition: 'awaiting_agent',
    },
    cashPickupAgentAssignedCount: {
      state: 'complete',
      count: 5,
      definition: 'agent_assigned',
    },
    cashPickupCompletedCount: {
      state: 'complete',
      count: 6,
      definition: 'completed',
    },
    cashPickupCancelledCount: {
      state: 'complete',
      count: 7,
      definition: 'cancelled',
    },
    cashPickupExpiredCount: {
      state: 'complete',
      count: 8,
      definition: 'expired',
    },
    cashPickupAssignedRequiringAttentionCount: {
      state: 'unavailable',
      reason: 'attention unavailable',
    },
    registeredAgentsPlatformCount: {
      state: 'unavailable',
      reason: 'agents unavailable',
    },
  },
};

describe('adminDashboardSummaryService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'sa-1' });
  });

  it('calls getAdminDashboardSummary with empty payload only', async () => {
    mockCallable.mockResolvedValue({ data: summaryPayload });
    const result = await getAdminDashboardSummary();
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'getAdminDashboardSummary'
    );
    expect(mockCallable).toHaveBeenCalledWith({});
    expect(result.summary.businessesActiveCount).toEqual({
      state: 'complete',
      count: 2,
      definition: 'Active businesses',
    });
    expect(result.summary.businessesSuspendedCount).toEqual({
      state: 'complete',
      count: 0,
      definition: 'Suspended businesses',
    });
  });

  it('maps unauthenticated when Firebase user is missing', async () => {
    mockCurrentUser.mockReturnValue(null);
    await expect(getAdminDashboardSummary()).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
