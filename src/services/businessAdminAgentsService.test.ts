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
  getBusinessAdminAgent,
  listBusinessAdminAgentsPage,
} from './businessAdminAgentsService';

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

describe('businessAdminAgentsService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'ba-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with optional status/pageSize/pageToken — never businessId or Owner callables', async () => {
    mockCallable.mockResolvedValue({
      data: { agents: [AGENT], nextPageToken: 'tok-2' },
    });
    const page = await listBusinessAdminAgentsPage({
      status: 'Active',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessAdminAgents'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      status: 'Active',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(page.agents).toHaveLength(1);
    expect(mockHttpsCallable.mock.calls.some((c) =>
      String(c[1]).includes('BusinessOwner')
    )).toBe(false);
  });

  it('rejects unsupported status filters and bad publicAgentId', async () => {
    await expect(
      listBusinessAdminAgentsPage({ status: 'Pending' as never })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    await expect(getBusinessAdminAgent('AGT-1')).rejects.toMatchObject({
      kind: 'invalid_argument',
    });
  });

  it('gets by publicAgentId only and maps not-found', async () => {
    mockCallable.mockResolvedValue({ data: { agent: AGENT } });
    await getBusinessAdminAgent('TB-AGT-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessAdminAgent'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      publicAgentId: 'TB-AGT-000001',
    });

    mockCallable.mockRejectedValue({
      code: 'functions/not-found',
      message: 'Agent was not found.',
    });
    await expect(getBusinessAdminAgent('TB-AGT-009999')).rejects.toMatchObject({
      kind: 'not_found',
    });
  });
});
