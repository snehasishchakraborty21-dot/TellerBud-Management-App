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
import { MemoryRouter } from 'react-router-dom';

const mockListPage = vi.fn();
const mockNavigate = vi.fn();

vi.mock('../../services/businessAdminDevicesService', () => ({
  listBusinessAdminDevicesPage: (...args: unknown[]) => mockListPage(...args),
  getBusinessAdminDevice: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

import { BusinessAdminDevicesMonitor } from './BusinessAdminDevicesMonitor';

const AVAILABLE = {
  deviceId: 'TB-DEV-000001',
  deviceName: 'Cairo POS 1',
  deviceModel: 'Sunmi P2',
  deviceType: 'POS Terminal',
  imei1: '860000000000001',
  serialNumber: 'SN-000001',
  status: 'Available' as const,
  assignedStaffId: null,
  assignedStaffName: null,
  activeDeviceAssignmentId: null,
  placementVerified: false,
  placement: null,
  registeredAt: '2026-08-14T10:00:00.000Z',
  updatedAt: '2026-08-14T11:00:00.000Z',
};

const ASSIGNED_UNVERIFIED = {
  ...AVAILABLE,
  deviceId: 'TB-DEV-000002',
  deviceName: 'Assigned POS',
  status: 'Assigned' as const,
  assignedStaffId: 'TB-AGT-000099',
  assignedStaffName: null,
  activeDeviceAssignmentId: 'TB-DAS-000099',
  placementVerified: false,
  placement: null,
};

function renderMonitor() {
  return render(
    <MemoryRouter>
      <BusinessAdminDevicesMonitor />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockListPage.mockResolvedValue({
    devices: [AVAILABLE, ASSIGNED_UNVERIFIED],
    nextPageToken: 'page-2',
  });
});

describe('BusinessAdminDevicesMonitor', () => {
  it('loads five statuses and shows Assign/Reassign/Unmap by saved status', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByText('TB-DEV-000001')).toBeTruthy();
    });
    expect(screen.queryByRole('heading', { name: 'Device Management' })).toBeNull();
    expect(
      screen.getAllByText(/Devices allocated to your business/i).length
    ).toBeGreaterThan(0);

    const statusFilter = screen.getByLabelText(
      /Device status filter/i
    ) as HTMLSelectElement;
    expect(Array.from(statusFilter.options).map((o) => o.value)).toEqual([
      'ALL',
      'Available',
      'Assigned',
      'Unmapped',
      'Under Maintenance',
      'Inactive',
    ]);
    expect(
      Array.from(statusFilter.options).map((o) => o.value)
    ).not.toContain('Decommissioned');

    expect(screen.getAllByText('Unassigned').length).toBeGreaterThan(0);
    expect(screen.getByText('Placement unavailable')).toBeTruthy();
    expect(screen.getByText('TB-AGT-000099')).toBeTruthy();

    fireEvent.change(statusFilter, { target: { value: 'Assigned' } });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'Assigned',
          pageToken: null,
        })
      );
    });

    expect(
      screen.getByRole('button', { name: /Assign TB-DEV-000001/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Reassign TB-DEV-000002/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Unmap TB-DEV-000002/i })
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Register/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Delete/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Decommission/i })).toBeNull();
  });

  it('paginates and resets cursors on filter change; ignores stale responses', async () => {
    renderMonitor();
    await waitFor(() => expect(screen.getByText('TB-DEV-000001')).toBeTruthy());

    mockListPage.mockResolvedValueOnce({
      devices: [ASSIGNED_UNVERIFIED],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
    });

    cleanup();
    let resolveFirst: (value: unknown) => void = () => undefined;
    const first = new Promise((resolve) => {
      resolveFirst = resolve;
    });
    mockListPage
      .mockImplementationOnce(() => first)
      .mockResolvedValueOnce({
        devices: [AVAILABLE],
        nextPageToken: null,
      });
    renderMonitor();
    fireEvent.change(screen.getByLabelText(/Device status filter/i), {
      target: { value: 'Inactive' },
    });
    await waitFor(() => {
      expect(mockListPage.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
    resolveFirst({
      devices: [{ ...AVAILABLE, deviceId: 'TB-DEV-STALE', deviceName: 'Stale' }],
      nextPageToken: null,
    });
    await waitFor(() => {
      expect(screen.getByText('TB-DEV-000001')).toBeTruthy();
    });
    expect(screen.queryByText('TB-DEV-STALE')).toBeNull();
  });

  it('opens detail route and shows empty/error states', async () => {
    renderMonitor();
    await waitFor(() => expect(screen.getByText('TB-DEV-000001')).toBeTruthy());
    fireEvent.click(screen.getByLabelText(/View TB-DEV-000001/i));
    expect(mockNavigate).toHaveBeenCalledWith(
      '/business-owner/organization/devices/TB-DEV-000001'
    );

    cleanup();
    mockListPage.mockResolvedValueOnce({ devices: [], nextPageToken: null });
    const { unmount } = renderMonitor();
    await waitFor(() => {
      expect(screen.getByText(/No devices/i)).toBeTruthy();
    });
    unmount();

    mockListPage.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Device Management is temporarily unavailable.',
    });
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByText(/Could not load devices/i)).toBeTruthy();
    });
  });
});
