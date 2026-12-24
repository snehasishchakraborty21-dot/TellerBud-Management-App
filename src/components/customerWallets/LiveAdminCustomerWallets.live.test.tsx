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
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

const mockListWallets = vi.fn();
const mockGetCustomer = vi.fn();
const mockWalletSummary = vi.fn();
const mockWalletActivity = vi.fn();
const mockCredit = vi.fn();
const mockLookup = vi.fn();

vi.mock('../../services/adminCustomersService', () => ({
  getAdminCustomer: (...args: unknown[]) => mockGetCustomer(...args),
}));

vi.mock('../../services/adminCustomerWalletService', () => ({
  listAdminCustomerWallets: (...args: unknown[]) => mockListWallets(...args),
  getAdminCustomerWalletSummary: (...args: unknown[]) =>
    mockWalletSummary(...args),
  listAdminCustomerWalletActivity: (...args: unknown[]) =>
    mockWalletActivity(...args),
}));

vi.mock('../../services/walletCreditService', () => ({
  walletCreditService: {
    lookupCustomerForWalletCredit: (...args: unknown[]) => mockLookup(...args),
    creditCustomerWallet: (...args: unknown[]) => mockCredit(...args),
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'sa-uid-1',
    fullName: 'Live Admin',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { LiveAdminCustomerWalletsDirectory } from './LiveAdminCustomerWalletsDirectory';
import { LiveAdminCustomerWalletDetail } from './LiveAdminCustomerWalletDetail';
import { CustomerWalletsPage } from '../../pages/CustomerWalletsPage';
import { CustomerWalletDetailPage } from '../../pages/CustomerWalletDetailPage';
import {
  isPathAllowedInProduction,
  PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES,
} from '../../config/productionSafety';
import { getNavigationConfigForRole } from '../../config/navigation';

const customerA = {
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

const customerB = {
  ...customerA,
  customerId: 'uid-cus-002',
  firstName: 'Chileshe',
  lastName: 'Mwamba',
  customerName: 'Chileshe Mwamba',
  avatarInitials: 'CM',
  phoneE164: '+260961111111',
  registrationStatus: 'incomplete' as const,
  registrationComplete: false,
  registrationCompletedAt: null,
};

function directoryRow(
  overrides?: Record<string, unknown>
): Record<string, unknown> {
  return {
    customerId: 'uid-cus-001',
    customerName: 'Mwape Banda',
    phoneE164: '+260971234567',
    registrationStatus: 'active',
    registrationComplete: true,
    walletProvisioningState: 'provisioned',
    currency: 'ZMW',
    availableBalance: '125.00',
    settledBalance: '150.00',
    heldBalance: '25.00',
    walletUpdatedAt: '2026-12-18T08:00:00.000Z',
    ...overrides,
  };
}

function emptyActivity(overrides?: Record<string, unknown>) {
  return {
    customerId: 'uid-cus-001',
    walletProvisioningState: 'provisioned',
    activityStatus: 'ok',
    includesTestData: false,
    entries: [],
    nextPageToken: null,
    ...overrides,
  };
}

function renderDirectory() {
  return render(
    <MemoryRouter initialEntries={['/super-admin/wallets/customers']}>
      <Routes>
        <Route
          path="/super-admin/wallets/customers"
          element={<LiveAdminCustomerWalletsDirectory />}
        />
        <Route
          path="/super-admin/wallets/customers/:walletId"
          element={<div>Wallet detail route</div>}
        />
      </Routes>
    </MemoryRouter>
  );
}

function DetailHarness({ path }: { path: string }) {
  const navigate = useNavigate();
  return (
    <>
      <button type="button" onClick={() => navigate(path)}>
        Switch customer
      </button>
      <Routes>
        <Route
          path="/super-admin/wallets/customers/:walletId"
          element={<LiveAdminCustomerWalletDetail />}
        />
      </Routes>
    </>
  );
}

function renderDetail(path = '/super-admin/wallets/customers/uid-cus-001') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <DetailHarness path="/super-admin/wallets/customers/uid-cus-002" />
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
  mockListWallets.mockResolvedValue({
    customers: [directoryRow()],
    nextPageToken: null,
  });
  mockGetCustomer.mockResolvedValue({ customer: customerA });
  mockWalletSummary.mockResolvedValue({
    customerId: 'uid-cus-001',
    walletProvisioningState: 'provisioned',
    wallet: {
      currency: 'ZMW',
      settledBalance: '150.00',
      heldAmount: '25.00',
      availableAmount: '125.00',
    },
  });
  mockWalletActivity.mockResolvedValue(emptyActivity());
});

describe('Customer Wallets authorization and production routing', () => {
  it('allows Super Admin production paths and denies other roles at the page', async () => {
    expect(
      isPathAllowedInProduction('/super-admin/wallets/customers', true)
    ).toBe(true);
    expect(
      isPathAllowedInProduction(
        '/super-admin/wallets/customers/uid-cus-001',
        true
      )
    ).toBe(true);
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/wallets/customers'
    );
    expect(
      isPathAllowedInProduction('/super-admin/wallets/add-funds', true)
    ).toBe(false);

    const ownerNav = getNavigationConfigForRole(
      'business_owner',
      true,
      'firebase'
    );
    expect(
      ownerNav.flatMap((group) => group.items.map((item) => item.path))
    ).not.toContain('/super-admin/wallets/customers');
  });

  it('denies live Executive, Agent, and Customer sessions without loading the directory', async () => {
    for (const role of ['executive', 'agent', 'customer'] as const) {
      cleanup();
      authState.currentUser = {
        role,
        authSource: 'firebase',
        uid: `${role}-1`,
        fullName: 'Live User',
      };
      render(
        <MemoryRouter>
          <CustomerWalletsPage />
        </MemoryRouter>
      );
      expect(
        screen.getByRole('heading', {
          name: /Customer Wallets access denied/i,
        })
      ).toBeTruthy();
      expect(mockListWallets).not.toHaveBeenCalled();
    }
  });
});

describe('Customer Wallets directory', () => {
  it('loads one directory page with balances and no per-row summary requests', async () => {
    renderDirectory();
    await waitFor(() => {
      expect(screen.getAllByText('Mwape Banda').length).toBeGreaterThan(0);
    });
    expect(mockListWallets).toHaveBeenCalledTimes(1);
    expect(mockListWallets).toHaveBeenCalledWith({ pageSize: 20 });
    expect(mockWalletSummary).not.toHaveBeenCalled();
    expect(mockWalletActivity).not.toHaveBeenCalled();
    expect(mockGetCustomer).not.toHaveBeenCalled();
    expect(screen.getAllByText('125.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('150.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('25.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ZMW 125.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ZMW 150.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ZMW 25.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Available Balance').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Settled Balance').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Held Balance').length).toBeGreaterThan(0);
  });

  it('shows large card amounts with ZMW and keeps missing wallets unlabelled', async () => {
    mockListWallets.mockResolvedValue({
      customers: [
        directoryRow({
          customerId: 'uid-cus-large',
          customerName: 'Mutale Chanda',
          availableBalance: '1250000.00',
          settledBalance: '1250000.00',
          heldBalance: '0.00',
        }),
        directoryRow({
          customerId: 'uid-cus-missing',
          customerName: 'Missing Wallet',
          phoneE164: '+260961111111',
          walletProvisioningState: 'not_provisioned',
          currency: null,
          availableBalance: null,
          settledBalance: null,
          heldBalance: null,
          walletUpdatedAt: null,
        }),
      ],
      nextPageToken: null,
    });
    renderDirectory();
    await waitFor(() => {
      expect(screen.getAllByText('Mutale Chanda').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('ZMW 1,250,000.00').length).toBeGreaterThan(0);
    expect(screen.queryByText('ZMW —')).toBeNull();
    expect(screen.getAllByText('Provisioned').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Active').length).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('link', { name: 'View Wallet' }).length
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole('heading', { name: /^Customer Wallets$/i })
    ).toBeNull();
  });

  it('shows genuine zero balances and missing wallets as em dashes', async () => {
    mockListWallets.mockResolvedValue({
      customers: [
        directoryRow({
          customerId: 'uid-cus-zero',
          customerName: 'Zero Wallet',
          availableBalance: '0.00',
          settledBalance: '0.00',
          heldBalance: '0.00',
        }),
        directoryRow({
          customerId: 'uid-cus-missing',
          customerName: 'Missing Wallet',
          phoneE164: '+260961111111',
          walletProvisioningState: 'not_provisioned',
          currency: null,
          availableBalance: null,
          settledBalance: null,
          heldBalance: null,
          walletUpdatedAt: null,
        }),
      ],
      nextPageToken: null,
    });
    renderDirectory();
    await waitFor(() => {
      expect(screen.getAllByText('Zero Wallet').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('0.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ZMW 0.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Not Provisioned').length).toBeGreaterThan(0);
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ZMW 0.00').length).toBeGreaterThan(0);
  });

  it('paginates with the backend cursor, including empty continuation pages', async () => {
    mockListWallets
      .mockResolvedValueOnce({
        customers: [],
        nextPageToken: 'page-2',
      })
      .mockResolvedValueOnce({
        customers: [
          directoryRow({
            customerId: 'uid-cus-002',
            customerName: 'Chileshe Mwamba',
            phoneE164: '+260961111111',
            registrationStatus: 'incomplete',
            registrationComplete: false,
          }),
        ],
        nextPageToken: null,
      });
    renderDirectory();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load more' })).toBeTruthy();
    });
    expect(screen.getByText(/No customers were returned on this directory scan/i)).toBeTruthy();
    expect(screen.queryByText(/end of loaded pages/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => {
      expect(screen.getAllByText('Chileshe Mwamba').length).toBeGreaterThan(0);
    });
    expect(mockListWallets).toHaveBeenLastCalledWith({
      pageSize: 20,
      pageToken: 'page-2',
    });
    expect(mockListWallets).toHaveBeenCalledTimes(2);
    expect(mockWalletSummary).not.toHaveBeenCalled();
  });

  it('does not auto-fetch after an empty continuation page', async () => {
    mockListWallets.mockResolvedValue({
      customers: [],
      nextPageToken: 'page-2',
    });
    renderDirectory();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load more' })).toBeTruthy();
    });
    expect(mockListWallets).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText(/No customers were returned on this directory scan/i)
    ).toBeTruthy();
    expect(
      screen.queryByText(/No Customers with a verified phone are available/i)
    ).toBeNull();
  });

  it('stops loading when the backend repeats a continuation token', async () => {
    mockListWallets
      .mockResolvedValueOnce({
        customers: [],
        nextPageToken: 'page-2',
      })
      .mockResolvedValueOnce({
        customers: [],
        nextPageToken: 'page-2',
      });
    renderDirectory();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load more' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => {
      expect(
        screen.getByText('Customer wallet directory cannot continue this page.')
      ).toBeTruthy();
    });
    expect(mockListWallets).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('shows the empty directory state when no continuation token exists', async () => {
    mockListWallets.mockResolvedValue({
      customers: [],
      nextPageToken: null,
    });
    renderDirectory();
    await waitFor(() => {
      expect(
        screen.getByText(/No Customers with a verified phone are available/i)
      ).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    expect(screen.queryByText('Customer not found.')).toBeNull();
  });

  it('deduplicates customer rows across pages', async () => {
    mockListWallets
      .mockResolvedValueOnce({
        customers: [directoryRow()],
        nextPageToken: 'page-2',
      })
      .mockResolvedValueOnce({
        customers: [directoryRow()],
        nextPageToken: null,
      });
    renderDirectory();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load more' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => {
      expect(mockListWallets).toHaveBeenCalledTimes(2);
    });
    expect(screen.getAllByText('Mwape Banda').length).toBe(2);
  });

  it('searches by exact mobile number without directory pagination tokens', async () => {
    renderDirectory();
    await waitFor(() => {
      expect(screen.getAllByText('Mwape Banda').length).toBeGreaterThan(0);
    });
    fireEvent.change(screen.getByLabelText('Mobile Number'), {
      target: { value: '971234567' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() => {
      expect(mockListWallets).toHaveBeenLastCalledWith({
        phoneE164: '+260971234567',
      });
    });
    expect(mockGetCustomer).not.toHaveBeenCalled();
    expect(screen.getAllByText('125.00').length).toBeGreaterThan(0);
  });

  it('searches by exact Customer ID and preserves identifier case', async () => {
    renderDirectory();
    await waitFor(() => {
      expect(screen.getAllByText('Mwape Banda').length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Customer ID' }));
    fireEvent.change(screen.getByLabelText('Customer ID'), {
      target: { value: '  uid-cus-001  ' },
    });
    fireEvent.submit(screen.getByLabelText('Customer ID').closest('form')!);
    await waitFor(() => {
      expect(mockListWallets).toHaveBeenLastCalledWith({
        customerId: 'uid-cus-001',
      });
    });
    expect(screen.queryByText('Wallet detail route')).toBeNull();
    expect(screen.getAllByRole('link', { name: 'View Wallet' }).length).toBeGreaterThan(0);
  });

  it('rejects invalid mobile numbers before calling the callable', async () => {
    renderDirectory();
    await waitFor(() => {
      expect(screen.getAllByText('Mwape Banda').length).toBeGreaterThan(0);
    });
    mockListWallets.mockClear();
    fireEvent.change(screen.getByLabelText('Mobile Number'), {
      target: { value: '97123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(
      screen.getByText('Enter exactly nine local digits after +260.')
    ).toBeTruthy();
    expect(mockListWallets).not.toHaveBeenCalled();
  });

  it('shows Customer not found for an empty exact lookup', async () => {
    mockListWallets
      .mockResolvedValueOnce({
        customers: [directoryRow()],
        nextPageToken: null,
      })
      .mockResolvedValueOnce({
        customers: [],
        nextPageToken: null,
      });
    renderDirectory();
    await waitFor(() => {
      expect(screen.getAllByText('Mwape Banda').length).toBeGreaterThan(0);
    });
    fireEvent.change(screen.getByLabelText('Mobile Number'), {
      target: { value: '971234567' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() => {
      expect(screen.getByText('Customer not found.')).toBeTruthy();
    });
    expect(screen.getAllByText('Customer not found.')).toHaveLength(1);
  });

  it('shows a safe duplicate-phone error without selecting a customer', async () => {
    mockListWallets
      .mockResolvedValueOnce({
        customers: [directoryRow()],
        nextPageToken: null,
      })
      .mockRejectedValueOnce({
        kind: 'failed_precondition',
        message: 'This mobile number matches more than one customer record.',
      });
    renderDirectory();
    await waitFor(() => {
      expect(screen.getAllByText('Mwape Banda').length).toBeGreaterThan(0);
    });
    fireEvent.change(screen.getByLabelText('Mobile Number'), {
      target: { value: '971234567' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() => {
      expect(
        screen.getByText(
          'This mobile number matches more than one customer record.'
        )
      ).toBeTruthy();
    });
    expect(screen.queryByText('Mwape Banda')).toBeNull();
    expect(screen.queryByText('Customer not found.')).toBeNull();
  });

  it('restores the directory after Clear', async () => {
    mockListWallets
      .mockResolvedValueOnce({
        customers: [directoryRow()],
        nextPageToken: null,
      })
      .mockResolvedValueOnce({
        customers: [
          directoryRow({
            customerId: 'uid-cus-002',
            customerName: 'Chileshe Mwamba',
            phoneE164: '+260961111111',
          }),
        ],
        nextPageToken: null,
      })
      .mockResolvedValueOnce({
        customers: [directoryRow()],
        nextPageToken: null,
      });
    renderDirectory();
    await waitFor(() => {
      expect(screen.getAllByText('Mwape Banda').length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Customer ID' }));
    fireEvent.change(screen.getByLabelText('Customer ID'), {
      target: { value: 'uid-cus-002' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() => {
      expect(screen.getAllByText('Chileshe Mwamba').length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await waitFor(() => {
      expect(screen.getAllByText('Mwape Banda').length).toBeGreaterThan(0);
    });
    expect(mockListWallets).toHaveBeenLastCalledWith({ pageSize: 20 });
  });

  it('shows directory errors without mock fallback', async () => {
    mockListWallets.mockRejectedValue({
      kind: 'service_unavailable',
      message:
        'Customer wallet is temporarily unavailable. Please try again shortly.',
    });
    renderDirectory();
    await waitFor(() => {
      expect(
        screen.getByText(
          'Customer wallet is temporarily unavailable. Please try again shortly.'
        )
      ).toBeTruthy();
    });
    expect(screen.queryByText('Mwape Banda')).toBeNull();
  });

  it('discards stale directory responses after a session change', async () => {
    let resolveList: (value: unknown) => void = () => undefined;
    mockListWallets.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveList = resolve;
        })
    );
    const { rerender } = render(
      <MemoryRouter>
        <LiveAdminCustomerWalletsDirectory />
      </MemoryRouter>
    );
    await waitFor(() => expect(mockListWallets).toHaveBeenCalled());
    authState.currentUser = {
      ...authState.currentUser,
      uid: 'sa-uid-2',
    };
    mockListWallets.mockResolvedValue({ customers: [], nextPageToken: null });
    rerender(
      <MemoryRouter>
        <LiveAdminCustomerWalletsDirectory />
      </MemoryRouter>
    );
    resolveList({ customers: [directoryRow()], nextPageToken: null });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByText('Mwape Banda')).toBeNull();
  });
});

describe('Customer Wallet details and history', () => {
  it('loads summary and history for the selected customer only', async () => {
    mockWalletActivity.mockResolvedValue(
      emptyActivity({
        entries: [
          {
            entryId: 'e1',
            type: 'manual_credit',
            amount: '150.00',
            createdAt: '2026-12-18T08:00:00.000Z',
            reference: 'CR-100',
            settledBalanceAfter: '150.00',
            heldAmountAfter: '0.00',
            availableAmountAfter: '150.00',
          },
        ],
      })
    );
    renderDetail();
    await waitFor(() => {
      expect(screen.getAllByText('ZMW 125.00').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('Mwape Banda').length).toBeGreaterThan(0);
    expect(screen.getByText('+260971234567')).toBeTruthy();
    expect(screen.getAllByText('ZMW 150.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ZMW 25.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Manual credit').length).toBeGreaterThan(0);
    expect(screen.getAllByText('CR-100').length).toBeGreaterThan(0);
    expect(screen.queryByText('Last updated')).toBeNull();
    expect(screen.queryByRole('columnheader', { name: /^Status$/i })).toBeNull();
    expect(mockGetCustomer).toHaveBeenCalledWith('uid-cus-001');
    expect(mockWalletSummary).toHaveBeenCalledWith('uid-cus-001');
    expect(mockWalletActivity).toHaveBeenCalledWith({
      customerId: 'uid-cus-001',
      pageSize: 20,
      pageToken: null,
    });
    expect(mockCredit).not.toHaveBeenCalled();
    expect(screen.queryByPlaceholderText(/from date|to date/i)).toBeNull();
  });

  it('shows zero and held balances from the backend response', async () => {
    mockWalletSummary.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalance: '0.00',
        heldAmount: '0.00',
        availableAmount: '0.00',
      },
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.getAllByText('ZMW 0.00').length).toBeGreaterThanOrEqual(3);
    });
  });

  it('shows missing wallet without inventing balances', async () => {
    mockWalletSummary.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'not_provisioned',
      wallet: null,
    });
    mockWalletActivity.mockResolvedValue(
      emptyActivity({ walletProvisioningState: 'not_provisioned' })
    );
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText('Wallet is not provisioned.')).toBeTruthy();
    });
    expect(screen.queryByText(/ZMW/)).toBeNull();
    expect(screen.queryByText('Wallet balances are unavailable.')).toBeNull();
  });

  it('classifies hold creation, settlement and release without inventing missing history', async () => {
    mockWalletActivity.mockResolvedValue(
      emptyActivity({
        entries: [
          {
            entryId: 'e-release',
            type: 'hold_released',
            amount: '10.00',
            createdAt: '2026-12-18T10:00:00.000Z',
            reference: 'REQ-2',
            settledBalanceAfter: '150.00',
            heldAmountAfter: '0.00',
            availableAmountAfter: '150.00',
          },
          {
            entryId: 'e-settle',
            type: 'hold_settled',
            amount: '15.00',
            createdAt: '2026-12-18T09:30:00.000Z',
            reference: 'REQ-1',
            settledBalanceAfter: '135.00',
            heldAmountAfter: '10.00',
            availableAmountAfter: '125.00',
          },
          {
            entryId: 'e-hold',
            type: 'hold_created',
            amount: '25.00',
            createdAt: '2026-12-18T09:00:00.000Z',
            reference: 'REQ-1',
            settledBalanceAfter: null,
            heldAmountAfter: null,
            availableAmountAfter: null,
          },
        ],
      })
    );
    renderDetail();
    await waitFor(() => {
      expect(screen.getAllByText('Hold created').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('Hold settled').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Hold released').length).toBeGreaterThan(0);
    expect(screen.getAllByText('+25.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('−15.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('−10.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(screen.getAllByText('e-hold').length).toBeGreaterThan(0);
    expect(screen.getAllByText('e-settle').length).toBeGreaterThan(0);
    expect(screen.getAllByText('REQ-1').length).toBeGreaterThan(1);
    expect(screen.getAllByText('Transaction reference').length).toBeGreaterThan(
      0
    );
    expect(
      screen.getAllByText('Related request reference').length
    ).toBeGreaterThan(0);
  });

  it('opens a read-only transaction detail modal with Escape close support', async () => {
    mockWalletActivity.mockResolvedValue(
      emptyActivity({
        entries: [
          {
            entryId: 'e1',
            type: 'manual_credit',
            amount: '150.00',
            createdAt: '2026-12-18T08:00:00.000Z',
            reference: 'CR-100',
            settledBalanceAfter: '150.00',
            heldAmountAfter: '0.00',
            availableAmountAfter: '150.00',
          },
        ],
      })
    );
    renderDetail();
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'View Details' }).length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'View Details' })[0]);
    expect(screen.getByRole('dialog', { name: 'Transaction details' })).toBeTruthy();
    expect(screen.getAllByText('Transaction reference').length).toBeGreaterThan(
      0
    );
    expect(screen.getByRole('dialog', { name: 'Transaction details' })).toBeTruthy();
    expect(screen.getAllByText('e1').length).toBeGreaterThan(0);
    expect(screen.getAllByText('CR-100').length).toBeGreaterThan(0);
    expect(
      screen.getAllByText('Related request reference').length
    ).toBeGreaterThan(0);
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Transaction details' })).toBeNull();
    });
  });

  it('shows empty history and backend errors accurately', async () => {
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText('No activity')).toBeTruthy();
    });

    cleanup();
    mockWalletSummary.mockRejectedValue({
      kind: 'failed_precondition',
      message: 'Customer wallet cannot be loaded in the current state.',
    });
    mockWalletActivity.mockRejectedValue({
      kind: 'failed_precondition',
      message: 'Customer wallet cannot be loaded in the current state.',
    });
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getAllByText(
          'Customer wallet cannot be loaded in the current state.'
        ).length
      ).toBeGreaterThan(0);
    });
    expect(screen.queryByText(/ZMW 0\.00/)).toBeNull();
    expect(screen.queryByText('No activity')).toBeNull();
  });

  it('isolates a later customer and ignores the previous wallet response', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockGetCustomer.mockImplementation(async (customerId: string) => ({
      customer: customerId === 'uid-cus-002' ? customerB : customerA,
    }));
    mockWalletSummary.mockImplementation((customerId: string) => {
      if (customerId === 'uid-cus-001') {
        return new Promise((resolve) => {
          resolveFirst = resolve;
        });
      }
      return Promise.resolve({
        customerId: 'uid-cus-002',
        walletProvisioningState: 'provisioned',
        wallet: {
          currency: 'ZMW',
          settledBalance: '9.00',
          heldAmount: '0.00',
          availableAmount: '9.00',
        },
      });
    });
    mockWalletActivity.mockImplementation(async (input: { customerId: string }) =>
      emptyActivity({ customerId: input.customerId })
    );
    renderDetail();
    fireEvent.click(screen.getByRole('button', { name: 'Switch customer' }));
    await waitFor(() => {
      expect(screen.getAllByText('ZMW 9.00').length).toBeGreaterThan(0);
    });
    resolveFirst({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalance: '99.00',
        heldAmount: '0.00',
        availableAmount: '99.00',
      },
    });
    await waitFor(() => {
      expect(screen.getAllByText('Chileshe Mwamba').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('ZMW 99.00')).toBeNull();
    expect(screen.queryByText('Mwape Banda')).toBeNull();
  });

  it('keeps Credit Customer Wallet as a separate authorized route', async () => {
    render(
      <MemoryRouter
        initialEntries={['/super-admin/wallets/customers/uid-cus-001']}
      >
        <Routes>
          <Route
            path="/super-admin/wallets/customers/:walletId"
            element={<CustomerWalletDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen
          .getByRole('link', { name: /Credit Customer Wallet/i })
          .getAttribute('href')
      ).toBe('/super-admin/wallets/credit-customer-wallet');
    });
    expect(mockCredit).not.toHaveBeenCalled();
    expect(mockLookup).not.toHaveBeenCalled();
  });
});
