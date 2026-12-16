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
const mockListHistory = vi.fn();
const mockGetAllGlobalDevices = vi.fn();
const mockGetDeviceMaintenanceHistory = vi.fn();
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

vi.mock('../../services/organizationService', () => ({
  organizationService: {
    getAllGlobalDevices: (...args: unknown[]) => mockGetAllGlobalDevices(...args),
    getDeviceMaintenanceHistory: (...args: unknown[]) =>
      mockGetDeviceMaintenanceHistory(...args),
    subscribe: (listener: unknown) => mockSubscribe(listener),
  },
}));

vi.mock('../../services/businessService', () => ({
  businessService: {
    getBusinesses: () => [],
  },
}));

import { AdminDeviceAllocationPage } from './AdminDeviceAllocationPage';

function device(id: string, name: string) {
  return {
    deviceId: id,
    deviceModel: name,
    deviceName: name,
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

const historyRecord = {
  maintenanceRecordId: 'TB-MNT-000010',
  deviceId: 'TB-DEV-000021',
  deviceName: 'TEST History Terminal',
  previousStatus: 'Available',
  maintenanceStatus: 'In Progress',
  reason: 'Hardware Fault',
  notes: 'Screen fault',
  startDate: '2026-12-05T00:00:00.000Z',
  expectedReturnDate: '2026-12-20',
  completionDate: null,
  resolutionNotes: null,
  resultingStatus: null,
  returnOption: null,
  previousAllocation: {
    businessId: 'TB-BIZ-000001',
    storeId: null,
    storeName: null,
    boothId: null,
    boothName: null,
    staffId: null,
    staffName: null,
    activeDeviceAssignmentId: null,
    previousStatus: 'Available',
  },
  resultingAllocation: null,
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: null,
};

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
  mockListAllGlobalDevices.mockResolvedValue([
    device('TB-DEV-000021', 'TEST History Terminal'),
    device('TB-DEV-000022', 'TEST Second Terminal'),
  ]);
  mockListBusinesses.mockResolvedValue([]);
  mockGetAllGlobalDevices.mockReturnValue([
    {
      id: 'TB-DEV-000001',
      deviceId: 'TB-DEV-000001',
      deviceName: 'Mock Terminal',
      deviceType: 'POS Terminal',
      serialNumber: 'SN-MOCK-1',
      allocatedBusinessId: null,
      status: 'Available',
      registeredAt: '2025-01-05T09:00:00.000Z',
      registeredBy: 'USR-ADM-001',
    },
  ]);
  mockGetDeviceMaintenanceHistory.mockReturnValue([
    {
      id: 'MNT-MOCK-1',
      deviceId: 'TB-DEV-000001',
      previousStatus: 'Available',
      maintenanceStatus: 'Completed',
      reason: 'Hardware Fault',
      startDate: '2025-02-01T00:00:00.000Z',
      completionDate: '2025-02-02T00:00:00.000Z',
      resolutionNotes: 'Mock repair',
      performedBy: 'Mock Admin',
      performedByUserId: 'USR-ADM-001',
      createdAt: '2025-02-01T00:00:00.000Z',
    },
  ]);
});

async function renderLivePage() {
  render(<AdminDeviceAllocationPage />);
  await screen.findByText('TEST History Terminal');
}

async function openView(name: string) {
  const row = screen.getByText(name).closest('tr');
  if (!row) throw new Error(`Missing row for ${name}`);
  fireEvent.click(row.querySelector('[aria-label="View Device"]') as HTMLElement);
}

