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

const mockGet = vi.fn();
const mockListDeclarations = vi.fn();
const mockWalletForRole = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: {
      role: 'business_admin',
      authSource: 'firebase',
      uid: 'ba-uid',
      businessId: 'TB-BIZ-000001',
    },
    logout: vi.fn(),
  }),
}));

vi.mock('../../services/sharedBusinessWalletSummaryService', () => ({
  getSharedBusinessWalletSummaryForRole: (...args: unknown[]) =>
    mockWalletForRole(...args),
}));

vi.mock('../../services/businessAdminDashboardSummaryService', () => ({
  getBusinessAdminDashboardSummary: (...args: unknown[]) => mockGet(...args),
}));

vi.mock('../../services/businessAdminEndOfDayDeclarationService', () => ({
  listBusinessAdminEndOfDayDeclarationsPage: (...args: unknown[]) =>
    mockListDeclarations(...args),
}));

import { BusinessAdminDashboardSummaryPanel } from './BusinessAdminDashboardSummaryPanel';

const COMPLETE = {
  businessId: 'TB-BIZ-000001',
  businessName: 'Cairo Road Agency',
  accountStatus: 'Active',
  registeredAgentCount: { state: 'complete' as const, count: 8, reason: null },
  openAttendanceShifts: { state: 'complete' as const, count: 0, reason: null },
  assignedCashPickup: { state: 'complete' as const, count: 3, reason: null },
  cashFloatPendingReview: {
    state: 'complete' as const,
    count: 2,
    reason: null,
  },
  cashFloatAwaitingAgentReceipt: {
    state: 'complete' as const,
    count: 1,
    reason: null,
  },
  peerLiquiditySearching: {
    state: 'complete' as const,
    count: 4,
    reason: null,
  },
  peerLiquidityMatched: { state: 'complete' as const, count: 0, reason: null },
  peerLiquidityInProgress: {
    state: 'complete' as const,
    count: 5,
    reason: null,
  },
};

