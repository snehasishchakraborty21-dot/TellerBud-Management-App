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

const mockListAllCashFloat = vi.fn();
const mockListAllShifts = vi.fn();
const mockGetCashFloatRequests = vi.fn();
const mockGetAttendanceRecords = vi.fn();
const mockGetBusinessWallet = vi.fn();
const mockGetMobileMoney = vi.fn();
const mockGetBusinessProfile = vi.fn();
const mockBaDashboardSummary = vi.fn();
const mockOwnerDeclarations = vi.fn();
const mockAdminDeclarations = vi.fn();
const mockWalletForRole = vi.fn();

vi.mock('../services/sharedBusinessWalletSummaryService', () => ({
  getSharedBusinessWalletSummaryForRole: (...args: unknown[]) =>
    mockWalletForRole(...args),
}));

vi.mock('../services/businessOwnerCashFloatService', () => ({
  listAllBusinessOwnerCashFloatRequests: (...args: unknown[]) =>
    mockListAllCashFloat(...args),
}));

vi.mock('../services/businessOwnerAgentWorkShiftService', () => ({
  listAllBusinessOwnerAgentWorkShifts: (...args: unknown[]) =>
    mockListAllShifts(...args),
}));

vi.mock('../services/businessAdminDashboardSummaryService', () => ({
  getBusinessAdminDashboardSummary: (...args: unknown[]) =>
    mockBaDashboardSummary(...args),
}));

vi.mock('../services/businessOwnerEndOfDayDeclarationService', () => ({
  listBusinessOwnerEndOfDayDeclarationsPage: (...args: unknown[]) =>
    mockOwnerDeclarations(...args),
}));

vi.mock('../services/businessAdminEndOfDayDeclarationService', () => ({
  listBusinessAdminEndOfDayDeclarationsPage: (...args: unknown[]) =>
    mockAdminDeclarations(...args),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getBusinessProfile: (...args: unknown[]) => mockGetBusinessProfile(...args),
    getCashFloatRequests: (...args: unknown[]) =>
      mockGetCashFloatRequests(...args),
    getAttendanceRecords: (...args: unknown[]) =>
      mockGetAttendanceRecords(...args),
    getBusinessWallet: (...args: unknown[]) => mockGetBusinessWallet(...args),
    getMobileMoneyTransactions: (...args: unknown[]) =>
      mockGetMobileMoney(...args),
    subscribe: () => () => undefined,
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as
      | 'business_owner'
      | 'business_admin'
      | 'super_admin',
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    accountStatus: 'Active' as 'Active' | 'Suspended' | 'Pending',
    uid: 'owner-uid',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: authState.currentUser,
    logout: vi.fn(),
  }),
}));

vi.mock('../context/BusinessOwnerDateContext', () => ({
  useBusinessOwnerDate: () => ({
    selectedDate: '2026-12-06',
    setSelectedDate: vi.fn(),
  }),
}));

import { BusinessOwnerDashboardPage } from './BusinessOwnerDashboardPage';

const PENDING = {
  requestId: 'TB-CFR-000001',
  status: 'pending_review',
  requestType: 'float',
  amountNgwee: 800000,
  amount: '8000.00',
  currency: 'ZMW',
  businessId: 'TB-BIZ-009901',
  recipientOwnerId: 'TB-BOO-009901',
  createdByPublicAgentId: 'TB-AGT-000010',
  agentDisplayName: 'Live Agent One',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: null,
  boothName: null,
  servicePointName: null,
  vendorType: null,
  vendorName: null,
  vendorCode: null,
  createdAt: '2026-12-06T10:00:00.000Z',
  decidedAt: null,
  decidedByOwnerId: null,
  rejectionReason: null,
  ownerFulfilment: null,
  agentReceipt: null,
};

const APPROVED = {
  ...PENDING,
  requestId: 'TB-CFR-000002',
  status: 'approved',
  requestType: 'cash',
  amount: '5000.00',
  amountNgwee: 500000,
  agentDisplayName: 'Live Agent Two',
  createdByPublicAgentId: 'TB-AGT-000011',
  decidedAt: '2026-12-06T11:00:00.000Z',
  decidedByOwnerId: 'TB-BOO-009901',
};

