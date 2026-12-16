/** @vitest-environment jsdom */
import React from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockAssign = vi.fn();
const mockReassign = vi.fn();
const mockUnmap = vi.fn();
const mockListEligible = vi.fn();
const mockGetDevice = vi.fn();

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_admin',
    authSource: 'firebase' as const,
    uid: 'ba-uid-1',
    businessAdminId: 'TB-BAD-000001',
    businessId: 'biz-1',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../../services/businessAdminDevicesMutateService', () => ({
  assignBusinessAdminDeviceToAgent: (...args: unknown[]) => mockAssign(...args),
  reassignBusinessAdminDeviceToAgent: (...args: unknown[]) =>
    mockReassign(...args),
  unmapBusinessAdminDevice: (...args: unknown[]) => mockUnmap(...args),
  listEligibleBusinessAdminAgentsForDeviceAssign: (...args: unknown[]) =>
    mockListEligible(...args),
}));

vi.mock('../../services/businessAdminDevicesService', () => ({
  getBusinessAdminDevice: (...args: unknown[]) => mockGetDevice(...args),
}));

import type { BusinessAdminDeviceView } from '../../types/businessAdminDevices';
import { BusinessAdminDeviceMutationModal } from './BusinessAdminDeviceMutationModal';

const availableDevice: BusinessAdminDeviceView = {
  deviceId: 'TB-DEV-000001',
  deviceName: 'Cairo POS 1',
  deviceModel: 'Sunmi P2',
  deviceType: 'POS Terminal',
  imei1: '860000000000001',
  serialNumber: 'SN-000001',
  status: 'Available',
  assignedStaffId: null,
  assignedStaffName: null,
  activeDeviceAssignmentId: null,
  placementVerified: false,
  placement: null,
  registeredAt: '2026-08-14T10:00:00.000Z',
  updatedAt: '2026-08-14T11:00:00.000Z',
};

const assignedDevice: BusinessAdminDeviceView = {
  ...availableDevice,
  status: 'Assigned',
  assignedStaffId: 'TB-AGT-000001',
  assignedStaffName: 'Synth BoothAgent',
  activeDeviceAssignmentId: 'TB-DAS-000010',
  placementVerified: true,
  placement: {
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: 'TB-BTH-000001',
    boothName: 'Counter 1',
  },
};

const eligibleAgent = {
  staffId: 'TB-AGT-000002',
  firstName: 'Other',
  lastName: 'Agent',
  role: 'agent',
  status: 'Active',
  storeId: 'TB-STR-000002',
  boothId: 'TB-BTH-000002',
  storeName: 'Kabulonga',
  boothName: 'Booth B',
  assignmentVersion: 1,
  profileVersion: 1,
  email: null,
  phone: null,
  createdAt: null,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.currentUser = {
    role: 'business_admin',
    authSource: 'firebase',
    uid: 'ba-uid-1',
    businessAdminId: 'TB-BAD-000001',
    businessId: 'biz-1',
  };
});

beforeEach(() => {
  mockListEligible.mockResolvedValue([eligibleAgent]);
  mockGetDevice.mockResolvedValue({ device: assignedDevice });
});

describe('BusinessAdminDeviceMutationModal assign', () => {
  it('assigns with confirmation, blocks duplicate taps, uses BA actor label', async () => {
    const onSuccess = vi.fn();
    let resolveAssign: (v: unknown) => void = () => undefined;
    mockAssign.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAssign = resolve;
        })
    );

    render(
      <BusinessAdminDeviceMutationModal
        mode="assign"
        device={availableDevice}
        onClose={vi.fn()}
        onSuccess={onSuccess}
      />
    );

    await waitFor(() => {
      expect(mockListEligible).toHaveBeenCalled();
    });
    expect(screen.getByText(/Acting as TB-BAD-000001/i)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Business Owner/i);

    fireEvent.click(screen.getByRole('checkbox'));
    const form = screen.getByRole('button', { name: /^Assign$/i }).closest(
      'form'
    )!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => expect(mockAssign).toHaveBeenCalledTimes(1));
    expect(mockAssign).toHaveBeenCalledWith(
      expect.objectContaining({
        deviceId: 'TB-DEV-000001',
        staffId: 'TB-AGT-000002',
      })
    );

    resolveAssign({
      device: {
        ...assignedDevice,
        assignedStaffId: 'TB-AGT-000002',
        assignedStaffName: 'Other Agent',
        activeDeviceAssignmentId: 'TB-DAS-000020',
      },
      assignment: {},
      created: true,
    });
    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ assignedStaffId: 'TB-AGT-000002' }),
        true
      );
    });
  });
});