function renderPanel(
  sessionKey = 'firebase:ba:biz1:uid1',
  sessionBusinessName = 'Cairo Road Agency'
) {
  return render(
    <MemoryRouter>
      <BusinessAdminDashboardSummaryPanel
        sessionKey={sessionKey}
        sessionBusinessName={sessionBusinessName}
        sessionBusinessId="TB-BIZ-000001"
        sessionAccountStatus="Active"
        selectedDate="2026-12-06"
      />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockGet.mockResolvedValue({ summary: COMPLETE });
  mockListDeclarations.mockResolvedValue({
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

describe('BusinessAdminDashboardSummaryPanel', () => {
  it('renders complete counts including zero with BA labels and links', async () => {
    renderPanel();
    await waitFor(() => {
      expect(screen.getByText('Cairo Road Agency')).toBeTruthy();
    });
    expect(mockGet).toHaveBeenCalled();
    await waitFor(() => expect(mockListDeclarations).toHaveBeenCalled());
    expect(mockListDeclarations).toHaveBeenCalledWith({
      businessDate: '2026-12-06',
      status: 'submitted',
      pageSize: 5,
    });
    expect(screen.getByText('Declarations awaiting review')).toBeTruthy();
    expect(screen.queryByText(/reconcil/i)).toBeNull();
    expect(screen.getByText('Registered Agents')).toBeTruthy();
    expect(screen.queryByText('Online Agents')).toBeTruthy();
    expect(screen.getByText('Open attendance shifts')).toBeTruthy();
    expect(screen.getByText('Agent-assigned requests')).toBeTruthy();
    expect(screen.getByText('Pending review')).toBeTruthy();
    expect(screen.getByText('Awaiting Agent receipt')).toBeTruthy();
    expect(screen.getByText('Searching')).toBeTruthy();
    expect(screen.getByText('Matched')).toBeTruthy();
    expect(screen.getByText('In progress')).toBeTruthy();

    // zero complete counts still display as numbers
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
    expect(screen.getByText('8')).toBeTruthy();

    fireEvent.click(screen.getByText('Registered Agents'));
    // MemoryRouter does not expose location easily; clicking must not throw.
    await waitFor(() => expect(screen.getByText('ZMW 1,300.00')).toBeTruthy());
    expect(mockWalletForRole).toHaveBeenCalledWith('business_admin');
    expect(screen.queryByText(/ZMW 145,900/i)).toBeNull();
    expect(screen.queryByText(/Agents Logged In/i)).toBeNull();
    expect(
      screen.queryByText(/This is not an online-presence count/i)
    ).toBeNull();
    expect(
      screen.queryByText(/Unassigned “Finding an Agent” requests are not included/i)
    ).toBeNull();
    expect(screen.queryByRole('heading', { name: /^Attendance$/i })).toBeNull();
    expect(
      screen.queryByRole('heading', { name: /^Assigned Cash Pickup$/i })
    ).toBeNull();
  });

  it('refreshes wallet information together with dashboard summary', async () => {
    renderPanel();
    await waitFor(() => expect(screen.getByText('ZMW 1,300.00')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Refresh/i }));
    await waitFor(() => expect(mockGet.mock.calls.length).toBeGreaterThan(1));
    await waitFor(() => expect(mockWalletForRole.mock.calls.length).toBeGreaterThan(1));
  });

  it('renders individual unavailable cards with reasons without forcing 0', async () => {
    mockGet.mockResolvedValueOnce({
      summary: {
        ...COMPLETE,
        assignedCashPickup: {
          state: 'unavailable',
          count: null,
          reason: 'Cash Pickup list timed out',
        },
        peerLiquiditySearching: {
          state: 'unavailable',
          count: 0,
          reason: 'Peer searching query failed',
        },
      },
    });
    renderPanel();
    await waitFor(() => {
      expect(screen.getByText(/Cash Pickup list timed out/i)).toBeTruthy();
    });
    expect(screen.getByText(/Peer searching query failed/i)).toBeTruthy();
    expect(screen.getByText('Pending review')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('shows loading then Retry; soft Refresh keeps summary on error', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockGet.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    renderPanel();
    expect(screen.getByText(/Loading Business Admin dashboard/i)).toBeTruthy();
    resolveFirst({ summary: COMPLETE });
    await waitFor(() => {
      expect(screen.getByText('Cairo Road Agency')).toBeTruthy();
    });

    mockGet.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Dashboard summary is temporarily unavailable.',
    });
    fireEvent.click(screen.getByRole('button', { name: /Refresh/i }));
    await waitFor(() => {
      expect(screen.getByText(/Latest refresh failed/i)).toBeTruthy();
    });
    expect(screen.getByText('Cairo Road Agency')).toBeTruthy();
  });

  it('clears prior summary on sessionKey change and ignores stale responses', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockGet.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    const { rerender } = render(
      <MemoryRouter>
        <BusinessAdminDashboardSummaryPanel
          sessionKey="session-a"
          sessionBusinessName="Session A Agency"
          sessionBusinessId="TB-BIZ-000001"
          selectedDate="2026-12-06"
        />
      </MemoryRouter>
    );
    mockGet.mockResolvedValueOnce({
      summary: {
        ...COMPLETE,
        businessName: 'Ignored Summary Name',
        businessId: 'TB-BIZ-000099',
      },
    });
    rerender(
      <MemoryRouter>
        <BusinessAdminDashboardSummaryPanel
          sessionKey="session-b"
          sessionBusinessName="Session B Agency"
          sessionBusinessId="TB-BIZ-000099"
          selectedDate="2026-12-06"
        />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('Session B Agency')).toBeTruthy();
    });
    resolveFirst({
      summary: { ...COMPLETE, businessName: 'Stale Session A' },
    });
    await waitFor(() => {
      expect(screen.getByText('Session B Agency')).toBeTruthy();
    });
    expect(screen.queryByText('Stale Session A')).toBeNull();
    expect(screen.queryByText('Session A Agency')).toBeNull();
    expect(screen.queryByText('Ignored Summary Name')).toBeNull();
  });
});
