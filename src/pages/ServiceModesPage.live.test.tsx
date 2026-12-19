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

const mockListPage = vi.fn();
const mockGetMode = vi.fn();
const mockSaveServiceMode = vi.fn();
const mockGetStored = vi.fn();

vi.mock('../services/adminServiceModesService', () => ({
  listAdminServiceModesPage: (...args: unknown[]) => mockListPage(...args),
  getAdminServiceMode: (...args: unknown[]) => mockGetMode(...args),
}));

vi.mock('../data/mockServiceModes', () => ({
  getStoredServiceModes: (...args: unknown[]) => mockGetStored(...args),
  getStoredServiceModeById: vi.fn(),
  getServiceModeHistory: vi.fn(() => []),
  saveServiceModeRecord: (...args: unknown[]) => mockSaveServiceMode(...args),
  INITIAL_SERVICE_MODES: [],
}));

import { ServiceModesPage } from './ServiceModesPage';
import { ServiceModeDetailPage } from './ServiceModeDetailPage';

function expectLivePageUsesFullWidth(container: HTMLElement) {
  const root = container.firstElementChild as HTMLElement | null;
  expect(root).toBeTruthy();
  expect(root?.className).toMatch(/\bw-full\b/);
  expect(root?.className).not.toMatch(/max-w-|mx-auto/);
}

function listItem(
  overrides: Partial<{
    serviceCode: string;
    displayName: string;
    outcomeKind: string;
    outcomeNotes: string;
    reservationFee: Record<string, unknown>;
    scheduling: string;
    initiatorRoles: string[];
    customerCanInitiate: boolean;
    agentCanInitiate: boolean;
    businessOwnerParticipates: boolean;
  }> = {}
) {
  return {
    serviceCode: 'cashPickup',
    displayName: 'Cash Pickup',
    catalogSource: 'PHASE1_SERVICE_MODES',
    modeDefinitionSource: 'server_owned_code',
    initiatorRoles: ['customer', 'agent'],
    customerCanInitiate: true,
    agentCanInitiate: false,
    businessOwnerParticipates: false,
    scheduling: 'now_or_later',
    requestOrTransactionTypes: {
      status: 'defined',
      values: ['deposit', 'withdrawal', 'purchase'],
      reason: null,
    },
    outcomeKind: 'request_requiring_completion',
    outcomeNotes:
      'Customer completion settles the hold. Not settled by Agent confirmation alone.',
    reservationFee: {
      status: 'configured',
      source: 'config/reservationFees + reservation_fee_calculator.ts',
      reason: 'Live rates loaded on getAdminServiceMode.',
    },
    durableIdentifiers: 'customers/{uid}/requests/{requestId}',
    ...overrides,
  };
}

const walkIn = listItem({
  serviceCode: 'walkIn',
  displayName: 'Walk-In',
  outcomeKind: 'recorded_agent_assertion',
  outcomeNotes:
    'Creates an Agent Walk-In record with status recorded. This is an assertion, not provider-verified completion.',
  reservationFee: {
    status: 'not_applicable',
    source: 'server_owned_code',
    reason: 'No reservation fee for this mode.',
  },
  scheduling: 'immediate',
  initiatorRoles: ['agent'],
  customerCanInitiate: false,
  agentCanInitiate: true,
});

const peer = listItem({
  serviceCode: 'peerCashFloat',
  displayName: 'Peer Cash / Float',
  outcomeKind: 'liquidity_request_with_receipts',
  outcomeNotes:
    'Agent-to-Agent liquidity request with dual receipt attestations.',
  reservationFee: {
    status: 'not_applicable',
    source: 'server_owned_code',
    reason: 'No reservation fee for this mode.',
  },
  scheduling: 'immediate',
  initiatorRoles: ['agent'],
  customerCanInitiate: false,
  agentCanInitiate: true,
});

