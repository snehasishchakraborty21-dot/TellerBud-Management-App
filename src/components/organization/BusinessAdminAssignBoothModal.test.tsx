/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

const mockAssign = vi.fn();
const mockGetStaff = vi.fn();
const mockListStores = vi.fn();
const mockListBooths = vi.fn();

vi.mock('../../services/businessAdminStaffAssignService', () => ({
  assignBusinessAdminStaffToBooth: (...args: unknown[]) => mockAssign(...args),
}));

vi.mock('../../services/businessAdminStaffService', () => ({
  getBusinessAdminStaff: (...args: unknown[]) => mockGetStaff(...args),
}));

vi.mock('../../services/businessAdminStoresService', () => ({
  listBusinessAdminStoresPage: (...args: unknown[]) => mockListStores(...args),
}));

vi.mock('../../services/businessAdminBoothsService', () => ({
  listBusinessAdminBoothsPage: (...args: unknown[]) => mockListBooths(...args),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_admin',
    authSource: 'firebase' as const,
    uid: 'ba-1',
    businessAdminId: 'TB-BAD-000001',
    businessId: 'TB-BIZ-009901',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { BusinessAdminAssignBoothModal } from './BusinessAdminAssignBoothModal';
import type { BusinessAdminStaffView } from '../../types/businessAdminStaff';

const unassignedAgent: BusinessAdminStaffView = {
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
  profileVersion: 0,
  email: 'synth@example.com',
  phone: null,
  authProvisioned: false,
  createdAt: '2026-12-01T10:00:00.000Z',
};

const assignedAgent: BusinessAdminStaffView = {
  ...unassignedAgent,
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Booth A',
  assignmentVersion: 1,
};

function stubCatalog() {
  mockListStores.mockResolvedValue({
    stores: [
      {
        storeId: 'TB-STR-000001',
        storeName: 'Cairo Road',
        storeNumber: '01',
        storeCode: 'CR',
        cityId: null,
        cityName: null,
        province: null,
        physicalAddress: null,
        status: 'Active',
        boothCount: 2,
        assignedStaffCount: 1,
        assignedDeviceCount: null,
        createdAt: null,
      },
      {
        storeId: 'TB-STR-000002',
        storeName: 'Inactive Store',
        storeNumber: '02',
        storeCode: 'IN',
        cityId: null,
        cityName: null,
        province: null,
        physicalAddress: null,
        status: 'Inactive',
        boothCount: 0,
        assignedStaffCount: 0,
        assignedDeviceCount: null,
        createdAt: null,
      },
    ],
    nextPageToken: null,
  });
  mockListBooths.mockResolvedValue({
    booths: [
      {
        boothId: 'TB-BTH-000001',
        storeId: 'TB-STR-000001',
        storeName: 'Cairo Road',
        boothName: 'Booth A',
        boothNumber: 'A',
        status: 'Active',
        assignedStaffNames: [],
        assignedStaffIds: [],
        assignedDeviceNames: null,
        assignedDeviceIds: null,
        createdAt: null,
      },
      {
        boothId: 'TB-BTH-000002',
        storeId: 'TB-STR-000001',
        storeName: 'Cairo Road',
        boothName: 'Booth B',
        boothNumber: 'B',
        status: 'Active',
        assignedStaffNames: [],
        assignedStaffIds: [],
        assignedDeviceNames: null,
        assignedDeviceIds: null,
        createdAt: null,
      },
    ],
    nextPageToken: null,
  });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'business_admin',
    authSource: 'firebase',
    uid: 'ba-1',
    businessAdminId: 'TB-BAD-000001',
    businessId: 'TB-BIZ-009901',
  };
  stubCatalog();
});

describe('BusinessAdminAssignBoothModal', () => {
  it('first-assigns an Active Agent and sends expectedAssignmentVersion', async () => {
    const onAssigned = vi.fn();
    mockAssign.mockResolvedValue({
      staff: {
        ...assignedAgent,
        assignmentVersion: 1,
      },
      assignment: {
        assignmentId: 'asg-1',
        staffId: 'TB-AGT-000001',
        storeId: 'TB-STR-000001',
        boothId: 'TB-BTH-000001',
        storeName: 'Cairo Road',
        boothName: 'Booth A',
        isActive: true,
        reason: null,
        effectiveFrom: '2026-12-08T10:00:00.000Z',
        assignmentVersion: 1,
      },
      counts: {
        previousStoreId: null,
        previousStoreAssignedStaffCount: null,
        previousBoothId: null,
        previousBoothAssignedStaffCount: null,
        storeId: 'TB-STR-000001',
        storeAssignedStaffCount: 1,
        boothId: 'TB-BTH-000001',
        boothAssignedStaffCount: 1,
      },
      created: true,
    });

    render(
      <BusinessAdminAssignBoothModal
        staff={unassignedAgent}
        onClose={vi.fn()}
        onAssigned={onAssigned}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /Assign Booth/i })).toBeTruthy();
    });
    expect(mockListStores).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'Active' })
    );
    expect(screen.queryByText('Inactive Store')).toBeNull();

    await waitFor(() => {
      expect(
        (screen.getByLabelText(/Target Branch Store/i) as HTMLSelectElement)
          .value
      ).toBe('TB-STR-000001');
      expect(
        (screen.getByLabelText(/Target Service Booth/i) as HTMLSelectElement)
          .value
      ).toBe('TB-BTH-000001');
    });

    fireEvent.submit(
      screen.getByRole('button', { name: /^Assign Booth$/i }).closest('form')!
    );
    await waitFor(() => {
      expect(mockAssign).toHaveBeenCalledWith(
        expect.objectContaining({
          staffId: 'TB-AGT-000001',
          storeId: 'TB-STR-000001',
          boothId: 'TB-BTH-000001',
          expectedAssignmentVersion: 0,
        })
      );
      expect(onAssigned).toHaveBeenCalled();
    });
  });

  it('moves an assigned Agent and blocks duplicate taps', async () => {
    let resolveAssign: (value: unknown) => void = () => undefined;
    mockAssign.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAssign = resolve;
        })
    );
    const onAssigned = vi.fn();

    render(
      <BusinessAdminAssignBoothModal
        staff={assignedAgent}
        onClose={vi.fn()}
        onAssigned={onAssigned}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /Change Booth/i })).toBeTruthy();
    });

    await waitFor(() => {
      expect(
        (screen.getByLabelText(/Target Service Booth/i) as HTMLSelectElement)
          .options.length
      ).toBeGreaterThan(1);
    });
    fireEvent.change(screen.getByLabelText(/Target Service Booth/i), {
      target: { value: 'TB-BTH-000002' },
    });

    const save = screen.getByRole('button', { name: /Save Placement/i });
    fireEvent.click(save);
    fireEvent.click(save);
    expect(mockAssign).toHaveBeenCalledTimes(1);
    expect(mockAssign).toHaveBeenCalledWith(
      expect.objectContaining({
        boothId: 'TB-BTH-000002',
        expectedAssignmentVersion: 1,
      })
    );

    resolveAssign({
      staff: {
        ...assignedAgent,
        boothId: 'TB-BTH-000002',
        boothName: 'Booth B',
        assignmentVersion: 2,
      },
      assignment: {
        assignmentId: 'asg-2',
        staffId: 'TB-AGT-000001',
        storeId: 'TB-STR-000001',
        boothId: 'TB-BTH-000002',
        storeName: 'Cairo Road',
        boothName: 'Booth B',
        isActive: true,
        reason: null,
        effectiveFrom: '2026-12-08T11:00:00.000Z',
        assignmentVersion: 2,
      },
      counts: {
        previousStoreId: 'TB-STR-000001',
        previousStoreAssignedStaffCount: 1,
        previousBoothId: 'TB-BTH-000001',
        previousBoothAssignedStaffCount: 0,
        storeId: 'TB-STR-000001',
        storeAssignedStaffCount: 1,
        boothId: 'TB-BTH-000002',
        boothAssignedStaffCount: 1,
      },
      created: true,
    });
    await waitFor(() => {
      expect(onAssigned).toHaveBeenCalledTimes(1);
    });
  });

  it('reloads placement on stale version (aborted)', async () => {
    mockAssign.mockRejectedValueOnce({
      kind: 'aborted',
      message:
        'Staff booth assignment changed since this request was prepared. Refresh and try again.',
    });
    mockGetStaff.mockResolvedValue({
      staff: {
        ...assignedAgent,
        boothId: 'TB-BTH-000002',
        boothName: 'Booth B',
        assignmentVersion: 3,
      },
    });

    render(
      <BusinessAdminAssignBoothModal
        staff={assignedAgent}
        onClose={vi.fn()}
        onAssigned={vi.fn()}
      />
    );
    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /Change Booth/i })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Placement/i }));
    await waitFor(() => {
      expect(mockGetStaff).toHaveBeenCalledWith('TB-AGT-000001');
      expect(screen.getByText(/Current placement:/i)).toBeTruthy();
    });
  });

  it('reconciles ambiguous network failures without blind retry', async () => {
    mockAssign.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'temporarily unavailable',
    });
    mockGetStaff.mockResolvedValue({
      staff: {
        ...assignedAgent,
        boothId: 'TB-BTH-000002',
        boothName: 'Booth B',
        assignmentVersion: 2,
      },
    });
    const onAssigned = vi.fn();

    render(
      <BusinessAdminAssignBoothModal
        staff={assignedAgent}
        onClose={vi.fn()}
        onAssigned={onAssigned}
      />
    );
    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /Change Booth/i })).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText(/Target Service Booth/i), {
      target: { value: 'TB-BTH-000002' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Placement/i }));
    await waitFor(() => {
      expect(mockGetStaff).toHaveBeenCalled();
      expect(onAssigned).toHaveBeenCalledWith(
        expect.objectContaining({ boothId: 'TB-BTH-000002' })
      );
    });
    expect(mockAssign).toHaveBeenCalledTimes(1);
  });

  it('drops stale session responses after session switch', async () => {
    let resolveStores: (value: unknown) => void = () => undefined;
    mockListStores.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveStores = resolve;
        })
    );

    const { rerender } = render(
      <BusinessAdminAssignBoothModal
        staff={unassignedAgent}
        onClose={vi.fn()}
        onAssigned={vi.fn()}
      />
    );

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'ba-2',
      businessAdminId: 'TB-BAD-000002',
    };
    stubCatalog();
    rerender(
      <BusinessAdminAssignBoothModal
        staff={unassignedAgent}
        onClose={vi.fn()}
        onAssigned={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Cairo Road (01) · 1 staff')).toBeTruthy();
    });

    resolveStores({
      stores: [
        {
          storeId: 'TB-STR-009999',
          storeName: 'Stale Store',
          storeNumber: '99',
          storeCode: 'ST',
          cityId: null,
          cityName: null,
          province: null,
          physicalAddress: null,
          status: 'Active',
          boothCount: 0,
          assignedStaffCount: 0,
          assignedDeviceCount: null,
          createdAt: null,
        },
      ],
      nextPageToken: null,
    });

    await waitFor(() => {
      expect(screen.queryByText('Stale Store')).toBeNull();
    });
  });
});
