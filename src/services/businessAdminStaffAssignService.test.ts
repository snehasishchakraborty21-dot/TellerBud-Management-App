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

import { assignBusinessAdminStaffToBooth } from './businessAdminStaffAssignService';

const assignResponse = {
  staff: {
    staffId: 'TB-AGT-000001',
    firstName: 'Synth',
    lastName: 'BoothAgent',
    role: 'agent',
    status: 'Active',
    storeId: 'TB-STR-000002',
    boothId: 'TB-BTH-000003',
    assignmentVersion: 2,
    username: 'synth',
    email: 'secret@example.com',
    phone: '+260977000000',
    passcodeSet: true,
    authProvisioned: true,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  assignment: {
    assignmentId: 'asg-1',
    staffId: 'TB-AGT-000001',
    storeId: 'TB-STR-000002',
    boothId: 'TB-BTH-000003',
    storeName: 'Cairo Road',
    boothName: 'Booth B',
    isActive: true,
    reason: 'Relief',
    effectiveFrom: '2026-12-08T10:00:00.000Z',
    assignmentVersion: 2,
  },
  counts: {
    previousStoreId: 'TB-STR-000001',
    previousStoreAssignedStaffCount: 1,
    previousBoothId: 'TB-BTH-000001',
    previousBoothAssignedStaffCount: 0,
    storeId: 'TB-STR-000002',
    storeAssignedStaffCount: 2,
    boothId: 'TB-BTH-000003',
    boothAssignedStaffCount: 1,
  },
  created: true,
};

describe('assignBusinessAdminStaffToBooth', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'ba-auth-1' });
  });

  it('calls BA assign callable and never keeps passcode/authUid on staff view', async () => {
    mockCallable.mockResolvedValue({ data: assignResponse });
    const result = await assignBusinessAdminStaffToBooth({
      staffId: 'TB-AGT-000001',
      storeId: 'TB-STR-000002',
      boothId: 'TB-BTH-000003',
      reason: 'Relief',
      expectedAssignmentVersion: 1,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'assignBusinessAdminStaffToBooth'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      staffId: 'TB-AGT-000001',
      storeId: 'TB-STR-000002',
      boothId: 'TB-BTH-000003',
      reason: 'Relief',
      expectedAssignmentVersion: 1,
    });
    expect(
      mockHttpsCallable.mock.calls.some(
        (c) => c[1] === 'assignBusinessStaffToBooth'
      )
    ).toBe(false);
    expect(result.staff.storeName).toBe('Cairo Road');
    expect(result.staff.assignmentVersion).toBe(2);
    expect(JSON.stringify(result.staff)).not.toMatch(/passcodeSet|authUid/i);
  });

  it('omits expectedAssignmentVersion when not provided', async () => {
    mockCallable.mockResolvedValue({ data: assignResponse });
    await assignBusinessAdminStaffToBooth({
      staffId: 'TB-AGT-000001',
      storeId: 'TB-STR-000002',
      boothId: 'TB-BTH-000003',
    });
    expect(mockCallable).toHaveBeenCalledWith({
      staffId: 'TB-AGT-000001',
      storeId: 'TB-STR-000002',
      boothId: 'TB-BTH-000003',
    });
  });

  it('rejects BA staff ids and Owner-only targets', async () => {
    await expect(
      assignBusinessAdminStaffToBooth({
        staffId: 'TB-BAD-000001',
        storeId: 'TB-STR-000002',
        boothId: 'TB-BTH-000003',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