const BA_SUMMARY = {
  businessId: 'TB-BIZ-009901',
  businessName: 'Live Agency',
  accountStatus: 'Active',
  registeredAgentCount: { state: 'complete' as const, count: 5, reason: null },
  openAttendanceShifts: { state: 'complete' as const, count: 0, reason: null },
  assignedCashPickup: { state: 'complete' as const, count: 2, reason: null },
  cashFloatPendingReview: {
    state: 'complete' as const,
    count: 1,
    reason: null,
  },
  cashFloatAwaitingAgentReceipt: {
    state: 'unavailable' as const,
    count: null,
    reason: 'Cash/Float fulfilment summary timed out',
  },
  peerLiquiditySearching: {
    state: 'complete' as const,
    count: 3,
    reason: null,
  },
  peerLiquidityMatched: { state: 'complete' as const, count: 0, reason: null },
  peerLiquidityInProgress: {
    state: 'complete' as const,
    count: 1,
    reason: null,
  },
};

function renderPage() {
  return render(
    <MemoryRouter>
      <BusinessOwnerDashboardPage />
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
    accountStatus: 'Active',
    uid: 'owner-uid',
  };
  mockListAllCashFloat.mockResolvedValue({
    items: [PENDING, APPROVED],
    summary: { pendingReview: 1, approved: 1 },
  });
  mockListAllShifts.mockResolvedValue({ items: [], summary: { open: 0 } });
  mockBaDashboardSummary.mockResolvedValue({ summary: BA_SUMMARY });
  mockOwnerDeclarations.mockResolvedValue({
    businessDate: '2026-12-06',
    timeZone: 'Africa/Lusaka',
    declarations: [],
    nextPageToken: null,
  });
  mockAdminDeclarations.mockResolvedValue({
    businessDate: '2026-12-06',
    timeZone: 'Africa/Lusaka',
    declarations: [],
    nextPageToken: null,
  });
  mockWalletForRole.mockResolvedValue({
    walletProvisioningState: 'provisioned',
    wallet: {
      currency: 'ZMW',
      settledBalanceNgwee: 150000,
      heldBalanceNgwee: 20000,
      availableBalanceNgwee: 130000,
    },
  });
});

describe('BusinessOwnerDashboardPage live Firebase Owner', () => {
  it('loads Owner Cash/Float and Attendance without BA dashboard summary', async () => {
    renderPage();
    await waitFor(() => expect(mockListAllCashFloat).toHaveBeenCalled());
    expect(mockBaDashboardSummary).not.toHaveBeenCalled();
    expect(mockGetCashFloatRequests).not.toHaveBeenCalled();
    await waitFor(() => expect(mockOwnerDeclarations).toHaveBeenCalled());
    expect(mockAdminDeclarations).not.toHaveBeenCalled();
    expect(mockOwnerDeclarations).toHaveBeenCalledWith({
      businessDate: '2026-12-06',
      status: 'submitted',
      pageSize: 5,
    });
    expect(screen.getByText('Declarations awaiting review')).toBeTruthy();
    expect(screen.queryByText(/reconcil/i)).toBeNull();
    await waitFor(() => {
      expect(screen.getByText('ZMW 1,300.00')).toBeTruthy();
    });
    expect(mockWalletForRole).toHaveBeenCalledWith('business_owner');
    expect(mockGetBusinessWallet).not.toHaveBeenCalled();
    expect(screen.queryByText(/ZMW 145,900/i)).toBeNull();
    expect(screen.getByRole('button', { name: /Refresh dashboard/i })).toBeTruthy();
    const kpiGrid = document.querySelector(
      '#business-owner-dashboard-page .grid.sm\\:grid-cols-2'
    );
    expect(kpiGrid?.className).not.toContain('lg:grid-cols-3');
  });

  it('refreshes Owner dashboard wallet information', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('ZMW 1,300.00')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Refresh dashboard/i }));
    await waitFor(() => expect(mockWalletForRole.mock.calls.length).toBeGreaterThan(1));
    await waitFor(() => expect(mockListAllCashFloat.mock.calls.length).toBeGreaterThan(1));
  });

  it('navigates from the Owner wallet card to Global Wallet', async () => {
    render(
      <MemoryRouter initialEntries={['/business-owner/dashboard']}>
        <Routes>
          <Route
            path="/business-owner/dashboard"
            element={<BusinessOwnerDashboardPage />}
          />
          <Route
            path="/business-owner/wallets/global-wallet"
            element={<div>Global Wallet destination</div>}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByText('ZMW 1,300.00')).toBeTruthy());
    fireEvent.click(screen.getByText('Global Wallet Balance'));
    await waitFor(() => {
      expect(screen.getByText('Global Wallet destination')).toBeTruthy();
    });
  });

  it('keeps dashboard Cash / Float loading when the wallet request fails', async () => {
    mockWalletForRole.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Wallet summary is temporarily unavailable.',
    });
    renderPage();
    await waitFor(() => expect(mockListAllCashFloat).toHaveBeenCalled());
    await waitFor(() => {
      expect(
        screen.getByText('Wallet summary is temporarily unavailable.')
      ).toBeTruthy();
    });
    expect(screen.getByText('Live Agency')).toBeTruthy();
    expect(screen.getByText('Assigned Cash Pickup')).toBeTruthy();
    expect(screen.queryByText('ZMW 0.00')).toBeNull();
  });

  it('shows session Active badge derived from authenticated session', async () => {
    renderPage();
    await waitFor(() => expect(mockListAllCashFloat).toHaveBeenCalled());
    expect(screen.getByText('Active')).toBeTruthy();
    expect(document.querySelector('.animate-pulse')).toBeNull();
  });
});

