import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);
const mockCurrentUser = vi.fn(() => ({ uid: 'ba-auth-1' }));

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

import { createBusinessAdminAgentStaff } from './businessAdminAgentStaffCreateService';

describe('createBusinessAdminAgentStaff service', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'ba-auth-1' });
  });

  it('calls BA create callable only with Agent payload', async () => {
    mockCallable.mockResolvedValue({
      data: {
        staff: {
          staffId: 'TB-AGT-000042',
          firstName: 'Mwape',
          lastName: 'Banda',
          role: 'agent',
          status: 'Active',
          storeId: null,
          boothId: null,
          assignmentVersion: 0,
          createdAt: '2026-12-08T10:00:00.000Z',
          email: 'secret@example.com',
        },
        created: true,
      },
    });

    const result = await createBusinessAdminAgentStaff({
      firstName: 'Mwape',
      lastName: 'Banda',
      email: 'mwape@example.com',
      passcode: '0123',
      idempotencyKey: 'baagt_abcdefgh',
    });

    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'createBusinessAdminAgentStaff'
    );
    expect(
      mockHttpsCallable.mock.calls.some((c) => c[1] === 'createBusinessStaff')
    ).toBe(false);
    expect(mockCallable).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Mwape',
        lastName: 'Banda',
        email: 'mwape@example.com',
        passcode: '0123',
        idempotencyKey: 'baagt_abcdefgh',
      })
    );
    const sent = mockCallable.mock.calls[0][0] as Record<string, unknown>;
    expect(sent).not.toHaveProperty('role');
    expect(sent).not.toHaveProperty('businessId');
    expect(result.staff.staffId).toBe('TB-AGT-000042');
    expect(result.created).toBe(true);
  });

  it('treats created:false idempotent replay as success payload', async () => {
    mockCallable.mockResolvedValue({
      data: {
        staff: {
          staffId: 'TB-AGT-000042',
          firstName: 'Mwape',
          lastName: 'Banda',
          role: 'agent',
          status: 'Active',
          storeId: null,
          boothId: null,
          assignmentVersion: 0,
          createdAt: '2026-12-08T10:00:00.000Z',
        },
        created: false,
      },
    });
    const result = await createBusinessAdminAgentStaff({
      firstName: 'Mwape',
      lastName: 'Banda',
      email: 'mwape@example.com',
      passcode: '0123',
      idempotencyKey: 'baagt_abcdefgh',
    });
    expect(result.created).toBe(false);
    expect(result.staff.staffId).toBe('TB-AGT-000042');
  });
});
