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
const mockOwnerWallet = vi.fn();
const mockAdminWallet = vi.fn();
const mockWalletForRole = vi.fn();

vi.mock('../services/sharedBusinessWalletSummaryService', () => ({
  getBusinessOwnerWalletSummary: (...args: unknown[]) => mockOwnerWallet(...args),
  getBusinessAdminWalletSummary: (...args: unknown[]) => mockAdminWallet(...args),
  getSharedBusinessWalletSummaryForRole: (...args: unknown[]) =>
    mockWalletForRole(...args),
}));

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
    uid: 'owner-uid' as string | undefined,
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: authState.currentUser,
    logout: vi.fn(),
  }),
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
    uid: 'owner-uid',
  };
  mockWalletForRole.mockResolvedValue({
    walletProvisioningState: 'provisioned',
    wallet: {
      currency: 'ZMW',
      settledBalanceNgwee: 150000,
      heldBalanceNgwee: 20000,
      availableBalanceNgwee: 130000,
    },
  });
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
  it('loads the live Owner Shared Global Wallet without mock reads', async () => {
    render(
      <MemoryRouter>
        <GlobalWalletPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('ZMW 1,300.00')).toBeTruthy();
    });
    expect(mockWalletForRole).toHaveBeenCalledWith('business_owner');
    expect(mockGetBusinessWallet).not.toHaveBeenCalled();
    expect(mockGetActivities).not.toHaveBeenCalled();
    expect(screen.getByText('Available Balance')).toBeTruthy();
    expect(screen.getByText('ZMW 1,500.00')).toBeTruthy();
    expect(screen.getByText('ZMW 200.00')).toBeTruthy();
    expect(screen.queryByText(/99999/)).toBeNull();
    expect(screen.queryByText(/Mock funding/i)).toBeNull();
    expect(screen.queryByText(/164,?350/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Add Funds/i })).toBeNull();
    expect(document.getElementById('global-wallet-page')?.className).toContain(
      'w-full'
    );
  });

  it('loads the live Business Admin Shared Global Wallet without mock reads', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-000001',
      uid: 'ba-uid',
    };
    render(
      <MemoryRouter>
        <GlobalWalletPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('ZMW 1,300.00')).toBeTruthy();
    });
    expect(mockWalletForRole).toHaveBeenCalledWith('business_admin');
    expect(mockGetBusinessWallet).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Request Withdrawal/i })).toBeNull();
  });

  it('preserves demo Owner overview and loads mock services', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      fullName: 'Demo Owner',
      businessId: 'BIZ-LUS-001',
      uid: 'demo-uid',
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
      uid: 'demo-uid',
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
      uid: 'owner-uid',
    };
    mockGetBusinessWallet.mockClear();
    rerender(
      <MemoryRouter>
        <GlobalWalletPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('ZMW 1,300.00')).toBeTruthy();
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
      uid: 'ba-uid',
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
      uid: 'sa-uid',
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
      uid: 'sa-uid',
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
      uid: 'demo-sa',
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
