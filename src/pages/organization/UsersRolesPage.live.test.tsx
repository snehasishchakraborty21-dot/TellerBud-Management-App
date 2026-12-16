/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockListStaff = vi.fn();
const mockCreateStaff = vi.fn();
const mockBaListStaff = vi.fn();
const mockBaGetStaff = vi.fn();
const mockGetUsers = vi.fn();
const mockGetStores = vi.fn();
const mockGetBooths = vi.fn();
const mockSubscribe = vi.fn(() => () => undefined);
const mockProvisionBa = vi.fn();
const mockProvisionAgent = vi.fn();

vi.mock('../../services/businessStaffService', () => ({
  listAllBusinessStaff: (...args: unknown[]) => mockListStaff(...args),
  createBusinessStaff: (...args: unknown[]) => mockCreateStaff(...args),
  assignBusinessStaffToBooth: vi.fn(),
  unassignBusinessStaffFromBooth: vi.fn(),
  provisionBusinessAgentAuth: (...args: unknown[]) =>
    mockProvisionAgent(...args),
  provisionBusinessAdminAuth: (...args: unknown[]) => mockProvisionBa(...args),
}));

vi.mock('../../services/businessAgentStaffMutateService', () => ({
  updateBusinessAgentStaff: vi.fn(),
  setBusinessAgentStaffStatus: vi.fn(),
  resetBusinessAgentStaffPasscode: vi.fn(),
  reloadBusinessAgentStaff: vi.fn(),
}));

vi.mock('../../services/businessOwnerAdminStaffMutateService', () => ({
  updateBusinessAdminStaff: vi.fn(),
  setBusinessAdminStaffStatus: vi.fn(),
  resetBusinessAdminStaffPasscode: vi.fn(),
  reloadBusinessAdminStaff: vi.fn(),
}));

vi.mock('../../services/businessAdminStaffService', () => ({
  listBusinessAdminStaffPage: (...args: unknown[]) => mockBaListStaff(...args),
  getBusinessAdminStaff: (...args: unknown[]) => mockBaGetStaff(...args),
}));

