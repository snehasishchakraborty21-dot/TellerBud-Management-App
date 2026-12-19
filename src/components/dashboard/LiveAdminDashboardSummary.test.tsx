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

const { mockGetSummary, authState } = vi.hoisted(() => ({
  mockGetSummary: vi.fn(),
  authState: {
    currentUser: {
      role: 'super_admin' as const,
      authSource: 'firebase' as const,
      uid: 'sa-1',
    },
  },
}));

vi.mock('../../services/adminDashboardSummaryService', () => ({
  getAdminDashboardSummary: (...args: unknown[]) => mockGetSummary(...args),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { LiveAdminDashboardSummary } from './LiveAdminDashboardSummary';

function complete(count: number, definition: string) {
  return { state: 'complete' as const, count, definition };
}

function unavailable(reason: string) {
  return { state: 'unavailable' as const, reason };
}

const baseSummary = {
  businessesActiveCount: complete(2, 'eq Active'),
  businessesSuspendedCount: complete(0, 'eq Suspended'),
  customersRegistrationIncompleteCount: complete(1, 'incomplete'),
  customersRegistrationActiveCount: complete(3, 'active'),
  cashPickupAwaitingAgentCount: complete(4, 'awaiting_agent'),
  cashPickupAgentAssignedCount: complete(5, 'agent_assigned'),
  cashPickupCompletedCount: complete(6, 'completed'),
  cashPickupCancelledCount: complete(7, 'cancelled'),
  cashPickupExpiredCount: complete(8, 'expired'),
  cashPickupAssignedRequiringAttentionCount: unavailable(
    'No attention rule.'
  ),
  registeredAgentsPlatformCount: unavailable('No platform Agent total.'),
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockGetSummary.mockReset();
  mockGetSummary.mockResolvedValue({ summary: baseSummary });
});

function expectLivePageUsesFullWidth(container: HTMLElement) {
  const root = container.firstElementChild as HTMLElement | null;
  expect(root).toBeTruthy();
  expect(root?.className).toMatch(/\bw-full\b/);
  expect(root?.className).not.toMatch(/max-w-|mx-auto/);
}

describe('LiveAdminDashboardSummary presentation (24N)', () => {
  it('renders live metrics as compact cards and route links', async () => {
    const view = render(
      <MemoryRouter>
        <LiveAdminDashboardSummary />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByTestId('live-sa-metric-Active businesses')
      ).toBeTruthy();
    });
    expectLivePageUsesFullWidth(view.container);
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeTruthy();

    expect(
      within(screen.getByTestId('live-sa-metric-Active businesses')).getByText(
        '2'
      )
    ).toBeTruthy();
    expect(
      screen.getByTestId('live-sa-metric-Incomplete registrations')
    ).toBeTruthy();
    expect(screen.getByTestId('live-sa-metric-Awaiting agent')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Open Customers/i }).getAttribute('href')
    ).toBe('/super-admin/people/customers');
    expect(
      screen
        .getByRole('link', { name: /Open Business Onboarding/i })
        .getAttribute('href')
    ).toBe('/super-admin/people/business-onboarding');
    expect(
      screen
        .getByRole('link', { name: /Open Cash Pickup Requests/i })
        .getAttribute('href')
    ).toBe('/super-admin/operations/requests');
  });

  it('shows complete zeros and Unavailable without inventing zeros', async () => {
    mockGetSummary.mockResolvedValue({
      summary: {
        ...baseSummary,
        businessesSuspendedCount: complete(0, 'Suspended'),
        cashPickupAwaitingAgentCount: unavailable('awaiting query failed'),
      },
    });

    render(
      <MemoryRouter>
        <LiveAdminDashboardSummary />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByTestId('live-sa-metric-Suspended businesses')
      ).toBeTruthy();
    });

    const suspended = screen.getByTestId('live-sa-metric-Suspended businesses');
    expect(within(suspended).getByText('0')).toBeTruthy();

    const awaiting = screen.getByTestId('live-sa-metric-Awaiting agent');
    expect(within(awaiting).getByText('Unavailable')).toBeTruthy();
    expect(within(awaiting).queryByText('0')).toBeNull();
  });

  it('keeps status notes and unavailable reasons inside About these figures', async () => {
    render(
      <MemoryRouter>
        <LiveAdminDashboardSummary />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /About these figures/i })
      ).toBeTruthy();
    });

    expect(screen.queryByText('eq Active')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /About these figures/i })
    );
    expect(screen.queryByText('eq Active')).toBeNull();
    expect(screen.getByText(/No attention rule/i)).toBeTruthy();
    expect(
      screen.getByText(/not a “requires attention” decision/i)
    ).toBeTruthy();
  });

  it('lists unsupported metrics under Not available yet', async () => {
    render(
      <MemoryRouter>
        <LiveAdminDashboardSummary />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Not available yet/i })
      ).toBeTruthy();
    });

    const section = screen.getByRole('heading', {
      name: /Not available yet/i,
    }).parentElement;
    expect(section?.textContent).toMatch(/Online Agents/);
    expect(section?.textContent).toMatch(/Wallet balances/);
    expect(section?.textContent).toMatch(/Registered Agents \(platform\)/);
    expect(screen.queryByText(/ZMW/)).toBeNull();
  });
});