const owner = listItem({
  serviceCode: 'ownerCashFloat',
  displayName: 'Owner Cash / Float',
  outcomeKind: 'liquidity_request_with_receipts',
  outcomeNotes:
    'Owner approve/reject/fulfil and Agent receipt are attestations.',
  reservationFee: {
    status: 'not_applicable',
    source: 'server_owned_code',
    reason: 'No reservation fee for this mode.',
  },
  scheduling: 'owner_review_then_fulfil',
  initiatorRoles: ['agent', 'business_owner'],
  customerCanInitiate: false,
  agentCanInitiate: true,
  businessOwnerParticipates: true,
});

function detailConfigured() {
  const base = listItem();
  return {
    ...base,
    primaryModules: ['customer_request_confirm.ts'],
    reservationFee: {
      status: 'configured',
      source: 'config/reservationFees',
      reason: null,
    },
    reservationFeeDetails: {
      status: 'configured',
      source: 'config/reservationFees',
      reason: null,
      currency: 'ZMW',
      percentageRatePercent: 1.2,
      timeRatePerMinuteZmw: 0.1,
      flatComponentZmw: 20,
      agentVisibleSharePercent: 40,
      formulaSummary: 'totalNgwee = roundHalfUp…',
      walletHoldRule: 'On Customer confirm: createHold…',
    },
  };
}