describe('BusinessOwnerDashboardPage live Firebase Business Admin', () => {
  it('loads BA dashboard summary with labels/links and no mock figures', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      accountStatus: 'Active',
      uid: 'ba-uid',
    };
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('Registered Agents')).toBeTruthy();
    });
    expect(mockBaDashboardSummary).toHaveBeenCalled();
    expect(mockListAllCashFloat).not.toHaveBeenCalled();
    expect(mockListAllShifts).not.toHaveBeenCalled();
    expect(mockGetCashFloatRequests).not.toHaveBeenCalled();
    expect(mockGetAttendanceRecords).not.toHaveBeenCalled();
    expect(mockGetBusinessWallet).not.toHaveBeenCalled();
    expect(mockGetMobileMoney).not.toHaveBeenCalled();
    expect(mockGetBusinessProfile).not.toHaveBeenCalled();
    await waitFor(() => expect(mockAdminDeclarations).toHaveBeenCalled());
    expect(mockOwnerDeclarations).not.toHaveBeenCalled();
    expect(mockAdminDeclarations).toHaveBeenCalledWith({
      businessDate: '2026-12-06',
      status: 'submitted',
      pageSize: 5,
    });
    expect(screen.getByText('Declarations awaiting review')).toBeTruthy();
    expect(screen.queryByText(/reconcil/i)).toBeNull();

    expect(screen.getByText('Open attendance shifts')).toBeTruthy();
    expect(screen.getByText('Agent-assigned requests')).toBeTruthy();
    expect(screen.getByText('Pending review')).toBeTruthy();
    expect(screen.getByText('Awaiting Agent receipt')).toBeTruthy();
    expect(
      screen.getByText(/Cash\/Float fulfilment summary timed out/i)
    ).toBeTruthy();
    expect(screen.getByText('Online Agents')).toBeTruthy();
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);

    expect(screen.queryByText(/ZMW 145,900/i)).toBeNull();
    await waitFor(() => {
      expect(screen.getByText('ZMW 1,300.00')).toBeTruthy();
    });
    expect(mockWalletForRole).toHaveBeenCalledWith('business_admin');
    expect(screen.queryByText(/Agents Logged In/i)).toBeNull();
    expect(screen.queryByText(/End-of-Day reports/i)).toBeNull();
    expect(screen.queryByText(/Kelvin Phiri/i)).toBeNull();
    expect(screen.queryByText(/Operational alerts unavailable/i)).toBeNull();
    expect(
      screen.queryByText(/This is not an online-presence count/i)
    ).toBeNull();
    expect(
      screen.queryByText(/Unassigned Finding an Agent requests are not included/i)
    ).toBeNull();

    fireEvent.click(screen.getByText('Agent-assigned requests'));
  });

  it('refreshes Business Admin dashboard wallet information', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      accountStatus: 'Active',
      uid: 'ba-uid',
    };
    renderPage();
    await waitFor(() => expect(screen.getByText('ZMW 1,300.00')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Refresh/i }));
    await waitFor(() => expect(mockWalletForRole.mock.calls.length).toBeGreaterThan(1));
    await waitFor(() =>
      expect(mockBaDashboardSummary.mock.calls.length).toBeGreaterThan(1)
    );
  });

  it('clears demo figures when switching local BA to Firebase BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
      accountStatus: 'Active',
      uid: 'demo-ba',
    };
    mockGetBusinessProfile.mockResolvedValue({
      businessName: 'Demo Agency',
      logoUrl: null,
    });
    mockGetCashFloatRequests.mockResolvedValue({
      items: [],
      summary: { pendingReview: 2, approved: 1 },
    });
    mockGetAttendanceRecords.mockResolvedValue({ items: [], metrics: {} });
    mockGetBusinessWallet.mockResolvedValue({ availableBalance: 145900 });
    mockGetMobileMoney.mockResolvedValue({ items: [] });

    const { rerender } = renderPage();
    await waitFor(() => {
      expect(mockGetCashFloatRequests).toHaveBeenCalled();
    });
    expect(screen.getAllByText(/ZMW 145,900/i).length).toBeGreaterThan(0);

    mockGetCashFloatRequests.mockClear();
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      accountStatus: 'Active',
      uid: 'ba-uid',
    };
    rerender(
      <MemoryRouter>
        <BusinessOwnerDashboardPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('Registered Agents')).toBeTruthy();
    });
    expect(mockBaDashboardSummary).toHaveBeenCalled();
    expect(mockGetCashFloatRequests).not.toHaveBeenCalled();
    expect(screen.queryByText(/ZMW 145,900/i)).toBeNull();
    expect(screen.queryByText(/2 Cash \/ Float request/i)).toBeNull();
  });
});

