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
import { makeEligibleStatement } from '../auth/businessWalletStatement.testFixtures';
import { resetStatementGenerationLockForTests } from '../utils/businessWalletStatementDownload';

const mockOwnerLedger = vi.fn();
const mockAdminLedger = vi.fn();
const mockSaLedger = vi.fn();
const mockWalletForRole = vi.fn();
const mockAdminSummary = vi.fn();
const mockListBusinesses = vi.fn();
const mockGetBusiness = vi.fn();
const mockStatement = vi.fn();
const mockLogout = vi.fn();

vi.mock('../services/businessWalletLedgerService', () => ({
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

vi.mock('../services/adminBusinessesService', () => ({
  getAdminBusinessWalletSummary: (...args: unknown[]) => mockAdminSummary(...args),
  listAdminBusinessesPage: (...args: unknown[]) => mockListBusinesses(...args),
  getAdminBusiness: (...args: unknown[]) => mockGetBusiness(...args),
}));

vi.mock('../services/businessWalletStatementService', () => ({
  getBusinessWalletStatementForRole: (...args: unknown[]) =>
    mockStatement(...args),
}));

vi.mock('../utils/businessWalletStatementDownload', async () => {
  const actual = await vi.importActual<
    typeof import('../utils/businessWalletStatementDownload')
  >('../utils/businessWalletStatementDownload');
  return {
    ...actual,
    renderBusinessWalletStatementFile: async (
      statement: { format: string; businessId: string; fromDate: string; toDate: string },
      _role: unknown,
      _name: unknown,
      format: string
    ) => ({
      format,
      filename: `TellerBud_Wallet_Statement_${statement.businessId}_${statement.fromDate}_to_${statement.toDate}.${format}`,
      mimeType: format === 'csv' ? 'text/csv;charset=utf-8;' : 'application/pdf',
      bytes: new Uint8Array([1, 2, 3]),
    }),
    downloadBusinessWalletStatementFile: vi.fn(() => () => undefined),
  };
});

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    fullName: 'Live Owner',
    businessName: 'Lusaka Traders',
    businessId: 'TB-BIZ-996001',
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
import { downloadBusinessWalletStatementFile } from '../utils/businessWalletStatementDownload';

const PAGE = {
  businessId: 'TB-BIZ-996001',
  walletProvisioningState: 'provisioned',
  ledgerStatus: 'ok',
  historyCompleteness: 'not_established',
  currency: 'ZMW',
  entries: [
    {
      entryId: 'entry-abc',
      type: 'manual_credit',
      direction: 'credit',
      amountNgwee: 25000,
      createdAt: '2026-12-20T10:15:00.000Z',
      settledBalanceNgweeAfter: 25000,
      heldBalanceNgweeAfter: 0,
      availableBalanceNgweeAfter: 25000,
    },
  ],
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
  resetStatementGenerationLockForTests();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'business_owner',
    authSource: 'firebase',
    fullName: 'Live Owner',
    businessName: 'Lusaka Traders',
    businessId: 'TB-BIZ-996001',
    accountStatus: 'Active',
    uid: 'owner-uid',
  };
  mockWalletForRole.mockResolvedValue(SUMMARY);
  mockOwnerLedger.mockResolvedValue(PAGE);
  mockAdminLedger.mockResolvedValue(PAGE);
  mockSaLedger.mockResolvedValue(PAGE);
  mockAdminSummary.mockResolvedValue({
    businessId: 'TB-BIZ-996001',
    businessStatus: 'Active',
    ...SUMMARY,
  });
  mockGetBusiness.mockResolvedValue({
    business: {
      businessId: 'TB-BIZ-996001',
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
        businessId: 'TB-BIZ-996001',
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
    ],
    nextPageToken: null,
  });
  mockStatement.mockResolvedValue(makeEligibleStatement());
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:statement'),
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: vi.fn(),
  });
});

