/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockListPage = vi.fn();
const mockBaListPage = vi.fn();
const mockGetWalkIn = vi.fn();

vi.mock('../services/businessOwnerWalkInService', () => ({
  listBusinessOwnerWalkInRecordsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getBusinessOwnerWalkInRecord: vi.fn(),
}));

vi.mock('../services/businessAdminWalkInService', () => ({
  listBusinessAdminWalkInRecordsPage: (...args: unknown[]) =>
    mockBaListPage(...args),
  getBusinessAdminWalkInRecord: vi.fn(),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getWalkInTransactions: (...args: unknown[]) => mockGetWalkIn(...args),
    getWalkInTransactionByReference: vi.fn(),
    subscribe: () => () => undefined,
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { WalkInTransactionsPage } from './WalkInTransactionsPage';

function renderPage() {
  return render(
    <MemoryRouter>
      <WalkInTransactionsPage />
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
  mockListPage.mockResolvedValue({ records: [], nextPageToken: null });
  mockBaListPage.mockResolvedValue({ records: [], nextPageToken: null });
  mockGetWalkIn.mockResolvedValue({
    items: [{ reference: 'TB-WLK-DEMO', status: 'Completed' }],
    total: 1,
    summary: {
      all: 1,
      completed: 1,
      processing: 0,
      pending: 0,
      failed: 0,
      cancelled: 0,
    },
  });
});

describe('WalkInTransactionsPage live Firebase Owner', () => {
  it('wires Owner Walk-In monitor and never loads mock Walk-In', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Agent-Reported Walk-In Activity')).toBeTruthy();
    });
    expect(mockListPage).toHaveBeenCalled();
    expect(mockBaListPage).not.toHaveBeenCalled();
    expect(mockGetWalkIn).not.toHaveBeenCalled();
    expect(screen.queryByText('TB-WLK-DEMO')).toBeNull();
    expect(screen.queryByText('Completed')).toBeNull();
  });
});

describe('WalkInTransactionsPage live Firebase Business Admin', () => {
  it('wires BA Walk-In monitor only — not Owner callable or mock', async () => {
    authState.currentUser = {
      ...authState.currentUser,
      role: 'business_admin',
      authSource: 'firebase',
    };
    mockBaListPage.mockResolvedValue({
      records: [
        {
          walkInId: 'TB-WLK-000101',
          status: 'recorded',
          activityKind: 'agent_reported_walk_in',
          statusLabel: 'Recorded (Agent-reported activity)',
          statusDescription:
            'Agent-reported Walk-In activity. Not provider-verified completion.',
          transactionType: 'deposit',
          vendorType: 'mno',
          vendorName: 'Airtel',
          vendorCode: 'airtel',
          amountNgwee: 5000,
          amount: '50.00',
          currency: 'ZMW',
          publicAgentId: 'TB-AGT-000101',
          agentDisplayName: 'BA Walk Agent',
          storeId: 'TB-STR-000001',
          storeName: 'Cairo Road',
          boothId: 'TB-BTH-000001',
          boothName: 'Booth A',
          servicePointName: null,
          recordedAt: '2026-12-06T10:00:00.000Z',
          providerVerificationStatus: 'unverified',
          providerConfirmedAt: null,
        },
      ],
      nextPageToken: null,
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('TB-WLK-000101')).toBeTruthy();
    });
    expect(mockBaListPage).toHaveBeenCalled();
    expect(mockListPage).not.toHaveBeenCalled();
    expect(mockGetWalkIn).not.toHaveBeenCalled();
    expect(screen.queryByText('Completed')).toBeNull();
    expect(screen.queryByText('TB-WLK-DEMO')).toBeNull();
  });

  it('clears demo Walk-In when switching local BA to Firebase BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    const { rerender } = renderPage();
    await waitFor(() => {
      expect(mockGetWalkIn).toHaveBeenCalled();
    });
    expect(screen.getByText('TB-WLK-DEMO')).toBeTruthy();

    mockGetWalkIn.mockClear();
    mockBaListPage.mockResolvedValue({ records: [], nextPageToken: null });
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    rerender(
      <MemoryRouter>
        <WalkInTransactionsPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(mockBaListPage).toHaveBeenCalled();
    });
    expect(mockGetWalkIn).not.toHaveBeenCalled();
    expect(mockListPage).not.toHaveBeenCalled();
    expect(screen.queryByText('TB-WLK-DEMO')).toBeNull();
    expect(screen.getByText(/No Walk-In activity/i)).toBeTruthy();
  });

  it('preserves demo Walk-In for local BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderPage();
    await waitFor(() => {
      expect(mockGetWalkIn).toHaveBeenCalled();
    });
    expect(mockBaListPage).not.toHaveBeenCalled();
    expect(mockListPage).not.toHaveBeenCalled();
    expect(screen.getByText('TB-WLK-DEMO')).toBeTruthy();
  });
});

describe('WalkInTransactionsPage demo isolation', () => {
  it('keeps prototype Walk-In for local Owners', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderPage();
    await waitFor(() => {
      expect(mockGetWalkIn).toHaveBeenCalled();
    });
    expect(mockListPage).not.toHaveBeenCalled();
    expect(mockBaListPage).not.toHaveBeenCalled();
  });
});
