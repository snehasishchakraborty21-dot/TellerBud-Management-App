import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);
const mockCurrentUser = vi.fn(() => ({ uid: 'ba-auth-1' }));
const mockListStaff = vi.fn();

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

vi.mock('./businessAdminStaffService', () => ({
  listBusinessAdminStaffPage: (...args: unknown[]) => mockListStaff(...args),
}));

import {
  assignBusinessAdminDeviceToAgent,
  listEligibleBusinessAdminAgentsForDeviceAssign,
  reassignBusinessAdminDeviceToAgent,
  unmapBusinessAdminDevice,
} from './businessAdminDevicesMutateService';

const assignedDevice = {
  deviceId: 'TB-DEV-000001',
  deviceName: 'Cairo POS 1',
  deviceModel: 'Sunmi P2',
  deviceType: 'POS Terminal',
  imei1: '860000000000001',
  serialNumber: 'SN-000001',
  status: 'Assigned',
  assignedStaffId: 'TB-AGT-000001',
  assignedStaffName: 'Synth BoothAgent',
  activeDeviceAssignmentId: 'TB-DAS-000010',
  placementVerified: true,
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  boothId: 'TB-BTH-000001',
  boothName: 'Counter 1',
  registeredAt: '2026-08-14T10:00:00.000Z',
  updatedAt: '2026-08-14T12:00:00.000Z',
};

const assignment = {
  assignmentId: 'TB-DAS-000010',
  deviceId: 'TB-DEV-000001',
  businessId: 'biz-1',
  staffId: 'TB-AGT-000001',
  staffName: 'Synth BoothAgent',
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  boothId: 'TB-BTH-000001',
  boothName: 'Counter 1',
  isActive: true,
  reason: null,
  effectiveFrom: '2026-08-14T12:00:00.000Z',
  effectiveTo: null,
};

describe('BA device mutate services', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockListStaff.mockReset();
    mockCurrentUser.mockReturnValue({ uid: 'ba-auth-1' });
  });

  it('assignBusinessAdminDeviceToAgent calls BA-only callable', async () => {
    mockCallable.mockResolvedValue({
      data: {
        device: assignedDevice,
        assignment,
        created: true,
      },
    });
    const result = await assignBusinessAdminDeviceToAgent({
      deviceId: 'TB-DEV-000001',
      staffId: 'TB-AGT-000001',
      reason: 'Day shift',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'assignBusinessAdminDeviceToAgent'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      deviceId: 'TB-DEV-000001',
      staffId: 'TB-AGT-000001',
      reason: 'Day shift',
    });
    expect(result.created).toBe(true);
    expect(result.device.activeDeviceAssignmentId).toBe('TB-DAS-000010');
    expect(
      mockHttpsCallable.mock.calls.some(
        (c) => c[1] === 'assignBusinessDeviceToAgent'
      )
    ).toBe(false);
  });

  it('reassign requires expectedAssignmentId and never guesses', async () => {
    await expect(
      reassignBusinessAdminDeviceToAgent({
        deviceId: 'TB-DEV-000001',
        expectedAssignmentId: '',
        staffId: 'TB-AGT-000002',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    mockCallable.mockResolvedValue({
      data: {
        device: {
          ...assignedDevice,
          assignedStaffId: 'TB-AGT-000002',
          activeDeviceAssignmentId: 'TB-DAS-000011',
        },
        assignment: {
          ...assignment,
          assignmentId: 'TB-DAS-000011',
          staffId: 'TB-AGT-000002',
        },
        closedAssignment: {
          ...assignment,
          isActive: false,
          effectiveTo: '2026-08-14T13:00:00.000Z',
        },
        created: true,
      },
    });
    const result = await reassignBusinessAdminDeviceToAgent({
      deviceId: 'TB-DEV-000001',
      expectedAssignmentId: 'TB-DAS-000010',
      staffId: 'TB-AGT-000002',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'reassignBusinessAdminDeviceToAgent'
    );
    expect(result.assignment.assignmentId).toBe('TB-DAS-000011');
  });

  it('unmapBusinessAdminDevice uses BA unmap callable', async () => {
    mockCallable.mockResolvedValue({
      data: {
        device: {
          ...assignedDevice,
          status: 'Unmapped',
          assignedStaffId: null,
          assignedStaffName: null,
          activeDeviceAssignmentId: null,
          storeId: null,
          storeName: null,
          boothId: null,
          boothName: null,
        },
        closedAssignment: {
          ...assignment,
          isActive: false,
          effectiveTo: '2026-08-14T14:00:00.000Z',
        },
        created: false,
      },
    });
    const result = await unmapBusinessAdminDevice({
      deviceId: 'TB-DEV-000001',
      expectedAssignmentId: 'TB-DAS-000010',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'unmapBusinessAdminDevice'
    );
    expect(result.created).toBe(false);
    expect(result.device.status).toBe('Unmapped');
    expect(
      mockHttpsCallable.mock.calls.some((c) => c[1] === 'unmapBusinessDevice')
    ).toBe(false);
  });

  it('lists only Active Agents with Store/Booth placement', async () => {
    mockListStaff.mockResolvedValue({
      staff: [
        {
          staffId: 'TB-AGT-000001',
          firstName: 'Eligible',
          lastName: 'Agent',
          role: 'agent',
          status: 'Active',
          storeId: 'TB-STR-000001',
          boothId: 'TB-BTH-000001',
          storeName: 'Cairo',
          boothName: 'A',
          assignmentVersion: 1,
          profileVersion: 1,
          email: null,
          phone: null,
          createdAt: null,
        },
        {
          staffId: 'TB-AGT-000002',
          firstName: 'No',
          lastName: 'Booth',
          role: 'agent',
          status: 'Active',
          storeId: null,
          boothId: null,
          storeName: null,
          boothName: null,
          assignmentVersion: 0,
          profileVersion: 0,
          email: null,
          phone: null,
          createdAt: null,
        },
        {
          staffId: 'TB-BAD-000001',
          firstName: 'Branch',
          lastName: 'Admin',
          role: 'business_admin',
          status: 'Active',
          storeId: null,
          boothId: null,
          storeName: null,
          boothName: null,
          assignmentVersion: 0,
          profileVersion: 0,
          email: null,
          phone: null,
          createdAt: null,
        },
      ],
      nextPageToken: null,
    });
    const agents = await listEligibleBusinessAdminAgentsForDeviceAssign();
    expect(agents).toHaveLength(1);
    expect(agents[0].staffId).toBe('TB-AGT-000001');
    expect(mockListStaff).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'agent',
        status: 'Active',
      })
    );
  });
});
