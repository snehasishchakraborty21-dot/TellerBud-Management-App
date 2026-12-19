/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockListPage = vi.fn();
const mockGetFiltered = vi.fn();
const mockGetKPIs = vi.fn();
const mockExportReport = vi.fn();

vi.mock('../../services/businessOwnerCashPickupChatService', () => ({
  listBusinessOwnerCashPickupConversationsPage: (...args: unknown[]) =>
    mockListPage(...args),
}));

vi.mock('../../services/chatReportService', () => ({
  chatReportService: {
    getFilteredConversations: (...args: unknown[]) => mockGetFiltered(...args),
    getKPIs: (...args: unknown[]) => mockGetKPIs(...args),
    exportReportCSV: (...args: unknown[]) => mockExportReport(...args),
    getAvailableStores: () => [],
    getAvailableBooths: () => [],
    getAvailableAgents: () => [],
    subscribe: () => () => undefined,
    logAudit: vi.fn(),
  },
  formatToCAT: (v: string) => v || '—',
  maskPhoneNumber: (v?: string) => v || '—',
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    fullName: 'Live Owner',
    uid: 'owner-1',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { ChatReportPage } from './ChatReportPage';

function renderPage() {
  return render(
    <MemoryRouter>
      <ChatReportPage />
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
    fullName: 'Live Owner',
    uid: 'owner-1',
  };
  mockListPage.mockResolvedValue({
    conversations: [],
    nextPageToken: null,
    parentScanCapped: false,
  });
  mockGetFiltered.mockReturnValue([]);
  mockGetKPIs.mockReturnValue({
    totalConversations: 0,
    customerToAgentChats: 0,
    agentToAgentChats: 0,
    messagesToday: 0,
  });
});

describe('ChatReportPage live Firebase Owner', () => {
  it('wires Cash Pickup Conversations and never loads mock Chat Report', async () => {
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByText(
          /Cash Pickup Conversations for requests assigned to your business/i
        )
      ).toBeTruthy();
    });
    expect(mockListPage).toHaveBeenCalled();
    expect(mockGetFiltered).not.toHaveBeenCalled();
    expect(mockGetKPIs).not.toHaveBeenCalled();
    expect(mockExportReport).not.toHaveBeenCalled();
    expect(screen.queryByText(/Messages Today|CHAT-DEMO-1|Active/i)).toBeNull();
    expect(
      screen.queryByRole('heading', { name: 'Cash Pickup Conversations' })
    ).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('does not grant the Owner callable to live Business Admin', async () => {
    authState.currentUser = {
      ...authState.currentUser,
      role: 'business_admin',
      authSource: 'firebase',
    };
    renderPage();
    await waitFor(() => {
      expect(screen.getByText(/Chat Report unavailable/i)).toBeTruthy();
    });
    expect(mockListPage).not.toHaveBeenCalled();
    expect(mockGetFiltered).not.toHaveBeenCalled();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen.getByRole('heading', { name: /Chat Report unavailable/i }).closest('.w-full')
    ).toBeTruthy();
  });
});

describe('ChatReportPage demo isolation', () => {
  it('keeps prototype Chat Report for local Owners', async () => {
    authState.currentUser = {
      ...authState.currentUser,
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderPage();
    await waitFor(() => {
      expect(mockGetFiltered).toHaveBeenCalled();
    });
    expect(mockListPage).not.toHaveBeenCalled();
  });
});
