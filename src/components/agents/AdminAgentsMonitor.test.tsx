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
const mockListBusinesses = vi.fn();
const mockGetAgent = vi.fn();

vi.mock('../../services/adminAgentsService', () => ({
  listAdminAgentsPage: (...args: unknown[]) => mockListPage(...args),
  getAdminAgent: (...args: unknown[]) => mockGetAgent(...args),
}));

vi.mock('../../services/adminBusinessesService', () => ({
  listAllAdminBusinesses: (...args: unknown[]) => mockListBusinesses(...args),
}));

vi.mock('../../services/businessOwnerAgentsService', () => ({
  listBusinessOwnerAgentsPage: vi.fn(() => {
    throw new Error('Owner Agents callable must not be used');
  }),
  getBusinessOwnerAgent: vi.fn(() => {
    throw new Error('Owner Agents callable must not be used');
  }),
}));

import { AdminAgentsMonitor } from './AdminAgentsMonitor';

const BUSINESSES = [
  {
    businessId: 'TB-BIZ-000001',
    name: 'Cairo Agency',
    status: 'Active',
    ownerPublicId: null,
    ownerName: null,
    ownerEmail: null,
    onboardingApplicationId: null,
    logoInitials: 'CA',
    activatedAt: null,
    createdAt: null,
    updatedAt: null,
  },
  {
    businessId: 'TB-BIZ-000002',
    name: 'Ndola Agency',
    status: 'Active',
    ownerPublicId: null,
    ownerName: null,
    ownerEmail: null,
    onboardingApplicationId: null,
    logoInitials: 'NA',
    activatedAt: null,
    createdAt: null,
    updatedAt: null,
  },
];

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
  try {
    sessionStorage.clear();
  } catch {
    /* ignore */
  }
});

beforeEach(() => {
  mockListBusinesses.mockResolvedValue(BUSINESSES);
  mockListPage.mockResolvedValue({
    agents: [ACTIVE_AGENT, UNPROVISIONED],
    nextPageToken: 'page-2',
  });
});

function renderMonitor(initial = '/super-admin/people/agents') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <AdminAgentsMonitor />
    </MemoryRouter>
  );
}

describe('AdminAgentsMonitor', () => {
  it('requires Business selection before loading Agents', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(mockListBusinesses).toHaveBeenCalled();
    });
    expect(mockListPage).not.toHaveBeenCalled();
    expect(
      screen.getByText(/Select a Business to view Agents/i)
    ).toBeTruthy();
    expect(screen.queryByText('TB-AGT-000001')).toBeNull();
    expect(screen.queryByText('Mock Agent')).toBeNull();
    expect(screen.queryByText(/^Demo Agent$/)).toBeNull();
    expect(screen.queryByText(/ZMW\s/)).toBeNull();
  });

  it('loads roster after Business selection with status filter and null=Unavailable', async () => {
    renderMonitor();
    await waitFor(() => expect(mockListBusinesses).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText(/Agents Business selector/i), {
      target: { value: 'TB-BIZ-000001' },
    });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          pageToken: null,
        })
      );
    });
    expect(screen.getByText('TB-AGT-000001')).toBeTruthy();
    expect(screen.getByText('Available for new offers')).toBeTruthy();
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Offline$/i)).toBeNull();
    expect(screen.queryByText(/ZMW|On Active Request|Last Active/i)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Agent account status filter/i), {
      target: { value: 'Active' },
    });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          status: 'Active',
          pageToken: null,
        })
      );
    });
  });

  it('drops stale list responses after business switch', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    const firstPromise = new Promise((resolve) => {
      resolveFirst = resolve;
    });
    mockListPage.mockImplementationOnce(() => firstPromise);
    mockListPage.mockResolvedValue({
      agents: [
        {
          ...ACTIVE_AGENT,
          publicAgentId: 'TB-AGT-000099',
          displayName: 'Ndola Only Agent',
        },
      ],
      nextPageToken: null,
    });

    renderMonitor();
    await waitFor(() => expect(mockListBusinesses).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText(/Agents Business selector/i), {
      target: { value: 'TB-BIZ-000001' },
    });
    await waitFor(() => expect(mockListPage).toHaveBeenCalled());

    fireEvent.change(screen.getByLabelText(/Agents Business selector/i), {
      target: { value: 'TB-BIZ-000002' },
    });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ businessId: 'TB-BIZ-000002' })
      );
    });

    resolveFirst({
      agents: [ACTIVE_AGENT],
      nextPageToken: null,
    });

    await waitFor(() => {
      expect(screen.getByText('TB-AGT-000099')).toBeTruthy();
    });
    expect(screen.queryByText('TB-AGT-000001')).toBeNull();
    expect(screen.queryByText('Synth BoothAgent')).toBeNull();
  });

  it('paginates with stable tokens for selected Business', async () => {
    renderMonitor();
    await waitFor(() => expect(mockListBusinesses).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText(/Agents Business selector/i), {
      target: { value: 'TB-BIZ-000001' },
    });
    await waitFor(() => expect(screen.getByText('TB-AGT-000001')).toBeTruthy());
    mockListPage.mockResolvedValueOnce({
      agents: [UNPROVISIONED],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          pageToken: 'page-2',
        })
      );
    });
  });

  it('shows empty state after Business selection', async () => {
    mockListPage.mockResolvedValueOnce({ agents: [], nextPageToken: null });
    renderMonitor();
    await waitFor(() => expect(mockListBusinesses).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText(/Agents Business selector/i), {
      target: { value: 'TB-BIZ-000001' },
    });
    await waitFor(() => expect(screen.getByText(/^No Agents$/i)).toBeTruthy());
  });

  it('shows error state after Business selection', async () => {
    mockListPage.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Agents are temporarily unavailable.',
    });
    renderMonitor();
    await waitFor(() => expect(mockListBusinesses).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText(/Agents Business selector/i), {
      target: { value: 'TB-BIZ-000001' },
    });
    await waitFor(() => {
      expect(screen.getByText(/Could not load Agents/i)).toBeTruthy();
    });
    expect(
      screen.getByText(/Agents are temporarily unavailable/i)
    ).toBeTruthy();
  });
});
