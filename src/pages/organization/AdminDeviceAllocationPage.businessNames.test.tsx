/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'sa-live-1',
    fullName: 'Live Super Admin',
  },
}));

const mockListAllGlobalDevices = vi.fn();
const mockListBusinesses = vi.fn();
const mockResolveNames = vi.fn();
const mockGetAllGlobalDevices = vi.fn();
const mockSubscribe = vi.fn((_listener?: unknown) => () => undefined);

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../../services/globalDevicesService', () => ({
  listAllGlobalDevices: (...args: unknown[]) => mockListAllGlobalDevices(...args),
  listActiveBusinessesForDeviceAllocation: (...args: unknown[]) =>
    mockListBusinesses(...args),
  listGlobalDeviceMaintenanceRecordsPage: vi.fn(),
  allocateGlobalDevicesToBusiness: vi.fn(),
  createDeviceAllocationIdempotencyKey: vi.fn(() => 'alloc_test_key'),
  decommissionGlobalDevice: vi.fn(),
  markGlobalDeviceUnderMaintenance: vi.fn(),
  registerGlobalDevice: vi.fn(),
  returnGlobalDeviceToService: vi.fn(),
}));

vi.mock('../../services/deviceBusinessNameLookup', () => ({
  resolveAllocatedBusinessNames: (...args: unknown[]) => mockResolveNames(...args),
}));

vi.mock('../../services/organizationService', () => ({
  organizationService: {
    getAllGlobalDevices: (...args: unknown[]) => mockGetAllGlobalDevices(...args),
    getDeviceMaintenanceHistory: () => [],
    subscribe: (listener: unknown) => mockSubscribe(listener),
  },
}));

vi.mock('../../services/businessService', () => ({
  businessService: {
    getBusinesses: () => [],
  },
}));

import { AdminDeviceAllocationPage } from './AdminDeviceAllocationPage';

function device(
  id: string,
  name: string,
  allocatedBusinessId: string | null
) {
  return {
    deviceId: id,
    deviceModel: name,
    deviceName: name,
    deviceType: 'POS Terminal',
    imei1: '123456789012345',
    imei2: null,
    headwindMdmDeviceId: null,
    status: 'Assigned',
    allocatedBusinessId,
    registeredAt: '2026-12-01T00:00:00.000Z',
    registeredByAdminId: 'sa-live-1',
    updatedAt: null,
    currentMaintenanceRecordId: null,
    maintenanceReason: null,
    maintenanceNotes: null,
    maintenanceStartDate: null,
    expectedReturnDate: null,
    previousAllocationBeforeMaintenance: null,
    decommissionReason: null,
    decommissionedAt: null,
    decommissionedByAdminId: null,
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
    uid: 'sa-live-1',
    fullName: 'Live Super Admin',
  };
  mockListBusinesses.mockResolvedValue([
    { businessId: 'TB-BIZ-000001', businessName: 'Onboarding Only Name' },
  ]);
  mockListAllGlobalDevices.mockResolvedValue([
    device('TB-DEV-000021', 'Active Device', 'TB-BIZ-000001'),
    device('TB-DEV-000022', 'Suspended Device', 'TB-BIZ-000002'),
    device('TB-DEV-000023', 'Missing Device', 'TB-BIZ-000003'),
    device('TB-DEV-000024', 'Failed Device', 'TB-BIZ-000004'),
    device('TB-DEV-000025', 'Shared Device', 'TB-BIZ-000001'),
  ]);
  mockResolveNames.mockResolvedValue({
    'TB-BIZ-000001': 'Active Agency',
    'TB-BIZ-000002': 'Suspended Agency',
    'TB-BIZ-000003': null,
    'TB-BIZ-000004': null,
  });
  mockGetAllGlobalDevices.mockReturnValue([]);
});

describe('Admin Device Allocation business names', () => {
  it('shows saved Active and Suspended names and falls back to the business ID', async () => {
    render(<AdminDeviceAllocationPage />);
    expect(await screen.findByText('Active Device')).toBeTruthy();
    expect(await screen.findAllByText('Active Agency')).toHaveLength(2);
    expect(screen.getByText('Suspended Agency')).toBeTruthy();
    expect(screen.getAllByText('TB-BIZ-000003').length).toBeGreaterThan(0);
    expect(screen.getAllByText('TB-BIZ-000004').length).toBeGreaterThan(0);
    expect(screen.queryByText('Onboarding Only Name')).toBeNull();
    expect(screen.getByText('Failed Device')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'View Device' }).length).toBe(5);
    expect(mockResolveNames).toHaveBeenCalled();
    const requested = mockResolveNames.mock.calls.at(-1)?.[0] as Array<
      string | null
    >;
    expect(requested.filter((id) => id === 'TB-BIZ-000001')).toHaveLength(2);
  });

  it('ignores a late name result after the Super Admin session changes', async () => {
    let resolveNames: (value: unknown) => void = () => undefined;
    mockResolveNames.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveNames = resolve;
        })
    );
    const view = render(<AdminDeviceAllocationPage />);
    expect(await screen.findByText('Active Device')).toBeTruthy();
    expect(screen.queryByText('Late Agency')).toBeNull();

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'sa-live-2',
    };
    mockResolveNames.mockResolvedValue({
      'TB-BIZ-000001': 'Current Agency',
    });
    view.rerender(<AdminDeviceAllocationPage />);
    resolveNames({
      'TB-BIZ-000001': 'Late Agency',
      'TB-BIZ-000002': 'Late Suspended',
    });
    await waitFor(() => {
      expect(screen.queryByText('Late Agency')).toBeNull();
    });
    expect(await screen.findAllByText('Current Agency')).toHaveLength(2);
  });
});
