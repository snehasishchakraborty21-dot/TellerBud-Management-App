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

const mockListCp = vi.fn();
const mockListPeer = vi.fn();
const mockListOwnerCf = vi.fn();
const mockBaListCp = vi.fn();
const mockBaListPeer = vi.fn();
const mockBaListOwnerCf = vi.fn();

vi.mock('../services/businessOwnerCashPickupTransactionsService', () => ({
  listBusinessOwnerCashPickupTransactionsPage: (...args: unknown[]) =>
    mockListCp(...args),
  getBusinessOwnerCashPickupTransaction: vi.fn(),
}));

vi.mock('../services/businessOwnerPeerCashFloatTransactionsService', () => ({
  listBusinessOwnerCompletedPeerCashFloatPage: (...args: unknown[]) =>
    mockListPeer(...args),
  getBusinessOwnerCompletedPeerCashFloat: vi.fn(),
}));

vi.mock('../services/businessOwnerCashFloatTransactionsService', () => ({
  listBusinessOwnerCompletedCashFloatTransactionsPage: (...args: unknown[]) =>
    mockListOwnerCf(...args),
  getBusinessOwnerCompletedCashFloatTransaction: vi.fn(),
}));

vi.mock('../services/businessAdminCashPickupTransactionsService', () => ({
  listBusinessAdminCashPickupTransactionsPage: (...args: unknown[]) =>
    mockBaListCp(...args),
  getBusinessAdminCashPickupTransaction: vi.fn(),
}));

vi.mock('../services/businessAdminPeerCashFloatTransactionsService', () => ({
  listBusinessAdminCompletedPeerCashFloatPage: (...args: unknown[]) =>
    mockBaListPeer(...args),
  getBusinessAdminCompletedPeerCashFloat: vi.fn(),
}));

vi.mock('../services/businessAdminCashFloatTransactionsService', () => ({
  listBusinessAdminCompletedCashFloatTransactionsPage: (...args: unknown[]) =>
    mockBaListOwnerCf(...args),
  getBusinessAdminCompletedCashFloatTransaction: vi.fn(),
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

import { AllTransactionsPage } from './AllTransactionsPage';

function renderPage(path = '/business-owner/transactions/all') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AllTransactionsPage />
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
  mockListCp.mockResolvedValue({ transactions: [], nextPageToken: null });
  mockListPeer.mockResolvedValue({ transactions: [], nextPageToken: null });
  mockListOwnerCf.mockResolvedValue({ transactions: [], nextPageToken: null });
  mockBaListCp.mockResolvedValue({ transactions: [], nextPageToken: null });
  mockBaListPeer.mockResolvedValue({ transactions: [], nextPageToken: null });
  mockBaListOwnerCf.mockResolvedValue({
    transactions: [],
    nextPageToken: null,
  });
});

describe('AllTransactionsPage live Firebase Owner', () => {
  it('navigates between three completed sources without merging totals', async () => {
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('tab', { name: 'Completed Cash Pickup' })
      ).toBeTruthy();
    });
    expect(mockListCp).toHaveBeenCalled();
    expect(mockListPeer).not.toHaveBeenCalled();
    expect(mockListOwnerCf).not.toHaveBeenCalled();
    expect(mockBaListCp).not.toHaveBeenCalled();
    expect(screen.getByText(/no cross-source grand total/i)).toBeTruthy();
    expect(screen.queryByText(/Export/i)).toBeNull();

    fireEvent.click(
      screen.getByRole('tab', { name: 'Completed Agent Liquidity' })
    );
    await waitFor(() => {
      expect(mockListPeer).toHaveBeenCalled();
    });
    expect(
      screen.getByRole('heading', { name: 'Completed Agent Liquidity' })
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('tab', { name: 'Completed Owner Cash/Float' })
    );
    await waitFor(() => {
      expect(mockListOwnerCf).toHaveBeenCalled();
    });
    expect(
      screen.getByRole('heading', { name: 'Completed Owner Cash/Float' })
    ).toBeTruthy();
  });
});

describe('AllTransactionsPage live Firebase Business Admin', () => {
  beforeEach(() => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
  });

  it('uses BA completed tabs and BA callables — never Owner list callables', async () => {
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('tab', { name: 'Completed Cash Pickup' })
      ).toBeTruthy();
    });
    expect(mockBaListCp).toHaveBeenCalled();
    expect(mockListCp).not.toHaveBeenCalled();
    expect(mockListPeer).not.toHaveBeenCalled();
    expect(mockListOwnerCf).not.toHaveBeenCalled();
    expect(screen.getByText(/Business Admin session only/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();

    fireEvent.click(
      screen.getByRole('tab', { name: 'Completed Agent Liquidity' })
    );
    await waitFor(() => {
      expect(mockBaListPeer).toHaveBeenCalled();
    });
    expect(mockListPeer).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole('tab', { name: 'Completed Owner Cash/Float' })
    );
    await waitFor(() => {
      expect(mockBaListOwnerCf).toHaveBeenCalled();
    });
    expect(mockListOwnerCf).not.toHaveBeenCalled();
  });

  it('clears demo All Transactions when switching local BA to Firebase BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderPage();
    await waitFor(() => {
      expect(
        screen.queryByRole('tab', { name: 'Completed Cash Pickup' })
      ).toBeNull();
    });
    expect(mockBaListCp).not.toHaveBeenCalled();

    cleanup();
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('tab', { name: 'Completed Cash Pickup' })
      ).toBeTruthy();
    });
    expect(mockBaListCp).toHaveBeenCalled();
    expect(mockListCp).not.toHaveBeenCalled();
  });
});

describe('AllTransactionsPage demo isolation', () => {
  it('keeps prototype All Transactions for local Owners', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderPage();
    await waitFor(() => {
      expect(
        screen.queryByRole('tab', { name: 'Completed Agent Liquidity' })
      ).toBeNull();
    });
    expect(mockListCp).not.toHaveBeenCalled();
    expect(mockListPeer).not.toHaveBeenCalled();
    expect(mockBaListCp).not.toHaveBeenCalled();
  });
});
