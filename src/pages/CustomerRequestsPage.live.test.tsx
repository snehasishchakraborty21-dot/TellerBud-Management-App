/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockListPage = vi.fn();
const mockGetCustomerRequests = vi.fn();
const mockGetBusinesses = vi.fn();

vi.mock('../services/adminCashPickupService', () => ({
  listAdminCashPickupRequestsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getAdminCashPickupRequest: vi.fn(),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getCustomerRequests: (...args: unknown[]) =>
      mockGetCustomerRequests(...args),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../services/businessService', () => ({
  businessService: {
    getBusinesses: (...args: unknown[]) => mockGetBusinesses(...args),
    subscribe: () => () => undefined,
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as 'super_admin' | 'business_owner',
    authSource: 'firebase' as 'firebase' | 'local',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { CustomerRequestsPage } from './CustomerRequestsPage';

function renderPage() {
  return render(
    <MemoryRouter>
      <CustomerRequestsPage />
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
  };
  mockListPage.mockResolvedValue({ requests: [], nextPageToken: null });
  mockGetCustomerRequests.mockResolvedValue([
    {
      id: 'MOCK-1',
      status: 'Finding an Agent',
      customerName: 'Demo Customer',
      customerPhone: '+260977000000',
    },
  ]);
  mockGetBusinesses.mockReturnValue([]);
});

describe('CustomerRequestsPage live Firebase Super Admin', () => {
  it('wires Cash Pickup monitor and never loads mock Customer Requests', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Cash Pickup Requests')).toBeTruthy();
    });
    expect(mockListPage).toHaveBeenCalled();
    expect(mockGetCustomerRequests).not.toHaveBeenCalled();
    expect(mockGetBusinesses).not.toHaveBeenCalled();
    expect(screen.queryByText(/Demo Customer/i)).toBeNull();
    expect(screen.queryByText(/\+260977/i)).toBeNull();
    const statusFilter = screen.getByLabelText(
      /Cash Pickup status filter/i
    ) as HTMLSelectElement;
    expect(
      Array.from(statusFilter.options).some((o) =>
        /Finding an Agent/i.test(o.text)
      )
    ).toBe(false);
  });
});

describe('CustomerRequestsPage demo isolation', () => {
  it('keeps prototype Customer Requests for local Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
    };
    mockGetCustomerRequests.mockResolvedValue([]);
    mockGetBusinesses.mockReturnValue([
      {
        id: 'BIZ-LUS-001',
        name: 'Demo Agency',
        businessType: 'Agency',
        city: 'Lusaka',
      },
    ]);
    renderPage();
    await waitFor(() => {
      expect(mockGetCustomerRequests).toHaveBeenCalled();
    });
    expect(mockListPage).not.toHaveBeenCalled();
    expect(screen.getByText(/Demo Agency/i)).toBeTruthy();
  });
});
