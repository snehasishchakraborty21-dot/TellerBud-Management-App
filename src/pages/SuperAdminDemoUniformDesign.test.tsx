/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { VendorProvider } from '../context/VendorContext';
import { DashboardPage } from './DashboardPage';
import { CustomersPage } from './CustomersPage';
import { CustomerProfilePage } from './CustomerProfilePage';
import { VendorsPage } from './VendorsPage';
import { VendorDetailsPage } from './VendorDetailsPage';
import { ServiceModesPage } from './ServiceModesPage';
import { ServiceModeDetailPage } from './ServiceModeDetailPage';
import { ChargesCommissionsPage } from './ChargesCommissionsPage';
import { ChargeCommissionDetailPage } from './ChargeCommissionDetailPage';
import { AgentRevenueDetailPage } from './AgentRevenueDetailPage';
import { BusinessChargesRevenueDetailPage } from './BusinessChargesRevenueDetailPage';
import { CustomerWalletsPage } from './CustomerWalletsPage';
import { CustomerWalletDetailPage } from './CustomerWalletDetailPage';
import { CustomerWithdrawalsPage } from './CustomerWithdrawalsPage';
import { CustomerWithdrawalDetailPage } from './CustomerWithdrawalDetailPage';
import { WalletFundingPage } from './WalletFundingPage';
import { WalletFundingDetailPage } from './WalletFundingDetailPage';
import { WalletLedgerPage } from './WalletLedgerPage';
import { LedgerEntryDetailPage } from './LedgerEntryDetailPage';
import {
  isPathAllowedInProduction,
  PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES,
} from '../config/productionSafety';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'local' as 'firebase' | 'local',
    uid: 'demo-sa',
    fullName: 'Demo Admin',
    businessId: '',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

function expectDemoFullWidth(container: HTMLElement) {
  const root = container.firstElementChild as HTMLElement | null;
  expect(root).toBeTruthy();
  expect(root?.className).toMatch(/\bw-full\b/);
  expect(root?.className).not.toMatch(/max-w-7xl|max-w-6xl|max-w-4xl|max-w-\[/);
  expect(document.querySelector('.max-w-7xl')).toBeNull();
}

function renderAt(path: string, element: React.ReactElement, routePath: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <VendorProvider>
        <Routes>
          <Route path={routePath} element={element} />
        </Routes>
      </VendorProvider>
    </MemoryRouter>
  );
}

