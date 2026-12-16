/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { parseListBusinessStaffResponse } from '../../auth/businessStaff';
import {
  BUSINESS_STAFF_ASSIGNMENT_PAGE_CAP_MESSAGE,
  BUSINESS_STAFF_ASSIGNMENT_REPEATED_PAGE_MESSAGE,
} from '../../types/businessStaff';

const mockListStores = vi.fn();
const mockListCities = vi.fn();
const mockBaListStores = vi.fn();
const mockBaGetStore = vi.fn();
const mockBaListBooths = vi.fn();
const mockBaGetBooth = vi.fn();
const mockGetStores = vi.fn();
const mockGetBooths = vi.fn();
const mockGetUsers = vi.fn();
const mockListAssignmentStaff = vi.fn();
const mockSubscribe = vi.fn(() => () => undefined);

const mockListBooths = vi.fn();
const mockUpdateStore = vi.fn();
const mockUpdateBooth = vi.fn();
const mockReloadStore = vi.fn();
const mockReloadBooth = vi.fn();
const mockArchiveStore = vi.fn();
const mockArchiveBooth = vi.fn();

vi.mock('../../services/businessStoresService', () => ({
  listAllBusinessStores: (...args: unknown[]) => mockListStores(...args),
  listPublicOperatingCities: (...args: unknown[]) => mockListCities(...args),
  createBusinessStore: vi.fn(),
  updateBusinessStore: (...args: unknown[]) => mockUpdateStore(...args),
  reloadBusinessStore: (...args: unknown[]) => mockReloadStore(...args),
  archiveBusinessStore: (...args: unknown[]) => mockArchiveStore(...args),
}));

vi.mock('../../services/businessBoothsService', () => ({
  listAllBusinessBooths: (...args: unknown[]) => mockListBooths(...args),
  createBusinessBooth: vi.fn(),
  updateBusinessBooth: (...args: unknown[]) => mockUpdateBooth(...args),
  reloadBusinessBooth: (...args: unknown[]) => mockReloadBooth(...args),
  archiveBusinessBooth: (...args: unknown[]) => mockArchiveBooth(...args),
}));

vi.mock('../../services/businessAdminStoresService', () => ({
  listBusinessAdminStoresPage: (...args: unknown[]) => mockBaListStores(...args),
  getBusinessAdminStore: (...args: unknown[]) => mockBaGetStore(...args),
}));

vi.mock('../../services/businessAdminBoothsService', () => ({
  listBusinessAdminBoothsPage: (...args: unknown[]) => mockBaListBooths(...args),
  getBusinessAdminBooth: (...args: unknown[]) => mockBaGetBooth(...args),
}));

vi.mock('../../services/businessStaffService', () => ({
  listBusinessStaffAssignmentDirectory: (...args: unknown[]) =>
    mockListAssignmentStaff(...args),
}));

