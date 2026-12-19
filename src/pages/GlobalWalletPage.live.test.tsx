/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGetBusinessWallet = vi.fn();
const mockGetActivities = vi.fn();
const mockGetLedger = vi.fn();
const mockSubscribe = vi.fn((..._args: unknown[]) => () => undefined);
const mockSubmitFunding = vi.fn();
const mockSubmitWithdrawal = vi.fn();

vi.mock('../services/adminService', () => ({
  adminService: {
    getBusinessWallet: (...args: unknown[]) => mockGetBusinessWallet(...args),
    getGlobalWalletActivities: (...args: unknown[]) => mockGetActivities(...args),
    getBusinessWalletLedger: (...args: unknown[]) => mockGetLedger(...args),
    subscribe: (...args: unknown[]) => mockSubscribe(...args),
    submitGlobalWalletFunding: (...args: unknown[]) => mockSubmitFunding(...args),
    submitGlobalWalletWithdrawal: (...args: unknown[]) =>
      mockSubmitWithdrawal(...args),
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    fullName: 'Live Owner',
    businessId: 'TB-BIZ-000001',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { GlobalWalletPage } from './GlobalWalletPage';
import { GlobalWalletAddFundsPage } from './GlobalWalletAddFundsPage';
import { GlobalWalletRequestWithdrawalPage } from './GlobalWalletRequestWithdrawalPage';
import { WalletLedgerPage } from './WalletLedgerPage';
import { WalletFundingPage } from './WalletFundingPage';
import { WalletFundingDetailPage } from './WalletFundingDetailPage';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'business_owner',
    authSource: 'firebase',
    fullName: 'Live Owner',
    businessId: 'TB-BIZ-000001',
  };
  mockGetBusinessWallet.mockResolvedValue({
    businessId: 'BIZ-LUS-001',
    businessName: 'Mock Biz',
    currentBalance: 99999,
    currency: 'ZMW',
    walletStatus: 'Active',
    lastUpdated: 'now',
  });
  mockGetActivities.mockResolvedValue([
    {
      id: 'GWA-1',
      reference: 'TB-FND-MOCK',
      transactionType: 'Funding',
      amount: 500,
      description: 'Mock funding',
      status: 'Completed',
      direction: 'Credit',
    },
  ]);
  mockGetLedger.mockResolvedValue([]);
});

describe('GlobalWalletPage live Firebase Owner', () => {
  it('shows unavailable without calling mock wallet reads or showing balances', async () => {
    render(
      <MemoryRouter>
        <GlobalWalletPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Global Wallet unavailable/i })
      ).toBeTruthy();
    });
    expect(mockGetBusinessWallet).not.toHaveBeenCalled();
    expect(mockGetActivities).not.toHaveBeenCalled();
    expect(screen.queryByText(/99999/)).toBeNull();
    expect(screen.queryByText(/Mock funding/i)).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen
        .getByRole('heading', { name: /Global Wallet unavailable/i })
        .closest('.w-full')
    ).toBeTruthy();
    expect(
      screen.getByText(/blocked in live Management sessions/i)
    ).toBeTruthy();
  });

  it('shows unavailable for live Business Admin without mock wallet reads', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-000001',
    };
    render(
      <MemoryRouter>
        <GlobalWalletPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Global Wallet unavailable/i })
      ).toBeTruthy();
    });
    expect(mockGetBusinessWallet).not.toHaveBeenCalled();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen.getByText(/blocked in live Management sessions/i)
    ).toBeTruthy();
    expect(screen.queryByText(/blocked in live Owner sessions/i)).toBeNull();
  });

  it('preserves demo Owner overview and loads mock services', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      fullName: 'Demo Owner',
      businessId: 'BIZ-LUS-001',
    };
    render(
      <MemoryRouter>
        <GlobalWalletPage />
      </MemoryRouter>
    );
    await waitFor(() => expect(mockGetBusinessWallet).toHaveBeenCalled());
    expect(
      screen.queryByRole('heading', { name: /Global Wallet unavailable/i })
    ).toBeNull();
  });

  it('switches from demo to Firebase and hides mock overview', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      fullName: 'Demo Owner',
      businessId: 'BIZ-LUS-001',
    };
    const { rerender } = render(
      <MemoryRouter>
        <GlobalWalletPage />
      </MemoryRouter>
    );
    await waitFor(() => expect(mockGetBusinessWallet).toHaveBeenCalled());

    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      fullName: 'Live Owner',
      businessId: 'TB-BIZ-000001',
    };
    mockGetBusinessWallet.mockClear();
    rerender(
      <MemoryRouter>
        <GlobalWalletPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Global Wallet unavailable/i })
      ).toBeTruthy();
    });
    expect(mockGetBusinessWallet).not.toHaveBeenCalled();
  });
});

describe('Global Wallet funding / withdrawal live Firebase', () => {
  it('shows funding unavailable without mock balance or success record', async () => {
    render(
      <MemoryRouter>
        <GlobalWalletAddFundsPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Global Wallet funding unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(mockGetBusinessWallet).not.toHaveBeenCalled();
    expect(screen.queryByText(/164,?350/)).toBeNull();
    expect(screen.queryByText(/Successfully/i)).toBeNull();
  });

  it('shows withdrawal unavailable without mock balance or payout success', async () => {
    render(
      <MemoryRouter>
        <GlobalWalletRequestWithdrawalPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Global Wallet withdrawal unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(mockGetBusinessWallet).not.toHaveBeenCalled();
    expect(screen.queryByText(/Successfully/i)).toBeNull();
  });
});

describe('Wallet Ledger and Funding live Firebase', () => {
  it('shows Wallet Ledger unavailable for live Owner without export', async () => {
    render(
      <MemoryRouter>
        <WalletLedgerPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Wallet Ledger unavailable/i })
      ).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/888,?570/)).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen
        .getByRole('heading', { name: /Wallet Ledger unavailable/i })
        .closest('.w-full')
    ).toBeTruthy();
  });

  it('shows Wallet Ledger unavailable for live Business Admin', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-000001',
    };
    render(
      <MemoryRouter>
        <WalletLedgerPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Wallet Ledger unavailable/i })
      ).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('shows Wallet Ledger unavailable for live Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: '',
    };
    render(
      <MemoryRouter>
        <WalletLedgerPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Wallet Ledger unavailable/i })
      ).toBeTruthy();
    });
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('shows Wallet Funding list/detail unavailable for live Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: '',
    };
    render(
      <MemoryRouter>
        <WalletFundingPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Wallet Funding unavailable/i })
      ).toBeTruthy();
    });

    cleanup();
    render(
      <MemoryRouter initialEntries={['/super-admin/wallets/add-funds/TB-FND-1052-01']}>
        <Routes>
          <Route
            path="/super-admin/wallets/add-funds/:fundingId"
            element={<WalletFundingDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Wallet Funding detail unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(screen.queryByText(/Mwamba Mulenga/i)).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('preserves demo Wallet Funding directory', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      fullName: 'Demo Admin',
      businessId: '',
    };
    render(
      <MemoryRouter>
        <WalletFundingPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /Wallet Funding unavailable/i })
      ).toBeNull();
    });
    expect(document.querySelector('.w-full')).toBeTruthy();
    expect(document.querySelector('.max-w-7xl')).toBeNull();
  });
});
