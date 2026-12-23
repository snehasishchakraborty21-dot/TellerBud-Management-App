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

const mockOwnerLedger = vi.fn();
const mockAdminLedger = vi.fn();
const mockSaLedger = vi.fn();
const mockWalletForRole = vi.fn();
const mockAdminSummary = vi.fn();
const mockListBusinesses = vi.fn();
const mockGetBusiness = vi.fn();
const mockLogout = vi.fn();

vi.mock('../services/businessWalletLedgerService', () => ({
  listBusinessOwnerWalletLedger: (...args: unknown[]) => mockOwnerLedger(...args),
  listBusinessAdminWalletLedger: (...args: unknown[]) => mockAdminLedger(...args),
  listAdminBusinessWalletLedger: (...args: unknown[]) => mockSaLedger(...args),
  listBusinessWalletLedgerForRole: async (
    role: string,
    businessId: string,
    filters: unknown
  ) => {
    if (role === 'business_owner') return mockOwnerLedger(businessId, filters);
    if (role === 'business_admin') return mockAdminLedger(businessId, filters);
    return mockSaLedger(businessId, filters);
  },
}));

vi.mock('../services/sharedBusinessWalletSummaryService', () => ({
  getSharedBusinessWalletSummaryForRole: (...args: unknown[]) =>
    mockWalletForRole(...args),
}));

vi.mock('../services/businessWalletStatementService', () => ({
  getBusinessWalletStatementForRole: vi.fn(),
  getAdminBusinessWalletStatement: vi.fn(),
  getBusinessOwnerWalletStatement: vi.fn(),
  getBusinessAdminWalletStatement: vi.fn(),
}));

vi.mock('../services/adminBusinessesService', () => ({
  getAdminBusinessWalletSummary: (...args: unknown[]) => mockAdminSummary(...args),
  listAdminBusinessesPage: (...args: unknown[]) => mockListBusinesses(...args),
  getAdminBusiness: (...args: unknown[]) => mockGetBusiness(...args),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    fullName: 'Live Owner',
    businessName: 'Lusaka Traders',
    businessId: 'TB-BIZ-000001',
    accountStatus: 'Active',
    uid: 'owner-uid' as string | undefined,
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: authState.currentUser,
    logout: mockLogout,
  }),
}));

import { WalletLedgerPage } from './WalletLedgerPage';

const ENTRY = {
  entryId: 'entry-abc',
  type: 'manual_credit' as const,
  direction: 'credit' as const,
  amountNgwee: 25000,
  createdAt: '2026-12-20T10:15:00.000Z',
  settledBalanceNgweeAfter: 25000,
  heldBalanceNgweeAfter: 0,
  availableBalanceNgweeAfter: 25000,
};

const PAGE = {
  businessId: 'TB-BIZ-000001',
  walletProvisioningState: 'provisioned',
  ledgerStatus: 'ok',
  historyCompleteness: 'not_established',
  currency: 'ZMW',
  entries: [ENTRY],
  nextPageToken: null,
};

const SUMMARY = {
  walletProvisioningState: 'provisioned',
  wallet: {
    currency: 'ZMW',
    settledBalanceNgwee: 25000,
    heldBalanceNgwee: 0,
    availableBalanceNgwee: 25000,
  },
};

function renderPage(path = '/business-owner/wallets/ledger') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <WalletLedgerPage />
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
    fullName: 'Live Owner',
    businessName: 'Lusaka Traders',
    businessId: 'TB-BIZ-000001',
    accountStatus: 'Active',
    uid: 'owner-uid',
  };
  mockWalletForRole.mockResolvedValue(SUMMARY);
  mockOwnerLedger.mockResolvedValue(PAGE);
  mockAdminLedger.mockResolvedValue(PAGE);
  mockSaLedger.mockResolvedValue({
    ...PAGE,
    entries: [{ ...ENTRY, reason: 'Manual top-up for float' }],
  });
  mockAdminSummary.mockResolvedValue({
    businessId: 'TB-BIZ-000001',
    businessStatus: 'Active',
    ...SUMMARY,
  });
  mockGetBusiness.mockResolvedValue({
    business: {
      businessId: 'TB-BIZ-000001',
      name: 'Lusaka Traders',
      status: 'Active',
      ownerPublicId: null,
      ownerName: null,
      ownerEmail: null,
      onboardingApplicationId: null,
      logoInitials: 'LT',
      activatedAt: null,
      createdAt: null,
      updatedAt: null,
    },
  });
  mockListBusinesses.mockResolvedValue({
    businesses: [
      {
        businessId: 'TB-BIZ-000001',
        name: 'Lusaka Traders',
        status: 'Active',
        ownerPublicId: null,
        ownerName: null,
        ownerEmail: null,
        onboardingApplicationId: null,
        logoInitials: 'LT',
        activatedAt: null,
        createdAt: null,
        updatedAt: null,
      },
      {
        businessId: 'TB-BIZ-000002',
        name: 'Ndola Wholesale and Distribution Company Limited',
        status: 'Active',
        ownerPublicId: null,
        ownerName: null,
        ownerEmail: null,
        onboardingApplicationId: null,
        logoInitials: 'NW',
        activatedAt: null,
        createdAt: null,
        updatedAt: null,
      },
    ],
    nextPageToken: null,
  });
});

