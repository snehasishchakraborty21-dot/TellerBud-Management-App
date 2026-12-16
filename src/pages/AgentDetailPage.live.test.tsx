/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';

const mockGetAgent = vi.fn();
const mockBaGetAgent = vi.fn();
const mockGetAgentById = vi.fn();

vi.mock('../services/businessOwnerAgentsService', () => ({
  getBusinessOwnerAgent: (...args: unknown[]) => mockGetAgent(...args),
  listBusinessOwnerAgentsPage: vi.fn(),
}));

vi.mock('../services/businessAdminAgentsService', () => ({
  getBusinessAdminAgent: (...args: unknown[]) => mockBaGetAgent(...args),
  listBusinessAdminAgentsPage: vi.fn(),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getAgentById: (...args: unknown[]) => mockGetAgentById(...args),
    subscribe: () => () => undefined,
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as
      | 'business_owner'
      | 'business_admin'
      | 'super_admin',
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { AgentDetailPage } from './AgentDetailPage';
import { getAgentOperationalHistory } from '../utils/agentHistoryUtils';
import { MOCK_AGENTS } from '../data/mockAgentData';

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

const DEMO_AGENT = {
  id: 'AGT-LUS-001',
  name: 'Demo Agent',
  phone: '+260977000000',
  businessId: 'BIZ-LUS-001',
  businessName: 'Demo Agency',
  businessCentre: 'Demo Agency',
  availability: 'Available' as const,
  assignment: 'Unassigned' as const,
  attendance: 'Checked In' as const,
  accountStatus: 'Active' as const,
  cashPosition: 1000,
  floatPosition: 500,
  cashFloatRequestCount: 2,
  walkInTransactionCount: 3,
  recentActivity: [],
  joinedDate: '2026-01-01',
  lastActive: '2026-12-06',
  avatarInitials: 'DA',
};

function renderOwnerDeepLink(id = 'TB-AGT-000001') {
  return render(
    <MemoryRouter initialEntries={[`/business-owner/agents/${id}`]}>
      <Routes>
        <Route path="/business-owner/agents/:id" element={<AgentDetailPage />} />
        <Route path="/business-owner/agents" element={<div>Agents list</div>} />
      </Routes>
    </MemoryRouter>
  );
}

function renderSaAgentsDeepLink() {
  return render(
    <MemoryRouter initialEntries={['/super-admin/people/agents/TB-AGT-000001']}>
      <Routes>
        <Route
          path="/super-admin/people/agents/*"
          element={<Navigate to="/super-admin/people/businesses" replace />}
        />
        <Route
          path="/super-admin/people/businesses"
          element={<div>SA Businesses</div>}
        />
        <Route path="/business-owner/agents/:id" element={<AgentDetailPage />} />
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
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
  };
  mockGetAgent.mockResolvedValue({ agent: LIVE_AGENT });
  mockBaGetAgent.mockResolvedValue({ agent: LIVE_AGENT });
});

describe('AgentDetailPage live Firebase Owner', () => {
  it('shows scoped roster detail and labels history sections unavailable', async () => {
    renderOwnerDeepLink();
    await waitFor(() => {
      expect(mockGetAgent).toHaveBeenCalledWith('TB-AGT-000001');
    });
    expect(screen.getByText('Synth BoothAgent')).toBeTruthy();
    expect(screen.getByText('Current store/booth (verified placement)')).toBeTruthy();
    expect(screen.getByText(/Cairo Road/i)).toBeTruthy();
    expect(screen.getByText('Booth snapshot at shift start')).toBeTruthy();
    expect(
      screen.getByText(/Started 2026-12-06T07:00:00\.000Z · Shift Store · Shift Booth/)
    ).toBeTruthy();
    expect(screen.getByText('Not available for new offers')).toBeTruthy();
    expect(screen.getByText(/Prefers Offline/i)).toBeTruthy();
    expect(mockGetAgentById).not.toHaveBeenCalled();

    expect(
      screen.getByRole('heading', { name: /Operational history unavailable/i })
    ).toBeTruthy();
    expect(
      screen.getByText(/no scoped Agent-history Firebase contract/i)
    ).toBeTruthy();
    expect(screen.getByText(/Cash \/ float positions/i)).toBeTruthy();
    expect(screen.queryByText('No Operational History Found')).toBeNull();
    expect(screen.queryByText(/\+260|Auth UID/i)).toBeNull();
    expect(screen.queryByText(/ZMW\s/)).toBeNull();
    expect(screen.queryByText(/Agent-to-Agent Liquidity/i)).toBeNull();
    expect(
      screen.queryByRole('button', {
        name: /^(Suspend|Delete|Reset|Edit|Pay)$/i,
      })
    ).toBeNull();
  });

  it('marks stale/foreign detail unavailable with back', async () => {
    mockGetAgent.mockRejectedValue({
      kind: 'not_found',
      message: 'Agent was not found for this Business Owner.',
    });
    renderOwnerDeepLink('TB-AGT-009999');
    await waitFor(() => {
      expect(screen.getByText(/Agent unavailable/i)).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Back to Agents/i }));
    await waitFor(() => expect(screen.getByText('Agents list')).toBeTruthy());
  });

  it('keeps history unavailable after session stays firebase on deep link refresh', async () => {
    renderOwnerDeepLink();
    await waitFor(() => expect(mockGetAgent).toHaveBeenCalled());
    expect(
      screen.getByRole('heading', { name: /Operational history unavailable/i })
    ).toBeTruthy();
    expect(
      getAgentOperationalHistory(MOCK_AGENTS[0], {
        authSource: authState.currentUser.authSource,
      }).available
    ).toBe(false);
  });
});

describe('AgentDetailPage live Super Admin / Business Admin', () => {
  it('does not mount Owner/demo AgentDetail history for SA people/agents deep links', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      businessId: '',
      businessName: '',
    };
    // SA Agents live under AdminAgentDetailPage (20Q). This Owner/demo detail
    // route is not used for SA; the App still isolates SA away from demo history.
    renderSaAgentsDeepLink();
    await waitFor(() => {
      expect(screen.getByText('SA Businesses')).toBeTruthy();
    });
    expect(mockGetAgent).not.toHaveBeenCalled();
    expect(mockGetAgentById).not.toHaveBeenCalled();
    expect(screen.queryByText(/OPERATIONAL HISTORY/i)).toBeNull();
    expect(screen.queryByText('Demo Agent')).toBeNull();
  });

  it('loads BA Agent detail via getBusinessAdminAgent and keeps history unavailable', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    renderOwnerDeepLink('TB-AGT-000001');
    await waitFor(() => {
      expect(mockBaGetAgent).toHaveBeenCalledWith('TB-AGT-000001');
    });
    expect(mockGetAgent).not.toHaveBeenCalled();
    expect(mockGetAgentById).not.toHaveBeenCalled();
    expect(screen.getByText('Synth BoothAgent')).toBeTruthy();
    expect(screen.getByText('Current store/booth (verified placement)')).toBeTruthy();
    expect(screen.getByText('Booth snapshot at shift start')).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /Operational history unavailable/i })
    ).toBeTruthy();
    expect(screen.queryByText(/Cash Position/i)).toBeNull();
    expect(screen.queryByText('Demo Agent')).toBeNull();
    expect(
      screen.queryByRole('button', {
        name: /^(Suspend|Delete|Reset|Edit|Provision|Assign)$/i,
      })
    ).toBeNull();
  });

  it('marks missing/foreign BA Agent detail unavailable with Back and Refresh', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaGetAgent.mockRejectedValue({
      kind: 'not_found',
      message: 'Agent was not found for this Business Admin.',
    });
    renderOwnerDeepLink('TB-AGT-009999');
    await waitFor(() => {
      expect(screen.getByText(/Agent unavailable/i)).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Back to Agents/i }));
    await waitFor(() => expect(screen.getByText('Agents list')).toBeTruthy());
    expect(mockGetAgent).not.toHaveBeenCalled();
    expect(mockGetAgentById).not.toHaveBeenCalled();
  });

  it('uses BA get for people/agents/:id alias and never Owner/mock', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    render(
      <MemoryRouter
        initialEntries={['/business-owner/people/agents/TB-AGT-000001']}
      >
        <Routes>
          <Route
            path="/business-owner/people/agents/:id"
            element={<AgentDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(mockBaGetAgent).toHaveBeenCalledWith('TB-AGT-000001');
    });
    expect(mockGetAgent).not.toHaveBeenCalled();
    expect(mockGetAgentById).not.toHaveBeenCalled();
  });
});