vi.mock('../../services/organizationService', () => ({
  organizationService: {
    getStores: (...args: unknown[]) => mockGetStores(...args),
    getBooths: (...args: unknown[]) => mockGetBooths(...args),
    getUsers: (...args: unknown[]) => mockGetUsers(...args),
    getSupportedCities: vi.fn().mockReturnValue({ success: true, cities: [] }),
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

import { StoresBoothsPage } from './StoresBoothsPage';

function renderPage(
  path = '/business-owner/organization/stores'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/business-owner/organization/stores"
          element={<StoresBoothsPage />}
        />
        <Route
          path="/business-owner/organization/stores/:storeId"
          element={<StoresBoothsPage />}
        />
        <Route
          path="/business-owner/organization/stores/:storeId/booths/:boothId"
          element={<StoresBoothsPage />}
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
  mockListStores.mockResolvedValue([]);
  mockListBooths.mockResolvedValue([]);
  mockListCities.mockResolvedValue({ cities: [] });
  mockBaListStores.mockResolvedValue({ stores: [], nextPageToken: null });
  mockBaListBooths.mockResolvedValue({ booths: [], nextPageToken: null });
  mockGetStores.mockReturnValue([
    {
      id: 'STR-DEMO-001',
      storeName: 'Demo Store',
      storeCode: 'TB-STR-000099',
      status: 'Active',
      boothCount: 1,
      assignedStaffCount: 0,
      assignedDeviceCount: 0,
    },
  ]);
  mockGetBooths.mockReturnValue([]);
  mockGetUsers.mockReturnValue([]);
  mockListAssignmentStaff.mockReset();
  mockListAssignmentStaff.mockResolvedValue([]);
});

describe('StoresBoothsPage live Firebase Owner', () => {
  it('uses Owner store callable and does not treat mock stores as the list', async () => {
    renderPage();
    await waitFor(() => {
      expect(mockListStores).toHaveBeenCalled();
    });
    expect(mockGetStores).not.toHaveBeenCalled();
    expect(mockGetUsers).not.toHaveBeenCalled();
    expect(mockListAssignmentStaff).toHaveBeenCalled();
    expect(screen.queryByText('Demo Store')).toBeNull();
  });

  it('shows Edit/Archive Store for Active live Owner without delete controls', async () => {
    mockListStores.mockResolvedValue([
      {
        storeId: 'TB-STR-000001',
        storeName: 'Cairo Road',
        storeNumber: '001',
        storeCode: 'CAI',
        cityId: 'city-lusaka',
        cityName: 'Lusaka',
        province: 'Lusaka',
        physicalAddress: '12 Cairo Road',
        status: 'Active',
        boothCount: 0,
        assignedStaffCount: 0,
        assignedDeviceCount: 0,
        version: 1,
        createdAt: null,
      },
    ]);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Cairo Road')).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /Edit Store/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Archive Store/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Delete Store/i })).toBeNull();
    expect(mockArchiveStore).not.toHaveBeenCalled();
  });

  it('keeps Archived stores visible under All and filters them with Archived', async () => {
    mockListStores.mockResolvedValue([
      {
        storeId: 'TB-STR-000001',
        storeName: 'Active Store',
        storeNumber: '001',
        storeCode: 'ACT',
        cityId: null,
        cityName: null,
        province: null,
        physicalAddress: null,
        status: 'Active',
        boothCount: 0,
        assignedStaffCount: 0,
        assignedDeviceCount: 0,
        version: 0,
        createdAt: null,
      },
      {
        storeId: 'TB-STR-000002',
        storeName: 'Archived Store',
        storeNumber: '002',
        storeCode: 'ARC',
        cityId: null,
        cityName: null,
        province: null,
        physicalAddress: null,
        status: 'Archived',
        boothCount: 0,
        assignedStaffCount: 0,
        assignedDeviceCount: 0,
        version: 3,
        createdAt: null,
      },
    ]);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Active Store')).toBeTruthy();
      expect(screen.getByText('Archived Store')).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: /Archive Store/i })).toBeTruthy();
    // Archived row must not offer Archive.
    const archiveButtons = screen.getAllByRole('button', {
      name: /Archive Store/i,
    });
    expect(archiveButtons).toHaveLength(1);

    fireEvent.change(screen.getByDisplayValue('All Statuses'), {
      target: { value: 'Archived' },
    });
    await waitFor(() => {
      expect(screen.getByText('Archived Store')).toBeTruthy();
      expect(screen.queryByText('Active Store')).toBeNull();
    });
  });

  it('refreshes hierarchy names from live records after store edit success', async () => {
    mockListStores
      .mockResolvedValueOnce([
        {
          storeId: 'TB-STR-000001',
          storeName: 'Cairo Road',
          storeNumber: '001',
          storeCode: 'CAI',
          cityId: 'city-lusaka',
          cityName: 'Lusaka',
          province: 'Lusaka',
          physicalAddress: '12 Cairo Road',
          status: 'Active',
          boothCount: 1,
          assignedStaffCount: 0,
          assignedDeviceCount: 0,
          version: 1,
          createdAt: null,
        },
      ])
      .mockResolvedValueOnce([
        {
          storeId: 'TB-STR-000001',
          storeName: 'Cairo Road Renamed',
          storeNumber: '001',
          storeCode: 'CAI',
          cityId: 'city-lusaka',
          cityName: 'Lusaka',
          province: 'Lusaka',
          physicalAddress: '12 Cairo Road',
          status: 'Active',
          boothCount: 1,
          assignedStaffCount: 0,
          assignedDeviceCount: 0,
          version: 2,
          createdAt: null,
        },
      ]);
    mockListBooths.mockResolvedValue([
      {
        boothId: 'TB-BTH-000001',
        storeId: 'TB-STR-000001',
        storeName: 'Cairo Road',
        boothName: 'Window 1',
        boothNumber: '01',
        status: 'Active',
        assignedStaffNames: [],
        assignedStaffIds: [],
        assignedDeviceNames: [],
        assignedDeviceIds: [],
        version: 0,
        createdAt: null,
      },
    ]);
    mockReloadStore.mockResolvedValue({
      storeId: 'TB-STR-000001',
      storeName: 'Cairo Road',
      storeNumber: '001',
      storeCode: 'CAI',
      cityId: 'city-lusaka',
      cityName: 'Lusaka',
      province: 'Lusaka',
      physicalAddress: '12 Cairo Road',
      status: 'Active',
      boothCount: 1,
      assignedStaffCount: 0,
      assignedDeviceCount: 0,
      version: 1,
      createdAt: null,
    });
    mockListCities.mockResolvedValue({
      cities: [
        { cityId: 'city-lusaka', cityName: 'Lusaka', province: 'Lusaka' },
      ],
    });
    mockUpdateStore.mockResolvedValue({
      store: {
        storeId: 'TB-STR-000001',
        storeName: 'Cairo Road Renamed',
        storeNumber: '001',
        storeCode: 'CAI',
        cityId: 'city-lusaka',
        cityName: 'Lusaka',
        province: 'Lusaka',
        physicalAddress: '12 Cairo Road',
        status: 'Active',
        boothCount: 1,
        assignedStaffCount: 0,
        assignedDeviceCount: 0,
        version: 2,
        createdAt: null,
      },
      version: 2,
      created: true,
    });

    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Cairo Road')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Edit Store/i }));
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeTruthy();
    });
    fireEvent.change(screen.getByDisplayValue('Cairo Road'), {
      target: { value: 'Cairo Road Renamed' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /Save changes/i }).closest('form')!
    );

    await waitFor(() => {
      expect(mockUpdateStore).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(screen.getByText('Cairo Road Renamed')).toBeTruthy();
    });
    expect(screen.queryByText('Cairo Road')).toBeNull();
  });
});