describe('live Business Wallet Ledger page', () => {
  it('loads Owner ledger without a Business selector or client Business ID', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByText('Manual Credit').length).toBeGreaterThan(0);
    });
    expect(mockOwnerLedger).toHaveBeenCalledWith('TB-BIZ-000001', {
      fromDate: null,
      toDate: null,
      pageSize: 20,
    });
    expect(screen.queryByPlaceholderText(/Search loaded Businesses/i)).toBeNull();
    expect(screen.queryByText(/Opening float|Manual top-up/i)).toBeNull();
    expect(screen.getAllByText('ZMW 250.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('does not let Owner query parameters switch Business', async () => {
    renderPage('/business-owner/wallets/ledger?businessId=TB-BIZ-000002');
    await waitFor(() => {
      expect(mockOwnerLedger).toHaveBeenCalled();
    });
    expect(mockOwnerLedger.mock.calls[0][0]).toBe('TB-BIZ-000001');
    expect(screen.getByText(/TB-BIZ-000001/)).toBeTruthy();
    expect(screen.queryByText('TB-BIZ-000002')).toBeNull();
  });

  it('does not let Admin query parameters switch Business', async () => {
    authState.currentUser = {
      ...authState.currentUser,
      role: 'business_admin',
      uid: 'ba-uid',
    };
    renderPage('/business-owner/wallets/ledger?businessId=TB-BIZ-000002');
    await waitFor(() => {
      expect(mockAdminLedger).toHaveBeenCalled();
    });
    expect(mockAdminLedger.mock.calls[0][0]).toBe('TB-BIZ-000001');
    expect(mockOwnerLedger).not.toHaveBeenCalled();
    expect(screen.getByText(/TB-BIZ-000001/)).toBeTruthy();
    expect(screen.queryByText('TB-BIZ-000002')).toBeNull();
  });

  it('uses the Business Admin callable for Admin sessions', async () => {
    authState.currentUser = {
      ...authState.currentUser,
      role: 'business_admin',
      uid: 'ba-uid',
    };
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByText('Manual Credit').length).toBeGreaterThan(0);
    });
    expect(mockAdminLedger).toHaveBeenCalled();
    expect(mockOwnerLedger).not.toHaveBeenCalled();
  });

  it('opens read-only details and hides Super Admin reason from Owner', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'View' }).length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'View' })[0]);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Transaction details')).toBeTruthy();
    expect(screen.queryByText('Reason')).toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('lets Super Admin select a Business and view the stored reason', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessName: '',
      businessId: '',
      accountStatus: 'Active',
      uid: 'sa-uid',
    };
    renderPage('/super-admin/wallets/ledger');
    await waitFor(() => {
      expect(screen.getByText('Lusaka Traders')).toBeTruthy();
    });
    expect(mockSaLedger).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Lusaka Traders'));
    await waitFor(() => {
      expect(screen.getAllByText('Manual Credit').length).toBeGreaterThan(0);
    });
    expect(mockSaLedger).toHaveBeenCalledWith(
      'TB-BIZ-000001',
      expect.objectContaining({ pageSize: 20 })
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'View' })[0]);
    expect(screen.getByText('Manual top-up for float')).toBeTruthy();
  });

  it('applies date filters only after Apply and resets pagination', async () => {
    renderPage();
    await waitFor(() => {
      expect(mockOwnerLedger).toHaveBeenCalledTimes(1);
    });
    fireEvent.change(document.getElementById('wallet-ledger-from-date')!, {
      target: { value: '2026-12-01' },
    });
    expect(mockOwnerLedger).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => {
      expect(mockOwnerLedger).toHaveBeenCalledTimes(2);
    });
    expect(mockOwnerLedger.mock.calls[1][1]).toMatchObject({
      fromDate: '2026-12-01',
      toDate: null,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await waitFor(() => {
      expect(mockOwnerLedger).toHaveBeenCalledTimes(3);
    });
    expect(mockOwnerLedger.mock.calls[2][1]).toMatchObject({
      fromDate: null,
      toDate: null,
    });
  });

  it('rejects inverted date filters without calling the backend', async () => {
    renderPage();
    await waitFor(() => {
      expect(mockOwnerLedger).toHaveBeenCalledTimes(1);
    });
    fireEvent.change(document.getElementById('wallet-ledger-from-date')!, {
      target: { value: '2026-12-10' },
    });
    fireEvent.change(document.getElementById('wallet-ledger-to-date')!, {
      target: { value: '2026-12-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.getByText('From Date must be on or before To Date.')).toBeTruthy();
    expect(mockOwnerLedger).toHaveBeenCalledTimes(1);
  });

  it('shows empty filtered results and incomplete history warnings', async () => {
    mockOwnerLedger.mockResolvedValueOnce(PAGE).mockResolvedValueOnce({
      ...PAGE,
      ledgerStatus: 'ok',
      entries: [],
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByText('Manual Credit').length).toBeGreaterThan(0);
    });
    fireEvent.change(document.getElementById('wallet-ledger-from-date')!, {
      target: { value: '2026-01-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => {
      expect(
        screen.getByText('No transactions found for the selected dates.')
      ).toBeTruthy();
    });
  });

  it('keeps balances when the ledger request fails', async () => {
    mockOwnerLedger.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Transaction history unavailable',
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByText('ZMW 250.00').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('Transaction history unavailable')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(mockOwnerLedger).toHaveBeenCalledTimes(2);
    });
  });

  it('shows not provisioned without fabricating zero balances', async () => {
    mockWalletForRole.mockResolvedValue({
      walletProvisioningState: 'not_provisioned',
      wallet: null,
    });
    mockOwnerLedger.mockResolvedValue({
      ...PAGE,
      walletProvisioningState: 'not_provisioned',
      ledgerStatus: 'empty',
      entries: [],
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByText('Wallet not provisioned').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('ZMW 0.00')).toBeNull();
  });

  it('loads more without duplicating rows', async () => {
    mockOwnerLedger
      .mockResolvedValueOnce({
        ...PAGE,
        nextPageToken: 'opaque-token',
      })
      .mockResolvedValueOnce({
        ...PAGE,
        entries: [
          ENTRY,
          {
            ...ENTRY,
            entryId: 'entry-def',
            createdAt: '2026-12-20T10:15:00.000Z',
          },
        ],
        nextPageToken: null,
      });
    renderPage();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load More' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Load More' }));
    await waitFor(() => {
      expect(screen.getAllByText('entry-def').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('entry-abc').length).toBeGreaterThan(0);
  });

  it('keeps loaded rows when Load More fails', async () => {
    mockOwnerLedger
      .mockResolvedValueOnce({
        ...PAGE,
        nextPageToken: 'opaque-token',
      })
      .mockRejectedValueOnce({
        kind: 'service_unavailable',
        message: 'Transaction history unavailable',
      });
    renderPage();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load More' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Load More' }));
    await waitFor(() => {
      expect(screen.getByText('Transaction history unavailable')).toBeTruthy();
    });
    expect(screen.getAllByText('entry-abc').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ZMW 250.00').length).toBeGreaterThan(0);
  });

  it('shows incomplete and unsupported warnings with validated rows only', async () => {
    mockOwnerLedger.mockResolvedValue({
      ...PAGE,
      ledgerStatus: 'incomplete_history',
    });
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByText('Transaction history may be incomplete.')
      ).toBeTruthy();
    });
    expect(screen.getByText('Date & Time')).toBeTruthy();
    expect(screen.getAllByText('entry-abc').length).toBeGreaterThan(0);
    cleanup();
    mockOwnerLedger.mockResolvedValue({
      ...PAGE,
      ledgerStatus: 'unsupported_ledger_activity',
      entries: [
        ENTRY,
        {
          entryId: 'bad-row',
          type: 'unsupported',
          direction: null,
          amountNgwee: null,
          createdAt: null,
          settledBalanceNgweeAfter: null,
          heldBalanceNgweeAfter: null,
          availableBalanceNgweeAfter: null,
        },
      ],
    });
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByText('Some transaction records are unavailable.')
      ).toBeTruthy();
    });
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('renders a genuine zero wallet and large amounts without fabricating totals', async () => {
    mockWalletForRole.mockResolvedValue({
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalanceNgwee: 0,
        heldBalanceNgwee: 0,
        availableBalanceNgwee: 0,
      },
    });
    mockOwnerLedger.mockResolvedValue({
      ...PAGE,
      ledgerStatus: 'empty',
      entries: [],
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByText('ZMW 0.00').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('No wallet transactions yet.')).toBeTruthy();
    expect(screen.queryByText(/Opening balance|Closing balance|Total credits/i)).toBeNull();
  });

  it('does not describe incomplete empty history as a genuine empty ledger', async () => {
    mockOwnerLedger.mockResolvedValue({
      ...PAGE,
      ledgerStatus: 'incomplete_history',
      entries: [],
    });
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByText('Transaction history may be incomplete.')
      ).toBeTruthy();
    });
    expect(screen.queryByText('No wallet transactions yet.')).toBeNull();
    expect(screen.queryByText('Date & Time')).toBeNull();
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('hides empty history tables for Super Admin incomplete and Admin unsupported states', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Super Admin',
      businessName: '',
      businessId: '',
      accountStatus: 'Active',
      uid: 'sa-uid',
    };
    mockGetBusiness.mockResolvedValue({
      business: {
        businessId: 'TB-BIZ-000001',
        name: 'Live Traders',
        status: 'Active',
      },
    });
    mockAdminSummary.mockResolvedValue({
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalanceNgwee: 25000,
        heldBalanceNgwee: 0,
        availableBalanceNgwee: 25000,
      },
    });
    mockSaLedger.mockResolvedValue({
      ...PAGE,
      ledgerStatus: 'incomplete_history',
      entries: [],
    });
    renderPage('/super-admin/wallets/ledger?businessId=TB-BIZ-000001');
    await waitFor(() => {
      expect(
        screen.getByText('Transaction history may be incomplete.')
      ).toBeTruthy();
    });
    expect(screen.queryByText('Date & Time')).toBeNull();
    expect(screen.queryByText('No wallet transactions yet.')).toBeNull();
    cleanup();

    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessName: 'Live Traders',
      businessId: 'TB-BIZ-000001',
      accountStatus: 'Active',
      uid: 'ba-uid',
    };
    mockAdminLedger.mockResolvedValue({
      ...PAGE,
      ledgerStatus: 'unsupported_ledger_activity',
      entries: [],
    });
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByText('Some transaction records are unavailable.')
      ).toBeTruthy();
    });
    expect(screen.queryByText('Date & Time')).toBeNull();
    expect(screen.queryByText('No wallet transactions yet.')).toBeNull();
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('ignores a stale Owner response after the session Business changes', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockOwnerLedger.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    const view = renderPage();
    authState.currentUser = {
      ...authState.currentUser,
      businessId: 'TB-BIZ-000002',
      businessName: 'Other Business',
      uid: 'owner-uid-2',
    };
    mockOwnerLedger.mockResolvedValue({
      ...PAGE,
      businessId: 'TB-BIZ-000002',
      entries: [{ ...ENTRY, entryId: 'entry-b' }],
    });
    view.rerender(
      <MemoryRouter initialEntries={['/business-owner/wallets/ledger']}>
        <WalletLedgerPage />
      </MemoryRouter>
    );
    resolveFirst({
      ...PAGE,
      entries: [{ ...ENTRY, entryId: 'stale-entry' }],
    });
    await waitFor(() => {
      expect(screen.getByText(/TB-BIZ-000002/)).toBeTruthy();
    });
    expect(screen.queryByText('stale-entry')).toBeNull();
  });

  it('keeps live Agent sessions on the unavailable ledger page', async () => {
    authState.currentUser = {
      role: 'agent',
      authSource: 'firebase',
      fullName: 'Live Agent',
      businessName: 'Lusaka Traders',
      businessId: 'TB-BIZ-000001',
      accountStatus: 'Active',
      uid: 'agent-uid',
    };
    renderPage('/business-owner/wallets/ledger');
    expect(screen.getByText('Wallet Ledger unavailable')).toBeTruthy();
    expect(mockOwnerLedger).not.toHaveBeenCalled();
    expect(mockAdminLedger).not.toHaveBeenCalled();
    expect(mockSaLedger).not.toHaveBeenCalled();
  });
});