function detailUnavailableFee() {
  const base = listItem();
  return {
    ...base,
    primaryModules: ['customer_request_confirm.ts'],
    reservationFee: {
      status: 'unavailable',
      source: 'config/reservationFees',
      reason: 'Reservation fee configuration could not be loaded.',
    },
    reservationFeeDetails: {
      status: 'unavailable',
      source: 'config/reservationFees',
      reason: 'Reservation fee configuration could not be loaded.',
      currency: null,
      percentageRatePercent: null,
      timeRatePerMinuteZmw: null,
      flatComponentZmw: null,
      agentVisibleSharePercent: null,
      formulaSummary: 'totalNgwee = roundHalfUp…',
      walletHoldRule: 'On Customer confirm: createHold…',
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
  mockListPage.mockReset();
  mockGetMode.mockReset();
  mockSaveServiceMode.mockReset();
  mockGetStored.mockReset();
  mockListPage.mockResolvedValue({
    serviceModes: [listItem(), walkIn, owner, peer],
    nextPageToken: null,
  });
  mockGetMode.mockResolvedValue({ serviceMode: detailConfigured() });
  mockGetStored.mockReturnValue([]);
});

describe('live Super Admin Service Modes (22Y)', () => {
  it('loads list via listAdminServiceModes and supports Load more + navigation', async () => {
    mockListPage
      .mockResolvedValueOnce({
        serviceModes: [listItem()],
        nextPageToken: 'page-2',
      })
      .mockResolvedValueOnce({
        serviceModes: [walkIn],
        nextPageToken: null,
      });

    const { container } = render(
      <MemoryRouter initialEntries={['/super-admin/configuration/service-modes']}>
        <Routes>
          <Route
            path="/super-admin/configuration/service-modes"
            element={<ServiceModesPage />}
          />
          <Route
            path="/super-admin/configuration/service-modes/:serviceId"
            element={<ServiceModeDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('cashPickup')).toBeTruthy();
    });
    expectLivePageUsesFullWidth(container);
    expect(
      screen.getByText(/not provider settlement or wallet transfer/i)
    ).toBeTruthy();
    expect(screen.getByText(/Request requiring completion/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Export|Activate|Deactivate/i })).toBeNull();
    expect(screen.queryByText(/^Cash Delivery$/)).toBeNull();
    expect(screen.queryByText(/TB-SVC-/)).toBeNull();
    expect(mockSaveServiceMode).not.toHaveBeenCalled();
    expect(mockGetStored).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Load more/i }));
    await waitFor(() => {
      expect(screen.getByText('walkIn')).toBeTruthy();
    });
    expect(mockListPage).toHaveBeenLastCalledWith({
      pageSize: 20,
      pageToken: 'page-2',
    });

    fireEvent.click(screen.getByText('cashPickup'));
    await waitFor(() => {
      expect(mockGetMode).toHaveBeenCalledWith('cashPickup');
    });
    expect(screen.getByRole('heading', { name: 'Cash Pickup' })).toBeTruthy();
  });

  it('shows four mode meanings and Cash Pickup fee configured vs unavailable', async () => {
    render(
      <MemoryRouter initialEntries={['/super-admin/configuration/service-modes']}>
        <ServiceModesPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('cashPickup')).toBeTruthy();
    });
    expect(screen.getByText('walkIn')).toBeTruthy();
    expect(screen.getByText('peerCashFloat')).toBeTruthy();
    expect(screen.getByText('ownerCashFloat')).toBeTruthy();
    expect(screen.getByText('Recorded Agent assertion')).toBeTruthy();
    expect(screen.getAllByText('Liquidity request with receipts').length).toBe(
      2
    );
    cleanup();

    mockGetMode.mockResolvedValueOnce({ serviceMode: detailConfigured() });
    const configured = render(
      <MemoryRouter
        initialEntries={['/super-admin/configuration/service-modes/cashPickup']}
      >
        <Routes>
          <Route
            path="/super-admin/configuration/service-modes/:serviceId"
            element={<ServiceModeDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText(/config\/reservationFees/i)).toBeTruthy();
    });
    expectLivePageUsesFullWidth(configured.container);
    expect(
      screen.getByText(/Not provider settlement or a wallet transfer/i)
    ).toBeTruthy();
    expect(screen.getByText(/1\.2%/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Edit fee|Save fee/i })).toBeNull();
    cleanup();

    mockGetMode.mockResolvedValueOnce({
      serviceMode: detailUnavailableFee(),
    });
    render(
      <MemoryRouter
        initialEntries={['/configuration/service-modes/cashPickup']}
      >
        <Routes>
          <Route
            path="/configuration/service-modes/:serviceId"
            element={<ServiceModeDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Unavailable — no invented zero rates/i)
      ).toBeTruthy();
    });
    expect(screen.queryByText(/^0%$/)).toBeNull();
  });

  it('rejects unknown legacy TB-SVC detail codes as not found', async () => {
    mockGetMode.mockRejectedValueOnce({
      kind: 'not_found',
      message: 'Service mode not found.',
    });
    const { container } = render(
      <MemoryRouter
        initialEntries={[
          '/super-admin/configuration/service-modes/TB-SVC-CP-001',
        ]}
      >
        <Routes>
          <Route
            path="/super-admin/configuration/service-modes/:serviceId"
            element={<ServiceModeDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Service mode not found/i })
      ).toBeTruthy();
    });
    expectLivePageUsesFullWidth(container);
    expect(mockGetMode).toHaveBeenCalledWith('TB-SVC-CP-001');
  });

  it('discards stale list responses after session key changes', async () => {
    let resolveList: (value: unknown) => void = () => undefined;
    mockListPage.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveList = resolve;
        })
    );

    const { rerender } = render(
      <MemoryRouter initialEntries={['/super-admin/configuration/service-modes']}>
        <ServiceModesPage />
      </MemoryRouter>
    );

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'sa-uid-2',
    };
    mockListPage.mockResolvedValueOnce({
      serviceModes: [walkIn],
      nextPageToken: null,
    });
    rerender(
      <MemoryRouter initialEntries={['/super-admin/configuration/service-modes']}>
        <ServiceModesPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('walkIn')).toBeTruthy();
    });

    resolveList({ serviceModes: [listItem()], nextPageToken: null });
    await waitFor(() => {
      expect(screen.getByText('walkIn')).toBeTruthy();
    });
    expect(screen.queryByText('cashPickup')).toBeNull();
  });

  it('preserves demo gate and never writes mock service modes on live', async () => {
    render(
      <MemoryRouter initialEntries={['/super-admin/configuration/service-modes']}>
        <ServiceModesPage />
      </MemoryRouter>
    );
    await waitFor(() => expect(mockListPage).toHaveBeenCalled());
    expect(mockSaveServiceMode).not.toHaveBeenCalled();
    expect(mockGetStored).not.toHaveBeenCalled();

    const { isLiveFirebaseSuperAdminSession } = await import(
      '../auth/liveSuperAdminSession'
    );
    expect(
      isLiveFirebaseSuperAdminSession({
        role: 'super_admin',
        authSource: 'local',
      })
    ).toBe(false);
  });
});