vi.mock('../../services/businessStoresService', () => ({
  listAllBusinessStores: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../services/businessBoothsService', () => ({
  listAllBusinessBooths: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../services/organizationService', () => ({
  organizationService: {
    getUsers: (...args: unknown[]) => mockGetUsers(...args),
    getStores: (...args: unknown[]) => mockGetStores(...args),
    getBooths: (...args: unknown[]) => mockGetBooths(...args),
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

import { UsersRolesPage } from './UsersRolesPage';

function renderPage(path = '/business-owner/organization/users') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/business-owner/organization/users"
          element={<UsersRolesPage />}
        />
        <Route
          path="/business-owner/organization/users/:staffId"
          element={<UsersRolesPage />}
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
  mockListStaff.mockResolvedValue([]);
  mockCreateStaff.mockReset();
  mockBaListStaff.mockResolvedValue({ staff: [], nextPageToken: null });
  mockBaGetStaff.mockResolvedValue({ staff: null });
  mockGetUsers.mockReturnValue([
    {
      id: 'USR-DEMO-001',
      firstName: 'Demo',
      lastName: 'Agent',
      username: 'demo.agent',
      role: 'agent',
      status: 'Active',
    },
  ]);
  mockGetStores.mockReturnValue([]);
  mockGetBooths.mockReturnValue([]);
});

describe('UsersRolesPage live Firebase Owner', () => {
  it('uses Owner staff callable and does not load mock users as the roster', async () => {
    renderPage();
    await waitFor(() => {
      expect(mockListStaff).toHaveBeenCalled();
    });
    expect(mockGetUsers).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo Agent')).toBeNull();
  });
});

describe('UsersRolesPage live Firebase Business Admin', () => {
  it('wires BA Staff Directory only — not Owner staff or mock users', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaListStaff.mockResolvedValue({
      staff: [
        {
          staffId: 'TB-BAD-000101',
          firstName: 'Mwape',
          lastName: 'Banda',
          role: 'business_admin',
          status: 'Active',
          storeId: null,
          boothId: null,
          storeName: null,
          boothName: null,
          createdAt: null,
        },
      ],
      nextPageToken: null,
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Staff Directory')).toBeTruthy();
    });
    expect(mockBaListStaff).toHaveBeenCalled();
    expect(mockListStaff).not.toHaveBeenCalled();
    expect(mockGetUsers).not.toHaveBeenCalled();
    expect(screen.getByText('Mwape Banda')).toBeTruthy();
    expect(screen.getByText('TB-BAD-000101')).toBeTruthy();
    expect(screen.queryByText('Demo Agent')).toBeNull();
    expect(
      screen.getByRole('button', { name: /^Create Agent$/i })
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Create Business Admin|Invite/i })
    ).toBeNull();
  });

  it('shows unavailable staff detail for foreign/missing get without demo substitute', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaGetStaff.mockRejectedValue({
      kind: 'not_found',
      message: 'Staff member was not found for this Business Admin.',
    });
    renderPage('/business-owner/organization/users/TB-BAD-999999');
    await waitFor(() => {
      expect(screen.getByText(/Staff unavailable/i)).toBeTruthy();
    });
    expect(mockBaGetStaff).toHaveBeenCalledWith('TB-BAD-999999');
    expect(mockGetUsers).not.toHaveBeenCalled();
    expect(mockListStaff).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
  });

  it('clears demo users when switching local BA to Firebase BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      fullName: 'Demo Admin',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    const { rerender } = renderPage();
    await waitFor(() => {
      expect(mockGetUsers).toHaveBeenCalled();
    });
    expect(screen.getByText(/Demo/)).toBeTruthy();

    mockGetUsers.mockClear();
    mockBaListStaff.mockResolvedValue({ staff: [], nextPageToken: null });
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    rerender(
      <MemoryRouter initialEntries={['/business-owner/organization/users']}>
        <Routes>
          <Route
            path="/business-owner/organization/users"
            element={<UsersRolesPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(mockBaListStaff).toHaveBeenCalled();
    });
    expect(mockGetUsers).not.toHaveBeenCalled();
    expect(mockListStaff).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo Agent')).toBeNull();
    expect(screen.getByText(/No staff found/i)).toBeTruthy();
  });
});

describe('UsersRolesPage demo preservation', () => {
  it('keeps mock users for local Owner', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      fullName: 'Demo Owner',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderPage();
    await waitFor(() => {
      expect(mockGetUsers).toHaveBeenCalled();
    });
    expect(mockListStaff).not.toHaveBeenCalled();
  });
});

function baStaffRow(overrides: Record<string, unknown> = {}) {
  return {
    staffId: 'TB-BAD-000101',
    firstName: 'Mwape',
    lastName: 'Banda',
    username: 'mwape.banda',
    email: 'mwape@example.com',
    phone: null,
    role: 'business_admin',
    status: 'Active',
    storeId: null,
    boothId: null,
    assignmentVersion: 1,
    profileVersion: 1,
    passcodeSet: true,
    authProvisioned: false,
    createdAt: '2026-03-01T00:00:00.000Z',
    ...overrides,
  };
}

async function openMoreOptionsForStaff(name: RegExp | string) {
  await waitFor(() => {
    expect(screen.getByText(name)).toBeTruthy();
  });
  const row = screen.getByText(name).closest('tr');
  expect(row).toBeTruthy();
  const more = within(row as HTMLElement).getByTitle('More Options');
  fireEvent.click(more);
}

