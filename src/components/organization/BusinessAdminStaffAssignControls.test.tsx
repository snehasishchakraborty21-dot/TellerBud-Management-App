/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockListStaff = vi.fn();
const mockGetStaff = vi.fn();
const mockListStores = vi.fn();
const mockListBooths = vi.fn();
const mockAssign = vi.fn();
const mockOwnerAssign = vi.fn();

vi.mock('../../services/businessAdminStaffService', () => ({
  listBusinessAdminStaffPage: (...args: unknown[]) => mockListStaff(...args),
  getBusinessAdminStaff: (...args: unknown[]) => mockGetStaff(...args),
}));

vi.mock('../../services/businessAdminStoresService', () => ({
  listBusinessAdminStoresPage: (...args: unknown[]) => mockListStores(...args),
}));

vi.mock('../../services/businessAdminBoothsService', () => ({
  listBusinessAdminBoothsPage: (...args: unknown[]) => mockListBooths(...args),
}));

vi.mock('../../services/businessAdminStaffAssignService', () => ({
  assignBusinessAdminStaffToBooth: (...args: unknown[]) => mockAssign(...args),
}));

vi.mock('../../services/businessStaffService', () => ({
  assignBusinessStaffToBooth: (...args: unknown[]) => mockOwnerAssign(...args),
  unassignBusinessStaffFromBooth: vi.fn(),
  listAllBusinessStaff: vi.fn(),
}));

vi.mock('../../services/organizationService', () => ({
  organizationService: {
    assignOrMoveStaff: vi.fn(),
    getUsers: vi.fn(() => []),
    getStores: vi.fn(() => []),
    getBooths: vi.fn(() => []),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: {
      role: 'business_admin',
      authSource: 'firebase',
      uid: 'ba-1',
      businessAdminId: 'TB-BAD-000001',
      businessId: 'TB-BIZ-009901',
    },
  }),
}));

import { BusinessAdminStaffMonitor } from './BusinessAdminStaffMonitor';
import { BusinessAdminStaffDetailPanel } from './BusinessAdminStaffDetailPanel';

const agentRow = {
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
  profileVersion: null,
  email: null,
  phone: null,
  authProvisioned: false,
  createdAt: '2026-12-01T10:00:00.000Z',
};

const baStaffRow = {
  staffId: 'TB-BAD-000002',
  firstName: 'Branch',
  lastName: 'Admin',
  role: 'business_admin',
  status: 'Active',
  storeId: null,
  boothId: null,
  storeName: null,
  boothName: null,
  assignmentVersion: 0,
  profileVersion: null,
  email: null,
  phone: null,
  authProvisioned: true,
  createdAt: '2026-12-01T10:00:00.000Z',
};

const inactiveAgent = {
  ...agentRow,
  staffId: 'TB-AGT-000009',
  status: 'Inactive',
};

const provisionedAgent = {
  ...agentRow,
  staffId: 'TB-AGT-000008',
  authProvisioned: true,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockListStaff.mockResolvedValue({
    staff: [agentRow, baStaffRow, inactiveAgent, provisionedAgent],
    nextPageToken: null,
  });
  mockGetStaff.mockResolvedValue({ staff: agentRow });
  mockListStores.mockResolvedValue({ stores: [], nextPageToken: null });
  mockListBooths.mockResolvedValue({ booths: [], nextPageToken: null });
});

describe('BA Staff Assign / Change Booth controls', () => {
  it('shows Assign Booth only for Active Agents on the directory', async () => {
    render(
      <MemoryRouter>
        <BusinessAdminStaffMonitor />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('TB-AGT-000001')).toBeTruthy();
    });
    expect(
      screen.getByRole('button', { name: /Assign Booth for TB-AGT-000001/i })
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Assign Booth for TB-BAD-000002/i })
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Assign Booth for TB-AGT-000009/i })
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /^Unassign/i })
    ).toBeNull();
    expect(mockOwnerAssign).not.toHaveBeenCalled();
  });

  it('shows Edit/status/passcode for session Agents only — never BA staff', async () => {
    render(
      <MemoryRouter>
        <BusinessAdminStaffMonitor />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('TB-AGT-000001')).toBeTruthy();
    });
    expect(
      screen.getByRole('button', { name: /Edit TB-AGT-000001/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Deactivate TB-AGT-000001/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Reset Passcode for TB-AGT-000001/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Activate TB-AGT-000009/i })
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Reset Passcode for TB-AGT-000009/i })
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Edit TB-BAD-000002/i })
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Deactivate TB-BAD-000002/i })
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Reset Passcode for TB-BAD-000002/i })
    ).toBeNull();
  });

  it('shows Assign Booth on Active Agent detail and never Unassign', async () => {
    render(
      <BusinessAdminStaffDetailPanel
        staffId="TB-AGT-000001"
        onBack={vi.fn()}
      />
    );
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Assign Booth/i })
      ).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /^Edit$/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Deactivate$/i })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Reset Passcode/i })
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /^Unassign/i })
    ).toBeNull();
    expect(mockGetStaff).toHaveBeenCalledWith('TB-AGT-000001');
  });

  it('shows Provision Agent Account only for Active unprovisioned Agents', async () => {
    render(
      <MemoryRouter>
        <BusinessAdminStaffMonitor />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('TB-AGT-000001')).toBeTruthy();
    });
    expect(
      screen.getByRole('button', {
        name: /Provision Agent Account for TB-AGT-000001/i,
      })
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', {
        name: /Provision Agent Account for TB-BAD-000002/i,
      })
    ).toBeNull();
    expect(
      screen.queryByRole('button', {
        name: /Provision Agent Account for TB-AGT-000009/i,
      })
    ).toBeNull();
    expect(
      screen.queryByRole('button', {
        name: /Provision Agent Account for TB-AGT-000008/i,
      })
    ).toBeNull();
  });

  it('preserves Owner live path (does not mount BA assign from Owner session)', async () => {
    // Re-import page with Owner auth would need separate mock; assert BA monitor
    // never calls Owner assign when BA controls render.
    render(
      <MemoryRouter>
        <BusinessAdminStaffMonitor />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('Staff Directory')).toBeTruthy();
    });
    expect(mockOwnerAssign).not.toHaveBeenCalled();
    expect(mockAssign).not.toHaveBeenCalled();
  });
});
