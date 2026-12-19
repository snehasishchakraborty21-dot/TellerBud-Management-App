/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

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

const mockListPage = vi.fn();
const mockGetCustomer = vi.fn();
const mockDirectoryList = vi.fn();
const mockDirectorySummary = vi.fn();
const mockDirectorySearch = vi.fn();
const mockLookup = vi.fn();
const mockCredit = vi.fn();
const mockWalletSummary = vi.fn();
const mockWalletActivity = vi.fn();

vi.mock('../services/adminCustomersService', () => ({
  listAdminCustomersPage: (...args: unknown[]) => mockListPage(...args),
  getAdminCustomer: (...args: unknown[]) => mockGetCustomer(...args),
}));

vi.mock('../services/customerDirectoryService', () => ({
  customerDirectoryService: {
    listCustomers: (...args: unknown[]) => mockDirectoryList(...args),
    getCustomerSummary: (...args: unknown[]) => mockDirectorySummary(...args),
    searchCustomers: (...args: unknown[]) => mockDirectorySearch(...args),
    getCustomersForExport: (...args: unknown[]) => mockDirectorySearch(...args),
    getCustomerById: vi.fn(),
    getCustomerProfile: vi.fn(),
    getCustomerRequests: vi.fn(() => []),
    getCustomerTransactions: vi.fn(() => []),
    getCustomerRegisteredPhone: vi.fn(),
    logAuditEvent: vi.fn(),
  },
  CustomerDirectoryUnavailableError: class extends Error {
    blocked = true;
    code = 'customer_directory_unavailable';
  },
}));

vi.mock('../services/walletCreditService', () => ({
  walletCreditService: {
    lookupCustomerForWalletCredit: (...args: unknown[]) => mockLookup(...args),
    creditCustomerWallet: (...args: unknown[]) => mockCredit(...args),
  },
}));

vi.mock('../services/adminCustomerWalletService', () => ({
  getAdminCustomerWalletSummary: (...args: unknown[]) =>
    mockWalletSummary(...args),
  listAdminCustomerWalletActivity: (...args: unknown[]) =>
    mockWalletActivity(...args),
}));

import { CustomersPage } from './CustomersPage';
import { CustomerProfilePage } from './CustomerProfilePage';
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

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
    uid: 'sa-uid-1',
    fullName: 'Live Admin',
  };
});

function expectLivePageUsesFullWidth(container: HTMLElement) {
  const root = container.firstElementChild as HTMLElement | null;
  expect(root).toBeTruthy();
  expect(root?.className).toMatch(/\bw-full\b/);
  expect(root?.className).not.toMatch(/max-w-|mx-auto/);
}

function renderList(path = '/super-admin/people/customers') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <CustomersPage />
    </MemoryRouter>
  );
}

