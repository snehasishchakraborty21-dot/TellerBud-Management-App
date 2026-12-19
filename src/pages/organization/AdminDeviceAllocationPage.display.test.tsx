/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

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
const mockListHistory = vi.fn();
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
  listGlobalDeviceMaintenanceRecordsPage: (...args: unknown[]) =>
    mockListHistory(...args),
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
  status: string,
  allocatedBusinessId: string | null,
  extra: Record<string, unknown> = {}
) {
  return {
    deviceId: id,
    deviceModel: name,
    deviceName: name,
    deviceType: 'POS Terminal',
    imei1: '123456789012345',
    imei2: null,
    headwindMdmDeviceId: null,
    status,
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
    ...extra,
  };
}

const rows = [
  device('TB-DEV-000031', 'Assigned Terminal', 'Assigned', 'TB-BIZ-000001'),
  device('TB-DEV-000032', 'Allocated Available', 'Available', 'TB-BIZ-000001'),
  device('TB-DEV-000033', 'Depot Available', 'Available', null),
  device('TB-DEV-000034', 'Unmapped Terminal', 'Unmapped', 'TB-BIZ-000001'),
  device('TB-DEV-000035', 'Inactive Terminal', 'Inactive', null, {
    imei2: '123456789012346',
    headwindMdmDeviceId: 'HW-27G4',
  }),
  device('TB-DEV-000036', 'Repair Terminal', 'Under Maintenance', 'TB-BIZ-000001'),
  device('TB-DEV-000037', 'Retired Terminal', 'Decommissioned', 'TB-BIZ-000001'),
];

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
  mockListBusinesses.mockResolvedValue([]);
  mockResolveNames.mockResolvedValue({ 'TB-BIZ-000001': 'Active Agency' });
  mockListHistory.mockResolvedValue({ records: [], nextPageToken: null });
  mockListAllGlobalDevices.mockResolvedValue(rows);
  mockGetAllGlobalDevices.mockReturnValue([]);
});

function rowFor(name: string) {
  const row = screen.getByText(name).closest('tr');
  if (!row) throw new Error(`Missing row for ${name}`);
  return row;
}

describe('Admin Device Allocation display states', () => {
  it('shows KPI placeholders while the device list is loading', async () => {
    let resolveList: (value: unknown) => void = () => undefined;
    mockListAllGlobalDevices.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveList = resolve;
        })
    );
    render(<AdminDeviceAllocationPage />);
    expect(screen.getByLabelText('Loading enrolled device count').textContent).toBe('—');
    expect(screen.getByLabelText('Loading allocated device count').textContent).toBe('—');
    expect(screen.getByLabelText('Loading depot device count').textContent).toBe('—');
    expect(screen.getByLabelText('Loading maintenance device count').textContent).toBe('—');
    expect(screen.getByLabelText('Loading decommissioned device count').textContent).toBe('—');
    expect(screen.queryByLabelText('Enrolled device count')).toBeNull();

    resolveList(rows);
    expect(await screen.findByText('Assigned Terminal')).toBeTruthy();
    expect(screen.getByLabelText('Enrolled device count').textContent).toBe('7');
  });

  it('shows every backend status with its actual label', async () => {
    const view = render(<AdminDeviceAllocationPage />);
    expect(await screen.findByText('Assigned Terminal')).toBeTruthy();
    const root = view.container.firstElementChild as HTMLElement | null;
    expect(root).toBeTruthy();
    expect(root?.className).toMatch(/\bw-full\b/);
    expect(root?.className).not.toMatch(/max-w-|mx-auto/);
    expect(screen.getByRole('heading', { name: 'Devices' })).toBeTruthy();
    expect(screen.queryByText('Platform Configuration')).toBeNull();

    expect(within(rowFor('Assigned Terminal')).getByText('Assigned')).toBeTruthy();
    expect(within(rowFor('Allocated Available')).getByText('Available')).toBeTruthy();
    expect(within(rowFor('Depot Available')).getByText('Available')).toBeTruthy();
    expect(within(rowFor('Unmapped Terminal')).getByText('Unmapped')).toBeTruthy();
    expect(within(rowFor('Inactive Terminal')).getByText('Inactive')).toBeTruthy();
    expect(within(rowFor('Repair Terminal')).getByText('Under Maintenance')).toBeTruthy();
    expect(within(rowFor('Retired Terminal')).getByText('Decommissioned')).toBeTruthy();
    expect(within(rowFor('Unmapped Terminal')).queryByText('Available')).toBeNull();
    expect(within(rowFor('Inactive Terminal')).queryByText('Under Maintenance')).toBeNull();
  });

  it('counts allocated Available devices as Allocated Active', async () => {
    render(<AdminDeviceAllocationPage />);
    expect(await screen.findByText('Assigned Terminal')).toBeTruthy();
    expect(screen.getByLabelText('Enrolled device count').textContent).toBe('7');
    // Assigned, allocated Available, Unmapped, and allocated? Inactive is unallocated.
    // Allocated Active: Assigned, allocated Available, Unmapped = 3
    expect(screen.getByLabelText('Allocated active device count').textContent).toBe('3');
    expect(screen.getByLabelText('Depot device count').textContent).toBe('1');
    expect(screen.getByLabelText('Maintenance device count').textContent).toBe('1');
    expect(screen.getByLabelText('Decommissioned device count').textContent).toBe('1');
  });

  it('filters Unmapped and Inactive by their actual status', async () => {
    render(<AdminDeviceAllocationPage />);
    expect(await screen.findByText('Assigned Terminal')).toBeTruthy();
    const filter = screen.getByLabelText('Filter by Status');

    fireEvent.change(filter, { target: { value: 'Unmapped' } });
    expect(screen.getByText('Unmapped Terminal')).toBeTruthy();
    expect(screen.queryByText('Depot Available')).toBeNull();
    expect(screen.queryByText('Allocated Available')).toBeNull();

    fireEvent.change(filter, { target: { value: 'Inactive' } });
    expect(screen.getByText('Inactive Terminal')).toBeTruthy();
    expect(screen.queryByText('Repair Terminal')).toBeNull();
    expect(screen.queryByText('Unmapped Terminal')).toBeNull();

    fireEvent.change(filter, { target: { value: 'Available' } });
    expect(screen.getByText('Depot Available')).toBeTruthy();
    expect(screen.getByText('Allocated Available')).toBeTruthy();
    expect(screen.queryByText('Unmapped Terminal')).toBeNull();
  });

  it('labels IMEI 1 and shows returned or unavailable IMEI 2 and Headwind values', async () => {
    render(<AdminDeviceAllocationPage />);
    expect(await screen.findByText('Inactive Terminal')).toBeTruthy();

    fireEvent.click(
      rowFor('Inactive Terminal').querySelector('[aria-label="View Device"]') as HTMLElement
    );
    expect(await screen.findByText('Device & Maintenance Audit')).toBeTruthy();
    expect(screen.getByText('IMEI 1:')).toBeTruthy();
    expect(screen.queryByText('Serial Number:')).toBeNull();
    expect(screen.getByText('123456789012346')).toBeTruthy();
    expect(screen.getByText('HW-27G4')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    fireEvent.click(
      rowFor('Depot Available').querySelector('[aria-label="View Device"]') as HTMLElement
    );
    expect(await screen.findByText('IMEI 2:')).toBeTruthy();
    expect(screen.getByText('IMEI 2:').parentElement?.textContent).toContain('Unavailable');
    expect(screen.getByText('Headwind MDM ID:').parentElement?.textContent).toContain(
      'Unavailable'
    );
  });
});
