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

const mockGetSettings = vi.fn();
const mockGetHistory = vi.fn();
const mockGetActive = vi.fn();
const mockApply = vi.fn();
const mockCancel = vi.fn();

vi.mock('../services/adminRevenueSplitService', () => ({
  getAdminRevenueSplitSettings: (...args: unknown[]) =>
    mockGetSettings(...args),
}));

vi.mock('../services/revenueSplitService', () => ({
  revenueSplitService: {
    getHistory: (...args: unknown[]) => mockGetHistory(...args),
    getActiveSplit: (...args: unknown[]) => mockGetActive(...args),
    getScheduledSplit: vi.fn(() => undefined),
    applyNewSplit: (...args: unknown[]) => mockApply(...args),
    cancelScheduledSplit: (...args: unknown[]) => mockCancel(...args),
    subscribe: () => () => undefined,
  },
}));

import { RevenueSplitSettingsPage } from './RevenueSplitSettingsPage';

function expectLivePageUsesFullWidth(container: HTMLElement) {
  const root = container.firstElementChild as HTMLElement | null;
  expect(root).toBeTruthy();
  expect(root?.className).toMatch(/\bw-full\b/);
  expect(root?.className).not.toMatch(/max-w-|mx-auto/);
}

const unsupported = {
  platformBusinessOwnerSplit: {
    status: 'unavailable' as const,
    reason: 'No saved tellerBudShare / businessOwnerShare document.',
    tellerBudSharePercent: null,
    businessOwnerSharePercent: null,
  },
  versionHistory: {
    status: 'unavailable' as const,
    reason: 'No versioned revenue-split history collection exists.',
  },
  scheduledChanges: {
    status: 'unavailable' as const,
    reason: 'No scheduled revenue-split change model exists.',
  },
  ledgerPayoutSettlement: {
    status: 'unavailable' as const,
    reason: 'No authoritative Agent or Business Owner fee-share payout ledger.',
  },
  businessWalletFeeCredit: {
    status: 'unavailable' as const,
    reason: 'Business wallet is never credited from agentVisibleSharePercent.',
  },
};

function configuredPayload(
  overrides: { agentVisibleSharePercent?: number } = {}
) {
  return {
    revenueSplit: {
      configSource: 'config/reservationFees',
      configStatus: 'configured' as const,
      configReason: null,
      currency: 'ZMW' as const,
      applicableService: 'cashPickup' as const,
      cashPickupFeeShare: {
        status: 'configured' as const,
        reason: null,
        agentVisibleSharePercent: overrides.agentVisibleSharePercent ?? 40,
        semantic: 'display_only_share_of_reservation_fee' as const,
        notes:
          'agentVisibleSharePercent is display-only. Not a Business Owner payout.',
        feeRateContext: {
          percentageRatePercent: 1.2,
          timeRatePerMinuteZmw: 0.1,
          flatComponentZmw: 20,
        },
        formulaSummary: 'totalNgwee = roundHalfUp…',
      },
      ...unsupported,
    },
  };
}

function unavailablePayload() {
  return {
    revenueSplit: {
      configSource: 'config/reservationFees' as const,
      configStatus: 'unavailable' as const,
      configReason: 'Reservation fee configuration could not be loaded.',
      currency: null,
      applicableService: null,
      cashPickupFeeShare: {
        status: 'unavailable' as const,
        reason: 'Reservation fee configuration could not be loaded.',
        agentVisibleSharePercent: null,
        semantic: 'display_only_share_of_reservation_fee' as const,
        notes: 'display-only notes',
        feeRateContext: {
          percentageRatePercent: null,
          timeRatePerMinuteZmw: null,
          flatComponentZmw: null,
        },
        formulaSummary: 'totalNgwee = roundHalfUp…',
      },
      ...unsupported,
    },
  };
}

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

beforeEach(() => {
  mockGetSettings.mockReset();
  mockGetHistory.mockReset();
  mockGetActive.mockReset();
  mockApply.mockReset();
  mockCancel.mockReset();
  mockGetSettings.mockResolvedValue(configuredPayload());
});