describe('UsersRolesPage Owner Business Admin provision', () => {
  it('offers Provision Business Admin Access only for Active BA with passcode and no Auth link', async () => {
    mockListStaff.mockResolvedValue([
      baStaffRow(),
      baStaffRow({
        staffId: 'TB-BAD-000102',
        firstName: 'No',
        lastName: 'Passcode',
        username: 'no.pass',
        passcodeSet: false,
      }),
      baStaffRow({
        staffId: 'TB-BAD-000103',
        firstName: 'Already',
        lastName: 'Linked',
        username: 'already.linked',
        authProvisioned: true,
      }),
      baStaffRow({
        staffId: 'TB-BAD-000104',
        firstName: 'Inactive',
        lastName: 'Admin',
        username: 'inactive.ba',
        status: 'Inactive',
      }),
      {
        staffId: 'TB-AGT-000201',
        firstName: 'Agent',
        lastName: 'Row',
        username: 'agent.row',
        email: 'agent@example.com',
        phone: null,
        role: 'agent',
        status: 'Active',
        storeId: null,
        boothId: null,
        assignmentVersion: 1,
        profileVersion: 1,
        passcodeSet: true,
        authProvisioned: false,
        createdAt: '2026-03-01T00:00:00.000Z',
      },
    ]);

    renderPage();
    await openMoreOptionsForStaff(/Mwape Banda/);
    expect(
      screen.getByRole('button', { name: /Provision Business Admin Access/i })
    ).toBeTruthy();

    fireEvent.click(document.body);
    await openMoreOptionsForStaff(/No Passcode/);
    expect(
      screen.queryByRole('button', { name: /Provision Business Admin Access/i })
    ).toBeNull();

    fireEvent.click(document.body);
    await openMoreOptionsForStaff(/Already Linked/);
    expect(
      screen.queryByRole('button', { name: /Provision Business Admin Access/i })
    ).toBeNull();

    fireEvent.click(document.body);
    await openMoreOptionsForStaff(/Inactive Admin/);
    expect(
      screen.queryByRole('button', { name: /Provision Business Admin Access/i })
    ).toBeNull();
  });

  it('provisions BA access and shows server-confirmed ID plus created state', async () => {
    mockListStaff.mockResolvedValue([baStaffRow()]);
    mockProvisionBa.mockResolvedValue({
      staffId: 'TB-BAD-000101',
      authUid: 'secret-uid',
      publicBusinessAdminId: 'TB-BAD-000101',
      businessId: 'TB-BIZ-009901',
      authProvisioned: true,
      created: true,
      staff: baStaffRow({ authProvisioned: true }),
    });

    renderPage();
    await openMoreOptionsForStaff(/Mwape Banda/);
    fireEvent.click(
      screen.getByRole('button', { name: /Provision Business Admin Access/i })
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Provision Business Admin Access/i,
        })
      ).toBeTruthy();
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm Provisioning/i })
    );

    await waitFor(() => {
      expect(mockProvisionBa).toHaveBeenCalledWith({
        staffId: 'TB-BAD-000101',
      });
    });
    await waitFor(() => {
      expect(
        screen.getByText(
          /Business Admin access provisioned\. Business Admin ID TB-BAD-000101\./i
        )
      ).toBeTruthy();
    });
    expect(screen.queryByText(/secret-uid/i)).toBeNull();
  });

  it('treats created:false as a successful retry without claiming a new Auth link', async () => {
    mockListStaff.mockResolvedValue([baStaffRow()]);
    mockProvisionBa.mockResolvedValue({
      staffId: 'TB-BAD-000101',
      authUid: 'secret-uid',
      publicBusinessAdminId: 'TB-BAD-000101',
      businessId: 'TB-BIZ-009901',
      authProvisioned: true,
      created: false,
      staff: baStaffRow({ authProvisioned: true }),
    });

    renderPage();
    await openMoreOptionsForStaff(/Mwape Banda/);
    fireEvent.click(
      screen.getByRole('button', { name: /Provision Business Admin Access/i })
    );
    fireEvent.click(
      await screen.findByRole('button', { name: /Confirm Provisioning/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Account was already provisioned/i)
      ).toBeTruthy();
    });
  });

  it('shows Agent controls on Agent rows and BA controls on TB-BAD rows — never crossed', async () => {
    mockListStaff.mockResolvedValue([
      baStaffRow(),
      {
        staffId: 'TB-AGT-000201',
        firstName: 'Agent',
        lastName: 'Row',
        username: 'agent.row',
        email: 'agent@example.com',
        phone: null,
        role: 'agent',
        status: 'Active',
        storeId: null,
        boothId: null,
        assignmentVersion: 1,
        profileVersion: 1,
        passcodeSet: true,
        authProvisioned: false,
        createdAt: '2026-03-01T00:00:00.000Z',
      },
    ]);

    renderPage();
    await waitFor(() => {
      expect(screen.getByText(/Agent Row/i)).toBeTruthy();
    });

    const agentRow = screen.getByText(/Agent Row/i).closest('tr');
    expect(
      within(agentRow as HTMLElement).getByRole('button', { name: /^Edit$/i })
    ).toBeTruthy();

    await openMoreOptionsForStaff(/Agent Row/);
    expect(
      screen.getByRole('button', { name: /Edit Agent/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Reset Passcode/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Deactivate Agent/i })
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Edit Business Admin/i })
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Deactivate Business Admin/i })
    ).toBeNull();
    expect(screen.queryByRole('button', { name: /Delete User/i })).toBeNull();

    fireEvent.click(document.body);
    await openMoreOptionsForStaff(/Mwape Banda/);
    expect(screen.queryByRole('button', { name: /Edit Agent/i })).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Deactivate Agent/i })
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: /Edit Business Admin/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Reset Passcode/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Deactivate Business Admin/i })
    ).toBeTruthy();
    expect(
      within(screen.getByText(/Mwape Banda/).closest('tr') as HTMLElement).getByRole(
        'button',
        { name: /^Edit$/i }
      )
    ).toBeTruthy();
  });
});

