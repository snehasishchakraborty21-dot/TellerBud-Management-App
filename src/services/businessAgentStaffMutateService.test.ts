import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);
const mockCurrentUser = vi.fn(() => ({ uid: 'owner-auth-1' }));
const mockListAll = vi.fn();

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

vi.mock('./businessStaffService', () => ({
  listAllBusinessStaff: (...args: unknown[]) => mockListAll(...args),
}));

import {
  reloadBusinessAgentStaff,
  resetBusinessAgentStaffPasscode,
  setBusinessAgentStaffStatus,
  updateBusinessAgentStaff,
} from './businessAgentStaffMutateService';

const staff = {
  staffId: 'TB-AGT-000001',
  firstName: 'Synth',
  lastName: 'BoothAgent',
  username: 'synth.agent',
  email: 'synth@example.com',
  phone: null,
  role: 'agent',
  status: 'Active',
  storeId: null,
  boothId: null,
  assignmentVersion: 0,
  profileVersion: 2,
  passcodeSet: true,
  authProvisioned: false,
  createdAt: '2026-12-01T10:00:00.000Z',
};

describe('Owner Agent mutate services', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockListAll.mockReset();
    mockCurrentUser.mockReturnValue({ uid: 'owner-auth-1' });
  });

  it('updateBusinessAgentStaff calls Owner-only callable with expectedProfileVersion', async () => {
    mockCallable.mockResolvedValue({
      data: { staff: { ...staff, firstName: 'Updated' }, created: true },
    });
    const result = await updateBusinessAgentStaff({
      staffId: 'TB-AGT-000001',
      firstName: 'Updated',
      lastName: 'BoothAgent',
      email: 'synth@example.com',
      phone: null,
      expectedProfileVersion: 2,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'updateBusinessAgentStaff'
    );
    expect(mockCallable).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Updated',
        expectedProfileVersion: 2,
      })
    );
    expect(result.created).toBe(true);
    expect(
      mockHttpsCallable.mock.calls.some((c) =>
        String(c[1]).includes('BusinessAdmin')
      )
    ).toBe(false);
  });

  it('treats created:false as confirmed idempotent update only when returned', async () => {
    mockCallable.mockResolvedValue({ data: { staff, created: false } });
    const result = await updateBusinessAgentStaff({
      staffId: 'TB-AGT-000001',
      firstName: 'Synth',
      lastName: 'BoothAgent',
      email: 'synth@example.com',
    });
    expect(result.created).toBe(false);
  });

  it('setBusinessAgentStaffStatus rejects Suspended and calls Owner status callable', async () => {
    await expect(
      setBusinessAgentStaffStatus({
        staffId: 'TB-AGT-000001',
        // @ts-expect-error intentional invalid Owner transition
        status: 'Suspended',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    mockCallable.mockResolvedValue({
      data: {
        staff: { ...staff, status: 'Inactive', profileVersion: 3 },
        created: true,
      },
    });
    const result = await setBusinessAgentStaffStatus({
      staffId: 'TB-AGT-000001',
      status: 'Inactive',
      reason: 'Leave',
      expectedProfileVersion: 2,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'setBusinessAgentStaffStatus'
    );
    expect(result.staff.status).toBe('Inactive');
  });

  it('resetBusinessAgentStaffPasscode requires reason and never returns passcode', async () => {
    await expect(
      resetBusinessAgentStaffPasscode({
        staffId: 'TB-AGT-000001',
        newPasscode: '1234',
        reason: '  ',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    mockCallable.mockResolvedValue({
      data: {
        staffId: 'TB-AGT-000001',
        passcodeReset: true,
        profileVersion: 4,
      },
    });
    const result = await resetBusinessAgentStaffPasscode({
      staffId: 'TB-AGT-000001',
      newPasscode: '1234',
      reason: 'Lost device',
      expectedProfileVersion: 2,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'resetBusinessAgentStaffPasscode'
    );
    expect(JSON.stringify(result)).not.toMatch(/1234/);
    expect(result.passcodeReset).toBe(true);
  });

  it('reloadBusinessAgentStaff finds Agent from Owner list', async () => {
    mockListAll.mockResolvedValue([staff]);
    const found = await reloadBusinessAgentStaff('TB-AGT-000001');
    expect(found.staffId).toBe('TB-AGT-000001');
    expect(mockListAll).toHaveBeenCalledWith({ role: 'agent' });
  });
});