describe('BusinessAdminDeviceMutationModal reassign', () => {
  it('sends expectedAssignmentId and reloads on stale abort', async () => {
    mockReassign.mockRejectedValue({
      kind: 'aborted',
      message: 'Device assignment changed since this request was prepared.',
      details: { reason: 'stale_device_assignment' },
    });
    mockGetDevice.mockResolvedValue({
      device: {
        ...assignedDevice,
        activeDeviceAssignmentId: 'TB-DAS-000099',
      },
    });

    render(
      <BusinessAdminDeviceMutationModal
        mode="reassign"
        device={assignedDevice}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    );
    await waitFor(() => expect(mockListEligible).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.submit(
      screen.getByRole('button', { name: /^Reassign$/i }).closest('form')!
    );

    await waitFor(() => {
      expect(mockReassign).toHaveBeenCalledWith(
        expect.objectContaining({
          expectedAssignmentId: 'TB-DAS-000010',
          staffId: 'TB-AGT-000002',
        })
      );
    });
    await waitFor(() => {
      expect(screen.getByText(/stale or conflicting/i)).toBeTruthy();
    });
    expect(mockGetDevice).toHaveBeenCalledWith('TB-DEV-000001');
  });
});

describe('BusinessAdminDeviceMutationModal unmap', () => {
  it('reconciles ambiguous network by rereading detail, not list', async () => {
    const onSuccess = vi.fn();
    mockUnmap.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'network unavailable',
    });
    mockGetDevice.mockResolvedValue({
      device: {
        ...assignedDevice,
        status: 'Unmapped',
        assignedStaffId: null,
        assignedStaffName: null,
        activeDeviceAssignmentId: null,
        placementVerified: false,
        placement: null,
      },
    });

    render(
      <BusinessAdminDeviceMutationModal
        mode="unmap"
        device={assignedDevice}
        onClose={vi.fn()}
        onSuccess={onSuccess}
      />
    );

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.submit(
      screen.getByRole('button', { name: /^Unmap$/i }).closest('form')!
    );

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'Unmapped', assignedStaffId: null }),
        false
      );
    });
    expect(mockGetDevice).toHaveBeenCalled();
  });

  it('discards success after session switch', async () => {
    let resolveUnmap: (v: unknown) => void = () => undefined;
    mockUnmap.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUnmap = resolve;
        })
    );
    const onSuccess = vi.fn();
    const { rerender } = render(
      <BusinessAdminDeviceMutationModal
        mode="unmap"
        device={assignedDevice}
        onClose={vi.fn()}
        onSuccess={onSuccess}
      />
    );
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.submit(
      screen.getByRole('button', { name: /^Unmap$/i }).closest('form')!
    );
    await waitFor(() => expect(mockUnmap).toHaveBeenCalled());

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'ba-uid-2',
      businessId: 'biz-2',
    };
    rerender(
      <BusinessAdminDeviceMutationModal
        mode="unmap"
        device={assignedDevice}
        onClose={vi.fn()}
        onSuccess={onSuccess}
      />
    );

    resolveUnmap({
      device: { ...assignedDevice, status: 'Unmapped', assignedStaffId: null },
      closedAssignment: {},
      created: true,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
