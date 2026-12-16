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

const mockGetEmployee = vi.fn();
const mockListHistory = vi.fn();
const mockGetAdminAgent = vi.fn();
const mockDeactivate = vi.fn();
const mockReactivate = vi.fn();

vi.mock('../services/adminTellerBudEmployeesService', () => ({
  getAdminTellerBudEmployee: (...args: unknown[]) => mockGetEmployee(...args),
  listAdminTellerBudEmployeeHistory: (...args: unknown[]) =>
    mockListHistory(...args),
  deactivateAdminTellerBudEmployeeWithReconcile: (...args: unknown[]) =>
    mockDeactivate(...args),
  reactivateAdminTellerBudEmployeeWithReconcile: (...args: unknown[]) =>
    mockReactivate(...args),
}));

vi.mock('../services/adminAgentsService', () => ({
  getAdminAgent: (...args: unknown[]) => mockGetAdminAgent(...args),
  listAdminAgentsPage: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    uid: 'sa-1',
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { AdminTellerBudEmployeeDetailPage } from './AdminTellerBudEmployeeDetailPage';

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

const HISTORY_EVENT = {
  eventId: 'evt_1',
  action: 'employee_created',
  actorUid: 'sa-actor',
  occurredAt: '2026-12-13T00:00:00.000Z',
  previousStatus: 'provisioning',
  newStatus: 'active',
};

function renderDetail(path = '/super-admin/people/agents/TB-EMP-000001') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/people/agents"
          element={<div>Employees list</div>}
        />
        <Route
          path="/super-admin/people/agents/:executiveId"
          element={<AdminTellerBudEmployeeDetailPage />}
        />
        <Route
          path="/super-admin/people/businesses"
          element={<div>SA Businesses</div>}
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
    uid: 'sa-1',
    role: 'super_admin',
    authSource: 'firebase',
  };
  mockGetEmployee.mockResolvedValue({ employee: ACTIVE });
  mockListHistory.mockResolvedValue({
    events: [HISTORY_EVENT],
    nextPageToken: 'hist-2',
  });
});

describe('AdminTellerBudEmployeeDetailPage', () => {
  it('loads identity, readiness, and history without exposing phone or agent detail', async () => {
    renderDetail();
    await waitFor(() => {
      expect(mockGetEmployee).toHaveBeenCalledWith('TB-EMP-000001');
    });
    expect(mockGetAdminAgent).not.toHaveBeenCalled();
    expect(screen.getAllByText('Ada Executive').length).toBeGreaterThan(0);
    expect(screen.getAllByText('TB-EMP-000001').length).toBeGreaterThan(0);
    expect(screen.getByText('Onboarding Executive')).toBeTruthy();
    expect(screen.getByText('+260 97 ••• 6001')).toBeTruthy();
    expect(screen.queryByText('+260970026001')).toBeNull();
    expect(screen.getAllByText('Ready for assignment').length).toBeGreaterThan(0);
    await waitFor(() => {
      expect(mockListHistory).toHaveBeenCalledWith(
        expect.objectContaining({
          executiveId: 'TB-EMP-000001',
          pageToken: null,
        })
      );
    });
    expect(screen.getAllByText('Created').length).toBeGreaterThan(0);
    expect(screen.getByText('sa-actor')).toBeTruthy();
    expect(screen.queryByText(/authUid/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Create/i })).toBeNull();
    expect(screen.getByRole('button', { name: 'Deactivate' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Reactivate' })).toBeNull();
    expect(screen.queryByText('Agent unavailable')).toBeNull();
  });

  it('marks inactive and provisioning employees as not assignable', async () => {
    mockGetEmployee.mockResolvedValueOnce({
      employee: { ...ACTIVE, status: 'inactive', authLinked: false },
    });
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getByText('This employee is inactive and is not assignable.')
      ).toBeTruthy();
    });
    expect(screen.getAllByText('Not assignable while inactive').length).toBeGreaterThan(
      0
    );
    expect(screen.getByText('No')).toBeTruthy();
  });

  it('shows not found without substituting another employee', async () => {
    mockGetEmployee.mockRejectedValueOnce({
      kind: 'not_found',
      message: 'TellerBud employee was not found.',
    });
    renderDetail('/super-admin/people/agents/TB-EMP-000099');
    await waitFor(() => {
      expect(screen.getByText('TellerBud Employee not found')).toBeTruthy();
    });
    expect(screen.queryByText('Ada Executive')).toBeNull();
    expect(mockListHistory).not.toHaveBeenCalled();
  });

  it('retries after a detail load error', async () => {
    mockGetEmployee.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'TellerBud employee service is temporarily unavailable.',
    });
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getByText('TellerBud Employee unavailable')
      ).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    await waitFor(() => {
      expect(screen.getAllByText('Ada Executive').length).toBeGreaterThan(0);
    });
  });

  it('paginates history with the returned token', async () => {
    renderDetail();
    await waitFor(() =>
      expect(screen.getAllByText('Created').length).toBeGreaterThan(0)
    );
    mockListHistory.mockResolvedValueOnce({
      events: [
        {
          ...HISTORY_EVENT,
          eventId: 'evt_2',
          action: 'employee_deactivated',
          previousStatus: 'active',
          newStatus: 'inactive',
        },
      ],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListHistory).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'hist-2' })
      );
    });
    expect(screen.getByText('Deactivated')).toBeTruthy();
  });

  it('refreshes detail and history', async () => {
    renderDetail();
    await waitFor(() =>
      expect(screen.getAllByText('Ada Executive').length).toBeGreaterThan(0)
    );
    fireEvent.click(screen.getByRole('button', { name: /Refresh/i }));
    await waitFor(() => {
      expect(mockGetEmployee).toHaveBeenCalledTimes(2);
    });
  });

  it('clears the previous employee when the session changes', async () => {
    const view = renderDetail();
    await waitFor(() =>
      expect(screen.getAllByText('Ada Executive').length).toBeGreaterThan(0)
    );

    let resolveNext: (value: unknown) => void = () => undefined;
    mockGetEmployee.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveNext = resolve;
        })
    );
    authState.currentUser = {
      uid: 'sa-2',
      role: 'super_admin',
      authSource: 'firebase',
    };
    view.rerender(
      <MemoryRouter initialEntries={['/super-admin/people/agents/TB-EMP-000001']}>
        <Routes>
          <Route
            path="/super-admin/people/agents/:executiveId"
            element={<AdminTellerBudEmployeeDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.queryByText('Ada Executive')).toBeNull();
    });
    resolveNext({
      employee: { ...ACTIVE, name: 'Second Session Employee' },
    });
    await waitFor(() => {
      expect(
        screen.getAllByText('Second Session Employee').length
      ).toBeGreaterThan(0);
    });
  });

  it('redirects a non-live session away from employee detail', async () => {
    authState.currentUser = {
      uid: 'local',
      role: 'super_admin',
      authSource: 'local',
    };
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText('SA Businesses')).toBeTruthy();
    });
    expect(mockGetEmployee).not.toHaveBeenCalled();
  });
});

