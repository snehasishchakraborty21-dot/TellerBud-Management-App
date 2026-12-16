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

const mockGetAdminAgent = vi.fn();
const mockGetOwnerAgent = vi.fn();
const mockGetAgentById = vi.fn();

vi.mock('../services/adminAgentsService', () => ({
  getAdminAgent: (...args: unknown[]) => mockGetAdminAgent(...args),
  listAdminAgentsPage: vi.fn(),
}));

vi.mock('../services/businessOwnerAgentsService', () => ({
  getBusinessOwnerAgent: (...args: unknown[]) => mockGetOwnerAgent(...args),
  listBusinessOwnerAgentsPage: vi.fn(),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getAgentById: (...args: unknown[]) => mockGetAgentById(...args),
    subscribe: () => () => undefined,
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as 'super_admin' | 'business_owner' | 'business_admin',
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: '',
    businessName: '',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { AdminAgentDetailPage } from './AdminAgentDetailPage';
import { AdminAgentsPage } from './AdminAgentsPage';

const LIVE_AGENT = {
  publicAgentId: 'TB-AGT-000001',
  displayName: 'Synth BoothAgent',
  accountStatus: 'Active' as const,
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Counter 1',
  authProvisioned: true,
  createdAt: '2026-12-01T10:00:00.000Z',
  availabilityPreference: false,
  availabilityUpdatedAt: '2026-12-06T08:00:00.000Z',
  effectiveAvailable: false,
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

function renderDetail(
  path = '/super-admin/people/agents/TB-AGT-000001?businessId=TB-BIZ-000001'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/people/agents"
          element={<div>Agents list</div>}
        />
        <Route
          path="/super-admin/people/agents/:id"
          element={<AdminAgentDetailPage />}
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
    role: 'super_admin',
    authSource: 'firebase',
    businessId: '',
    businessName: '',
  };
  mockGetAdminAgent.mockResolvedValue({ agent: LIVE_AGENT });
});

describe('AdminAgentDetailPage live Super Admin', () => {
  it('loads getAdminAgent with businessId + publicAgentId and shows open-shift snapshot', async () => {
    renderDetail();
    await waitFor(() => {
      expect(mockGetAdminAgent).toHaveBeenCalledWith({
        businessId: 'TB-BIZ-000001',
        publicAgentId: 'TB-AGT-000001',
      });
    });
    expect(mockGetOwnerAgent).not.toHaveBeenCalled();
    expect(mockGetAgentById).not.toHaveBeenCalled();
    expect(screen.getByText('Synth BoothAgent')).toBeTruthy();
    expect(screen.getByText('Current store/booth (verified placement)')).toBeTruthy();
    expect(screen.getByText(/Cairo Road/i)).toBeTruthy();
    expect(screen.getByText('Booth snapshot at shift start')).toBeTruthy();
    expect(
      screen.getByText(/Started 2026-12-06T07:00:00\.000Z · Shift Store · Shift Booth/)
    ).toBeTruthy();
    expect(screen.getByText('Not available for new offers')).toBeTruthy();
    expect(screen.getByText(/Prefers Offline/i)).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /Operational history unavailable/i })
    ).toBeTruthy();
    expect(screen.queryByText(/ZMW\s/)).toBeNull();
    expect(screen.queryByText('No Operational History Found')).toBeNull();
  });

  it('marks missing businessId deep links unavailable without calling get', async () => {
    renderDetail('/super-admin/people/agents/TB-AGT-000001');
    await waitFor(() => {
      expect(screen.getByText(/Agent unavailable/i)).toBeTruthy();
    });
    expect(mockGetAdminAgent).not.toHaveBeenCalled();
    expect(
      screen.getByText(/Select a Business from the Super Admin directory/i)
    ).toBeTruthy();
  });

  it('marks stale/foreign detail unavailable with Back and Refresh', async () => {
    mockGetAdminAgent.mockRejectedValue({
      kind: 'not_found',
      message: 'Agent was not found for the selected Business.',
    });
    renderDetail(
      '/super-admin/people/agents/TB-AGT-009999?businessId=TB-BIZ-000001'
    );
    await waitFor(() => {
      expect(screen.getByText(/Agent unavailable/i)).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Back to Agents/i }));
    await waitFor(() => expect(screen.getByText('Agents list')).toBeTruthy());
  });

  it('rejects mismatched publicAgentId substitution', async () => {
    mockGetAdminAgent.mockResolvedValue({
      agent: {
        ...LIVE_AGENT,
        publicAgentId: 'TB-AGT-000777',
        displayName: 'Wrong Name Substitute',
      },
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText(/Agent unavailable/i)).toBeTruthy();
    });
    expect(screen.queryByText('Wrong Name Substitute')).toBeNull();
    expect(screen.queryByText('Synth BoothAgent')).toBeNull();
  });

  it('labels null availability Unavailable on profile', async () => {
    mockGetAdminAgent.mockResolvedValue({
      agent: {
        ...LIVE_AGENT,
        availabilityPreference: null,
        effectiveAvailable: null,
        openShift: null,
      },
    });
    renderDetail();
    await waitFor(() => expect(screen.getByText('Synth BoothAgent')).toBeTruthy());
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Offline$/i)).toBeNull();
    expect(screen.getByText(/No validated open shift pointer/i)).toBeTruthy();
  });
});

describe('AdminAgentsPage role boundary and demo preservation', () => {
  it('redirects non-live Super Admin away from live Agents', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      businessId: '',
      businessName: '',
    };
    render(
      <MemoryRouter initialEntries={['/super-admin/people/agents']}>
        <Routes>
          <Route path="/super-admin/people/agents" element={<AdminAgentsPage />} />
          <Route
            path="/super-admin/people/businesses"
            element={<div>SA Businesses</div>}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('SA Businesses')).toBeTruthy();
    });
    expect(mockGetAdminAgent).not.toHaveBeenCalled();
  });

  it('redirects live Owner away from SA Agents detail route', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText('SA Businesses')).toBeTruthy();
    });
    expect(mockGetAdminAgent).not.toHaveBeenCalled();
    expect(mockGetOwnerAgent).not.toHaveBeenCalled();
  });
});
