/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGetWallets = vi.fn();
const mockGetWalletById = vi.fn();
const mockSubscribe = vi.fn<(listener?: () => void) => () => void>(
  () => () => undefined
);
const mockSuspend = vi.fn();
const mockReactivate = vi.fn();
const mockLookup = vi.fn();
const mockCredit = vi.fn();
const mockListPage = vi.fn();
const mockListWallets = vi.fn();
const mockGetCustomer = vi.fn();
const mockWalletSummary = vi.fn();
const mockWalletActivity = vi.fn();

vi.mock('../services/customerWalletService', () => ({
  customerWalletService: {
    getWallets: (...args: unknown[]) => mockGetWallets(...args),
    getWalletById: (...args: unknown[]) => mockGetWalletById(...args),
    subscribe: (listener?: () => void) => mockSubscribe(listener),
    suspendWallet: (...args: unknown[]) => mockSuspend(...args),
    reactivateWallet: (...args: unknown[]) => mockReactivate(...args),
  },
}));

vi.mock('../services/walletCreditService', () => ({
  walletCreditService: {
    lookupCustomerForWalletCredit: (...args: unknown[]) => mockLookup(...args),
    creditCustomerWallet: (...args: unknown[]) => mockCredit(...args),
  },
}));

vi.mock('../services/adminCustomersService', () => ({
  listAdminCustomersPage: (...args: unknown[]) => mockListPage(...args),
  getAdminCustomer: (...args: unknown[]) => mockGetCustomer(...args),
}));

vi.mock('../services/adminCustomerWalletService', () => ({
  listAdminCustomerWallets: (...args: unknown[]) => mockListWallets(...args),
  getAdminCustomerWalletSummary: (...args: unknown[]) =>
    mockWalletSummary(...args),
  listAdminCustomerWalletActivity: (...args: unknown[]) =>
    mockWalletActivity(...args),
}));

vi.mock('../data/mockCustomerWalletData', async () => {
  const actual = await vi.importActual<
    typeof import('../data/mockCustomerWalletData')
  >('../data/mockCustomerWalletData');
  return {
    ...actual,
    getCustomerWalletById: vi.fn((id: string) =>
      id
        ? {
            walletId: id,
            customerId: 'TB-CUS-001046',
            customerName: 'Demo Wallet Customer',
            walletBalance: 15450,
            availableBalance: 8250,
            reservedFunds: 7200,
            walletState: 'Active',
          }
        : undefined
    ),
  };
});

vi.mock('../data/mockCustomerWalletDetailsData', () => ({
  getCustomerWalletReservations: () => [
    { id: 'RES-1', status: 'Active', amount: 100 },
  ],
  getCustomerWalletLedger: () => [
    { id: 'LED-1', amount: 50, entryType: 'Credit' },
  ],
  getCustomerWalletAddFunds: () => [{ id: 'FND-1', amount: 200 }],
  getCustomerWalletWithdrawals: () => [
    { id: 'WDL-1', status: 'Pending Review', amount: 100 },
  ],
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'sa-uid-1',
    fullName: 'Live Admin',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { CustomerWalletsPage } from './CustomerWalletsPage';
import { CustomerWalletDetailPage } from './CustomerWalletDetailPage';
import { CreditCustomerWalletPage } from './CreditCustomerWalletPage';

const liveCustomer = {
  customerId: 'uid-cus-001',
  firstName: 'Mwape',
  lastName: 'Banda',
  customerName: 'Mwape Banda',
  phoneE164: '+260971234567',
  phoneVerified: true,
  phoneVerifiedAt: '2026-03-01T10:00:00.000Z',
  registrationStatus: 'active' as const,
  registrationComplete: true,
  registrationCompletedAt: '2026-03-01T11:00:00.000Z',
  country: 'ZM',
  nrcSubmitted: true,
  selfieSubmitted: true,
  passcodeSaved: true,
  securityQuestionsSaved: true,
  termsAcceptedVersion: 'v1',
  privacyAcceptedVersion: 'v1',
  policiesAcceptedAt: null,
  profileUpdatedAt: null,
  avatarInitials: 'MB',
};

function renderList(path = '/super-admin/wallets/customers') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <CustomerWalletsPage />
    </MemoryRouter>
  );
}

function renderDetail(
  path = '/super-admin/wallets/customers/uid-cus-001'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/wallets/customers/:walletId"
          element={<CustomerWalletDetailPage />}
        />
        <Route
          path="/super-admin/customer-wallets/:walletId"
          element={<CustomerWalletDetailPage />}
        />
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
    role: 'super_admin',
    authSource: 'firebase',
    uid: 'sa-uid-1',
    fullName: 'Live Admin',
  };
  mockGetWallets.mockReturnValue([
    {
      walletId: 'TB-WAL-1046',
      customerName: 'Mock Customer',
      walletBalance: 9999,
    },
  ]);
  mockGetWalletById.mockReturnValue(undefined);
  mockListPage.mockResolvedValue({
    customers: [liveCustomer],
    nextPageToken: null,
  });
  mockListWallets.mockResolvedValue({
    customers: [
      {
        customerId: 'uid-cus-001',
        customerName: 'Mwape Banda',
        phoneE164: '+260971234567',
        registrationStatus: 'active',
        registrationComplete: true,
        walletProvisioningState: 'provisioned',
        currency: 'ZMW',
        availableBalance: '8.00',
        settledBalance: '10.00',
        heldBalance: '2.00',
        walletUpdatedAt: '2026-12-18T08:00:00.000Z',
      },
    ],
    nextPageToken: null,
  });
  mockGetCustomer.mockResolvedValue({ customer: liveCustomer });
  mockWalletSummary.mockResolvedValue({
    customerId: 'uid-cus-001',
    walletProvisioningState: 'provisioned',
    wallet: {
      currency: 'ZMW',
      settledBalance: '10.00',
      heldAmount: '2.00',
      availableAmount: '8.00',
    },
  });
  mockWalletActivity.mockResolvedValue({
    customerId: 'uid-cus-001',
    walletProvisioningState: 'provisioned',
    activityStatus: 'ok',
    includesTestData: false,
    entries: [],
    nextPageToken: null,
  });
});

