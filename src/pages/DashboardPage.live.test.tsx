/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const {
  mockGetSummary,
  mockGetOperationalMetrics,
  mockGetCustomerWithdrawals,
  mockGetBusinesses,
  mockListAllAdminBusinesses,
  mockSubscribeAdmin,
  mockSubscribeBiz,
  authState,
} = vi.hoisted(() => {
  const authState = {
    currentUser: {
      role: 'super_admin' as 'super_admin' | 'business_owner',
      authSource: 'firebase' as 'firebase' | 'local',
      uid: 'sa-uid-1',
    },
  };
  return {
    mockGetSummary: vi.fn(),
    mockGetOperationalMetrics: vi.fn(),
    mockGetCustomerWithdrawals: vi.fn(),
    mockGetBusinesses: vi.fn(),
    mockListAllAdminBusinesses: vi.fn(),
    mockSubscribeAdmin: vi.fn(() => () => undefined),
    mockSubscribeBiz: vi.fn(() => () => undefined),
    authState,
  };
});

vi.mock('../services/adminDashboardSummaryService', () => ({
  getAdminDashboardSummary: (...args: unknown[]) => mockGetSummary(...args),
}));

vi.mock('../services/adminBusinessesService', () => ({
  listAllAdminBusinesses: (...args: unknown[]) =>
    mockListAllAdminBusinesses(...args),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getOperationalMetrics: mockGetOperationalMetrics,
    getCustomerWithdrawals: mockGetCustomerWithdrawals,
    subscribe: mockSubscribeAdmin,
  },
}));