function renderProfile(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/people/customers/:id"
          element={<CustomerProfilePage />}
        />
        <Route
          path="/super-admin/customers/:id"
          element={<CustomerProfilePage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('CustomersPage live Firebase Super Admin', () => {
  it('loads live list via listAdminCustomers and supports Load more pagination', async () => {
    mockListPage
      .mockResolvedValueOnce({
        customers: [liveCustomer],
        nextPageToken: 'page-2',
      })
      .mockResolvedValueOnce({
        customers: [
          {
            ...liveCustomer,
            customerId: 'uid-cus-002',
            customerName: 'Chileshe Mwamba',
            avatarInitials: 'CM',
            registrationStatus: 'incomplete',
            registrationComplete: false,
            registrationCompletedAt: null,
          },
        ],
        nextPageToken: null,
      });

    const { container } = renderList();
    await waitFor(() => {
      expect(screen.getByText('Mwape Banda')).toBeTruthy();
    });
    expectLivePageUsesFullWidth(container);
    expect(screen.queryByText(/Live Firebase Customer directory/i)).toBeNull();
    expect(mockListPage).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 20 })
    );
    expect(mockDirectorySearch).not.toHaveBeenCalled();
    expect(screen.getByText(/Active registration/i)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/walletBalance|NRC image/i);

    fireEvent.click(screen.getByRole('button', { name: /Load more/i }));
    await waitFor(() => {
      expect(screen.getByText('Chileshe Mwamba')).toBeTruthy();
    });
    expect(mockListPage).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageToken: 'page-2' })
    );
    expect(screen.getByText(/Incomplete registration/i)).toBeTruthy();
  });

  it('loads live detail via getAdminCustomer and marks unsupported tabs unavailable', async () => {
    mockGetCustomer.mockResolvedValue({ customer: liveCustomer });
    mockWalletSummary.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'not_provisioned',
      wallet: null,
    });
    mockWalletActivity.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'not_provisioned',
      activityStatus: 'ok',
      includesTestData: false,
      entries: [],
      nextPageToken: null,
    });
    const { container } = renderProfile('/super-admin/people/customers/uid-cus-001');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Mwape Banda' })
      ).toBeTruthy();
    });
    expectLivePageUsesFullWidth(container);
    expect(mockGetCustomer).toHaveBeenCalledWith('uid-cus-001');
    expect(screen.getByText(/Registration step flags/i)).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText('Wallet is not provisioned.')).toBeTruthy();
    });
    expect(screen.getByText(/Identity documents unavailable/i)).toBeTruthy();
    expect(screen.getByText(/Account actions unavailable/i)).toBeTruthy();
    expect(screen.queryByText(/Suspend/i)).toBeNull();
  });

  it('shows unavailable/not-found for missing Customer on legacy deep link', async () => {
    mockGetCustomer.mockRejectedValue({
      kind: 'not_found',
      message: 'Customer not found.',
    });
    const { container } = renderProfile('/super-admin/customers/TB-CUS-001021');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Customer unavailable/i })
      ).toBeTruthy();
    });
    expectLivePageUsesFullWidth(container);
    expect(screen.getByRole('button', { name: /Back/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
    expect(screen.queryByText(/Customer Not Found/i)).toBeNull();
  });

  it('discards stale list responses after session switch', async () => {
    let resolveList: (v: unknown) => void = () => undefined;
    mockListPage.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveList = resolve;
        })
    );
    const { rerender } = renderList();
    await waitFor(() => expect(mockListPage).toHaveBeenCalled());

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'sa-uid-2',
    };
    mockListPage.mockResolvedValue({
      customers: [],
      nextPageToken: null,
    });
    rerender(
      <MemoryRouter>
        <CustomersPage />
      </MemoryRouter>
    );

    resolveList({
      customers: [liveCustomer],
      nextPageToken: null,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText('Mwape Banda')).toBeNull();
  });

  it('preserves demo Super Admin Customer roster via mock directory service', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      uid: 'demo-sa',
      fullName: 'Demo Admin',
    };
    mockDirectorySummary.mockReturnValue({
      totalCustomers: 1,
      activeAccounts: 1,
      activeRequests: 0,
      pendingWithdrawals: 0,
      recoverySupport: 0,
    });
    mockDirectorySearch.mockReturnValue([
      {
        id: 'TB-CUS-001021',
        name: 'Demo Customer',
        phone: '+260961111111',
        avatarInitials: 'DC',
        accountStatus: 'Active',
        activeRequestsCount: 0,
        pendingWithdrawalsCount: 0,
        hasRecoverySupport: false,
        walletBalance: 500,
        registeredDate: '01 Jan 2024',
        registeredDateIso: '2024-01-01',
        lastActivity: 'Today',
        lastActivityTimestamp: '2024-01-01T00:00:00.000Z',
        city: 'Lusaka',
      },
    ]);
    renderList();
    await waitFor(() => {
      expect(screen.getByText(/Demo Customer/i)).toBeTruthy();
    });
    expect(mockListPage).not.toHaveBeenCalled();
    expect(screen.getByText(/Demo Customer/i).closest('.w-full')).toBeTruthy();
    expect(document.querySelector('.max-w-7xl')).toBeNull();
  });

  it('keeps Credit Customer Wallet independent of directory callables', () => {
    render(
      <MemoryRouter>
        <CreditCustomerWalletPage />
      </MemoryRouter>
    );
    expect(mockListPage).not.toHaveBeenCalled();
    expect(mockGetCustomer).not.toHaveBeenCalled();
  });
});
