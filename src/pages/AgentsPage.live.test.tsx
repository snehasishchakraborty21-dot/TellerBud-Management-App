/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockOwnerListPage = vi.fn();
const mockOwnerGetAgent = vi.fn();
const mockBaListPage = vi.fn();
const mockBaGetAgent = vi.fn();
const mockGetAgents = vi.fn();

vi.mock('../services/businessOwnerAgentsService', () => ({
  listBusinessOwnerAgentsPage: (...args: unknown[]) => mockOwnerListPage(...args),
  getBusinessOwnerAgent: (...args: unknown[]) => mockOwnerGetAgent(...args),
}));

vi.mock('../services/businessAdminAgentsService', () => ({
  listBusinessAdminAgentsPage: (...args: unknown[]) => mockBaListPage(...args),
  getBusinessAdminAgent: (...args: unknown[]) => mockBaGetAgent(...args),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getAgents: (...args: unknown[]) => mockGetAgents(...args),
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

import { AgentsPage } from './AgentsPage';

const BA_AGENT = {
  publicAgentId: 'TB-AGT-000101',
  displayName: 'BA Roster Agent',
  accountStatus: 'Active' as const,
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Counter 1',
  authProvisioned: true,
  createdAt: '2026-12-01T10:00:00.000Z',
  availabilityPreference: null,
  availabilityUpdatedAt: null,
  effectiveAvailable: null,
  openShift: null,
};

function renderPage(path = '/business-owner/agents') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/business-owner/agents" element={<AgentsPage />} />
        <Route path="/business-owner/people/agents" element={<AgentsPage />} />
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
  mockOwnerListPage.mockResolvedValue({ agents: [], nextPageToken: null });
  mockBaListPage.mockResolvedValue({ agents: [], nextPageToken: null });
  mockGetAgents.mockResolvedValue({
    items: [
      {
        id: 'AGT-DEMO',
        name: 'Demo Agent',
        phone: '+260977000000',
        availability: 'Online',
      },
    ],
    total: 1,
    summary: { all: 1, online: 1, available: 1, assigned: 0, offline: 0 },
  });
});

describe('AgentsPage live Firebase Owner', () => {
  it('wires Owner Agents monitor and never loads mock or BA Agents', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText(/^Agents$/)).toBeTruthy();
    });
    expect(mockOwnerListPage).toHaveBeenCalled();
    expect(mockBaListPage).not.toHaveBeenCalled();
    expect(mockGetAgents).not.toHaveBeenCalled();
    expect(screen.queryByText(/Demo Agent|\+260977|On Active Request/i)).toBeNull();
  });
});

describe('AgentsPage live Firebase Business Admin', () => {
  beforeEach(() => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
  });

  it('loads BA Agents roster and never Owner/mock Agents', async () => {
    mockBaListPage.mockResolvedValue({
      agents: [BA_AGENT],
      nextPageToken: null,
    });
    renderPage('/business-owner/agents');
    await waitFor(() => {
      expect(screen.getByText('BA Roster Agent')).toBeTruthy();
    });
    expect(mockBaListPage).toHaveBeenCalled();
    expect(mockOwnerListPage).not.toHaveBeenCalled();
    expect(mockGetAgents).not.toHaveBeenCalled();
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Offline$/i)).toBeNull();
    expect(
      screen.queryByRole('button', {
        name: /Provision|Assign|Deactivate|Delete|Reset/i,
      })
    ).toBeNull();

    cleanup();
    mockBaListPage.mockClear();
    renderPage('/business-owner/people/agents');
    await waitFor(() => {
      expect(mockBaListPage).toHaveBeenCalled();
    });
    expect(mockOwnerListPage).not.toHaveBeenCalled();
  });

  it('resets pagination when account-status filter changes', async () => {
    mockBaListPage.mockResolvedValue({
      agents: [BA_AGENT],
      nextPageToken: 'page-2',
    });
    renderPage();
    await waitFor(() => expect(mockBaListPage).toHaveBeenCalled());
    mockBaListPage.mockClear();
    mockBaListPage.mockResolvedValue({ agents: [], nextPageToken: null });

    fireEvent.change(screen.getByLabelText(/Agent account status filter/i), {
      target: { value: 'Inactive' },
    });

    await waitFor(() => {
      expect(mockBaListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'Inactive',
          pageToken: null,
        })
      );
    });
  });

  it('clears demo roster when switching local BA to Firebase BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    const { rerender } = renderPage();
    await waitFor(() => {
      expect(mockGetAgents).toHaveBeenCalled();
    });
    expect(screen.getByText('Demo Agent')).toBeTruthy();

    mockGetAgents.mockClear();
    mockBaListPage.mockResolvedValue({
      agents: [BA_AGENT],
      nextPageToken: null,
    });
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    rerender(
      <MemoryRouter initialEntries={['/business-owner/agents']}>
        <Routes>
          <Route path="/business-owner/agents" element={<AgentsPage />} />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('BA Roster Agent')).toBeTruthy();
    });
    expect(mockGetAgents).not.toHaveBeenCalled();
    expect(mockBaListPage).toHaveBeenCalled();
    expect(screen.queryByText('Demo Agent')).toBeNull();
  });
});

describe('AgentsPage demo isolation', () => {
  it('keeps prototype Agents for local Owners', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderPage();
    await waitFor(() => {
      expect(mockGetAgents).toHaveBeenCalled();
    });
    expect(mockOwnerListPage).not.toHaveBeenCalled();
    expect(mockBaListPage).not.toHaveBeenCalled();
  });

  it('keeps prototype Agents for local Business Admins', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderPage();
    await waitFor(() => {
      expect(mockGetAgents).toHaveBeenCalled();
    });
    expect(mockBaListPage).not.toHaveBeenCalled();
    expect(mockOwnerListPage).not.toHaveBeenCalled();
  });
});
