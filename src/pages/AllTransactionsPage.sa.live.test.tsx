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

const mockListAdminCp = vi.fn();
const mockListAdminPeer = vi.fn();
const mockListAdminCf = vi.fn();
const mockListOwnerCp = vi.fn();
const mockListOwnerPeer = vi.fn();
const mockListOwnerCf = vi.fn();
const mockListBusinesses = vi.fn();

vi.mock('../services/adminCashPickupTransactionsService', () => ({
  listAdminCompletedCashPickupTransactionsPage: (...args: unknown[]) =>
    mockListAdminCp(...args),
  getAdminCompletedCashPickupTransaction: vi.fn(),
}));

vi.mock('../services/adminPeerCashFloatTransactionsService', () => ({
  listAdminCompletedPeerCashFloatTransactionsPage: (...args: unknown[]) =>
    mockListAdminPeer(...args),
  getAdminCompletedPeerCashFloatTransaction: vi.fn(),
}));

vi.mock('../services/adminCashFloatTransactionsService', () => ({
  listAdminCompletedCashFloatTransactionsPage: (...args: unknown[]) =>
    mockListAdminCf(...args),
  getAdminCompletedCashFloatTransaction: vi.fn(),
}));

vi.mock('../services/businessOwnerCashPickupTransactionsService', () => ({
  listBusinessOwnerCashPickupTransactionsPage: (...args: unknown[]) =>
    mockListOwnerCp(...args),
  getBusinessOwnerCashPickupTransaction: vi.fn(),
}));

vi.mock('../services/businessOwnerPeerCashFloatTransactionsService', () => ({
  listBusinessOwnerCompletedPeerCashFloatPage: (...args: unknown[]) =>
    mockListOwnerPeer(...args),
  getBusinessOwnerCompletedPeerCashFloat: vi.fn(),
}));

vi.mock('../services/businessOwnerCashFloatTransactionsService', () => ({
  listBusinessOwnerCompletedCashFloatTransactionsPage: (...args: unknown[]) =>
    mockListOwnerCf(...args),
  getBusinessOwnerCompletedCashFloatTransaction: vi.fn(),
}));

vi.mock('../services/adminBusinessesService', () => ({
  listAllAdminBusinesses: (...args: unknown[]) => mockListBusinesses(...args),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { AllTransactionsPage } from './AllTransactionsPage';

function renderPage(path = '/super-admin/transactions/all') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AllTransactionsPage />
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
  mockListAdminCp.mockResolvedValue({
    transactions: [],
    nextPageToken: null,
  });
  mockListAdminPeer.mockResolvedValue({
    transactions: [],
    nextPageToken: null,
  });
  mockListAdminCf.mockResolvedValue({
    transactions: [],
    nextPageToken: null,
  });
});

describe('AllTransactionsPage live Firebase Super Admin', () => {
  it('hosts three separate completed tabs — no Owner API or mock totals', async () => {
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Completed Cash Pickup' })
      ).toBeTruthy();
    });
    expect(
      screen.getByRole('tab', { name: 'Completed Cash Pickup' })
    ).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: 'Completed Agent Liquidity' })
    ).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: 'Completed Owner Cash/Float' })
    ).toBeTruthy();
    expect(mockListOwnerCp).not.toHaveBeenCalled();
    expect(mockListOwnerPeer).not.toHaveBeenCalled();
    expect(mockListOwnerCf).not.toHaveBeenCalled();
    expect(mockListAdminCp).not.toHaveBeenCalled();
    expect(mockListAdminPeer).not.toHaveBeenCalled();
    expect(mockListAdminCf).not.toHaveBeenCalled();
    expect(
      screen.getByText(/Sources stay separate — no cross-source grand total/i)
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Total revenue/i)).toBeNull();

    fireEvent.change(
      screen.getByLabelText(/Completed Cash Pickup Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(mockListAdminCp).toHaveBeenCalledWith(
        expect.objectContaining({ businessId: 'TB-BIZ-000001' })
      );
    });
    expect(mockListOwnerCp).not.toHaveBeenCalled();
    expect(mockListAdminPeer).not.toHaveBeenCalled();
    expect(mockListAdminCf).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole('tab', { name: 'Completed Agent Liquidity' })
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Completed Agent Liquidity' })
      ).toBeTruthy();
    });
    expect(mockListAdminPeer).not.toHaveBeenCalled();
    fireEvent.change(
      screen.getByLabelText(/Completed Agent Liquidity Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(mockListAdminPeer).toHaveBeenCalledWith(
        expect.objectContaining({ businessId: 'TB-BIZ-000001' })
      );
    });
    expect(mockListOwnerPeer).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole('tab', { name: 'Completed Owner Cash/Float' })
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Completed Owner Cash/Float' })
      ).toBeTruthy();
    });
    expect(mockListAdminCf).not.toHaveBeenCalled();
    fireEvent.change(
      screen.getByLabelText(/Completed Owner Cash\/Float Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(mockListAdminCf).toHaveBeenCalledWith(
        expect.objectContaining({ businessId: 'TB-BIZ-000001' })
      );
    });
    expect(mockListOwnerCf).not.toHaveBeenCalled();
  });

  it('preserves demo All Transactions for local Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
    };
    renderPage();
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Completed Cash Pickup' })
      ).toBeNull();
    });
    expect(
      screen.queryByRole('tab', { name: 'Completed Agent Liquidity' })
    ).toBeNull();
    expect(
      screen.queryByRole('tab', { name: 'Completed Owner Cash/Float' })
    ).toBeNull();
    expect(mockListAdminCp).not.toHaveBeenCalled();
    expect(mockListAdminPeer).not.toHaveBeenCalled();
    expect(mockListAdminCf).not.toHaveBeenCalled();
    expect(mockListBusinesses).not.toHaveBeenCalled();
  });
});
