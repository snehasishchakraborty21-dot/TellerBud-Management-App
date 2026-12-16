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
const mockAllocate = vi.fn();
const mockResolveNames = vi.fn();
const mockGetAllGlobalDevices = vi.fn();
const mockGetBusinesses = vi.fn();
const mockSubscribe = vi.fn((_listener?: unknown) => () => undefined);

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../../services/globalDevicesService', () => ({
  listAllGlobalDevices: (...args: unknown[]) => mockListAllGlobalDevices(...args),
  listActiveBusinessesForDeviceAllocation: (...args: unknown[]) =>
    mockListBusinesses(...args),
  listGlobalDeviceMaintenanceRecordsPage: vi.fn(),
  allocateGlobalDevicesToBusiness: (...args: unknown[]) => mockAllocate(...args),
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
    allocateDeviceToBusiness: vi.fn(),
  },
}));

vi.mock('../../services/businessService', () => ({
  businessService: {
    getBusinesses: (...args: unknown[]) => mockGetBusinesses(...args),
  },
}));

import { AdminDeviceAllocationPage } from './AdminDeviceAllocationPage';

function device() {
  return {
    deviceId: 'TB-DEV-000041',
    deviceModel: 'Depot Terminal',
    deviceName: 'Depot Terminal',
    deviceType: 'POS Terminal',
    imei1: '123456789012345',
    imei2: null,
    headwindMdmDeviceId: null,
    status: 'Available',
    allocatedBusinessId: null,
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
    { businessId: 'TB-BIZ-000001', businessName: 'Active Agency' },
  ]);
  mockListAllGlobalDevices.mockResolvedValue([device()]);
  mockResolveNames.mockResolvedValue({});
  mockGetAllGlobalDevices.mockReturnValue([]);
  mockGetBusinesses.mockReturnValue([]);
});

async function openAllocateDialog() {
  render(<AdminDeviceAllocationPage />);
  expect(await screen.findByText('Depot Terminal')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Allocate to Business' }));
  expect(await screen.findByRole('dialog')).toBeTruthy();
}

describe('Admin Device Allocation business picker', () => {
  it('shows the loading state before Active businesses arrive', async () => {
    let resolveBusinesses: (value: unknown) => void = () => undefined;
    mockListBusinesses.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveBusinesses = resolve;
        })
    );
    render(<AdminDeviceAllocationPage />);
    expect(await screen.findByText('Depot Terminal')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Allocate to Business' }));
    expect(await screen.findByText('Loading Active Businesses…')).toBeTruthy();
    expect(screen.queryByText('No Active Businesses')).toBeNull();
    expect(
      (screen.getByRole('button', { name: 'Confirm Allocation' }) as HTMLButtonElement)
        .disabled
    ).toBe(true);

    resolveBusinesses([
      { businessId: 'TB-BIZ-000001', businessName: 'Active Agency' },
    ]);
    expect(
      (await screen.findAllByText('Active Agency (TB-BIZ-000001)')).length
    ).toBeGreaterThan(0);
    expect(screen.queryByText('Loading Active Businesses…')).toBeNull();
    expect(mockAllocate).not.toHaveBeenCalled();
  });

  it('shows an empty state when no Active business is returned', async () => {
    mockListBusinesses.mockResolvedValue([]);
    await openAllocateDialog();
    expect(await screen.findByText('No Active Businesses')).toBeTruthy();
    expect(screen.queryByText('No Active Businesses with a linked businessId')).toBeNull();
    expect(screen.queryByText('Active Businesses could not be loaded')).toBeNull();
    expect(
      (screen.getByRole('button', { name: 'Confirm Allocation' }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(mockAllocate).not.toHaveBeenCalled();
  });

  it('shows an error state and retries without allocating', async () => {
    mockListBusinesses
      .mockRejectedValueOnce({ message: 'Business Directory is temporarily unavailable.' })
      .mockRejectedValueOnce({ message: 'Business Directory is temporarily unavailable.' })
      .mockResolvedValueOnce([
        { businessId: 'TB-BIZ-000002', businessName: 'Recovered Agency' },
      ]);
    await openAllocateDialog();
    expect(
      await screen.findByText('Business Directory is temporarily unavailable.')
    ).toBeTruthy();
    expect(screen.getByText('Active Businesses could not be loaded')).toBeTruthy();
    expect(screen.queryByText('No Active Businesses')).toBeNull();
    expect(
      (screen.getByRole('button', { name: 'Confirm Allocation' }) as HTMLButtonElement)
        .disabled
    ).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      (await screen.findAllByText('Recovered Agency (TB-BIZ-000002)')).length
    ).toBeGreaterThan(0);
    expect(screen.queryByText('Active Businesses could not be loaded')).toBeNull();
    expect(mockAllocate).not.toHaveBeenCalled();
  });

  it('ignores a late business list after the Super Admin session changes', async () => {
    let resolveLate: (value: unknown) => void = () => undefined;
    mockListBusinesses.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLate = resolve;
        })
    );
    const view = render(<AdminDeviceAllocationPage />);
    expect(await screen.findByText('Depot Terminal')).toBeTruthy();

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'sa-live-2',
    };
    mockListBusinesses.mockResolvedValue([
      { businessId: 'TB-BIZ-000003', businessName: 'Current Session Agency' },
    ]);
    view.rerender(<AdminDeviceAllocationPage />);
    resolveLate([
      { businessId: 'TB-BIZ-000009', businessName: 'Previous Session Agency' },
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Allocate to Business' }));
    expect(
      (await screen.findAllByText('Current Session Agency (TB-BIZ-000003)')).length
    ).toBeGreaterThan(0);
    await waitFor(() => {
      expect(
        screen.queryAllByText('Previous Session Agency (TB-BIZ-000009)')
      ).toHaveLength(0);
    });
    expect(mockAllocate).not.toHaveBeenCalled();
  });

  it('keeps the local mock allocation choices and does not load live businesses', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      uid: 'local-admin',
      fullName: 'Local Admin',
    };
    mockGetAllGlobalDevices.mockReturnValue([
      {
        id: 'dev-local-1',
        deviceId: 'TB-DEV-000091',
        deviceName: 'Mock Terminal',
        deviceType: 'POS Terminal',
        serialNumber: '123456789012345',
        allocatedBusinessId: null,
        status: 'Available',
        registeredAt: '2026-12-01T00:00:00.000Z',
        registeredBy: 'local-admin',
      },
    ]);
    mockGetBusinesses.mockReturnValue([
      { id: 'TB-BIZ-000008', name: 'Mock Local Agency' },
    ]);

    render(<AdminDeviceAllocationPage />);
    expect(await screen.findByText('Mock Terminal')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Allocate Device' }));
    expect(
      (await screen.findAllByText('Mock Local Agency (TB-BIZ-000008)')).length
    ).toBeGreaterThan(0);
    expect(mockListBusinesses).not.toHaveBeenCalled();
    expect(mockAllocate).not.toHaveBeenCalled();
  });
});
