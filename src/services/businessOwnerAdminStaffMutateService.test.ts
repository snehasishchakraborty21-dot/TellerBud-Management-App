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
  reloadBusinessAdminStaff,
  resetBusinessAdminStaffPasscode,
  setBusinessAdminStaffStatus,
  updateBusinessAdminStaff,
} from './businessOwnerAdminStaffMutateService';

const staff = {
  staffId: 'TB-BAD-000101',
  firstName: 'Mwape',
  lastName: 'Banda',
  username: 'mwape.banda',
  email: 'mwape@example.com',
  phone: null,
  role: 'business_admin',
  status: 'Active',
  storeId: null,
  boothId: null,
  assignmentVersion: 0,
  profileVersion: 2,
  passcodeSet: true,
  authProvisioned: false,
  createdAt: '2026-12-01T10:00:00.000Z',
};

describe('Owner Business Admin mutate services', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockListAll.mockReset();
    mockCurrentUser.mockReturnValue({ uid: 'owner-auth-1' });
  });

  it('updateBusinessAdminStaff calls Owner BA callable with expectedProfileVersion', async () => {
    mockCallable.mockResolvedValue({
      data: { staff: { ...staff, firstName: 'Updated' }, created: true },
    });
    const result = await updateBusinessAdminStaff({
      staffId: 'TB-BAD-000101',
      firstName: 'Updated',
      lastName: 'Banda',
      email: 'mwape@example.com',
      phone: null,
      expectedProfileVersion: 2,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'updateBusinessAdminStaff'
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
        String(c[1]).includes('Agent')
      )
    ).toBe(false);
  });

  it('rejects Agent staff IDs on Owner BA update path', async () => {
    await expect(
      updateBusinessAdminStaff({
        staffId: 'TB-AGT-000001',
        firstName: 'Nope',
        lastName: 'Agent',
        email: 'a@example.com',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('setBusinessAdminStaffStatus rejects Suspended and calls Owner status callable', async () => {
    await expect(
      setBusinessAdminStaffStatus({
        staffId: 'TB-BAD-000101',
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
    const result = await setBusinessAdminStaffStatus({
      staffId: 'TB-BAD-000101',
      status: 'Inactive',
      reason: 'Leave',
      expectedProfileVersion: 2,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'setBusinessAdminStaffStatus'
    );
    expect(result.staff.status).toBe('Inactive');
  });

  it('resetBusinessAdminStaffPasscode requires 5–12 digits and never returns passcode', async () => {
    await expect(
      resetBusinessAdminStaffPasscode({
        staffId: 'TB-BAD-000101',
        newPasscode: '1234',
        reason: 'Too short for BA',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    await expect(
      resetBusinessAdminStaffPasscode({
        staffId: 'TB-BAD-000101',
        newPasscode: '12345',
        reason: '  ',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    mockCallable.mockResolvedValue({
      data: {
        staffId: 'TB-BAD-000101',
        passcodeReset: true,
        profileVersion: 4,
      },
    });
    const result = await resetBusinessAdminStaffPasscode({
      staffId: 'TB-BAD-000101',
      newPasscode: '123456',
      reason: 'Lost device',
      expectedProfileVersion: 2,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'resetBusinessAdminStaffPasscode'
    );
    expect(JSON.stringify(result)).not.toMatch(/123456/);
    expect(result.passcodeReset).toBe(true);
  });

  it('reloadBusinessAdminStaff finds BA from Owner list', async () => {
    mockListAll.mockResolvedValue([staff]);
    const found = await reloadBusinessAdminStaff('TB-BAD-000101');
    expect(found.staffId).toBe('TB-BAD-000101');
    expect(mockListAll).toHaveBeenCalledWith({ role: 'business_admin' });
  });
});
