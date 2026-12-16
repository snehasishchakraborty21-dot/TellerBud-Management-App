import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockCallable,
  mockHttpsCallable,
  mockGetFirebaseAuth,
  mockIsFirebaseClientConfigured,
} = vi.hoisted(() => {
  const mockCallable = vi.fn();
  const mockHttpsCallable = vi.fn(
    (_functions: unknown, _name: string) => mockCallable
  );
  return {
    mockCallable,
    mockHttpsCallable,
    mockGetFirebaseAuth: vi.fn(() => ({ currentUser: { uid: 'ba-uid' } })),
    mockIsFirebaseClientConfigured: vi.fn(() => true),
  };
});

vi.mock('firebase/functions', () => ({ httpsCallable: mockHttpsCallable }));
vi.mock('../lib/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
  getFirebaseFunctions: () => ({ region: 'us-central1' }),
  isFirebaseClientConfigured: () => mockIsFirebaseClientConfigured(),
}));

import { provisionBusinessAdminAgentAuth } from './businessAdminAgentAuthProvisionService';

const staff = {
  staffId: 'TB-AGT-000001',
  firstName: 'Synth',
  lastName: 'Agent',
  role: 'agent',
  status: 'Active',
  storeId: 'TB-STR-279101',
  boothId: 'TB-BTH-279101',
  storeName: null,
  boothName: null,
  assignmentVersion: 1,
  profileVersion: 1,
  email: null,
  phone: null,
  authProvisioned: true,
  createdAt: '2026-12-01T00:00:00.000Z',
};

describe('provisionBusinessAdminAgentAuth service', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'ba-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('calls provisionBusinessAdminAgentAuth with { staffId } only', async () => {
    mockCallable.mockResolvedValue({
      data: {
        staffId: 'TB-AGT-000001',
        publicAgentId: 'TB-AGT-000001',
        businessId: 'TB-BIZ-279101',
        storeId: 'TB-STR-279101',
        boothId: 'TB-BTH-279101',
        authProvisioned: true,
        created: true,
        staff,
      },
    });

    const result = await provisionBusinessAdminAgentAuth({
      staffId: 'TB-AGT-000001',
    });

    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'provisionBusinessAdminAgentAuth'
    );
    expect(mockCallable.mock.calls[0][0]).toEqual({ staffId: 'TB-AGT-000001' });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('role');
    expect(result.publicAgentId).toBe('TB-AGT-000001');
    expect(result.created).toBe(true);
    expect(result.staff.authProvisioned).toBe(true);
    expect(JSON.stringify(result)).not.toMatch(/authUid/i);
  });

  it('rejects non-Agent staff IDs before calling Functions', async () => {
    await expect(
      provisionBusinessAdminAgentAuth({ staffId: 'TB-BAD-000001' })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('maps denied/unauthenticated errors safely', async () => {
    mockCallable.mockRejectedValue({
      code: 'functions/permission-denied',
      message: 'denied',
    });
    await expect(
      provisionBusinessAdminAgentAuth({ staffId: 'TB-AGT-000001' })
    ).rejects.toMatchObject({ kind: 'permission' });
  });
});
