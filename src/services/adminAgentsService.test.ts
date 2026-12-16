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

import { getAdminAgent, listAdminAgentsPage } from './adminAgentsService';

const AGENT = {
  publicAgentId: 'TB-AGT-000001',
  displayName: 'Synth BoothAgent',
  accountStatus: 'Active',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Counter 1',
  authProvisioned: true,
  createdAt: '2026-12-01T10:00:00.000Z',
  availabilityPreference: true,
  availabilityUpdatedAt: '2026-12-06T08:00:00.000Z',
  effectiveAvailable: true,
  openShift: null,
};

describe('adminAgentsService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'sa-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with required businessId plus optional status/pageToken', async () => {
    mockCallable.mockResolvedValue({
      data: { agents: [AGENT], nextPageToken: 'tok-2' },
    });
    const page = await listAdminAgentsPage({
      businessId: 'TB-BIZ-000001',
      status: 'Active',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listAdminAgents'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      businessId: 'TB-BIZ-000001',
      status: 'Active',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(page.agents).toHaveLength(1);
  });

  it('rejects missing/invalid businessId and unsupported status', async () => {
    await expect(
      listAdminAgentsPage({ businessId: 'BIZ-DEMO' })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    await expect(
      listAdminAgentsPage({
        businessId: 'TB-BIZ-000001',
        status: 'Pending' as never,
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
  });

  it('gets by businessId + publicAgentId and maps not-found', async () => {
    mockCallable.mockResolvedValue({ data: { agent: AGENT } });
    await getAdminAgent({
      businessId: 'TB-BIZ-000001',
      publicAgentId: 'TB-AGT-000001',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getAdminAgent'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      businessId: 'TB-BIZ-000001',
      publicAgentId: 'TB-AGT-000001',
    });

    mockCallable.mockRejectedValue({
      code: 'functions/not-found',
      message: 'Agent was not found.',
    });
    await expect(
      getAdminAgent({
        businessId: 'TB-BIZ-000001',
        publicAgentId: 'TB-AGT-009999',
      })
    ).rejects.toMatchObject({ kind: 'not_found' });
  });

  it('never calls Owner Agent callables', async () => {
    mockCallable.mockResolvedValue({
      data: { agents: [], nextPageToken: null },
    });
    await listAdminAgentsPage({ businessId: 'TB-BIZ-000001' });
    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names).not.toContain('listBusinessOwnerAgents');
    expect(names).not.toContain('getBusinessOwnerAgent');
    expect(names).not.toContain('listAdminBusinessAgents');
  });
});