async function openOwnerCreateModal() {
  renderPage();
  await waitFor(() => {
    expect(mockListStaff).toHaveBeenCalled();
  });
  fireEvent.click(document.getElementById('btn-create-user-header')!);
  await waitFor(() => {
    expect(screen.getByLabelText(/Mobile Number/i)).toBeTruthy();
  });
  const form = screen.getByLabelText(/Mobile Number/i).closest('form');
  expect(form).toBeTruthy();
  return form as HTMLFormElement;
}

function selectCreateRoleBusinessAdmin(form: HTMLElement) {
  fireEvent.click(
    within(form).getByRole('button', { name: /Business Admin/i })
  );
}

function fillCreateBasics(form: HTMLElement, opts?: { passcode?: string }) {
  fireEvent.change(within(form).getByPlaceholderText('e.g. Kelvin'), {
    target: { value: 'Chanda' },
  });
  fireEvent.change(within(form).getByPlaceholderText('e.g. Phiri'), {
    target: { value: 'Mwila' },
  });
  fireEvent.change(
    within(form).getByPlaceholderText('kelvin.phiri@lusakaagency.zm'),
    { target: { value: 'chanda@example.com' } }
  );
  const passcodeInput = form.querySelector(
    'input[name="staff-create-passcode"]'
  ) as HTMLInputElement;
  fireEvent.change(passcodeInput, {
    target: { value: opts?.passcode ?? '012345' },
  });
}

function createModalSubmit(form: HTMLElement) {
  return within(form).getByRole('button', {
    name: /^Create User$/i,
  }) as HTMLButtonElement;
}