describe('AdminTellerBudEmployeeDetailPage status actions', () => {
  const ACTION_EMPLOYEE = {
    ...ACTIVE,
    executiveId: 'TB-EMP-000021',
    name: 'Status Action Employee',
  };

  it('shows Deactivate only for active, Reactivate only for inactive, and neither while provisioning', async () => {
    mockGetEmployee.mockResolvedValueOnce({ employee: ACTION_EMPLOYEE });
    const activeView = renderDetail('/super-admin/people/agents/TB-EMP-000021');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Deactivate' })).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: 'Reactivate' })).toBeNull();
    activeView.unmount();

    mockGetEmployee.mockResolvedValueOnce({
      employee: { ...ACTION_EMPLOYEE, status: 'inactive' },
    });
    const inactiveView = renderDetail(
      '/super-admin/people/agents/TB-EMP-000021'
    );
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Reactivate' })).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: 'Deactivate' })).toBeNull();
    inactiveView.unmount();

    mockGetEmployee.mockResolvedValueOnce({
      employee: { ...ACTION_EMPLOYEE, status: 'provisioning' },
    });
    renderDetail('/super-admin/people/agents/TB-EMP-000021');
    await waitFor(() => {
      expect(
        screen.getByText('This employee is still provisioning and is not assignable.')
      ).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: 'Deactivate' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reactivate' })).toBeNull();
  });

  it('requires confirmation naming the employee and cancels without mutating', async () => {
    mockGetEmployee.mockResolvedValue({ employee: ACTION_EMPLOYEE });
    renderDetail('/super-admin/people/agents/TB-EMP-000021');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Deactivate' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    expect(
      screen.getByText(/Confirm deactivation of/)
    ).toBeTruthy();
    expect(screen.getAllByText(/Status Action Employee/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/TB-EMP-000021/).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/removes assignment eligibility and Executive sign-in eligibility/)
    ).toBeTruthy();
    expect(screen.getByText(/Auth account is kept and the Executive claim stays in place/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText(/Confirm deactivation of/)).toBeNull();
    expect(mockDeactivate).not.toHaveBeenCalled();
  });

  it('ignores a duplicate confirm while deactivate is in flight', async () => {
    mockGetEmployee.mockResolvedValue({ employee: ACTION_EMPLOYEE });
    let resolveAction: (value: unknown) => void = () => undefined;
    mockDeactivate.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveAction = resolve;
        })
    );
    renderDetail('/super-admin/people/agents/TB-EMP-000021');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Deactivate' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Deactivate' }));
    fireEvent.click(screen.getByRole('button', { name: /Saving|Confirm Deactivate/ }));
    await waitFor(() => expect(mockDeactivate).toHaveBeenCalledTimes(1));
    mockGetEmployee.mockResolvedValue({
      employee: { ...ACTION_EMPLOYEE, status: 'inactive' },
    });
    resolveAction({
      ok: true,
      result: {
        employee: { ...ACTION_EMPLOYEE, status: 'inactive' },
        changed: true,
      },
    });
    await waitFor(() => {
      expect(screen.getByText(/Saved status: Inactive/)).toBeTruthy();
    });
    expect(mockDeactivate).toHaveBeenCalledTimes(1);
    expect(mockDeactivate).toHaveBeenCalledWith('TB-EMP-000021');
  });

  it('rereads detail and history after success and shows the saved status', async () => {
    mockGetEmployee
      .mockResolvedValueOnce({ employee: ACTION_EMPLOYEE })
      .mockResolvedValueOnce({
        employee: { ...ACTION_EMPLOYEE, status: 'inactive' },
      });
    mockDeactivate.mockResolvedValueOnce({
      ok: true,
      result: {
        employee: { ...ACTION_EMPLOYEE, status: 'inactive' },
        changed: true,
      },
    });
    renderDetail('/super-admin/people/agents/TB-EMP-000021');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Deactivate' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Deactivate' }));
    await waitFor(() => {
      expect(screen.getByText(/Saved status: Inactive/)).toBeTruthy();
    });
    expect(mockGetEmployee.mock.calls.length).toBeGreaterThan(1);
    expect(mockListHistory.mock.calls.length).toBeGreaterThan(1);
    expect(screen.getAllByText('Inactive').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Reactivate' })).toBeTruthy();
  });

  it('shows the saved status for a changed:false idempotent outcome', async () => {
    mockGetEmployee
      .mockResolvedValueOnce({
        employee: { ...ACTION_EMPLOYEE, status: 'inactive' },
      })
      .mockResolvedValueOnce({
        employee: { ...ACTION_EMPLOYEE, status: 'active' },
      });
    mockReactivate.mockResolvedValueOnce({
      ok: true,
      result: {
        employee: { ...ACTION_EMPLOYEE, status: 'active' },
        changed: false,
      },
    });
    renderDetail('/super-admin/people/agents/TB-EMP-000021');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Reactivate' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reactivate' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Reactivate' }));
    await waitFor(() => {
      expect(screen.getByText(/already Active/)).toBeTruthy();
    });
    expect(mockReactivate).toHaveBeenCalledTimes(1);
  });

  it('shows a conflict and rereads without repeating the mutation', async () => {
    mockGetEmployee.mockResolvedValue({ employee: ACTION_EMPLOYEE });
    mockDeactivate.mockResolvedValueOnce({
      ok: false,
      error: {
        kind: 'failed_precondition',
        message: 'Only an active TellerBud employee can be deactivated.',
      },
    });
    renderDetail('/super-admin/people/agents/TB-EMP-000021');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Deactivate' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Deactivate' }));
    await waitFor(() => {
      expect(
        screen.getByText(/Only an active TellerBud employee can be deactivated/)
      ).toBeTruthy();
    });
    expect(mockDeactivate).toHaveBeenCalledTimes(1);
    expect(mockGetEmployee.mock.calls.length).toBeGreaterThan(1);
  });

  it('uses the reconciled reread after an ambiguous result and does not mutate again', async () => {
    mockGetEmployee
      .mockResolvedValueOnce({ employee: ACTION_EMPLOYEE })
      .mockResolvedValueOnce({
        employee: { ...ACTION_EMPLOYEE, status: 'inactive' },
      });
    mockDeactivate.mockResolvedValueOnce({
      ok: true,
      reconciled: true,
      result: {
        employee: { ...ACTION_EMPLOYEE, status: 'inactive' },
        changed: false,
      },
    });
    renderDetail('/super-admin/people/agents/TB-EMP-000021');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Deactivate' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Deactivate' }));
    await waitFor(() => {
      expect(screen.getByText(/confirmed by reread/)).toBeTruthy();
    });
    expect(mockDeactivate).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText('Inactive').length).toBeGreaterThan(0);
  });

  it('discards an open confirmation when the session changes', async () => {
    mockGetEmployee.mockResolvedValue({ employee: ACTION_EMPLOYEE });
    const view = renderDetail('/super-admin/people/agents/TB-EMP-000021');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Deactivate' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    expect(screen.getByText(/Confirm deactivation of/)).toBeTruthy();

    authState.currentUser = {
      uid: 'sa-2',
      role: 'super_admin',
      authSource: 'firebase',
    };
    view.rerender(
      <MemoryRouter initialEntries={['/super-admin/people/agents/TB-EMP-000021']}>
        <Routes>
          <Route
            path="/super-admin/people/agents/:executiveId"
            element={<AdminTellerBudEmployeeDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.queryByText(/Confirm deactivation of/)).toBeNull();
    });
    expect(mockDeactivate).not.toHaveBeenCalled();
  });
});