describe('AgentDetailPage demo isolation and session switching', () => {
  it('uses mock getAgentById and operational history for local Owners', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    mockGetAgentById.mockResolvedValue(DEMO_AGENT);
    renderOwnerDeepLink('AGT-LUS-001');
    await waitFor(() => {
      expect(mockGetAgentById).toHaveBeenCalled();
    });
    expect(mockGetAgent).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.getByText('Demo Agent')).toBeTruthy();
    });
    expect(screen.getByText(/OPERATIONAL HISTORY/i)).toBeTruthy();
    expect(screen.getByText(/Cash Position/i)).toBeTruthy();
    expect(
      screen.queryByRole('heading', {
        name: /^Operational history unavailable$/i,
      })
    ).toBeNull();
  });

  it('switches from local demo history to live Owner roster on session change', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    mockGetAgentById.mockResolvedValue(DEMO_AGENT);
    renderOwnerDeepLink('AGT-LUS-001');
    await waitFor(() => expect(screen.getByText('Demo Agent')).toBeTruthy());
    expect(screen.getByText(/OPERATIONAL HISTORY/i)).toBeTruthy();

    cleanup();
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockGetAgent.mockResolvedValue({ agent: LIVE_AGENT });
    renderOwnerDeepLink('TB-AGT-000001');

    await waitFor(() => {
      expect(mockGetAgent).toHaveBeenCalledWith('TB-AGT-000001');
    });
    await waitFor(() => {
      expect(screen.getByText('Synth BoothAgent')).toBeTruthy();
    });
    expect(
      screen.getByRole('heading', { name: /Operational history unavailable/i })
    ).toBeTruthy();
    expect(screen.queryByText('Demo Agent')).toBeNull();
    expect(screen.queryByText('No Operational History Found')).toBeNull();
  });

  it('distinguishes unavailable live copy from genuinely empty demo activity', async () => {
    const liveUnavailable = getAgentOperationalHistory(MOCK_AGENTS[0], {
      authSource: 'firebase',
    });
    expect(liveUnavailable.available).toBe(false);

    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    mockGetAgentById.mockResolvedValue({
      ...DEMO_AGENT,
      recentActivity: [],
      walkInTransactionCount: 0,
      cashFloatRequestCount: 0,
      // agent with no matching mock dataset rows still gets synthetic tenure
      // history from generateHistoricalRecordsForAgent — assert utility empty
      // path separately via unavailable vs available discrimination above.
    });

    const emptyish = getAgentOperationalHistory(
      {
        ...DEMO_AGENT,
        id: 'AGT-EMPTY-NO-MATCH-999',
        name: 'ZZ Empty Agent Unique',
        recentActivity: [],
      },
      { authSource: 'local' }
    );
    // Synthetic tenure still fills demo history; available must stay true so
    // UI can show records or a true empty state — never the live unavailable copy.
    expect(emptyish.available).toBe(true);
  });
});
