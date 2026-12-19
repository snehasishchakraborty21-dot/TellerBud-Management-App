/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const listMyBusinessOnboardingAssignments = vi.fn();
const logout = vi.fn();

vi.mock('../services/businessOnboardingExecutiveService', () => ({
  listMyBusinessOnboardingAssignments: (...args: unknown[]) =>
    listMyBusinessOnboardingAssignments(...args),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: {
      role: 'executive',
      authSource: 'firebase',
      fullName: 'Field Executive',
      uid: 'exec-1',
    },
    logout,
  }),
}));

import { ExecutiveAssignmentsPage } from './ExecutiveAssignmentsPage';

const assignment = {
  applicationId: 'V893uCTlD5iOkkk0Om0A',
  status: 'Returned for Correction',
  businessId: 'TB-BIZ-000042',
  businessName: 'ASCO Global Solutions',
  scheduledOnboardingDate: '2026-12-12T08:00:00.000Z',
  appointmentStatus: 'Pending Reschedule',
  assignedAt: '2026-12-11T10:00:00.000Z',
};

function renderAssignments(path = '/executive/assignments') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/executive/assignments" element={<ExecutiveAssignmentsPage />} />
        <Route
          path="/executive/assignments/:id/tablet"
          element={<div>Tablet route</div>}
        />
      </Routes>
    </MemoryRouter>
  );
}

function expectUniformPageChrome() {
  const titles = screen.getAllByRole('heading', { name: 'My Assignments' });
  expect(titles).toHaveLength(1);
  const page = document.getElementById('executive-assignments-page');
  expect(page?.className).toContain('w-full');
  expect(page?.className).not.toContain('max-w-3xl');
  expect(page?.className).not.toContain('mx-auto');
}

afterEach(() => {
  cleanup();
  listMyBusinessOnboardingAssignments.mockReset();
  logout.mockReset();
});

beforeEach(() => {
  listMyBusinessOnboardingAssignments.mockResolvedValue({
    assignments: [assignment],
    nextPageToken: null,
  });
});

describe('ExecutiveAssignmentsPage uniform live layout', () => {
  it('shows one My Assignments title and a full-width assignment list', async () => {
    renderAssignments();
    await waitFor(() => {
      expect(screen.getByText('ASCO Global Solutions')).toBeTruthy();
    });
    expectUniformPageChrome();
    expect(screen.getByText('Returned for Correction')).toBeTruthy();
    expect(screen.getByText(/Appointment: Pending Reschedule/)).toBeTruthy();
    expect(screen.getByText(/TB-BIZ-000042/)).toBeTruthy();
    expect(listMyBusinessOnboardingAssignments).toHaveBeenCalledWith({
      pageSize: 20,
      pageToken: null,
    });
  });

  it('opens the assigned tablet route from a list row', async () => {
    renderAssignments();
    await waitFor(() => {
      expect(screen.getByText('ASCO Global Solutions')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('ASCO Global Solutions'));
    expect(screen.getByText('Tablet route')).toBeTruthy();
  });

  it('keeps one title and full width on the empty state', async () => {
    listMyBusinessOnboardingAssignments.mockResolvedValue({
      assignments: [],
      nextPageToken: null,
    });
    renderAssignments();
    await waitFor(() => {
      expect(screen.getByText('No assignments yet.')).toBeTruthy();
    });
    expectUniformPageChrome();
  });

  it('keeps one title and full width on the error state', async () => {
    listMyBusinessOnboardingAssignments.mockRejectedValue({
      kind: 'network',
      message: 'Assignments could not be loaded from Firebase.',
    });
    renderAssignments();
    await waitFor(() => {
      expect(
        screen.getByText('Assignments could not be loaded from Firebase.')
      ).toBeTruthy();
    });
    expectUniformPageChrome();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });
});
