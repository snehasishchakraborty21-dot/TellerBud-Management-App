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
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockListWallets = vi.fn();
const mockGetBusiness = vi.fn();
const mockWalletSummary = vi.fn();
const mockLedger = vi.fn();
const mockCredit = vi.fn();
const mockStatement = vi.fn();

vi.mock('../services/adminBusinessWalletDirectoryService', () => ({
  listAdminBusinessWallets: (...args: unknown[]) => mockListWallets(...args),
}));

vi.mock('../services/adminBusinessesService', () => ({
  getAdminBusiness: (...args: unknown[]) => mockGetBusiness(...args),
  getAdminBusinessWalletSummary: (...args: unknown[]) =>
    mockWalletSummary(...args),
}));

vi.mock('../services/businessWalletLedgerService', () => ({
  listBusinessWalletLedgerForRole: (...args: unknown[]) => mockLedger(...args),
  listAdminBusinessWalletLedger: (...args: unknown[]) => mockLedger(...args),
}));

vi.mock('../services/adminBusinessWalletCreditService', () => ({
  creditBusinessWalletManually: (...args: unknown[]) => mockCredit(...args),
}));

vi.mock('../services/businessWalletStatementService', () => ({
  getAdminBusinessWalletStatement: (...args: unknown[]) =>
    mockStatement(...args),
  getBusinessWalletStatementForRole: (...args: unknown[]) =>
    mockStatement(...args),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'sa-uid-1',
    fullName: 'Live Admin',
  } as {
    role: string;
    authSource: 'firebase' | 'local';
    uid?: string;
    fullName: string;
  } | null,
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: authState.currentUser,
    logout: vi.fn(),
  }),
}));

import { BusinessGlobalWalletsPage } from './BusinessGlobalWalletsPage';
import { BusinessGlobalWalletDetailPage } from './BusinessGlobalWalletDetailPage';
import { listMockBusinessGlobalWallets } from '../data/mockBusinessWalletData';

const funded = {
  businessId: 'TB-BIZ-123456',
  name: 'Lusaka Agency',
  status: 'Active' as const,
  ownerPublicId: 'TB-BOO-123456',
  ownerName: 'Mwape Banda',
  walletProvisioningState: 'provisioned' as const,
  currency: 'ZMW' as const,
  settledBalanceNgwee: 12500,
  heldBalanceNgwee: 0,
  availableBalanceNgwee: 12500,
  walletUpdatedAt: '2026-12-18T08:00:00.000Z',
  lastWalletActivityAt: '2026-12-18T08:00:00.000Z',
};

const zeroBalance = {
  ...funded,
  businessId: 'TB-BIZ-123457',
  name: 'Zero Agency',
  settledBalanceNgwee: 0,
  heldBalanceNgwee: 0,
  availableBalanceNgwee: 0,
};

const suspended = {
  ...funded,
  businessId: 'TB-BIZ-123458',
  name: 'Suspended Agency',
  status: 'Suspended' as const,
};

const missingWallet = {
  ...funded,
  businessId: 'TB-BIZ-123459',
  name: 'Missing Wallet Agency',
  walletProvisioningState: 'not_provisioned' as const,
  currency: null,
  settledBalanceNgwee: null,
  heldBalanceNgwee: null,
  availableBalanceNgwee: null,
  walletUpdatedAt: null,
  lastWalletActivityAt: null,
};

const unavailableWallet = {
  ...missingWallet,
  businessId: 'TB-BIZ-123460',
  name: 'Unavailable Wallet Agency',
  walletProvisioningState: 'unavailable' as const,
};

const liveBusiness = {
  businessId: 'TB-BIZ-123456',
  name: 'Lusaka Agency',
  status: 'Active',
  ownerPublicId: 'TB-BOO-123456',
  ownerName: 'Mwape Banda',
  ownerEmail: null,
  onboardingApplicationId: null,
  logoInitials: 'LA',
  activatedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  registrationNumber: null,
  businessType: null,
  tradingName: null,
  legalBusinessName: null,
  ownerPhone: '+260971234567',
  streetAddress: null,
  city: null,
  operatingCities: [],
  cityLocations: {},
  proposedAgentsCount: null,
  selectedProviders: [],
  onboardingStatus: null,
};