describe('local demo Super Admin uniform layout', () => {
  beforeEach(() => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      uid: 'demo-sa',
      fullName: 'Demo Admin',
      businessId: '',
    };
  });

  afterEach(() => {
    cleanup();
  });

  it('keeps demo Dashboard on mock metrics with a full-width shell', async () => {
    const { container } = renderAt(
      '/super-admin/dashboard',
      <DashboardPage />,
      '/super-admin/dashboard'
    );
    await waitFor(() => {
      expect(screen.getByText('ACTIVE PICKUP REQUESTS')).toBeTruthy();
    });
    expectDemoFullWidth(container);
  });

  it('keeps demo Customers directory and not-found profile on full-width shells', async () => {
    const list = renderAt(
      '/super-admin/people/customers',
      <CustomersPage />,
      '/super-admin/people/customers'
    );
    await waitFor(() => {
      expect(screen.getByTitle('Total Customers: 37')).toBeTruthy();
    });
    expectDemoFullWidth(list.container);
    cleanup();

    const missing = renderAt(
      '/super-admin/people/customers/TB-CUS-MISSING',
      <CustomerProfilePage />,
      '/super-admin/people/customers/:id'
    );
    await waitFor(() => {
      expect(screen.getByText('Customer Not Found')).toBeTruthy();
    });
    expectDemoFullWidth(missing.container);
    expect(screen.getByText('Customer Not Found').closest('.w-full')).toBeTruthy();
  });

  it('keeps demo Vendors and Service Modes lists/details on full-width shells', async () => {
    const vendors = renderAt(
      '/super-admin/configuration/vendors',
      <VendorsPage />,
      '/super-admin/configuration/vendors'
    );
    await waitFor(() => {
      expect(screen.getAllByText('MTN Mobile Money').length).toBeGreaterThan(0);
    });
    expectDemoFullWidth(vendors.container);
    cleanup();

    const missingVendor = renderAt(
      '/super-admin/configuration/vendors/TB-VND-MISSING',
      <VendorDetailsPage />,
      '/super-admin/configuration/vendors/:vendorId'
    );
    await waitFor(() => {
      expect(screen.getByText('Vendor Not Found')).toBeTruthy();
    });
    expectDemoFullWidth(missingVendor.container);
    cleanup();

    const modes = renderAt(
      '/super-admin/configuration/service-modes',
      <ServiceModesPage />,
      '/super-admin/configuration/service-modes'
    );
    await waitFor(() => {
      expect(screen.getAllByText('Cash Pickup').length).toBeGreaterThan(0);
    });
    expectDemoFullWidth(modes.container);
    cleanup();

    const missingMode = renderAt(
      '/super-admin/configuration/service-modes/TB-SVC-MISSING',
      <ServiceModeDetailPage />,
      '/super-admin/configuration/service-modes/:serviceId'
    );
    await waitFor(() => {
      expect(screen.getByText('Service Mode Not Found')).toBeTruthy();
    });
    expectDemoFullWidth(missingMode.container);
  });

  it('keeps demo Charges & Revenue, agent, and business details on mock figures', async () => {
    const list = renderAt(
      '/super-admin/transactions/commissions',
      <ChargesCommissionsPage />,
      '/super-admin/transactions/commissions'
    );
    await waitFor(() => {
      expect(document.getElementById('kpi-reservation-charges')).toBeTruthy();
    });
    expectDemoFullWidth(list.container);
    expect(screen.queryByRole('heading', { name: 'Reservation Charges' })).toBeNull();
    cleanup();

    const charge = renderAt(
      '/super-admin/transactions/commissions/CHG-001',
      <ChargeCommissionDetailPage />,
      '/super-admin/transactions/commissions/:recordId'
    );
    await waitFor(() => {
      expect(document.getElementById('charge-detail-page')).toBeTruthy();
    });
    expect(
      document.getElementById('charge-detail-page')?.className
    ).toMatch(/\bw-full\b/);
    cleanup();

    const agent = renderAt(
      '/super-admin/transactions/commissions/agents/TB-AGT-1007-01',
      <AgentRevenueDetailPage />,
      '/super-admin/transactions/commissions/agents/:agentId'
    );
    await waitFor(() => {
      expect(screen.getByText(/TB-AGT-1007-01/)).toBeTruthy();
    });
    expect(document.getElementById('agent-revenue-details-container')?.className).toMatch(
      /\bw-full\b/
    );
    expect(screen.queryByText(/Agent Revenue Details –/)).toBeNull();
    cleanup();

    const business = renderAt(
      '/super-admin/transactions/commissions/business/TB-BIZ-000001',
      <BusinessChargesRevenueDetailPage />,
      '/super-admin/transactions/commissions/business/:businessId'
    );
    await waitFor(() => {
      expect(screen.getByText('Reservation Charges')).toBeTruthy();
    });
    expectDemoFullWidth(business.container);
  });

  it('keeps demo customer wallet, withdrawal, funding, and ledger views local', async () => {
    const wallets = renderAt(
      '/super-admin/wallets/customers',
      <CustomerWalletsPage />,
      '/super-admin/wallets/customers'
    );
    await waitFor(() => {
      expect(document.getElementById('customer-wallets-page-container')).toBeTruthy();
    });
    expectDemoFullWidth(wallets.container);
    expect(screen.queryByText(/Live action:/i)).toBeNull();
    expect(screen.getByRole('button', { name: /Credit Customer Wallet/i })).toBeTruthy();
    cleanup();

    const walletMissing = renderAt(
      '/super-admin/wallets/customers/TB-WAL-MISSING',
      <CustomerWalletDetailPage />,
      '/super-admin/wallets/customers/:walletId'
    );
    await waitFor(() => {
      expect(screen.getByText('Wallet Record Not Found')).toBeTruthy();
    });
    expectDemoFullWidth(walletMissing.container);
    cleanup();

    const withdrawals = renderAt(
      '/super-admin/wallets/customer-withdrawals',
      <CustomerWithdrawalsPage />,
      '/super-admin/wallets/customer-withdrawals'
    );
    await waitFor(() => {
      expect(document.getElementById('btn-export-withdrawals')).toBeTruthy();
    });
    expectDemoFullWidth(withdrawals.container);
    cleanup();

    const withdrawalMissing = render(
      <MemoryRouter
        initialEntries={['/super-admin/wallets/customer-withdrawals/TB-WDL-MISSING']}
      >
        <Routes>
          <Route
            path="/super-admin/wallets/customer-withdrawals/:reference"
            element={<CustomerWithdrawalDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('Withdrawal request not found.')).toBeTruthy();
    });
    expectDemoFullWidth(withdrawalMissing.container);
    cleanup();

    const funding = renderAt(
      '/super-admin/wallets/add-funds',
      <WalletFundingPage />,
      '/super-admin/wallets/add-funds'
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /Wallet Funding unavailable/i })
      ).toBeNull();
    });
    expectDemoFullWidth(funding.container);
    cleanup();

    const fundingMissing = render(
      <MemoryRouter initialEntries={['/super-admin/wallets/add-funds/TB-FND-MISSING']}>
        <Routes>
          <Route
            path="/super-admin/wallets/add-funds/:fundingId"
            element={<WalletFundingDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('Funding Attempt Not Found')).toBeTruthy();
    });
    expectDemoFullWidth(fundingMissing.container);
    cleanup();

    const ledger = renderAt(
      '/super-admin/wallets/ledger',
      <WalletLedgerPage />,
      '/super-admin/wallets/ledger'
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /Wallet Ledger unavailable/i })
      ).toBeNull();
    });
    expectDemoFullWidth(ledger.container);
    cleanup();

    const ledgerMissing = render(
      <MemoryRouter initialEntries={['/super-admin/wallets/ledger/TB-LED-MISSING']}>
        <Routes>
          <Route
            path="/super-admin/wallets/ledger/:ledgerEntryId"
            element={<LedgerEntryDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('Ledger Entry Not Found')).toBeTruthy();
    });
    expectDemoFullWidth(ledgerMissing.container);
  });
});