describe('CustomerWalletsPage live Firebase', () => {
  it('loads the live directory without mock KPIs, search export, or demo rows', async () => {
    renderList();
    await waitFor(() => {
      expect(screen.getAllByText('Mwape Banda').length).toBeGreaterThan(0);
    });
    expect(mockGetWallets).not.toHaveBeenCalled();
    expect(mockListWallets).toHaveBeenCalledTimes(1);
    expect(mockListPage).not.toHaveBeenCalled();
    expect(mockWalletSummary).not.toHaveBeenCalled();
    expect(screen.queryByText(/^Mock Customer$/i)).toBeNull();
    expect(screen.queryByText(/9999/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(document.getElementById('btn-export-customer-wallets')).toBeNull();
    expect(
      screen.getByRole('link', { name: /Credit Customer Wallet/i })
    ).toBeTruthy();
    expect(
      document.getElementById('live-customer-wallets-directory')?.className
    ).toMatch(/\bw-full\b/);
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('blocks Owner and Business Admin live sessions', async () => {
    for (const role of ['business_owner', 'business_admin'] as const) {
      cleanup();
      authState.currentUser = {
        role,
        authSource: 'firebase',
        uid: 'owner-1',
        fullName: 'Live User',
      };
      renderList();
      await waitFor(() => {
        expect(
          screen.getByRole('heading', {
            name: /Customer Wallets access denied/i,
          })
        ).toBeTruthy();
      });
      expect(mockGetWallets).not.toHaveBeenCalled();
      expect(mockListWallets).not.toHaveBeenCalled();
      expect(mockListPage).not.toHaveBeenCalled();
    }
  });

  it('switches from demo to Firebase and hides mock directory', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      uid: 'demo-sa',
      fullName: 'Demo Admin',
    };
    const { rerender } = render(
      <MemoryRouter initialEntries={['/super-admin/wallets/customers']}>
        <CustomerWalletsPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(mockGetWallets).toHaveBeenCalled();
    });
    expect(
      screen.queryByRole('heading', { name: /^Customer Wallets$/i })
    ).toBeNull();

    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      uid: 'sa-uid-1',
      fullName: 'Live Admin',
    };
    mockGetWallets.mockClear();
    rerender(
      <MemoryRouter initialEntries={['/super-admin/wallets/customers']}>
        <CustomerWalletsPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getAllByText('Mwape Banda').length).toBeGreaterThan(0);
    });
    expect(mockGetWallets).not.toHaveBeenCalled();
    expect(mockListWallets).toHaveBeenCalled();
  });

  it('preserves demo Super Admin directory', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      uid: 'demo-sa',
      fullName: 'Demo Admin',
    };
    renderList();
    await waitFor(() => expect(mockGetWallets).toHaveBeenCalled());
    expect(
      document.getElementById('customer-wallets-page-container')?.className
    ).toMatch(/\bw-full\b/);
    expect(document.querySelector('.max-w-7xl')).toBeNull();
    expect(mockListPage).not.toHaveBeenCalled();
    expect(mockListWallets).not.toHaveBeenCalled();
  });
});

describe('CustomerWalletDetailPage live Firebase', () => {
  it('loads live wallet detail without substituting mock balances', async () => {
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText('ZMW 8.00')).toBeTruthy();
    });
    expect(screen.queryByText(/Demo Wallet Customer/i)).toBeNull();
    expect(screen.queryByText(/15450|Posted Ledger/i)).toBeNull();
    expect(screen.queryByText(/^Ledger$/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(
      document.getElementById('live-customer-wallet-detail')?.className
    ).toMatch(/\bw-full\b/);
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(mockWalletSummary).toHaveBeenCalledWith('uid-cus-001');
    expect(mockCredit).not.toHaveBeenCalled();
  });

  it('blocks legacy customer-wallets deep link from mock balances', async () => {
    mockGetCustomer.mockRejectedValue({
      kind: 'not_found',
      message: 'Customer not found.',
    });
    renderDetail('/super-admin/customer-wallets/TB-WAL-1046?tab=withdrawals');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Customer not found/i })
      ).toBeTruthy();
    });
    expect(screen.queryByText(/Demo Wallet Customer/i)).toBeNull();
  });
});

describe('Credit Customer Wallet live preservation', () => {
  it('still loads live lookup facts without touching mock wallet directory', async () => {
    mockLookup.mockResolvedValue({
      customerId: 'TB-CUS-LIVE-1',
      customerName: 'Live Phone Customer',
      phoneE164: '+260971234567',
      currency: 'ZMW',
      settledBalance: 120.5,
      heldAmount: 10,
      spendableAmount: 110.5,
    });
    render(
      <MemoryRouter initialEntries={['/super-admin/wallets/credit-customer-wallet']}>
        <CreditCustomerWalletPage />
      </MemoryRouter>
    );
    expect(mockGetWallets).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Customer phone/i)).toBeTruthy();
    expect(
      screen.getByText(/Lookup and credit use live Firebase customer wallets only/i)
    ).toBeTruthy();
    const page = document.getElementById('credit-customer-wallet-page');
    expect(page?.className).toContain('w-full');
    expect(page?.className).not.toContain('max-w-4xl');
    expect(page?.className).not.toContain('mx-auto');
  });
});