describe('StoresBoothsPage live Firebase Business Admin', () => {
  it('wires BA Stores & Booths only — not Owner or mock directory', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaListStores.mockResolvedValue({
      stores: [
        {
          storeId: 'TB-STR-000001',
          storeName: 'Cairo Road',
          storeNumber: '001',
          storeCode: 'CAI',
          cityId: null,
          cityName: 'Lusaka',
          province: null,
          physicalAddress: null,
          status: 'Active',
          boothCount: 2,
          assignedStaffCount: 1,
          assignedDeviceCount: 3,
          version: 2,
          createdAt: null,
        },
      ],
      nextPageToken: null,
    });
    renderPage('/business-owner/organization/stores?tab=booths');
    await waitFor(() => {
      expect(screen.getByText('Cairo Road')).toBeTruthy();
    });
    expect(mockBaListStores).toHaveBeenCalled();
    expect(mockListStores).not.toHaveBeenCalled();
    expect(mockGetStores).not.toHaveBeenCalled();
    expect(mockGetBooths).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo Store')).toBeNull();
    expect(screen.queryByRole('button', { name: /Add Store/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Edit Store/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Edit Booth/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Archive Store/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Archive Booth/i })).toBeNull();
  });

  it('marks booth parent mismatch unavailable without demo substitute', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaGetBooth.mockResolvedValue({
      booth: {
        boothId: 'TB-BTH-000001',
        storeId: 'TB-STR-000099',
        storeName: 'Other Store',
        boothName: 'Booth A',
        boothNumber: 'A',
        status: 'Active',
        assignedStaffNames: [],
        assignedStaffIds: [],
        assignedDeviceNames: [],
        assignedDeviceIds: [],
        version: 0,
        createdAt: null,
      },
    });
    renderPage(
      '/business-owner/organization/stores/TB-STR-000001/booths/TB-BTH-000001'
    );
    await waitFor(() => {
      expect(screen.getByText(/Booth unavailable/i)).toBeTruthy();
    });
    expect(mockBaGetBooth).toHaveBeenCalledWith({
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
    });
    expect(mockGetBooths).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
  });

  it('clears demo stores when switching local BA to Firebase BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      fullName: 'Demo Admin',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    const { rerender } = renderPage();
    await waitFor(() => {
      expect(mockGetStores).toHaveBeenCalled();
    });
    expect(screen.getByText('Demo Store')).toBeTruthy();

    mockGetStores.mockClear();
    mockBaListStores.mockResolvedValue({ stores: [], nextPageToken: null });
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    rerender(
      <MemoryRouter initialEntries={['/business-owner/organization/stores']}>
        <Routes>
          <Route
            path="/business-owner/organization/stores"
            element={<StoresBoothsPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(mockBaListStores).toHaveBeenCalled();
    });
    expect(mockGetStores).not.toHaveBeenCalled();
    expect(mockListStores).not.toHaveBeenCalled();
    expect(mockListAssignmentStaff).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo Store')).toBeNull();
  });
});

