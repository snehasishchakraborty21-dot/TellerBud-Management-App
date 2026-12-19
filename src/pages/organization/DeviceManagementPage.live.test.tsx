/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockListDevices = vi.fn();
const mockGetDevices = vi.fn();
const mockGetStores = vi.fn();
const mockGetBooths = vi.fn();
const mockGetUsers = vi.fn();
const mockSubscribe = vi.fn(() => () => undefined);
const mockBaList = vi.fn();
const mockBaGet = vi.fn();

vi.mock('../../services/businessDevicesService', () => ({
  listAllBusinessDevices: (...args: unknown[]) => mockListDevices(...args),
  assignBusinessDeviceToAgent: vi.fn(),
  reassignBusinessDeviceToAgent: vi.fn(),
  unmapBusinessDevice: vi.fn(),
}));

vi.mock('../../services/businessAdminDevicesService', () => ({
  listBusinessAdminDevicesPage: (...args: unknown[]) => mockBaList(...args),
  getBusinessAdminDevice: (...args: unknown[]) => mockBaGet(...args),
}));

vi.mock('../../services/businessStaffService', () => ({
  listAllBusinessStaff: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../services/businessStoresService', () => ({
  listAllBusinessStores: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../services/businessBoothsService', () => ({
  listAllBusinessBooths: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../services/organizationService', () => ({
  organizationService: {
    getDevices: (...args: unknown[]) => mockGetDevices(...args),
    getStores: (...args: unknown[]) => mockGetStores(...args),
    getBooths: (...args: unknown[]) => mockGetBooths(...args),
    getUsers: (...args: unknown[]) => mockGetUsers(...args),
    subscribe: (...args: unknown[]) =>
      (mockSubscribe as (...a: unknown[]) => () => void)(...args),
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as
      | 'business_owner'
      | 'business_admin'
      | 'super_admin',
    authSource: 'firebase' as 'firebase' | 'local',
    fullName: 'Live Owner',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { DeviceManagementPage } from './DeviceManagementPage';
import { listAllBusinessStores } from '../../services/businessStoresService';
import { listAllBusinessBooths } from '../../services/businessBoothsService';

function renderPage(path = '/business-owner/organization/devices') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/business-owner/organization/devices"
          element={<DeviceManagementPage />}
        />
        <Route
          path="/business-owner/organization/devices/:deviceId"
          element={<DeviceManagementPage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'business_owner',
    authSource: 'firebase',
    fullName: 'Live Owner',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
  };
  mockListDevices.mockResolvedValue([]);
  mockBaList.mockResolvedValue({
    devices: [
      {
        deviceId: 'TB-DEV-000001',
        deviceName: 'BA POS 1',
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
      },
    ],
    nextPageToken: null,
  });
  mockBaGet.mockResolvedValue({
    device: {
      deviceId: 'TB-DEV-000001',
      deviceName: 'BA POS 1',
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
    },
  });
  mockGetDevices.mockReturnValue([
    {
      id: 'DEV-DEMO-001',
      deviceId: 'TB-DEV-000099',
      deviceName: 'Demo POS',
      deviceType: 'POS',
      serialNumber: 'SN-DEMO',
      status: 'Available',
      storeName: 'Demo Store',
      boothName: 'Booth A',
      assignedStaffName: null,
    },
  ]);
  mockGetStores.mockReturnValue([]);
  mockGetBooths.mockReturnValue([]);
  mockGetUsers.mockReturnValue([]);
});

describe('DeviceManagementPage live Firebase Owner', () => {
  it('uses Owner device callable and does not mount mock inventory as live', async () => {
    renderPage();
    await waitFor(() => {
      expect(mockListDevices).toHaveBeenCalled();
    });
    expect(mockGetDevices).not.toHaveBeenCalled();
    expect(mockBaList).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo POS')).toBeNull();
    expect(document.querySelector('.max-w-\\[1720px\\]')).toBeNull();
    expect(screen.queryByText('Devices & Terminals')).toBeNull();
  });
});

const ownerDevice = {
  deviceId: 'TB-DEV-279101',
  deviceName: 'TEST Model TB-DEV-279101',
  deviceModel: 'TEST Model TB-DEV-279101',
  deviceType: 'POS Terminal',
  imei1: '279100000000001',
  serialNumber: null,
  status: 'Available',
  allocatedBusinessId: 'TB-BIZ-009901',
  assignedStaffId: null,
  assignedStaffName: null,
  activeDeviceAssignmentId: null,
  storeId: null,
  storeName: null,
  boothId: null,
  boothName: null,
  registeredAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

describe('DeviceManagementPage live Owner empty inventory', () => {
  it('keeps allocation guidance when the session business has no devices', async () => {
    mockListDevices.mockResolvedValue([]);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('No devices in Business inventory.')).toBeTruthy();
    });
    expect(
      screen.getByText(
        'Devices appear here after Super Admin allocates them to your Business.'
      )
    ).toBeTruthy();
    expect(screen.queryByText('No devices match the current filters')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reset filters' })).toBeNull();
  });

  it('shows a filter-empty message when status matches none, then resets', async () => {
    mockListDevices.mockResolvedValue([ownerDevice]);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('TB-DEV-279101')).toBeTruthy();
    });
    fireEvent.change(screen.getByDisplayValue('All Statuses'), {
      target: { value: 'Assigned' },
    });
    expect(screen.getByText('No devices match the current filters')).toBeTruthy();
    expect(screen.queryByText('No devices in Business inventory.')).toBeNull();
    expect(
      screen.queryByText(
        'Devices appear here after Super Admin allocates them to your Business.'
      )
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByText('TB-DEV-279101')).toBeTruthy();
    expect(screen.queryByText('No devices match the current filters')).toBeNull();
    expect(
      (screen.getByDisplayValue('All Statuses') as HTMLSelectElement).value
    ).toBe('All');
  });

  it('shows a filter-empty message when store or booth matches none, then resets', async () => {
    mockListDevices.mockResolvedValue([ownerDevice]);
    vi.mocked(listAllBusinessStores).mockResolvedValue([
      {
        storeId: 'TB-STR-279101',
        storeName: 'TEST Store 279101',
        storeNumber: 'TB-STR-279101',
        storeCode: 'TB-STR-279101',
        cityId: null,
        cityName: null,
        province: null,
        physicalAddress: null,
        status: 'Active',
        boothCount: 1,
        assignedStaffCount: 0,
        assignedDeviceCount: 0,
        version: 1,
        createdAt: null,
      },
    ]);
    vi.mocked(listAllBusinessBooths).mockResolvedValue([
      {
        boothId: 'TB-BTH-279101',
        storeId: 'TB-STR-279101',
        storeName: 'TEST Store 279101',
        boothName: 'TEST Booth 279101',
        boothNumber: 'TB-BTH-279101',
        status: 'Active',
        assignedStaffNames: [],
        assignedStaffIds: [],
        assignedDeviceNames: [],
        assignedDeviceIds: [],
        version: 1,
        createdAt: null,
      },
    ]);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('TB-DEV-279101')).toBeTruthy();
    });
    await waitFor(() => {
      expect(screen.getByText('TEST Store 279101 (TB-STR-279101)')).toBeTruthy();
    });
    fireEvent.change(document.getElementById('select-devicestore-filter')!, {
      target: { value: 'TB-STR-279101' },
    });
    expect(screen.getByText('No devices match the current filters')).toBeTruthy();
    expect(screen.queryByText('No devices in Business inventory.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByText('TB-DEV-279101')).toBeTruthy();
    expect(
      (document.getElementById('select-devicestore-filter') as HTMLSelectElement)
        .value
    ).toBe('All');

    await waitFor(() => {
      expect(screen.getByText('TEST Booth 279101 (TB-BTH-279101)')).toBeTruthy();
    });
    fireEvent.change(document.getElementById('select-devicebooth-filter')!, {
      target: { value: 'TB-BTH-279101' },
    });
    expect(screen.getByText('No devices match the current filters')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByText('TB-DEV-279101')).toBeTruthy();
    expect(
      (document.getElementById('select-devicebooth-filter') as HTMLSelectElement)
        .value
    ).toBe('All');
    expect(screen.queryByRole('button', { name: 'Reset filters' })).toBeNull();
  });
});

