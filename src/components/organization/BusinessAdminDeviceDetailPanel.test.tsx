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

const mockGet = vi.fn();
const mockUnmap = vi.fn();

vi.mock('../../services/businessAdminDevicesService', () => ({
  getBusinessAdminDevice: (...args: unknown[]) => mockGet(...args),
  listBusinessAdminDevicesPage: vi.fn(),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: {
      role: 'business_admin',
      authSource: 'firebase',
      uid: 'ba-uid-1',
      businessAdminId: 'TB-BAD-279101',
      businessId: 'TB-BIZ-279101',
    },
  }),
}));

vi.mock('../../services/businessAdminDevicesMutateService', () => ({
  assignBusinessAdminDeviceToAgent: vi.fn(),
  reassignBusinessAdminDeviceToAgent: vi.fn(),
  unmapBusinessAdminDevice: (...args: unknown[]) => mockUnmap(...args),
  listEligibleBusinessAdminAgentsForDeviceAssign: vi.fn(),
}));

import { BusinessAdminDeviceDetailPanel } from './BusinessAdminDeviceDetailPanel';

const VERIFIED = {
  deviceId: 'TB-DEV-000010',
  deviceName: 'Cairo POS 10',
  deviceModel: 'Sunmi P2',
  deviceType: 'POS Terminal',
  imei1: '860000000000010',
  serialNumber: 'SN-000010',
  status: 'Assigned' as const,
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
  registeredAt: '2026-08-14T10:00:00.000Z',
  updatedAt: '2026-08-14T12:00:00.000Z',
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockGet.mockResolvedValue({ device: VERIFIED });
});

describe('BusinessAdminDeviceDetailPanel', () => {
  it('loads verified placement detail with Reassign/Unmap; never Delete/Register', async () => {
    const onBack = vi.fn();
    render(
      <BusinessAdminDeviceDetailPanel
        deviceId="TB-DEV-000010"
        onBack={onBack}
      />
    );
    await waitFor(() => {
      expect(screen.getByText('TB-DEV-000010')).toBeTruthy();
    });
    expect(mockGet).toHaveBeenCalledWith('TB-DEV-000010');
    expect(screen.getByText('Synth BoothAgent')).toBeTruthy();
    expect(screen.getByText(/Counter 1 · Cairo Road/i)).toBeTruthy();
    expect(screen.getByText('860000000000010')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Reassign$/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Unmap$/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Assign$/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Delete/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Register/i })).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /Back to Device Management/i })
    );
    expect(onBack).toHaveBeenCalled();
  });

  it('assigned without verified placement shows Staff ID + placement unavailable', async () => {
    mockGet.mockResolvedValue({
      device: {
        ...VERIFIED,
        assignedStaffName: null,
        placementVerified: false,
        placement: null,
      },
    });
    render(
      <BusinessAdminDeviceDetailPanel
        deviceId="TB-DEV-000010"
        onBack={() => undefined}
      />
    );
    await waitFor(() => {
      expect(screen.getByText('Placement unavailable')).toBeTruthy();
    });
    expect(screen.getAllByText('TB-AGT-000001').length).toBeGreaterThan(0);
    expect(screen.queryByText('Cairo Road')).toBeNull();
    expect(screen.queryByText('Counter 1')).toBeNull();
  });

  it('unavailable detail shows Back and Refresh — never substitutes list data', async () => {
    mockGet.mockRejectedValue({
      kind: 'not_found',
      message: 'Device was not found for this Business Admin.',
    });
    render(
      <BusinessAdminDeviceDetailPanel
        deviceId="TB-DEV-000099"
        onBack={() => undefined}
      />
    );
    await waitFor(() => {
      expect(screen.getByText(/Device unavailable/i)).toBeTruthy();
    });
    expect(
      screen.getByRole('button', { name: /Back to Device Management/i })
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
    expect(screen.queryByText('TB-DEV-000010')).toBeNull();
  });

  it('shows the inventory return message after a successful unmap', async () => {
    const unmapped = {
      ...VERIFIED,
      deviceId: 'TB-DEV-279101',
      status: 'Unmapped' as const,
      assignedStaffId: null,
      assignedStaffName: null,
      activeDeviceAssignmentId: null,
      placementVerified: false,
      placement: null,
    };
    mockGet
      .mockResolvedValueOnce({
        device: { ...VERIFIED, deviceId: 'TB-DEV-279101' },
      })
      .mockResolvedValue({ device: unmapped });
    mockUnmap.mockResolvedValue({
      device: unmapped,
      closedAssignment: {},
      created: true,
    });

    render(
      <BusinessAdminDeviceDetailPanel
        deviceId="TB-DEV-279101"
        onBack={() => undefined}
      />
    );
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Unmap$/i })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Unmap$/i }));
    fireEvent.click(screen.getByRole('checkbox'));
    const submit = screen
      .getAllByRole('button', { name: /^Unmap$/i })
      .find((button) => button.getAttribute('type') === 'submit');
    fireEvent.submit(submit!.closest('form')!);

    await waitFor(() => {
      expect(
        screen.getByText(
          'Device TB-DEV-279101 unmapped and returned to Business inventory.'
        )
      ).toBeTruthy();
    });
    expect(screen.queryByText(/unmapped Unassigned/i)).toBeNull();
    expect(mockUnmap).toHaveBeenCalledWith(
      expect.objectContaining({
        deviceId: 'TB-DEV-279101',
        expectedAssignmentId: 'TB-DAS-000010',
      })
    );
  });

  it('ignores stale detail responses', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    const first = new Promise((resolve) => {
      resolveFirst = resolve;
    });
    mockGet
      .mockImplementationOnce(() => first)
      .mockResolvedValueOnce({
        device: { ...VERIFIED, deviceId: 'TB-DEV-000012' },
      });

    const { rerender } = render(
      <BusinessAdminDeviceDetailPanel
        deviceId="TB-DEV-000011"
        onBack={() => undefined}
      />
    );
    rerender(
      <BusinessAdminDeviceDetailPanel
        deviceId="TB-DEV-000012"
        onBack={() => undefined}
      />
    );
    await waitFor(() => {
      expect(screen.getByText('TB-DEV-000012')).toBeTruthy();
    });
    resolveFirst({
      device: { ...VERIFIED, deviceId: 'TB-DEV-STALE', deviceName: 'Stale Dev' },
    });
    await waitFor(() => {
      expect(screen.getByText('TB-DEV-000012')).toBeTruthy();
    });
    expect(screen.queryByText('TB-DEV-STALE')).toBeNull();
  });
});