function renderList(path = '/super-admin/wallets/business-agent') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <BusinessGlobalWalletsPage />
    </MemoryRouter>
  );
}

function renderDetail(path = '/super-admin/wallets/business-agent/TB-BIZ-123456') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/wallets/business-agent/:businessId"
          element={<BusinessGlobalWalletDetailPage />}
        />
        <Route
          path="/business-global-wallets/:walletId"
          element={<BusinessGlobalWalletDetailPage />}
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
  mockListWallets.mockResolvedValue({
    businesses: [funded],
    nextPageToken: null,
  });
  mockGetBusiness.mockResolvedValue({ business: liveBusiness });
  mockWalletSummary.mockResolvedValue({
    businessId: 'TB-BIZ-123456',
    businessStatus: 'Active',
    walletProvisioningState: 'provisioned',
    wallet: {
      currency: 'ZMW',
      settledBalanceNgwee: 12500,
      heldBalanceNgwee: 0,
      availableBalanceNgwee: 12500,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-12-18T08:00:00.000Z',
      lastWalletActivityAt: '2026-12-18T08:00:00.000Z',
    },
  });
  mockLedger.mockResolvedValue({
    businessId: 'TB-BIZ-123456',
    walletProvisioningState: 'provisioned',
    ledgerStatus: 'ok',
    historyCompleteness: 'not_established',
    currency: 'ZMW',
    entries: [
      {
        entryId: 'TB-BWL-LED-1',
        type: 'manual_credit',
        direction: 'credit',
        amountNgwee: 12500,
        createdAt: '2026-12-18T08:00:00.000Z',
        settledBalanceNgweeAfter: 12500,
        heldBalanceNgweeAfter: 0,
        availableBalanceNgweeAfter: 12500,
        reason: 'Opening credit',
      },
    ],
    nextPageToken: null,
  });
});