describe('Admin Device Allocation maintenance history', () => {
  it('loads history only when View Device opens and shows returned fields', async () => {
    let resolveHistory: (value: unknown) => void = () => undefined;
    mockListHistory.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveHistory = resolve;
        })
    );
    await renderLivePage();
    expect(mockListHistory).not.toHaveBeenCalled();

    await openView('TEST History Terminal');
    expect(await screen.findByText('Loading maintenance history…')).toBeTruthy();
    expect(screen.queryByText('No maintenance records')).toBeNull();
    expect(mockListHistory).toHaveBeenCalledWith({ deviceId: 'TB-DEV-000021' });

    resolveHistory({ records: [historyRecord], nextPageToken: null });
    expect(await screen.findByText('TB-MNT-000010')).toBeTruthy();
    expect(screen.getByText('Hardware Fault')).toBeTruthy();
    expect(screen.getByText('Screen fault')).toBeTruthy();
    expect(screen.getByText('Completion:').parentElement?.textContent).toContain('—');
    expect(screen.getByText('Resolution:').parentElement?.textContent).toContain('—');
    expect(screen.getByText('Resulting status:').parentElement?.textContent).toContain('—');
    expect(screen.queryByText('No maintenance records')).toBeNull();
  });

  it('shows empty history only after a successful empty read', async () => {
    mockListHistory.mockResolvedValue({ records: [], nextPageToken: null });
    await renderLivePage();
    await openView('TEST History Terminal');
    expect(await screen.findByText('No maintenance records')).toBeTruthy();
  });

  it('shows a history error with Retry and does not show the empty state', async () => {
    mockListHistory
      .mockRejectedValueOnce({
        kind: 'not_found',
        message: 'Device was not found.',
      })
      .mockResolvedValueOnce({ records: [historyRecord], nextPageToken: null });
    await renderLivePage();
    await openView('TEST History Terminal');
    expect(await screen.findByText('Could not load maintenance history')).toBeTruthy();
    expect(screen.getByText('Device was not found.')).toBeTruthy();
    expect(screen.queryByText('No maintenance records')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('TB-MNT-000010')).toBeTruthy();
    expect(mockListHistory).toHaveBeenCalledTimes(2);
  });

  it('pages history with the opaque token from the previous page', async () => {
    mockListHistory
      .mockResolvedValueOnce({
        records: [historyRecord],
        nextPageToken: 'equal-start-token',
      })
      .mockResolvedValueOnce({
        records: [
          {
            ...historyRecord,
            maintenanceRecordId: 'TB-MNT-000009',
            completionDate: '2026-12-06T00:00:00.000Z',
            resolutionNotes: 'Replaced screen',
            maintenanceStatus: 'Completed',
          },
        ],
        nextPageToken: null,
      })
      .mockResolvedValueOnce({
        records: [historyRecord],
        nextPageToken: 'equal-start-token',
      });
    await renderLivePage();
    await openView('TEST History Terminal');
    expect(await screen.findByText('TB-MNT-000010')).toBeTruthy();
    expect(screen.getByText('History page 1')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next history' }));
    expect(await screen.findByText('TB-MNT-000009')).toBeTruthy();
    expect(mockListHistory).toHaveBeenLastCalledWith({
      deviceId: 'TB-DEV-000021',
      pageToken: 'equal-start-token',
    });
    expect(screen.getByText('Replaced screen')).toBeTruthy();
    expect(screen.getByText('History page 2')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Previous history' }));
    expect(await screen.findByText('TB-MNT-000010')).toBeTruthy();
    expect(mockListHistory).toHaveBeenLastCalledWith({
      deviceId: 'TB-DEV-000021',
    });
  });

  it('ignores a stale history result after the modal closes and another device opens', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockListHistory
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockResolvedValueOnce({
        records: [
          {
            ...historyRecord,
            maintenanceRecordId: 'TB-MNT-000022',
            deviceId: 'TB-DEV-000022',
            deviceName: 'TEST Second Terminal',
          },
        ],
        nextPageToken: null,
      });
    await renderLivePage();
    await openView('TEST History Terminal');
    expect(await screen.findByText('Loading maintenance history…')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await openView('TEST Second Terminal');
    expect(await screen.findByText('TB-MNT-000022')).toBeTruthy();

    resolveFirst({ records: [historyRecord], nextPageToken: null });
    await waitFor(() => {
      expect(screen.queryByText('TB-MNT-000010')).toBeNull();
    });
    expect(screen.getByText('TB-MNT-000022')).toBeTruthy();
    expect(mockListHistory).toHaveBeenLastCalledWith({
      deviceId: 'TB-DEV-000022',
    });
  });

  it('does not show history from a previous Super Admin session', async () => {
    let resolveHistory: (value: unknown) => void = () => undefined;
    mockListHistory.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveHistory = resolve;
        })
    );
    const view = render(<AdminDeviceAllocationPage />);
    await screen.findByText('TEST History Terminal');
    await openView('TEST History Terminal');
    expect(await screen.findByText('Loading maintenance history…')).toBeTruthy();

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'sa-live-2',
    };
    view.rerender(<AdminDeviceAllocationPage />);
    await waitFor(() => {
      expect(screen.queryByText('Device & Maintenance Audit')).toBeNull();
    });

    resolveHistory({ records: [historyRecord], nextPageToken: null });
    await waitFor(() => {
      expect(screen.queryByText('TB-MNT-000010')).toBeNull();
    });
  });

  it('keeps mock history on the local session and does not call the live history read', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      uid: 'local-admin',
      fullName: 'Local Admin',
    };
    render(<AdminDeviceAllocationPage />);
    expect(await screen.findByText('Mock Terminal')).toBeTruthy();
    await openView('Mock Terminal');
    expect(await screen.findByText('MNT-MOCK-1')).toBeTruthy();
    expect(screen.getByText('Mock Admin')).toBeTruthy();
    expect(mockListHistory).not.toHaveBeenCalled();
    expect(mockListAllGlobalDevices).not.toHaveBeenCalled();
  });
});