vi.mock('../services/businessService', () => ({
  businessService: {
    getBusinesses: mockGetBusinesses,
    subscribe: mockSubscribeBiz,
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { DashboardPage } from './DashboardPage';

function complete(count: number, definition: string) {
  return { state: 'complete' as const, count, definition };
}

function unavailable(reason: string) {
  return { state: 'unavailable' as const, reason };
}

function summaryPayload(
  overrides: Record<
    string,
    ReturnType<typeof complete> | ReturnType<typeof unavailable>
  > = {}
) {
  return {
    summary: {
      businessesActiveCount: complete(2, 'businesses Active'),
      businessesSuspendedCount: complete(0, 'businesses Suspended'),
      customersRegistrationIncompleteCount: complete(1, 'incomplete'),
      customersRegistrationActiveCount: complete(3, 'active'),
      cashPickupAwaitingAgentCount: complete(4, 'awaiting_agent stored'),
      cashPickupAgentAssignedCount: complete(
        5,
        'status == agent_assigned (stored status)'
      ),
      cashPickupCompletedCount: complete(6, 'completed'),
      cashPickupCancelledCount: complete(7, 'cancelled'),
      cashPickupExpiredCount: complete(
        8,
        'status == expired (stored status)'
      ),
      cashPickupAssignedRequiringAttentionCount: unavailable(
        'No precise saved platform rule for Cash Pickup “requiring attention” beyond stored status.'
      ),
      registeredAgentsPlatformCount: unavailable(
        'Platform-wide Agent count is unavailable.'
      ),
      ...overrides,
    },
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
    uid: 'sa-uid-1',
  };
});

beforeEach(() => {
  mockGetSummary.mockReset();
  mockGetOperationalMetrics.mockReset();
  mockGetCustomerWithdrawals.mockReset();
  mockGetBusinesses.mockReset();
  mockListAllAdminBusinesses.mockReset();
  mockGetSummary.mockResolvedValue(summaryPayload());
});

function expectLivePageUsesFullWidth(container: HTMLElement) {
  const root = container.firstElementChild as HTMLElement | null;
  expect(root).toBeTruthy();
  expect(root?.className).toMatch(/\bw-full\b/);
  expect(root?.className).not.toMatch(/max-w-|mx-auto/);
}

describe('DashboardPage live Firebase Super Admin (23C / 24N)', () => {
  it('loads getAdminDashboardSummary and never falls back to mocks', async () => {
    const view = renderPage();
    await waitFor(() => {
      expect(
        screen.getByTestId('live-sa-metric-Active businesses')
      ).toBeTruthy();
    });
    expectLivePageUsesFullWidth(view.container);
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeTruthy();
    expect(mockGetSummary).toHaveBeenCalled();
    expect(mockGetOperationalMetrics).not.toHaveBeenCalled();
    expect(mockGetCustomerWithdrawals).not.toHaveBeenCalled();
    expect(mockGetBusinesses).not.toHaveBeenCalled();
    expect(mockListAllAdminBusinesses).not.toHaveBeenCalled();
    expect(screen.queryByText(/ZMW 35,000/i)).toBeNull();
    expect(screen.queryByText(/ACTIVE PICKUP REQUESTS/i)).toBeNull();
  });

  it('shows polished count cards, zeros, live links, and hides raw definitions by default', async () => {
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByTestId('live-sa-metric-Suspended businesses')
      ).toBeTruthy();
    });
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
    expect(screen.getByText('2')).toBeTruthy();

    // Raw query expressions are not primary card content.
    expect(screen.queryByText(/status == expired/i)).toBeNull();
    expect(
      screen.queryByText(/not a “requires attention” decision/i)
    ).toBeNull();

    expect(
      screen
        .getByRole('link', { name: /Open Business Onboarding/i })
        .getAttribute('href')
    ).toBe('/super-admin/people/business-onboarding');
    expect(
      screen.getByRole('link', { name: /Open Customers/i }).getAttribute('href')
    ).toBe('/super-admin/people/customers');
    expect(
      screen
        .getByRole('link', { name: /Open Cash Pickup Requests/i })
        .getAttribute('href')
    ).toBe('/super-admin/operations/requests');

    fireEvent.click(
      screen.getByRole('button', { name: /About these figures/i })
    );
    expect(screen.queryByText(/status == expired \(stored status\)/i)).toBeNull();
    expect(
      screen.getByText(/Expired means stored status=expired/i)
    ).toBeTruthy();
    expect(
      screen.getByText(/not a “requires attention” decision/i)
    ).toBeTruthy();
    expect(
      screen.getByText(/not the total of one paginated directory page/i)
    ).toBeTruthy();
    expect(
      screen.queryByText(/getAdminDashboardSummary/i)
    ).toBeNull();
  });

  it('keeps partial unavailable metrics without inventing zeros', async () => {
    mockGetSummary.mockResolvedValue(
      summaryPayload({
        cashPickupAwaitingAgentCount: unavailable(
          'Count query failed; try again.'
        ),
        businessesActiveCount: complete(0, 'Active'),
      })
    );
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByTestId('live-sa-metric-Awaiting agent')
      ).toBeTruthy();
    });
    const awaiting = screen.getByTestId('live-sa-metric-Awaiting agent');
    expect(within(awaiting).getByText('Unavailable')).toBeTruthy();
    expect(within(awaiting).queryByText('0')).toBeNull();
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
    expect(
      screen.getByTestId('live-sa-metric-Agent assigned')
    ).toBeTruthy();
    expect(screen.getByText('5')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /About these figures/i })
    );
    expect(screen.getByText(/Count query failed; try again/i)).toBeTruthy();
  });

  it('groups unsupported metrics in Not available yet without fake live cards', async () => {
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Not available yet/i })
      ).toBeTruthy();
    });
    const unavailableSection = screen.getByRole('heading', {
      name: /Not available yet/i,
    }).parentElement as HTMLElement;
    expect(
      within(unavailableSection).getByText('Registered Agents (platform)')
    ).toBeTruthy();
    expect(
      within(unavailableSection).getByText('Cash Pickup requiring attention')
    ).toBeTruthy();
    expect(within(unavailableSection).getByText('Online Agents')).toBeTruthy();
    expect(
      within(unavailableSection).getByText('Wallet balances')
    ).toBeTruthy();
    expect(within(unavailableSection).getByText('Withdrawals')).toBeTruthy();
    expect(within(unavailableSection).getByText('Fees / revenue')).toBeTruthy();
    expect(
      within(unavailableSection).getByText('Provider settlement')
    ).toBeTruthy();
    expect(
      within(unavailableSection).getByText('Matching countdowns')
    ).toBeTruthy();
    expect(
      within(unavailableSection).getByText('Today’s transactions')
    ).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: /^Requires Attention$/i })
    ).toBeNull();
    expect(screen.queryByText(/ZMW/i)).toBeNull();
  });

  it('discards stale responses after session switch and supports Retry', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockGetSummary.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );

    const { rerender } = renderPage();

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'sa-uid-2',
    };
    mockGetSummary.mockResolvedValueOnce(
      summaryPayload({
        businessesActiveCount: complete(11, 'Active'),
      })
    );
    rerender(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        within(screen.getByTestId('live-sa-metric-Active businesses')).getByText(
          '11'
        )
      ).toBeTruthy();
    });

    resolveFirst(
      summaryPayload({
        businessesActiveCount: complete(99, 'stale'),
      })
    );
    await waitFor(() => {
      expect(
        within(screen.getByTestId('live-sa-metric-Active businesses')).getByText(
          '11'
        )
      ).toBeTruthy();
    });
    expect(
      within(
        screen.getByTestId('live-sa-metric-Active businesses')
      ).queryByText('99')
    ).toBeNull();

    cleanup();
    mockGetSummary
      .mockRejectedValueOnce({
        kind: 'service_unavailable',
        message: 'temporarily unavailable',
      })
      .mockResolvedValueOnce(summaryPayload());
    renderPage();
    await waitFor(() => {
      expect(screen.getByText(/temporarily unavailable/i)).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    await waitFor(() => {
      expect(
        screen.getByTestId('live-sa-metric-Active businesses')
      ).toBeTruthy();
    });
  });
});

describe('DashboardPage demo isolation', () => {
  it('keeps prototype metrics for local Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      uid: 'demo-1',
    };
    mockGetOperationalMetrics.mockResolvedValue({
      activePickupRequests: 4,
      pendingWithdrawals: 3,
      agentsOnline: 6,
      apiFundingExceptions: 3,
      businessOwnerCashFloat: 1,
    });
    mockGetCustomerWithdrawals.mockResolvedValue({
      items: [{ status: 'Pending Review', amount: 1000 }],
    });
    mockGetBusinesses.mockReturnValue([
      { status: 'Active' },
      { status: 'Pending' },
    ]);

    renderPage();
    await waitFor(() => {
      expect(mockGetOperationalMetrics).toHaveBeenCalled();
    });
    expect(mockGetSummary).not.toHaveBeenCalled();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('ACTIVE PICKUP REQUESTS')).toBeTruthy();
    expect(screen.getByText('ACTIVE PICKUP REQUESTS').closest('.w-full')).toBeTruthy();
    expect(document.querySelector('.max-w-7xl')).toBeNull();
  });
});
