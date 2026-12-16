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

import {
  resetBusinessAdminAgentStaffPasscode,
  setBusinessAdminAgentStaffStatus,
  updateBusinessAdminAgentStaff,
} from './businessAdminAgentStaffMutateService';

const staff = {
  staffId: 'TB-AGT-000001',
  firstName: 'Synth',
  lastName: 'BoothAgent',
  role: 'agent',
  status: 'Active',
  storeId: null,
  boothId: null,
  storeName: null,
  boothName: null,
  assignmentVersion: 0,
  profileVersion: 2,
  email: 'synth@example.com',
  phone: null,
  authProvisioned: false,
  createdAt: '2026-12-01T10:00:00.000Z',
};

describe('BA Agent mutate services', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'ba-auth-1' });
  });

  it('updateBusinessAdminAgentStaff sends expectedProfileVersion when provided', async () => {
    mockCallable.mockResolvedValue({
      data: { staff: { ...staff, firstName: 'Updated' }, created: true },
    });
    const result = await updateBusinessAdminAgentStaff({
      staffId: 'TB-AGT-000001',
      firstName: 'Updated',
      lastName: 'BoothAgent',
      email: 'synth@example.com',
      phone: null,
      expectedProfileVersion: 2,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'updateBusinessAdminAgentStaff'
    );
    expect(mockCallable).toHaveBeenCalledWith(
      expect.objectContaining({
        staffId: 'TB-AGT-000001',
        firstName: 'Updated',
        expectedProfileVersion: 2,
        phone: null,
      })
    );
    expect(result.created).toBe(true);
    expect(result.staff.firstName).toBe('Updated');
  });

  it('treats created:false as confirmed idempotent update only when returned', async () => {
    mockCallable.mockResolvedValue({
      data: { staff, created: false },
    });
    const result = await updateBusinessAdminAgentStaff({
      staffId: 'TB-AGT-000001',
      firstName: 'Synth',
      lastName: 'BoothAgent',
      email: 'synth@example.com',
    });
    expect(result.created).toBe(false);
  });

  it('setBusinessAdminAgentStaffStatus rejects Suspended target', async () => {
    await expect(
      setBusinessAdminAgentStaffStatus({
        staffId: 'TB-AGT-000001',
        // @ts-expect-error intentional invalid BA transition
        status: 'Suspended',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('setBusinessAdminAgentStaffStatus calls BA status callable', async () => {
    mockCallable.mockResolvedValue({
      data: {
        staff: { ...staff, status: 'Inactive', profileVersion: 3 },
        created: true,
      },
    });
    const result = await setBusinessAdminAgentStaffStatus({
      staffId: 'TB-AGT-000001',
      status: 'Inactive',
      reason: 'Leave of absence',
      expectedProfileVersion: 2,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'setBusinessAdminAgentStaffStatus'
    );
    expect(result.staff.status).toBe('Inactive');
    expect(result.created).toBe(true);
  });

  it('resetBusinessAdminAgentStaffPasscode requires reason and four digits', async () => {
    await expect(
      resetBusinessAdminAgentStaffPasscode({
        staffId: 'TB-AGT-000001',
        newPasscode: '12',
        reason: 'Lost device',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    await expect(
      resetBusinessAdminAgentStaffPasscode({
        staffId: 'TB-AGT-000001',
        newPasscode: '1234',
        reason: '   ',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    mockCallable.mockResolvedValue({
      data: {
        staffId: 'TB-AGT-000001',
        passcodeReset: true,
        profileVersion: 4,
      },
    });
    const result = await resetBusinessAdminAgentStaffPasscode({
      staffId: 'TB-AGT-000001',
      newPasscode: '1234',
      reason: 'Lost device',
      expectedProfileVersion: 2,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'resetBusinessAdminAgentStaffPasscode'
    );
    const payload = mockCallable.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.newPasscode).toBe('1234');
    expect(JSON.stringify(result)).not.toMatch(/1234/);
    expect(result.passcodeReset).toBe(true);
  });

  it('never calls Owner mutators', async () => {
    mockCallable.mockResolvedValue({
      data: { staff, created: true },
    });
    await updateBusinessAdminAgentStaff({
      staffId: 'TB-AGT-000001',
      firstName: 'Synth',
      lastName: 'BoothAgent',
      email: 'synth@example.com',
    });
    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names.every((n) => String(n).startsWith('updateBusinessAdmin'))).toBe(
      true
    );
    expect(names.some((n) => /owner|Owner/i.test(String(n)))).toBe(false);
  });
});
