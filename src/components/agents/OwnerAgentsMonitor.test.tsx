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

vi.mock('../../services/businessOwnerAgentsService', () => ({
  listBusinessOwnerAgentsPage: (...args: unknown[]) => mockListPage(...args),
  getBusinessOwnerAgent: vi.fn(),
}));

import { OwnerAgentsMonitor } from './OwnerAgentsMonitor';

const ACTIVE_AGENT = {
  publicAgentId: 'TB-AGT-000001',
  displayName: 'Synth BoothAgent',
  accountStatus: 'Active' as const,
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Counter 1',
  authProvisioned: true,
  createdAt: '2026-12-01T10:00:00.000Z',
  availabilityPreference: true,
  availabilityUpdatedAt: '2026-12-06T08:00:00.000Z',
  effectiveAvailable: true,
  openShift: {
    shiftId: 'TB-SHF-000001',
    startedAt: '2026-12-06T07:00:00.000Z',
    businessDate: '2026-12-06',
    storeId: 'TB-STR-000002',
    boothId: 'TB-BTH-000002',
    storeName: 'Shift Store',
    boothName: 'Shift Booth',
    servicePointName: null,
  },
};

const UNPROVISIONED = {
  ...ACTIVE_AGENT,
  publicAgentId: 'TB-AGT-000002',
  displayName: 'Unprovisioned Agent',
  authProvisioned: false,
  availabilityPreference: null,
  availabilityUpdatedAt: null,
  effectiveAvailable: null,
  openShift: null,
  storeId: null,
  boothId: null,
  storeName: null,
  boothName: null,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockListPage.mockResolvedValue({
    agents: [ACTIVE_AGENT, UNPROVISIONED],
    nextPageToken: 'page-2',
  });
});

function renderMonitor() {
  return render(
    <MemoryRouter>
      <OwnerAgentsMonitor />
    </MemoryRouter>
  );
}

describe('OwnerAgentsMonitor', () => {
  it('loads account-status filters and honest availability labels', async () => {
    renderMonitor();
    await waitFor(() => expect(screen.getByText('TB-AGT-000001')).toBeTruthy());
    expect(screen.getByText('Available for new offers')).toBeTruthy();
    expect(screen.getAllByText(/Account data unavailable|Availability data unavailable/i).length).toBeGreaterThan(0);
    expect(screen.getByText('Unprovisioned')).toBeTruthy();
    expect(screen.queryByText(/^Offline$/i)).toBeNull();
    expect(screen.queryByText(/On Active Request|Last Active|ZMW/i)).toBeNull();

    const statusFilter = screen.getByLabelText(
      /Agent account status filter/i
    ) as HTMLSelectElement;
    expect(Array.from(statusFilter.options).map((o) => o.value)).toEqual([
      'ALL',
      'Active',
      'Inactive',
      'Suspended',
    ]);

    fireEvent.change(statusFilter, { target: { value: 'Active' } });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'Active', pageToken: null })
      );
    });
  });

  it('paginates with stable tokens', async () => {
    renderMonitor();
    await waitFor(() => expect(screen.getByText('TB-AGT-000001')).toBeTruthy());
    mockListPage.mockResolvedValueOnce({
      agents: [UNPROVISIONED],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
    });
  });

  it('shows empty and error states', async () => {
    mockListPage.mockResolvedValueOnce({ agents: [], nextPageToken: null });
    const { unmount } = renderMonitor();
    await waitFor(() => expect(screen.getByText(/^No Agents$/i)).toBeTruthy());
    unmount();

    mockListPage.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Agents are temporarily unavailable.',
    });
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByText(/Could not load Agents/i)).toBeTruthy();
    });
  });
});
