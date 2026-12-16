/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockListPage = vi.fn();

vi.mock('../../services/businessAdminAgentsService', () => ({
  listBusinessAdminAgentsPage: (...args: unknown[]) => mockListPage(...args),
}));

vi.mock('../../services/businessOwnerAgentsService', () => ({
  listBusinessOwnerAgentsPage: vi.fn(),
  getBusinessOwnerAgent: vi.fn(),
}));

import { BusinessAdminAgentsMonitor } from './BusinessAdminAgentsMonitor';

const AGENT = {
  publicAgentId: 'TB-AGT-000101',
  displayName: 'BA Roster Agent',
  accountStatus: 'Active' as const,
  storeId: null,
  boothId: null,
  storeName: null,
  boothName: null,
  authProvisioned: false,
  createdAt: null,
  availabilityPreference: null,
  availabilityUpdatedAt: null,
  effectiveAvailable: null,
  openShift: null,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockListPage.mockResolvedValue({ agents: [AGENT], nextPageToken: null });
});

describe('BusinessAdminAgentsMonitor', () => {
  it('shows loading then roster rows with Unavailable for missing account facts', async () => {
    render(
      <MemoryRouter>
        <BusinessAdminAgentsMonitor />
      </MemoryRouter>
    );
    expect(screen.getByText(/Loading Agents/i)).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText('BA Roster Agent')).toBeTruthy();
    });
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Offline$/i)).toBeNull();
  });

  it('ignores stale responses after a newer filter request', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    const first = new Promise((resolve) => {
      resolveFirst = resolve;
    });
    mockListPage
      .mockImplementationOnce(() => first)
      .mockResolvedValueOnce({ agents: [AGENT], nextPageToken: null });

    render(
      <MemoryRouter>
        <BusinessAdminAgentsMonitor />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Agent account status filter/i), {
      target: { value: 'Suspended' },
    });

    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledTimes(2);
    });

    resolveFirst({
      agents: [
        {
          ...AGENT,
          publicAgentId: 'TB-AGT-000999',
          displayName: 'Stale Agent',
        },
      ],
      nextPageToken: null,
    });

    await waitFor(() => {
      expect(screen.getByText('BA Roster Agent')).toBeTruthy();
    });
    expect(screen.queryByText('Stale Agent')).toBeNull();
  });

  it('surfaces list errors with retry and never Owner write controls', async () => {
    mockListPage.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Agents are temporarily unavailable. Please try again shortly.',
    });
    render(
      <MemoryRouter>
        <BusinessAdminAgentsMonitor />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText(/Could not load Agents/i)).toBeTruthy();
    });
    expect(
      screen.queryByRole('button', {
        name: /Provision|Assign Booth|Deactivate|Delete/i,
      })
    ).toBeNull();
  });
});