describe('StoresBoothsPage demo preservation', () => {
  it('keeps mock stores for local Owner and does not call live archive mutators', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      fullName: 'Demo Owner',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderPage();
    await waitFor(() => {
      expect(mockGetStores).toHaveBeenCalled();
    });
    expect(mockListStores).not.toHaveBeenCalled();
    expect(mockUpdateStore).not.toHaveBeenCalled();
    expect(mockUpdateBooth).not.toHaveBeenCalled();
    expect(mockArchiveStore).not.toHaveBeenCalled();
    expect(mockArchiveBooth).not.toHaveBeenCalled();
    expect(screen.getByText('Demo Store')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Edit Store/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Delete Store/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Archive Store/i })).toBeNull();
  });

  it('keeps the assignments table on mock users and does not call listBusinessStaff', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      fullName: 'Demo Owner',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    mockGetUsers.mockReturnValue([
      {
        id: 'USR-AGT-DEMO',
        businessId: 'BIZ-LUS-001',
        firstName: 'Demo',
        lastName: 'Agent',
        username: 'demo.agent',
        email: 'demo.agent@example.com',
        role: 'agent',
        status: 'Active',
        passcodeHash: '',
        createdAt: '',
        createdBy: '',
        updatedAt: '',
        updatedBy: '',
      },
    ]);
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Staff Assignments' }));
    expect(screen.getByText('Demo Agent')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Assign Booth' })).toBeTruthy();
    expect(screen.queryByText('Loading staff assignments…')).toBeNull();
    expect(mockListAssignmentStaff).not.toHaveBeenCalled();
    expect(mockGetUsers).toHaveBeenCalled();
  });
});

const placedAgent = {
  staffId: 'TB-AGT-000401',
  firstName: 'Amina',
  lastName: 'Banda',
  username: 'amina.banda',
  email: 'amina@example.com',
  phone: null,
  role: 'agent',
  status: 'Active',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  assignmentVersion: 1,
  profileVersion: 1,
  passcodeSet: true,
  authProvisioned: true,
  createdAt: '2026-12-16T00:00:00.000Z',
};

const placedAdmin = {
  ...placedAgent,
  staffId: 'TB-BAD-000401',
  firstName: 'Chanda',
  lastName: 'Mwila',
  username: 'chanda.mwila',
  email: 'chanda@example.com',
  role: 'business_admin',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
};

function liveStoreAndBooth() {
  mockListStores.mockResolvedValue([
    {
      storeId: 'TB-STR-000001',
      storeName: 'Cairo Road',
      storeNumber: '001',
      storeCode: 'CAI',
      cityId: 'city-lusaka',
      cityName: 'Lusaka',
      province: 'Lusaka',
      physicalAddress: '12 Cairo Road',
      status: 'Active',
      boothCount: 1,
      assignedStaffCount: 1,
      assignedDeviceCount: 0,
      version: 1,
      createdAt: null,
    },
  ]);
  mockListBooths.mockResolvedValue([
    {
      boothId: 'TB-BTH-000001',
      storeId: 'TB-STR-000001',
      storeName: 'Cairo Road',
      boothName: 'Window 1',
      boothNumber: '01',
      status: 'Active',
      assignedStaffNames: [],
      assignedStaffIds: [],
      assignedDeviceNames: [],
      assignedDeviceIds: [],
      version: 0,
      createdAt: null,
    },
  ]);
}