describe('live Super Admin isolation from demo uniform pages', () => {
  afterEach(() => {
    cleanup();
  });

  it('does not render demo Dashboard metrics for a Firebase Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      uid: 'sa-uid-1',
      fullName: 'Live Admin',
      businessId: '',
    };
    renderAt('/super-admin/dashboard', <DashboardPage />, '/super-admin/dashboard');
    await waitFor(() => {
      expect(screen.queryByText('ACTIVE PICKUP REQUESTS')).toBeNull();
    });
  });

  it('does not render demo Charges KPI totals for a Firebase Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      uid: 'sa-uid-1',
      fullName: 'Live Admin',
      businessId: '',
    };
    renderAt(
      '/super-admin/transactions/commissions',
      <ChargesCommissionsPage />,
      '/super-admin/transactions/commissions'
    );
    await waitFor(() => {
      expect(document.getElementById('kpi-reservation-charges')).toBeNull();
    });
  });

  it('does not render demo customer wallet rows for a Firebase Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      uid: 'sa-uid-1',
      fullName: 'Live Admin',
      businessId: '',
    };
    renderAt(
      '/super-admin/wallets/customers',
      <CustomerWalletsPage />,
      '/super-admin/wallets/customers'
    );
    await waitFor(() => {
      expect(
        document.getElementById('live-customer-wallets-directory')
      ).toBeTruthy();
    });
    expect(document.getElementById('customer-wallets-page-container')).toBeNull();
    expect(
      screen.queryByRole('heading', { name: /^Customer Wallets$/i })
    ).toBeNull();
  });
});

describe('production mock-data gates for this demo batch', () => {
  it('keeps unfinished wallet demo routes off the production allow-list', () => {
    expect(
      isPathAllowedInProduction('/super-admin/wallets/customers', true)
    ).toBe(true);
    expect(
      isPathAllowedInProduction('/super-admin/wallets/customer-withdrawals', true)
    ).toBe(false);
    expect(isPathAllowedInProduction('/super-admin/wallets/add-funds', true)).toBe(
      false
    );
    expect(isPathAllowedInProduction('/super-admin/wallets/ledger', true)).toBe(
      true
    );
    expect(
      isPathAllowedInProduction('/super-admin/wallets/ledger/TB-LED-0001', true)
    ).toBe(false);
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/people/customers'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/dashboard'
    );
  });
});