describe('live Super Admin Cash Pickup Fee Configuration (23A)', () => {
  it('loads configured rates including zero and semantic labels', async () => {
    mockGetSettings.mockResolvedValue(
      configuredPayload({ agentVisibleSharePercent: 0 })
    );
    const { container } = render(
      <MemoryRouter initialEntries={['/super-admin/configuration/revenue-split']}>
        <RevenueSplitSettingsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: 'Cash Pickup Reservation Fee Configuration',
        })
      ).toBeTruthy();
    });
    expectLivePageUsesFullWidth(container);
    expect(mockGetSettings).toHaveBeenCalled();
    expect(screen.getAllByText('config/reservationFees').length).toBeGreaterThan(
      0
    );
    expect(screen.getByText('0%')).toBeTruthy();
    expect(screen.getByText('1.2%')).toBeTruthy();
    expect(
      screen.getByText('Display-only share of reservation fee')
    ).toBeTruthy();
    expect(screen.getByText(/not a TellerBud \/ Business Owner revenue split/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Apply|Schedule|Cancel/i })).toBeNull();
    expect(screen.queryByText(/Export CSV|payout chart/i)).toBeNull();
    expect(mockGetHistory).not.toHaveBeenCalled();
    expect(mockApply).not.toHaveBeenCalled();
    expect(mockCancel).not.toHaveBeenCalled();
  });

  it('shows Unavailable for missing fee config and unsupported dimensions', async () => {
    mockGetSettings.mockResolvedValue(unavailablePayload());
    const { container } = render(
      <MemoryRouter
        initialEntries={['/super-admin/configuration/revenue-split-settings']}
      >
        <RevenueSplitSettingsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByText(/never invented 0% or ZMW 0/i)
      ).toBeTruthy();
    });
    expectLivePageUsesFullWidth(container);
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThanOrEqual(5);
    expect(
      screen.getByText(/No saved tellerBudShare \/ businessOwnerShare/i)
    ).toBeTruthy();
    expect(
      screen.getByText(/No versioned revenue-split history/i)
    ).toBeTruthy();
    expect(screen.getByText(/No scheduled revenue-split change/i)).toBeTruthy();
    expect(
      screen.getByText(/No authoritative Agent or Business Owner fee-share/i)
    ).toBeTruthy();
    expect(
      screen.getByText(/never credited from agentVisibleSharePercent/i)
    ).toBeTruthy();
    expect(screen.queryByText(/^0%$/)).toBeNull();
  });

  it('discards stale responses after session key changes', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockGetSettings.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );

    const { rerender } = render(
      <MemoryRouter initialEntries={['/super-admin/configuration/revenue-split']}>
        <RevenueSplitSettingsPage />
      </MemoryRouter>
    );

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'sa-uid-2',
    };
    mockGetSettings.mockResolvedValueOnce(
      configuredPayload({ agentVisibleSharePercent: 55 })
    );
    rerender(
      <MemoryRouter initialEntries={['/super-admin/configuration/revenue-split']}>
        <RevenueSplitSettingsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('55%')).toBeTruthy();
    });

    resolveFirst(configuredPayload({ agentVisibleSharePercent: 12 }));
    await waitFor(() => {
      expect(screen.getByText('55%')).toBeTruthy();
    });
    expect(screen.queryByText('12%')).toBeNull();
  });

  it('supports Retry after error and never mutates mock revenue split', async () => {
    mockGetSettings
      .mockRejectedValueOnce({
        kind: 'service_unavailable',
        message: 'temporarily unavailable',
      })
      .mockResolvedValueOnce(configuredPayload());

    const { container } = render(
      <MemoryRouter initialEntries={['/super-admin/configuration/revenue-split']}>
        <RevenueSplitSettingsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/temporarily unavailable/i)).toBeTruthy();
    });
    expectLivePageUsesFullWidth(container);
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    await waitFor(() => {
      expect(screen.getByText('40%')).toBeTruthy();
    });
    expect(mockApply).not.toHaveBeenCalled();
    expect(mockGetHistory).not.toHaveBeenCalled();
  });

  it('preserves demo gate for local Super Admin', async () => {
    const { isLiveFirebaseSuperAdminSession } = await import(
      '../auth/liveSuperAdminSession'
    );
    expect(
      isLiveFirebaseSuperAdminSession({
        role: 'super_admin',
        authSource: 'local',
      })
    ).toBe(false);
    expect(
      isLiveFirebaseSuperAdminSession({
        role: 'super_admin',
        authSource: 'firebase',
      })
    ).toBe(true);
  });
});