describe('StoresBoothsPage live staff assignments', () => {
  it('joins Agent placement, shows Business Admins without booths, and drops other roles', async () => {
    liveStoreAndBooth();
    mockListAssignmentStaff.mockResolvedValue([
      placedAgent,
      placedAdmin,
      {
        ...placedAgent,
        staffId: 'TB-BAD-000402',
        firstName: 'Wrong',
        lastName: 'AgentId',
        role: 'agent',
      },
      {
        ...placedAgent,
        staffId: 'TB-AGT-000402',
        firstName: 'Wrong',
        lastName: 'AdminId',
        role: 'business_admin',
      },
    ]);
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Staff Assignments' }));

    await waitFor(() => {
      expect(screen.getByText('Amina Banda')).toBeTruthy();
    });
    expect(screen.getByText('Chanda Mwila')).toBeTruthy();
    expect(screen.getByText('Cairo Road')).toBeTruthy();
    expect(screen.getByText('Window 1')).toBeTruthy();
    expect(screen.getAllByText('Unassigned')).toHaveLength(1);
    expect(screen.getAllByText('No booth')).toHaveLength(1);
    expect(screen.getByText('Admin')).toBeTruthy();
    expect(screen.getByText('Agent')).toBeTruthy();
    expect(screen.queryByText('Wrong AgentId')).toBeNull();
    expect(screen.queryByText('Wrong AdminId')).toBeNull();
    expect(screen.queryByText('Owner')).toBeNull();
    expect(screen.queryByRole('button', { name: /Assign Booth|Manage Booth/i })).toBeNull();
    const assignedCard = screen.getByText('Assigned Staff').parentElement
      ?.parentElement;
    expect(assignedCard?.textContent).toContain('1');
    expect(mockGetUsers).not.toHaveBeenCalled();
  });

  it('shows an empty assignments table only after a successful empty directory', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Staff Assignments' }));
    await waitFor(() => {
      expect(screen.getByText('No staff assignments.')).toBeTruthy();
    });
    expect(screen.queryByText('Could not load staff assignments')).toBeNull();
    expect(mockGetUsers).not.toHaveBeenCalled();
  });

  it('shows a staff error and Retry inside the table, then replaces it with the full list', async () => {
    liveStoreAndBooth();
    mockListAssignmentStaff
      .mockRejectedValueOnce({
        kind: 'service_unavailable',
        message: BUSINESS_STAFF_ASSIGNMENT_REPEATED_PAGE_MESSAGE,
      })
      .mockResolvedValueOnce([placedAgent]);
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Staff Assignments' }));

    await waitFor(() => {
      expect(
        screen.getByText(BUSINESS_STAFF_ASSIGNMENT_REPEATED_PAGE_MESSAGE)
      ).toBeTruthy();
    });
    expect(screen.queryByText('Amina Banda')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'Retry staff assignments' })
    );
    await waitFor(() => {
      expect(screen.getByText('Amina Banda')).toBeTruthy();
    });
    expect(screen.getByText('Window 1')).toBeTruthy();
    expect(
      screen.queryByText(BUSINESS_STAFF_ASSIGNMENT_REPEATED_PAGE_MESSAGE)
    ).toBeNull();
  });

  it('shows the page-cap error without listing staff from the failed read', async () => {
    mockListAssignmentStaff.mockRejectedValue({
      kind: 'service_unavailable',
      message: BUSINESS_STAFF_ASSIGNMENT_PAGE_CAP_MESSAGE,
    });
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Staff Assignments' }));
    await waitFor(() => {
      expect(
        screen.getByText(BUSINESS_STAFF_ASSIGNMENT_PAGE_CAP_MESSAGE)
      ).toBeTruthy();
    });
    expect(screen.queryByText('Amina Banda')).toBeNull();
    expect(screen.getByRole('button', { name: 'Retry staff assignments' })).toBeTruthy();
    expect(mockGetUsers).not.toHaveBeenCalled();
  });

  it('rejects a missing role through the live parser and does not render an Agent', async () => {
    mockListAssignmentStaff.mockImplementation(async () => {
      return parseListBusinessStaffResponse({
        staff: [{ ...placedAgent, role: '' }],
        nextPageToken: null,
      }).staff;
    });
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Staff Assignments' }));
    await waitFor(() => {
      expect(screen.getByText(/missing or unknown role/i)).toBeTruthy();
    });
    expect(screen.queryByText('Amina Banda')).toBeNull();
    expect(screen.queryByText('Agent')).toBeNull();
  });

  it('ignores a staff response from the previous business session', async () => {
    const pending: Array<(rows: unknown[]) => void> = [];
    mockListAssignmentStaff.mockImplementation(
      () =>
        new Promise((resolve) => {
          pending.push(resolve);
        })
    );
    const view = renderPage();
    await waitFor(() => {
      expect(mockListAssignmentStaff).toHaveBeenCalledTimes(1);
    });

    authState.currentUser = {
      ...authState.currentUser,
      businessId: 'TB-BIZ-000222',
    };
    view.rerender(
      <MemoryRouter initialEntries={['/business-owner/organization/stores']}>
        <Routes>
          <Route
            path="/business-owner/organization/stores"
            element={<StoresBoothsPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(mockListAssignmentStaff).toHaveBeenCalledTimes(2);
    });

    pending[1]([
      {
        ...placedAgent,
        staffId: 'TB-AGT-000501',
        firstName: 'New',
        lastName: 'Agent',
      },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Staff Assignments' }));
    await waitFor(() => {
      expect(screen.getByText('New Agent')).toBeTruthy();
    });

    await act(async () => {
      pending[0]([
        {
          ...placedAgent,
          staffId: 'TB-AGT-000500',
          firstName: 'Old',
          lastName: 'Agent',
        },
      ]);
    });
    expect(screen.queryByText('Old Agent')).toBeNull();
    expect(screen.getByText('New Agent')).toBeTruthy();
  });
});
