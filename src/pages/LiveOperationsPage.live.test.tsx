/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockListPage = vi.fn();
const mockBaListPage = vi.fn();
const mockGetLivePickupOperations = vi.fn();

vi.mock('../services/businessOwnerCashPickupService', () => ({
  listBusinessOwnerCashPickupRequestsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getBusinessOwnerCashPickupRequest: vi.fn(),
}));

vi.mock('../services/businessAdminCashPickupService', () => ({
  listBusinessAdminCashPickupRequestsPage: (...args: unknown[]) =>
    mockBaListPage(...args),
  getBusinessAdminCashPickupRequest: vi.fn(),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getLivePickupOperations: (...args: unknown[]) =>
      mockGetLivePickupOperations(...args),
    getLiveRequestById: vi.fn(),
    subscribe: () => () => undefined,
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    accountStatus: 'Active' as const,
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { LiveOperationsPage } from './LiveOperationsPage';

function renderPage() {
  return render(
    <MemoryRouter>
      <LiveOperationsPage />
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
    accountStatus: 'Active',
  };
  mockListPage.mockResolvedValue({ requests: [], nextPageToken: null });
  mockBaListPage.mockResolvedValue({ requests: [], nextPageToken: null });
  mockGetLivePickupOperations.mockResolvedValue([
    {
      id: 'MOCK-REQ-1',
      status: 'Finding an Agent',
      customerName: 'Demo Customer',
      customerPhone: '+260977000000',
    },
  ]);
});

describe('LiveOperationsPage live Firebase Owner', () => {
  it('wires Assigned Cash Pickup monitor and never loads mock Live Ops', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Assigned Cash Pickup')).toBeTruthy();
    });
    expect(
      screen.getAllByText(/Assigned to your business/i).length
    ).toBeGreaterThan(0);
    expect(mockListPage).toHaveBeenCalled();
    expect(mockBaListPage).not.toHaveBeenCalled();
    expect(mockGetLivePickupOperations).not.toHaveBeenCalled();
    expect(screen.queryByText(/ALL LIVE REQUESTS/i)).toBeNull();
    expect(screen.queryByText(/Demo Customer/i)).toBeNull();
  });
});

describe('LiveOperationsPage live Firebase Business Admin', () => {
  beforeEach(() => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      accountStatus: 'Active',
    };
  });

  it('wires BA Assigned Cash Pickup and never Owner or mock Live Ops', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Assigned Cash Pickup')).toBeTruthy();
    });
    expect(
      screen.getAllByText(/Cash Pickup assigned to your business/i).length
    ).toBeGreaterThan(0);
    expect(mockBaListPage).toHaveBeenCalled();
    expect(mockListPage).not.toHaveBeenCalled();
    expect(mockGetLivePickupOperations).not.toHaveBeenCalled();
    expect(screen.queryByText(/Demo Customer/i)).toBeNull();
    expect(screen.queryByText(/\+260977/i)).toBeNull();
  });

  it('clears demo Live Ops when switching local BA to Firebase BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
      accountStatus: 'Active',
    };
    mockGetLivePickupOperations.mockResolvedValue([
      {
        id: 'REQ-DEMO-1',
        businessId: 'BIZ-LUS-001',
        status: 'Finding an Agent',
        customerName: 'Chanda Mulenga',
        customerId: 'CUS-001',
        type: 'Withdrawal',
        vendor: 'MTN',
        amount: 100,
        timestamp: '2026-12-06T10:00:00.000Z',
        createdAt: '06 Dec 2026, 10:00',
        serviceTime: 'Now',
        isScheduled: false,
      },
    ]);
    renderPage();
    await waitFor(() => {
      expect(mockGetLivePickupOperations).toHaveBeenCalled();
    });

    cleanup();
    mockGetLivePickupOperations.mockClear();
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      accountStatus: 'Active',
    };
    renderPage();
    await waitFor(() => {
      expect(mockBaListPage).toHaveBeenCalled();
    });
    expect(mockGetLivePickupOperations).not.toHaveBeenCalled();
    expect(mockListPage).not.toHaveBeenCalled();
    expect(screen.queryByText('Chanda Mulenga')).toBeNull();
  });
});

describe('LiveOperationsPage demo isolation', () => {
  it('keeps prototype Live Operations for local demo Owners', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
      accountStatus: 'Active',
    };
    mockGetLivePickupOperations.mockResolvedValue([
      {
        id: 'REQ-DEMO-1',
        businessId: 'BIZ-LUS-001',
        status: 'Finding an Agent',
        customerName: 'Chanda Mulenga',
        customerId: 'CUS-001',
        type: 'Withdrawal',
        vendor: 'MTN',
        amount: 100,
        timestamp: '2026-12-06T10:00:00.000Z',
        createdAt: '06 Dec 2026, 10:00',
        serviceTime: 'Now',
        isScheduled: false,
      },
    ]);
    renderPage();
    await waitFor(() => {
      expect(mockGetLivePickupOperations).toHaveBeenCalled();
    });
    expect(mockListPage).not.toHaveBeenCalled();
    expect(mockBaListPage).not.toHaveBeenCalled();
  });
});