describe('UsersRolesPage Owner Create Business Admin phone', () => {
  it('labels phone required for Business Admin and hides Store/Booth placement', async () => {
    const form = await openOwnerCreateModal();
    selectCreateRoleBusinessAdmin(form);

    const phoneLabel = within(form)
      .getByText(/^Mobile Number/i)
      .closest('label');
    expect(phoneLabel?.textContent).toMatch(/\*/);
    expect(within(form).queryByText(/Booth assignment: Unassigned/i)).toBeNull();
    expect(within(form).queryByLabelText(/^Store/i)).toBeNull();
    expect(within(form).queryByLabelText(/^Booth/i)).toBeNull();
    expect(
      within(form).getByText(/Access Scope: All Stores & Booths/i)
    ).toBeTruthy();
    expect(createModalSubmit(form).disabled).toBe(true);
  });

  it('blocks Business Admin submit when phone is blank and does not call create', async () => {
    const form = await openOwnerCreateModal();
    selectCreateRoleBusinessAdmin(form);
    fillCreateBasics(form);

    const submit = createModalSubmit(form);
    expect(submit.disabled).toBe(true);
    fireEvent.submit(form);

    await waitFor(() => {
      expect(
        within(form).getByText(
          /Zambia mobile number is required for Business Admin/i
        )
      ).toBeTruthy();
    });
    expect(mockCreateStaff).not.toHaveBeenCalled();
  });

  it('shows field error for invalid Business Admin phone and does not call create', async () => {
    const form = await openOwnerCreateModal();
    selectCreateRoleBusinessAdmin(form);
    fillCreateBasics(form);
    fireEvent.change(within(form).getByLabelText(/Mobile Number/i), {
      target: { value: '12345' },
    });

    expect(
      within(form).getByText(/Enter a valid Zambia mobile number/i)
    ).toBeTruthy();
    expect(createModalSubmit(form).disabled).toBe(true);
    expect(mockCreateStaff).not.toHaveBeenCalled();
  });

  it('sends normalized phone for valid Business Admin create without placement keys', async () => {
    mockCreateStaff.mockResolvedValue({
      staff: {
        staffId: 'TB-BAD-000201',
        firstName: 'Chanda',
        lastName: 'Mwila',
        username: 'chanda.mwila',
        email: 'chanda@example.com',
        phone: '+260971000001',
        role: 'business_admin',
        status: 'Active',
        storeId: null,
        boothId: null,
        assignmentVersion: 0,
        profileVersion: 1,
        passcodeSet: true,
        authProvisioned: false,
        createdAt: '2026-12-15T00:00:00.000Z',
      },
    });
    mockListStaff.mockResolvedValue([]);

    const form = await openOwnerCreateModal();
    selectCreateRoleBusinessAdmin(form);
    fillCreateBasics(form, { passcode: '012345' });
    fireEvent.change(within(form).getByLabelText(/Mobile Number/i), {
      target: { value: '0971000001' },
    });

    const submit = createModalSubmit(form);
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);

    await waitFor(() => {
      expect(mockCreateStaff).toHaveBeenCalledTimes(1);
    });
    const payload = mockCreateStaff.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.role).toBe('business_admin');
    expect(payload.phone).toBe('+260971000001');
    expect(payload).not.toHaveProperty('storeId');
    expect(payload).not.toHaveProperty('boothId');
    expect(String(payload.passcode).length).toBeGreaterThanOrEqual(5);
    expect(String(payload.passcode).length).toBeLessThanOrEqual(12);
  });

  it('keeps Agent phone optional and shows Unassigned booth note', async () => {
    mockCreateStaff.mockResolvedValue({
      staff: {
        staffId: 'TB-AGT-000201',
        firstName: 'Agent',
        lastName: 'One',
        username: 'agent.one',
        email: 'agent@example.com',
        phone: null,
        role: 'agent',
        status: 'Active',
        storeId: null,
        boothId: null,
        assignmentVersion: 0,
        profileVersion: 1,
        passcodeSet: true,
        authProvisioned: false,
        createdAt: '2026-12-15T00:00:00.000Z',
      },
    });

    const form = await openOwnerCreateModal();
    expect(
      within(form).getByText(/Booth assignment: Unassigned/i)
    ).toBeTruthy();
    expect(
      within(form).queryByText(/Access Scope: All Stores & Booths/i)
    ).toBeNull();

    const phoneLabel = within(form)
      .getByText(/^Mobile Number/i)
      .closest('label');
    expect(phoneLabel?.textContent).toMatch(/optional/i);
    expect(createModalSubmit(form).disabled).toBe(false);

    fillCreateBasics(form, { passcode: '0123' });
    fireEvent.click(createModalSubmit(form));

    await waitFor(() => {
      expect(mockCreateStaff).toHaveBeenCalledTimes(1);
    });
    const payload = mockCreateStaff.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.role).toBe('agent');
    expect(payload).not.toHaveProperty('phone');
    expect(payload).not.toHaveProperty('storeId');
    expect(payload).not.toHaveProperty('boothId');
  });
});