describe('BusinessGlobalWalletsPage live Firebase', () => {
  it('loads the live directory without mock KPIs or demo rows', async () => {
    renderList();
    await waitFor(() => {
      expect(screen.getAllByText('Lusaka Agency').length).toBeGreaterThan(0);
    });
    expect(mockListWallets).toHaveBeenCalledTimes(1);
    expect(mockListWallets).toHaveBeenCalledWith({ pageSize: 20 });
    expect(mockGetBusiness).not.toHaveBeenCalled();
    expect(mockWalletSummary).not.toHaveBeenCalled();
    expect(screen.queryByText(/Lusaka Central Express Agency/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.getAllByText('125.00').length).toBeGreaterThan(0);
    expect(screen.queryByText('+260971234567')).toBeNull();
    expect(
      document.getElementById('live-business-wallets-directory')?.className
    ).toMatch(/\bw-full\b/);
    expect(screen.getByLabelText('Business ID')).toBeTruthy();
    expect(screen.getByPlaceholderText('TB-BIZ-123456')).toBeTruthy();
    expect(screen.getAllByText('Available Balance').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Settled Balance').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Held Balance').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ZMW 125.00').length).toBeGreaterThan(0);
    expect(screen.getByText('1 business loaded')).toBeTruthy();
    expect(screen.queryByText(/end of loaded pages/i)).toBeNull();
    expect(document.getElementById('business-wallet-id-lookup')?.className).toMatch(
      /\bh-11\b/
    );
  });

  it('keeps large card amounts readable with ZMW formatting', async () => {
    mockListWallets.mockResolvedValue({
      businesses: [
        {
          ...funded,
          businessId: 'TB-BIZ-123499',
          name: 'Large Agency',
          settledBalanceNgwee: 125000000,
          heldBalanceNgwee: 0,
          availableBalanceNgwee: 125000000,
        },
      ],
      nextPageToken: null,
    });
    renderList();
    await waitFor(() => {
      expect(screen.getAllByText('Large Agency').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('ZMW 1,250,000.00').length).toBeGreaterThan(0);
  });

  it('blocks Owner, Business Admin, Executive, Agent, and Customer live sessions', async () => {
    for (const role of [
      'business_owner',
      'business_admin',
      'executive',
      'agent',
      'customer',
    ] as const) {
      cleanup();
      mockListWallets.mockClear();
      authState.currentUser = {
        role,
        authSource: 'firebase',
        uid: 'other-1',
        fullName: 'Live User',
      };
      renderList();
      await waitFor(() => {
        expect(
          screen.getByRole('heading', {
            name: /Business Global Wallets access denied/i,
          })
        ).toBeTruthy();
      });
      expect(mockListWallets).not.toHaveBeenCalled();
    }
  });

  it('does not call financial reads for signed-out sessions', async () => {
    authState.currentUser = null;
    renderList();
    expect(mockListWallets).not.toHaveBeenCalled();
  });

  it('switches from demo to Firebase and hides mock directory', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      uid: 'demo-sa',
      fullName: 'Demo Admin',
    };
    const { rerender } = render(
      <MemoryRouter initialEntries={['/super-admin/wallets/business-agent']}>
        <BusinessGlobalWalletsPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText(/Lusaka Central Express Agency/i)).toBeTruthy();
    });

    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      uid: 'sa-uid-1',
      fullName: 'Live Admin',
    };
    rerender(
      <MemoryRouter initialEntries={['/super-admin/wallets/business-agent']}>
        <BusinessGlobalWalletsPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getAllByText('Lusaka Agency').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText(/Lusaka Central Express Agency/i)).toBeNull();
  });

  it('preserves demo Super Admin directory', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      uid: 'demo-sa',
      fullName: 'Demo Admin',
    };
    renderList();
    await waitFor(() => {
      expect(screen.getByText(/Lusaka Central Express Agency/i)).toBeTruthy();
    });
    expect(mockListWallets).not.toHaveBeenCalled();
    expect(listMockBusinessGlobalWallets(authState.currentUser).length).toBeGreaterThan(
      0
    );
  });

  it('searches by exact Business ID independently of filters', async () => {
    mockListWallets
      .mockResolvedValueOnce({ businesses: [funded], nextPageToken: null })
      .mockResolvedValueOnce({ businesses: [funded], nextPageToken: null });
    renderList();
    await waitFor(() => {
      expect(screen.getAllByText('Lusaka Agency').length).toBeGreaterThan(0);
    });
    fireEvent.change(screen.getByLabelText('Business ID'), {
      target: { value: 'TB-BIZ-123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));
    await waitFor(() => {
      expect(mockListWallets).toHaveBeenLastCalledWith({
        businessId: 'TB-BIZ-123456',
      });
    });
  });

  it('rejects invalid Business ID without a directory read', async () => {
    renderList();
    await waitFor(() => {
      expect(mockListWallets).toHaveBeenCalledTimes(1);
    });
    fireEvent.change(screen.getByLabelText('Business ID'), {
      target: { value: 'TB-BWL-000002' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/canonical Business ID/i);
    });
    expect(mockListWallets).toHaveBeenCalledTimes(1);
  });

  it('shows Business not found for an empty exact lookup', async () => {
    mockListWallets
      .mockResolvedValueOnce({ businesses: [funded], nextPageToken: null })
      .mockResolvedValueOnce({ businesses: [], nextPageToken: null });
    renderList();
    await waitFor(() => {
      expect(screen.getAllByText('Lusaka Agency').length).toBeGreaterThan(0);
    });
    fireEvent.change(screen.getByLabelText('Business ID'), {
      target: { value: 'TB-BIZ-999999' },
    });
    fireEvent.keyDown(screen.getByLabelText('Business ID'), {
      key: 'Enter',
      code: 'Enter',
    });
    fireEvent.submit(screen.getByLabelText('Business ID').closest('form')!);
    await waitFor(() => {
      expect(screen.getByText('Business not found.')).toBeTruthy();
    });
  });

  it('applies combined filters and resets pagination', async () => {
    mockListWallets
      .mockResolvedValueOnce({ businesses: [funded], nextPageToken: 'page-2' })
      .mockResolvedValueOnce({
        businesses: [suspended],
        nextPageToken: null,
      });
    renderList();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Load more/i })).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText('Business Status'), {
      target: { value: 'Suspended' },
    });
    fireEvent.change(screen.getByLabelText('Wallet Status'), {
      target: { value: 'provisioned' },
    });
    await waitFor(() => {
      expect(mockListWallets).toHaveBeenLastCalledWith({
        pageSize: 20,
        status: 'Suspended',
        walletProvisioningState: 'provisioned',
      });
    });
    expect(screen.queryByRole('button', { name: /Load more/i })).toBeNull();
  });

  it('keeps Load more available on an empty continuation page', async () => {
    mockListWallets
      .mockResolvedValueOnce({ businesses: [], nextPageToken: 'scan-2' })
      .mockResolvedValueOnce({ businesses: [funded], nextPageToken: null });
    renderList();
    await waitFor(() => {
      expect(
        screen.getByText(/No businesses on this scan. Load more to continue/i)
      ).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /Load more/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Load more/i }));
    await waitFor(() => {
      expect(screen.getAllByText('Lusaka Agency').length).toBeGreaterThan(0);
    });
    expect(mockListWallets).toHaveBeenLastCalledWith({
      pageSize: 20,
      pageToken: 'scan-2',
    });
  });

  it('stops on a repeated continuation token', async () => {
    mockListWallets
      .mockResolvedValueOnce({ businesses: [funded], nextPageToken: 'page-2' })
      .mockResolvedValueOnce({ businesses: [zeroBalance], nextPageToken: 'page-2' });
    renderList();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Load more/i })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Load more/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/cannot continue this page/i)
      ).toBeTruthy();
    });
  });

  it('shows genuine zeros, missing wallets, and unavailable wallets', async () => {
    mockListWallets.mockResolvedValue({
      businesses: [zeroBalance, missingWallet, unavailableWallet],
      nextPageToken: null,
    });
    renderList();
    await waitFor(() => {
      expect(screen.getAllByText('Zero Agency').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('0.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Not Provisioned').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('retries after a backend error', async () => {
    mockListWallets
      .mockRejectedValueOnce({
        kind: 'service_unavailable',
        message: 'Business wallets are temporarily unavailable. Please try again shortly.',
      })
      .mockResolvedValueOnce({ businesses: [funded], nextPageToken: null });
    renderList();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Retry/i })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    await waitFor(() => {
      expect(screen.getAllByText('Lusaka Agency').length).toBeGreaterThan(0);
    });
  });

  it('discards a stale directory response after a session change', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockListWallets.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    const { rerender } = renderList();
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      uid: 'sa-uid-2',
      fullName: 'Second Admin',
    };
    mockListWallets.mockResolvedValue({
      businesses: [zeroBalance],
      nextPageToken: null,
    });
    rerender(
      <MemoryRouter initialEntries={['/super-admin/wallets/business-agent']}>
        <BusinessGlobalWalletsPage />
      </MemoryRouter>
    );
    resolveFirst({ businesses: [funded], nextPageToken: null });
    await waitFor(() => {
      expect(screen.getAllByText('Zero Agency').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('Lusaka Agency')).toBeNull();
  });
});

describe('BusinessGlobalWalletDetailPage live Firebase', () => {
  it('loads live wallet detail without substituting mock balances', async () => {
    renderDetail();
    await waitFor(() => {
      expect(screen.getAllByText('Lusaka Agency').length).toBeGreaterThan(0);
    });
    expect(mockGetBusiness).toHaveBeenCalledWith('TB-BIZ-123456');
    await waitFor(() => {
      expect(mockWalletSummary).toHaveBeenCalledWith('TB-BIZ-123456');
    });
    await waitFor(() => {
      expect(mockLedger).toHaveBeenCalled();
    });
    expect(mockListWallets).not.toHaveBeenCalled();
    expect(screen.queryByText(/Posted Ledger Balance/i)).toBeNull();
    await waitFor(() => {
      expect(screen.getAllByText(/ZMW 125.00/).length).toBeGreaterThan(0);
    });
    await waitFor(() => {
      expect(screen.getAllByText('Manual Credit').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('+260971234567')).toBeNull();
    expect(screen.queryByText('Back to Business Global Wallets')).toBeNull();
    expect(
      document.getElementById('live-business-wallet-detail')?.className
    ).toMatch(/\bw-full\b/);
  });

  it('does not trigger financial reads for invalid or mock wallet IDs', async () => {
    renderDetail('/super-admin/wallets/business-agent/TB-BWL-000002');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Business not found/i })
      ).toBeTruthy();
    });
    expect(mockGetBusiness).not.toHaveBeenCalled();
    expect(mockWalletSummary).not.toHaveBeenCalled();
    expect(mockLedger).not.toHaveBeenCalled();
  });

  it('hides credit for suspended, missing, and unavailable wallets', async () => {
    mockGetBusiness.mockResolvedValue({
      business: {
        ...liveBusiness,
        name: 'Suspended Agency',
        status: 'Suspended',
        businessId: 'TB-BIZ-123458',
      },
    });
    mockWalletSummary.mockResolvedValue({
      businessId: 'TB-BIZ-123458',
      businessStatus: 'Suspended',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalanceNgwee: 12500,
        heldBalanceNgwee: 0,
        availableBalanceNgwee: 12500,
        createdAt: null,
        updatedAt: '2026-12-18T08:00:00.000Z',
        lastWalletActivityAt: '2026-12-18T08:00:00.000Z',
      },
    });
    renderDetail('/super-admin/wallets/business-agent/TB-BIZ-123458');
    await waitFor(() => {
      expect(screen.getAllByText('Suspended Agency').length).toBeGreaterThan(0);
    });
    await waitFor(() => {
      expect(screen.getAllByText('Suspended').length).toBeGreaterThan(0);
    });
    expect(
      screen.queryByRole('button', { name: /Credit Business Wallet/i })
    ).toBeNull();
  });

  it('hides credit when the wallet is missing or unavailable', async () => {
    mockGetBusiness.mockResolvedValue({
      business: {
        ...liveBusiness,
        name: 'Missing Wallet Agency',
        businessId: 'TB-BIZ-123459',
      },
    });
    mockWalletSummary.mockResolvedValue({
      businessId: 'TB-BIZ-123459',
      businessStatus: 'Active',
      walletProvisioningState: 'not_provisioned',
      wallet: null,
    });
    mockLedger.mockResolvedValue({
      businessId: 'TB-BIZ-123459',
      walletProvisioningState: 'not_provisioned',
      ledgerStatus: 'empty',
      historyCompleteness: 'not_established',
      currency: null,
      entries: [],
      nextPageToken: null,
    });
    const missing = renderDetail(
      '/super-admin/wallets/business-agent/TB-BIZ-123459'
    );
    await waitFor(() => {
      expect(screen.getByText(/Wallet is not provisioned/i)).toBeTruthy();
    });
    expect(
      screen.queryByRole('button', { name: /Credit Business Wallet/i })
    ).toBeNull();
    missing.unmount();

    mockGetBusiness.mockResolvedValue({
      business: {
        ...liveBusiness,
        name: 'Unavailable Wallet Agency',
        businessId: 'TB-BIZ-123460',
      },
    });
    mockWalletSummary.mockResolvedValue({
      businessId: 'TB-BIZ-123460',
      businessStatus: 'Active',
      walletProvisioningState: 'unavailable',
      wallet: null,
    });
    mockLedger.mockResolvedValue({
      businessId: 'TB-BIZ-123460',
      walletProvisioningState: 'unavailable',
      ledgerStatus: 'empty',
      historyCompleteness: 'not_established',
      currency: null,
      entries: [],
      nextPageToken: null,
    });
    renderDetail('/super-admin/wallets/business-agent/TB-BIZ-123460');
    await waitFor(() => {
      expect(screen.getByText(/Wallet balances are unavailable/i)).toBeTruthy();
    });
    expect(
      screen.queryByRole('button', { name: /Credit Business Wallet/i })
    ).toBeNull();
    expect(mockCredit).not.toHaveBeenCalled();
  });

  it('shows No activity only after confirmed empty history', async () => {
    mockLedger.mockResolvedValue({
      businessId: 'TB-BIZ-123456',
      walletProvisioningState: 'provisioned',
      ledgerStatus: 'empty',
      historyCompleteness: 'not_established',
      currency: 'ZMW',
      entries: [],
      nextPageToken: null,
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText('No activity')).toBeTruthy();
    });
  });

  it('separates ledger failure from wallet summary success', async () => {
    mockLedger.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Transaction history unavailable',
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.getAllByText(/ZMW 125.00/).length).toBeGreaterThan(0);
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Retry activity/i })).toBeTruthy();
    });
  });

  it('shows unsupported ledger activity without manufacturing classifications', async () => {
    mockLedger.mockResolvedValue({
      businessId: 'TB-BIZ-123456',
      walletProvisioningState: 'provisioned',
      ledgerStatus: 'unsupported_ledger_activity',
      historyCompleteness: 'not_established',
      currency: 'ZMW',
      entries: [
        {
          entryId: 'TB-BWL-LED-X',
          type: 'unsupported',
          direction: null,
          amountNgwee: null,
          createdAt: '2026-12-18T08:00:00.000Z',
          settledBalanceNgweeAfter: null,
          heldBalanceNgweeAfter: null,
          availableBalanceNgweeAfter: null,
        },
      ],
      nextPageToken: null,
    });
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getByText(/Some transaction records are unavailable/i)
      ).toBeTruthy();
    });
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Hold settlement/i)).toBeNull();
    expect(screen.queryByText(/Reversal/i)).toBeNull();
  });

  it('opens statement dialog with the selected Business ID', async () => {
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Download Statement/i })
      ).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Download Statement/i }));
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeTruthy();
    });
  });

  it('opens the existing credit flow for an Active provisioned wallet', async () => {
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Credit Business Wallet/i })
      ).toBeTruthy();
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Credit Business Wallet/i })
    );
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Credit wallet/i })).toBeTruthy();
    });
    expect(mockCredit).not.toHaveBeenCalled();
  });

  async function completeCredit(amount = '75.25') {
    fireEvent.click(
      screen.getByRole('button', { name: /Credit Business Wallet/i })
    );
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Credit wallet/i })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Credit wallet/i }));
    fireEvent.change(screen.getByLabelText('Amount (ZMW)'), {
      target: { value: amount },
    });
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Deterministic credit coverage' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Review credit/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm credit/i }));
  }

  it('keeps a successful credit recorded when the following refresh fails', async () => {
    mockCredit.mockResolvedValue({
      created: true,
      businessId: 'TB-BIZ-123456',
      currency: 'ZMW',
      amount: '75.25',
      reason: 'Deterministic credit coverage',
      settledBalance: '200.25',
      heldAmount: '0.00',
      availableBalance: '200.25',
      ledgerEntryId: 'ledger-refresh-fail',
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.getAllByText(/ZMW 125.00/).length).toBeGreaterThan(0);
    });
    mockWalletSummary.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Wallet summary unavailable',
    });
    await completeCredit();
    await waitFor(() => {
      expect(screen.getByText(/ledger-refresh-fail/)).toBeTruthy();
    });
    expect(screen.getByText(/credit was recorded/i)).toBeTruthy();
    expect(screen.getByText(/may be stale/i)).toBeTruthy();
    expect(screen.getAllByText(/ZMW 125.00/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Confirm credit/i })).toBeNull();
    mockWalletSummary.mockResolvedValue({
      businessId: 'TB-BIZ-123456',
      businessStatus: 'Active',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalanceNgwee: 20025,
        heldBalanceNgwee: 0,
        availableBalanceNgwee: 20025,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-12-24T18:55:00.000Z',
        lastWalletActivityAt: '2026-12-24T18:55:00.000Z',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Refresh$/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/ZMW 200.25/).length).toBeGreaterThan(0);
    });
    expect(mockCredit).toHaveBeenCalledTimes(1);
  });

  it('does not let a slower post-credit refresh overwrite a newer summary', async () => {
    let resolveCreditRefresh: ((value: unknown) => void) | undefined;
    mockCredit.mockResolvedValue({
      created: true,
      businessId: 'TB-BIZ-123456',
      currency: 'ZMW',
      amount: '75.25',
      reason: 'Deterministic credit coverage',
      settledBalance: '200.25',
      heldAmount: '0.00',
      availableBalance: '200.25',
      ledgerEntryId: 'ledger-stale-refresh',
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.getAllByText(/ZMW 125.00/).length).toBeGreaterThan(0);
    });
    mockGetBusiness.mockResolvedValue({ business: liveBusiness });
    mockWalletSummary.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCreditRefresh = resolve;
        })
    );
    await completeCredit();
    await waitFor(() => {
      expect(screen.getByText(/Refreshing wallet balances/i)).toBeTruthy();
    });
    expect(screen.getAllByText(/ZMW 125.00/).length).toBeGreaterThan(0);
    mockWalletSummary.mockResolvedValue({
      businessId: 'TB-BIZ-123456',
      businessStatus: 'Active',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalanceNgwee: 30000,
        heldBalanceNgwee: 0,
        availableBalanceNgwee: 30000,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-12-24T19:00:00.000Z',
        lastWalletActivityAt: '2026-12-24T19:00:00.000Z',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Refresh$/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/ZMW 300.00/).length).toBeGreaterThan(0);
    });
    resolveCreditRefresh?.({
      businessId: 'TB-BIZ-123456',
      businessStatus: 'Active',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalanceNgwee: 20025,
        heldBalanceNgwee: 0,
        availableBalanceNgwee: 20025,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-12-24T18:55:00.000Z',
        lastWalletActivityAt: '2026-12-24T18:55:00.000Z',
      },
    });
    await waitFor(() => {
      expect(screen.getAllByText(/ZMW 300.00/).length).toBeGreaterThan(0);
    });
    expect(screen.queryByText(/ZMW 200.25/)).toBeNull();
    expect(mockCredit).toHaveBeenCalledTimes(1);
  });

  it('clears a pending credit confirmation after a session change', async () => {
    const { rerender } = renderDetail();
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Credit Business Wallet/i })
      ).toBeTruthy();
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Credit Business Wallet/i })
    );
    fireEvent.click(screen.getByRole('button', { name: /Credit wallet/i }));
    fireEvent.change(screen.getByLabelText('Amount (ZMW)'), {
      target: { value: '12.34' },
    });
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Pending confirmation' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Review credit/i }));
    expect(screen.getByRole('button', { name: /Confirm credit/i })).toBeTruthy();

    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      uid: 'sa-uid-2',
      fullName: 'Second Admin',
    };
    rerender(
      <MemoryRouter
        initialEntries={['/super-admin/wallets/business-agent/TB-BIZ-123456']}
      >
        <Routes>
          <Route
            path="/super-admin/wallets/business-agent/:businessId"
            element={<BusinessGlobalWalletDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /Confirm credit/i })
      ).toBeNull();
    });
    expect(mockCredit).not.toHaveBeenCalled();
  });

  it('blocks alias route deep links from live financial reads', async () => {
    renderDetail('/business-global-wallets/TB-BWL-000002');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Business Global Wallet detail unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(mockGetBusiness).not.toHaveBeenCalled();
    expect(mockWalletSummary).not.toHaveBeenCalled();
  });

  it('blocks unauthorized live sessions on detail', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      uid: 'owner-1',
      fullName: 'Owner',
    };
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Business Global Wallet detail unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(mockWalletSummary).not.toHaveBeenCalled();
  });
});
