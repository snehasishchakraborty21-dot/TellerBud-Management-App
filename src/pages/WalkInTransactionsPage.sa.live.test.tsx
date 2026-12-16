/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockListWalkIn = vi.fn();
const mockListBusinesses = vi.fn();
const mockGetWalkIn = vi.fn();

vi.mock('../services/adminWalkInService', () => ({
  listAdminWalkInRecordsPage: (...args: unknown[]) => mockListWalkIn(...args),
  getAdminWalkInRecord: vi.fn(),
}));

vi.mock('../services/adminBusinessesService', () => ({
  listAllAdminBusinesses: (...args: unknown[]) => mockListBusinesses(...args),
}));

vi.mock('../services/businessOwnerWalkInService', () => ({
  listBusinessOwnerWalkInRecordsPage: vi.fn(),
  getBusinessOwnerWalkInRecord: vi.fn(),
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
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: undefined as string | undefined,
    businessName: undefined as string | undefined,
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
  sessionStorage.clear();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
    businessId: undefined,
    businessName: undefined,
  };
  mockListBusinesses.mockResolvedValue([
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
  ]);
  mockListWalkIn.mockResolvedValue({ records: [], nextPageToken: null });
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

describe('WalkInTransactionsPage live Firebase Super Admin', () => {
  it('wires Admin Walk-In monitor and never loads mock Walk-In', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Agent-Reported Walk-In Activity')).toBeTruthy();
    });
    expect(mockListBusinesses).toHaveBeenCalled();
    expect(mockGetWalkIn).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Select a Business' })).toBeTruthy();
    expect(screen.queryByText('TB-WLK-DEMO')).toBeNull();
    expect(screen.queryByText('Completed')).toBeNull();
  });
});

describe('WalkInTransactionsPage SA demo isolation', () => {
  it('keeps prototype Walk-In for local Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      businessId: undefined,
      businessName: undefined,
    };
    renderPage();
    await waitFor(() => {
      expect(mockGetWalkIn).toHaveBeenCalled();
    });
    expect(mockListBusinesses).not.toHaveBeenCalled();
    expect(mockListWalkIn).not.toHaveBeenCalled();
  });
});