describe('BusinessOwnerDashboardPage demo isolation', () => {
  it('keeps prototype figures for local demo Owners', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
      accountStatus: 'Active',
      uid: 'demo-uid',
    };
    mockGetBusinessProfile.mockResolvedValue({
      businessName: 'Demo Agency',
      logoUrl: null,
    });
    mockGetCashFloatRequests.mockResolvedValue({
      items: [],
      summary: { pendingReview: 1, approved: 1 },
    });
    mockGetAttendanceRecords.mockResolvedValue({ items: [], metrics: {} });
    mockGetBusinessWallet.mockResolvedValue({ availableBalance: 145900 });
    mockGetMobileMoney.mockResolvedValue({ items: [] });

    renderPage();
    await waitFor(() => {
      expect(mockGetCashFloatRequests).toHaveBeenCalled();
    });
    expect(mockListAllCashFloat).not.toHaveBeenCalled();
    expect(mockBaDashboardSummary).not.toHaveBeenCalled();
    expect(mockOwnerDeclarations).not.toHaveBeenCalled();
    expect(mockAdminDeclarations).not.toHaveBeenCalled();
    expect(screen.queryByText('Declarations awaiting review')).toBeNull();
    expect(screen.getByText('Agents Logged In')).toBeTruthy();
    expect(screen.getAllByText(/ZMW 145,900/i).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/3 Agents have not submitted End-of-Day reports/i)
    ).toBeTruthy();
  });

  it('keeps prototype figures for local demo Business Admins', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
      accountStatus: 'Active',
      uid: 'demo-ba',
    };
    mockGetBusinessProfile.mockResolvedValue({
      businessName: 'Demo Agency',
      logoUrl: null,
    });
    mockGetCashFloatRequests.mockResolvedValue({
      items: [],
      summary: { pendingReview: 2, approved: 1 },
    });
    mockGetAttendanceRecords.mockResolvedValue({ items: [], metrics: {} });
    mockGetBusinessWallet.mockResolvedValue({ availableBalance: 145900 });
    mockGetMobileMoney.mockResolvedValue({ items: [] });

    renderPage();
    await waitFor(() => {
      expect(mockGetCashFloatRequests).toHaveBeenCalled();
    });
    expect(mockBaDashboardSummary).not.toHaveBeenCalled();
    expect(mockOwnerDeclarations).not.toHaveBeenCalled();
    expect(mockAdminDeclarations).not.toHaveBeenCalled();
    expect(screen.queryByText('Declarations awaiting review')).toBeNull();
    expect(screen.getAllByText(/ZMW 145,900/i).length).toBeGreaterThan(0);
  });
});