describe('DeviceManagementPage live Firebase Business Admin', () => {
  it('wires BA device monitoring — not Owner callables or demo chrome', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    renderPage('/business-owner/organization/devices?status=Available');
    await waitFor(() => {
      expect(screen.getByText('TB-DEV-000001')).toBeTruthy();
    });
    expect(mockBaList).toHaveBeenCalled();
    expect(mockListDevices).not.toHaveBeenCalled();
    expect(mockGetDevices).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo POS')).toBeNull();
    expect(
      screen.queryByRole('heading', {
        name: /Device Management unavailable/i,
      })
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: /Assign TB-DEV-000001/i })
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Register/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Delete/i })).toBeNull();
    expect(mockListDevices).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('heading', { name: 'Device Management' })
    ).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('loads BA detail via getBusinessAdminDevice without Owner/mock', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    renderPage('/business-owner/organization/devices/TB-DEV-000001');
    await waitFor(() => {
      expect(screen.getByText('BA POS 1')).toBeTruthy();
    });
    expect(mockBaGet).toHaveBeenCalledWith('TB-DEV-000001');
    expect(mockListDevices).not.toHaveBeenCalled();
    expect(mockGetDevices).not.toHaveBeenCalled();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen
        .getByRole('button', { name: /Back to Device Management/i })
        .closest('.w-full')
    ).toBeTruthy();
  });

  it('shows BA device unavailable without Owner inventory fallback', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaGet.mockRejectedValue({
      kind: 'not_found',
      message: 'Device was not found.',
    });
    renderPage('/business-owner/organization/devices/TB-DEV-MISSING');
    await waitFor(() => {
      expect(screen.getByText('Device unavailable')).toBeTruthy();
    });
    expect(mockListDevices).not.toHaveBeenCalled();
    expect(mockGetDevices).not.toHaveBeenCalled();
  });

  it('clears demo devices when switching local BA to Firebase BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      fullName: 'Demo Admin',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    const { rerender } = renderPage();
    await waitFor(() => {
      expect(mockGetDevices).toHaveBeenCalled();
    });
    expect(screen.getByText('Demo POS')).toBeTruthy();

    mockGetDevices.mockClear();
    mockBaList.mockClear();
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    rerender(
      <MemoryRouter
        initialEntries={['/business-owner/organization/devices']}
      >
        <Routes>
          <Route
            path="/business-owner/organization/devices"
            element={<DeviceManagementPage />}
          />
          <Route
            path="/business-owner/organization/devices/:deviceId"
            element={<DeviceManagementPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(mockBaList).toHaveBeenCalled();
    });
    expect(mockGetDevices).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo POS')).toBeNull();
    expect(screen.queryByText('Demo Store')).toBeNull();
    expect(screen.getByText('BA POS 1')).toBeTruthy();
  });
});

describe('DeviceManagementPage demo preservation', () => {
  it('keeps mock devices for local Owner', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      fullName: 'Demo Owner',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderPage();
    await waitFor(() => {
      expect(mockGetDevices).toHaveBeenCalled();
    });
    expect(mockBaList).not.toHaveBeenCalled();
    expect(screen.getByText('Demo POS')).toBeTruthy();
  });
});