describe('live Wallet Ledger statement download', () => {
  it('shows Download Statement for Owner without changing ledger filters', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Download Statement')).toBeTruthy();
    });
    fireEvent.change(document.getElementById('wallet-ledger-from-date')!, {
      target: { value: '2026-12-01' },
    });
    fireEvent.click(screen.getByText('Download Statement'));
    expect(screen.getByRole('dialog', { name: 'Download Statement' })).toBeTruthy();
    expect(screen.getAllByText('TB-BIZ-996001').length).toBeGreaterThan(0);
    expect(document.getElementById('wallet-ledger-actions')?.className).toContain(
      'flex flex-col gap-2 min-[390px]:grid min-[390px]:grid-cols-2'
    );
    expect(
      document
        .getElementById('download-wallet-statement-btn')
        ?.querySelector('svg')
    ).toBeTruthy();
    expect(
      document.getElementById('refresh-wallet-ledger-btn')?.querySelector('svg')
    ).toBeTruthy();
    expect(
      (document.querySelector(
        "input[name='wallet-statement-format'][value='pdf']"
      ) as HTMLInputElement).checked
    ).toBe(true);
    expect(screen.getByText('PDF')).toBeTruthy();
    expect(screen.getByText('CSV')).toBeTruthy();
    expect(
      (document.getElementById('wallet-ledger-from-date') as HTMLInputElement)
        .value
    ).toBe('2026-12-01');
    fireEvent.click(screen.getByText('Cancel'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      (document.getElementById('wallet-ledger-from-date') as HTMLInputElement)
        .value
    ).toBe('2026-12-01');
  });

  it('downloads an Owner statement from the dedicated callable dataset', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Download Statement')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Download Statement'));
    fireEvent.change(document.getElementById('wallet-statement-from-date')!, {
      target: { value: '2026-12-01' },
    });
    fireEvent.change(document.getElementById('wallet-statement-to-date')!, {
      target: { value: '2026-12-23' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    await waitFor(() => {
      expect(mockStatement).toHaveBeenCalledWith('business_owner', 'TB-BIZ-996001', {
        fromDate: '2026-12-01',
        toDate: '2026-12-23',
        format: 'pdf',
      });
    });
    await waitFor(() => {
      expect(downloadBusinessWalletStatementFile).toHaveBeenCalled();
    });
    expect(screen.getByText('Download started.')).toBeTruthy();
  });

  it('does not enable Super Admin statement download until a Business is selected', async () => {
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
      expect(
        screen.getByText('Select a Business to view its Wallet Ledger.')
      ).toBeTruthy();
    });
    expect(screen.queryByText('Download Statement')).toBeNull();
  });

  it('shows Super Admin Download Statement after Business selection', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessName: '',
      businessId: '',
      accountStatus: 'Active',
      uid: 'sa-uid',
    };
    renderPage('/super-admin/wallets/ledger?businessId=TB-BIZ-996001');
    await waitFor(() => {
      expect(screen.getByText('Download Statement')).toBeTruthy();
    });
    expect(screen.getByText('Change Business')).toBeTruthy();
    expect(document.getElementById('wallet-ledger-actions')?.className).toContain(
      'flex flex-col gap-2 sm:flex-row'
    );
    expect(
      document.getElementById('wallet-ledger-actions')?.className
    ).not.toContain('min-[390px]:grid-cols-2');
    fireEvent.click(screen.getByText('Download Statement'));
    await waitFor(() => {
      expect(document.getElementById('wallet-statement-from-date')).toBeTruthy();
    });
    fireEvent.change(document.getElementById('wallet-statement-from-date')!, {
      target: { value: '2026-12-01' },
    });
    fireEvent.change(document.getElementById('wallet-statement-to-date')!, {
      target: { value: '2026-12-23' },
    });
    mockStatement.mockResolvedValue(makeEligibleStatement({}, 'super_admin'));
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    await waitFor(() => {
      expect(mockStatement).toHaveBeenCalledWith(
        'super_admin',
        'TB-BIZ-996001',
        expect.objectContaining({ format: 'pdf' })
      );
    });
  });

  it('maps incomplete-history failures and does not download a file', async () => {
    mockStatement.mockRejectedValue({
      kind: 'incomplete_history',
      message: 'Statement unavailable. Wallet history is incomplete.',
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Download Statement')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Download Statement'));
    fireEvent.change(document.getElementById('wallet-statement-from-date')!, {
      target: { value: '2026-12-01' },
    });
    fireEvent.change(document.getElementById('wallet-statement-to-date')!, {
      target: { value: '2026-12-23' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    await waitFor(() => {
      expect(
        screen.getByText('Statement unavailable. Wallet history is incomplete.')
      ).toBeTruthy();
    });
    expect(downloadBusinessWalletStatementFile).not.toHaveBeenCalled();
  });

  it('ignores a stale statement response after logout', async () => {
    let resolveStatement: (value: unknown) => void = () => undefined;
    mockStatement.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveStatement = resolve;
        })
    );
    const view = renderPage();
    await waitFor(() => {
      expect(screen.getByText('Download Statement')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Download Statement'));
    fireEvent.change(document.getElementById('wallet-statement-from-date')!, {
      target: { value: '2026-12-01' },
    });
    fireEvent.change(document.getElementById('wallet-statement-to-date')!, {
      target: { value: '2026-12-23' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    authState.currentUser = {
      ...authState.currentUser,
      uid: undefined,
    };
    view.rerender(
      <MemoryRouter initialEntries={['/business-owner/wallets/ledger']}>
        <WalletLedgerPage />
      </MemoryRouter>
    );
    resolveStatement(makeEligibleStatement());
    await waitFor(() => {
      expect(downloadBusinessWalletStatementFile).not.toHaveBeenCalled();
    });
  });

  it('prevents repeated Download clicks from issuing overlapping requests', async () => {
    let resolveStatement: (value: unknown) => void = () => undefined;
    mockStatement.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveStatement = resolve;
        })
    );
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Download Statement')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Download Statement'));
    fireEvent.change(document.getElementById('wallet-statement-from-date')!, {
      target: { value: '2026-12-01' },
    });
    fireEvent.change(document.getElementById('wallet-statement-to-date')!, {
      target: { value: '2026-12-23' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    fireEvent.click(document.getElementById('wallet-statement-download-btn')!);
    expect(mockStatement).toHaveBeenCalledTimes(1);
    resolveStatement(makeEligibleStatement());
    await waitFor(() => {
      expect(downloadBusinessWalletStatementFile).toHaveBeenCalledTimes(1);
    });
  });

  it('keeps Business Admin narrow-width actions stacked with download and refresh icons', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessName: 'Lusaka Traders',
      businessId: 'TB-BIZ-996001',
      accountStatus: 'Active',
      uid: 'admin-uid',
    };
    renderPage('/business-owner/wallets/ledger');
    await waitFor(() => {
      expect(screen.getByText('Download Statement')).toBeTruthy();
    });
    expect(document.getElementById('wallet-ledger-actions')?.className).toContain(
      'flex flex-col gap-2 min-[390px]:grid min-[390px]:grid-cols-2'
    );
    expect(
      document
        .getElementById('download-wallet-statement-btn')
        ?.querySelector('svg')
    ).toBeTruthy();
    expect(
      document.getElementById('refresh-wallet-ledger-btn')?.querySelector('svg')
    ).toBeTruthy();
  });
});