function expectDashboardWidth(id: string) {
  const page = document.getElementById(id);
  expect(page).toBeTruthy();
  expect(page?.className).toContain('w-full');
  expect(page?.className).not.toContain('max-w-7xl');
  expect(document.querySelector('.max-w-7xl')).toBeNull();
  expect(document.querySelector('.max-w-xl')).toBeNull();
}

describe('BusinessOwnerDashboardPage live title and width', () => {
  it('keeps one Dashboard title path for Owner loading, empty, error, and populated', async () => {
    let resolveCash: (value: unknown) => void = () => undefined;
    mockListAllCashFloat.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCash = resolve;
        })
    );
    mockListAllShifts.mockImplementationOnce(
      () =>
        new Promise(() => undefined)
    );
    renderPage();
    expect(
      await screen.findByText(/Loading Cash \/ Float attention/i)
    ).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /^Dashboard$/i })).toBeNull();
    expectDashboardWidth('business-owner-dashboard-page');

    resolveCash([]);
    await waitFor(() => {
      expect(
        screen.getByText(/No Cash \/ Float requests require attention/i)
      ).toBeTruthy();
    });
    expect(screen.getByText('Declarations awaiting review')).toBeTruthy();
    expectDashboardWidth('business-owner-dashboard-page');
    expect(screen.getByText('Live Agency').tagName).toBe('H2');

    cleanup();
    mockListAllCashFloat.mockRejectedValueOnce({
      code: 'functions/unavailable',
      message: 'Cash / Float attention is temporarily unavailable.',
    });
    mockListAllShifts.mockResolvedValue([]);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText(/Could not load Cash \/ Float attention/i)).toBeTruthy();
    });
    expect(screen.queryByRole('heading', { name: /^Dashboard$/i })).toBeNull();
    expectDashboardWidth('business-owner-dashboard-page');

    cleanup();
    mockListAllCashFloat.mockResolvedValue([PENDING, APPROVED]);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText(/Cash \/ Float request awaiting review/i)).toBeTruthy();
    });
    expect(screen.queryByRole('heading', { name: /^Dashboard$/i })).toBeNull();
    expectDashboardWidth('business-owner-dashboard-page');
  });

  it('keeps one Dashboard title path for Business Admin loading, error, and populated', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      accountStatus: 'Active',
      uid: 'ba-uid',
    };
    let resolveSummary: (value: unknown) => void = () => undefined;
    mockBaDashboardSummary.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSummary = resolve;
        })
    );
    renderPage();
    expect(screen.getByText(/Loading Business Admin dashboard/i)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /^Dashboard$/i })).toBeNull();
    expectDashboardWidth('business-admin-dashboard-page');

    resolveSummary({ summary: BA_SUMMARY });
    await waitFor(() => {
      expect(screen.getByText('Registered Agents')).toBeTruthy();
    });
    expect(screen.getByText('Live Agency').tagName).toBe('H2');
    expectDashboardWidth('business-admin-dashboard-page');

    cleanup();
    mockBaDashboardSummary.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Dashboard summary is temporarily unavailable.',
    });
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Dashboard summary unavailable/i })
      ).toBeTruthy();
    });
    expect(
      screen.getAllByRole('heading', { name: /Dashboard summary unavailable/i })
    ).toHaveLength(1);
    expectDashboardWidth('business-admin-dashboard-page');
  });

  it('keeps the Business Admin dashboard usable when the wallet request fails', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      accountStatus: 'Active',
      uid: 'ba-uid',
    };
    mockWalletForRole.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Wallet summary is temporarily unavailable.',
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Registered Agents')).toBeTruthy();
    });
    await waitFor(() => {
      expect(
        screen.getByText('Wallet summary is temporarily unavailable.')
      ).toBeTruthy();
    });
    expect(screen.getByText('Live Agency')).toBeTruthy();
    expect(screen.queryByText('ZMW 0.00')).toBeNull();
    expect(screen.queryByText(/ZMW 145,900/i)).toBeNull();
  });
});
