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
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockListEmployees = vi.fn();
const mockListAgents = vi.fn();

vi.mock('../../services/adminTellerBudEmployeesService', () => ({
  listAdminTellerBudEmployees: (...args: unknown[]) =>
    mockListEmployees(...args),
}));

vi.mock('../../services/adminAgentsService', () => ({
  listAdminAgentsPage: (...args: unknown[]) => mockListAgents(...args),
  getAdminAgent: vi.fn(),
}));

import { AdminTellerBudEmployeesMonitor } from './AdminTellerBudEmployeesMonitor';

const ACTIVE = {
  executiveId: 'TB-EMP-000001',
  name: 'Ada Executive',
  jobTitle: 'Onboarding Executive',
  status: 'active' as const,
  phoneE164: '+260970026001',
  authLinked: true,
  createdAt: '2026-12-13T00:00:00.000Z',
  updatedAt: '2026-12-13T00:00:00.000Z',
};

const INACTIVE = {
  ...ACTIVE,
  executiveId: 'TB-EMP-000002',
  name: 'Inactive Executive',
  jobTitle: null,
  status: 'inactive' as const,
  phoneE164: null,
  authLinked: false,
};

const PROVISIONING = {
  ...ACTIVE,
  executiveId: 'TB-EMP-000003',
  name: 'Provisioning Executive',
  status: 'provisioning' as const,
  phoneE164: '+260971112222',
  authLinked: false,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockListEmployees.mockResolvedValue({
    employees: [ACTIVE, INACTIVE, PROVISIONING],
    nextPageToken: 'page-2',
  });
});

function renderMonitor(sessionKey = 'sa-1|sa-employees') {
  return render(
    <MemoryRouter initialEntries={['/super-admin/people/agents']}>
      <Routes>
        <Route
          path="/super-admin/people/agents"
          element={<AdminTellerBudEmployeesMonitor sessionKey={sessionKey} />}
        />
        <Route
          path="/super-admin/people/agents/:executiveId"
          element={<div>Employee detail route</div>}
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('AdminTellerBudEmployeesMonitor', () => {
  it('loads active, inactive, and provisioning employees without agent columns', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(mockListEmployees).toHaveBeenCalledWith(
        expect.objectContaining({ pageSize: 20, pageToken: null })
      );
    });
    expect(mockListAgents).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'TellerBud Employees' })).toBeTruthy();
    expect(screen.getAllByText('TB-EMP-000001').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ada Executive').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Inactive').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Provisioning').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Onboarding Executive').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
    expect(screen.getAllByText('+260 97 ••• 6001').length).toBeGreaterThan(0);
    expect(screen.queryByText('+260970026001')).toBeNull();
    expect(screen.getAllByText('Ready for assignment').length).toBeGreaterThan(0);
    expect(
      screen.getAllByText('Not assignable while inactive').length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText('Not assignable while provisioning').length
    ).toBeGreaterThan(0);
    expect(screen.queryByLabelText(/Agents Business selector/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Create Employee' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Deactivate/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Reactivate/i })).toBeNull();
    expect(
      screen.getAllByRole('button', { name: 'View TB-EMP-000001' }).length
    ).toBeGreaterThan(0);
    expect(screen.queryByText('TB-AGT-000001')).toBeNull();
  });

  it('filters by status and paginates with the returned token', async () => {
    renderMonitor();
    await waitFor(() =>
      expect(screen.getAllByText('TB-EMP-000001').length).toBeGreaterThan(0)
    );

    fireEvent.change(screen.getByLabelText(/TellerBud employee status filter/i), {
      target: { value: 'inactive' },
    });
    await waitFor(() => {
      expect(mockListEmployees).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'inactive', pageToken: null })
      );
    });

    mockListEmployees.mockResolvedValueOnce({
      employees: [INACTIVE],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListEmployees).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
    });
  });

  it('shows the empty state', async () => {
    mockListEmployees.mockResolvedValueOnce({
      employees: [],
      nextPageToken: null,
    });
    renderMonitor();
    await waitFor(() => {
      expect(screen.getAllByText('No TellerBud Employees').length).toBeGreaterThan(
        0
      );
    });
  });

  it('shows an error and retries the list', async () => {
    mockListEmployees.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'TellerBud employee service is temporarily unavailable.',
    });
    renderMonitor();
    await waitFor(() => {
      expect(
        screen.getByText(/Could not load TellerBud Employees/i)
      ).toBeTruthy();
    });
    mockListEmployees.mockResolvedValueOnce({
      employees: [ACTIVE],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    await waitFor(() => {
      expect(screen.getAllByText('TB-EMP-000001').length).toBeGreaterThan(0);
    });
  });

  it('clears previous rows when the Super Admin session changes', async () => {
    const view = renderMonitor('sa-1|sa-employees');
    await waitFor(() => {
      expect(screen.getAllByText('Ada Executive').length).toBeGreaterThan(0);
    });

    let resolveNext: (value: unknown) => void = () => undefined;
    mockListEmployees.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveNext = resolve;
        })
    );
    view.rerender(
      <MemoryRouter initialEntries={['/super-admin/people/agents']}>
        <Routes>
          <Route
            path="/super-admin/people/agents"
            element={
              <AdminTellerBudEmployeesMonitor sessionKey="sa-2|sa-employees" />
            }
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.queryByText('Ada Executive')).toBeNull();
    });
    resolveNext({
      employees: [
        {
          ...ACTIVE,
          executiveId: 'TB-EMP-000009',
          name: 'Second Session Employee',
        },
      ],
      nextPageToken: null,
    });
    await waitFor(() => {
      expect(
        screen.getAllByText('Second Session Employee').length
      ).toBeGreaterThan(0);
    });
    expect(screen.queryByText('Ada Executive')).toBeNull();
  });

  it('links an employee row to the detail route', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(
        screen.getAllByRole('button', { name: 'View TB-EMP-000001' }).length
      ).toBeGreaterThan(0);
    });
    fireEvent.click(
      screen.getAllByRole('button', { name: 'View TB-EMP-000001' })[0]
    );
    await waitFor(() => {
      expect(screen.getByText('Employee detail route')).toBeTruthy();
    });
  });
});
