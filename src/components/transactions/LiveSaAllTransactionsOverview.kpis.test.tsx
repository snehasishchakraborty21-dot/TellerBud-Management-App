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
import type { AdminAllTransactionsBusinessRow } from '../../types/adminAllTransactionsBusinessRows';
import {
  ADMIN_ALL_TXN_KPI_CP_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_CP_AMOUNT_NOTE,
  ADMIN_ALL_TXN_KPI_OWNER_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_OWNER_AMOUNT_NOTE,
  ADMIN_ALL_TXN_KPI_PEER_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_PEER_AMOUNT_NOTE,
  ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_NOTE,
} from '../../types/adminAllTransactionsBusinessKpis';

const mockListRows = vi.fn();
const mockKpis = vi.fn();
const authState = vi.hoisted(() => ({
  currentUser: {
    uid: 'sa-1',
    role: 'super_admin',
    authSource: 'firebase' as 'firebase' | 'local',
  },
}));

vi.mock('../../services/adminAllTransactionsBusinessRowsService', () => ({
  listAdminAllTransactionsBusinessRowsPage: (...args: unknown[]) =>
    mockListRows(...args),
}));

vi.mock('../../services/adminAllTransactionsBusinessKpisService', () => ({
  getAdminAllTransactionsBusinessKpis: (...args: unknown[]) => mockKpis(...args),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { LiveSaAllTransactionsOverview } from './LiveSaAllTransactionsOverview';
import {
  ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_WALK_IN,
} from '../../types/adminAllTransactionsBusinessRows';

const unavailableCount = (reason = 'unavailable') => ({
  state: 'unavailable' as const,
  reason,
});
const unavailableAmount = (reason = 'unavailable') => ({
  state: 'unavailable' as const,
  reason,
});

function row(
  overrides: Partial<AdminAllTransactionsBusinessRow> = {}
): AdminAllTransactionsBusinessRow {
  return {
    businessId: 'TB-BIZ-000001',
    name: 'Cairo Agency',
    status: 'Active',
    ownerPublicId: 'TB-OWN-000001',
    ownerName: 'Amina Banda',
    ownerEmail: null,
    registeredAgentCount: { state: 'complete', count: 3 },
    agentsOnline: unavailableCount('online unavailable'),
    sourceCountKind: 'completed',
    sourceCount: { state: 'complete', count: 99 },
    sourceAmount: {
      state: 'complete',
      amountNgwee: 9900000,
      amount: '99000.00',
      currency: 'ZMW',
    },
    excludedUnmappableCount: 0,
    mixedTransactionCount: unavailableCount(),
    mixedTransactionValue: unavailableAmount(),
    pendingOrProcessing: unavailableCount(),
    failedOrCancelled: unavailableCount(),
    lastActivity: { state: 'unavailable', reason: 'unavailable' },
    ...overrides,
  };
}

function listingPage(
  source: string,
  businesses: AdminAllTransactionsBusinessRow[],
  nextPageToken: string | null = null
) {
  const walkIn = source === ADMIN_ALL_TXN_SOURCE_WALK_IN;
  return {
    source,
    fromDate: '2026-08-01',
    toDate: '2026-08-14',
    timeZone: 'Africa/Lusaka',
    dateField: walkIn ? 'recordedAtIso' : 'completedAtIso',
    amountField:
      source === ADMIN_ALL_TXN_SOURCE_CASH_PICKUP
        ? 'reservationAmountNgwee'
        : 'amountNgwee',
    amountNote: 'note',
    transactionType: null,
    requestType: null,
    status: null,
    pageSize: 10,
    directoryOrder: 'activatedAtIsoDescBusinessIdDesc',
    scanDocumentLimitPerBusiness: 500,
    scanDocumentLimitPerRequest: 2000,
    scanDeadlineMs: 45000,
    agentsOnline: unavailableCount(),
    mixedTransactionCount: unavailableCount(),
    mixedTransactionValue: unavailableAmount(),
    pendingOrProcessing: unavailableCount(),
    failedOrCancelled: unavailableCount(),
    lastActivity: { state: 'unavailable', reason: 'unavailable' },
    businesses,
    nextPageToken,
  };
}

function kpiResponse(
  source: string,
  overrides: Record<string, unknown> = {}
) {
  const walkIn = source === ADMIN_ALL_TXN_SOURCE_WALK_IN;
  const cashPickup = source === ADMIN_ALL_TXN_SOURCE_CASH_PICKUP;
  const peer = source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT;
  return {
    source,
    fromDate: '2026-08-01',
    toDate: '2026-08-14',
    timeZone: 'Africa/Lusaka',
    transactionType: null,
    requestType: null,
    status: null,
    dateField: walkIn ? 'recordedAtIso' : 'completedAtIso',
    countKind: walkIn ? 'recorded' : 'completed',
    amountField: cashPickup ? 'reservationAmountNgwee' : 'amountNgwee',
    amountLabel: cashPickup
      ? ADMIN_ALL_TXN_KPI_CP_AMOUNT_LABEL
      : walkIn
        ? ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_LABEL
        : peer
          ? ADMIN_ALL_TXN_KPI_PEER_AMOUNT_LABEL
          : ADMIN_ALL_TXN_KPI_OWNER_AMOUNT_LABEL,
    amountNote: cashPickup
      ? ADMIN_ALL_TXN_KPI_CP_AMOUNT_NOTE
      : walkIn
        ? ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_NOTE
        : peer
          ? ADMIN_ALL_TXN_KPI_PEER_AMOUNT_NOTE
          : ADMIN_ALL_TXN_KPI_OWNER_AMOUNT_NOTE,
    directoryOrder: 'activatedAtIsoDescBusinessIdDesc',
    scanDirectoryDocumentLimit: 500,
    scanMatchingDocumentLimit: 2000,
    scanDocumentLimitPerBusiness: 500,
    scanRequestDocumentLimit: 2500,
    scanDeadlineMs: 45000,
    eligibleBusinessCount: 1,
    sourceCount: { state: 'complete', count: 7 },
    sourceAmount: {
      state: 'complete',
      amountNgwee: 250000,
      amount: '2500.00',
      currency: 'ZMW',
    },
    excludedUnmappableCount: 0,
    totalTransactions: unavailableCount('total unavailable'),
    pendingOrProcessing: unavailableCount('pending unavailable'),
    failedOrCancelled: unavailableCount('failed unavailable'),
    ...overrides,
  };
}

function renderOverview() {
  return render(
    <MemoryRouter>
      <LiveSaAllTransactionsOverview />
    </MemoryRouter>
  );
}

async function setDates() {
  fireEvent.change(screen.getByLabelText(/from date \(Africa\/Lusaka\)/i), {
    target: { value: '2026-08-01' },
  });
  fireEvent.change(screen.getByLabelText(/to date \(Africa\/Lusaka\)/i), {
    target: { value: '2026-08-14' },
  });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    uid: 'sa-1',
    role: 'super_admin',
    authSource: 'firebase',
  };
  mockListRows.mockResolvedValue(
    listingPage(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, [row()])
  );
  mockKpis.mockImplementation(async (input: { source: string }) =>
    kpiResponse(input.source)
  );
});

describe('LiveSaAllTransactionsOverview KPIs', () => {
  it('does not fetch KPIs until both Lusaka dates are valid', async () => {
    renderOverview();
    expect(mockKpis).not.toHaveBeenCalled();
    expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('—');
    fireEvent.change(screen.getByLabelText(/from date \(Africa\/Lusaka\)/i), {
      target: { value: '2026-01-01' },
    });
    fireEvent.change(screen.getByLabelText(/to date \(Africa\/Lusaka\)/i), {
      target: { value: '2026-04-04' },
    });
    expect(mockKpis).not.toHaveBeenCalled();
    expect(screen.getByTestId('live-sa-kpi-value').textContent).toBe('—');
  });

  it('maps the same source, dates, type, and status as the visible listing', async () => {
    renderOverview();
    await setDates();
    await waitFor(() => expect(mockKpis).toHaveBeenCalled());
    expect(mockKpis).toHaveBeenLastCalledWith({
      source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      transactionType: null,
      requestType: null,
      status: null,
    });
    expect(mockKpis.mock.calls.at(-1)?.[0]).not.toHaveProperty('businessId');
    expect(mockKpis.mock.calls.at(-1)?.[0]).not.toHaveProperty('pageSize');
    expect(mockKpis.mock.calls.at(-1)?.[0]).not.toHaveProperty('pageToken');

    fireEvent.change(screen.getByLabelText('All Transactions source'), {
      target: { value: ADMIN_ALL_TXN_SOURCE_WALK_IN },
    });
    await waitFor(() => {
      expect(mockKpis).toHaveBeenLastCalledWith(
        expect.objectContaining({
          source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
          transactionType: null,
          requestType: null,
        })
      );
    });
    fireEvent.change(screen.getByLabelText(/Walk-In transaction type/i), {
      target: { value: 'purchase' },
    });
    fireEvent.change(screen.getByLabelText('Business account status'), {
      target: { value: 'Suspended' },
    });
    await waitFor(() => {
      expect(mockKpis).toHaveBeenLastCalledWith({
        source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
        transactionType: 'purchase',
        requestType: null,
        status: 'Suspended',
      });
    });

    fireEvent.change(screen.getByLabelText('All Transactions source'), {
      target: { value: ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT },
    });
    await waitFor(() => {
      expect(screen.getByLabelText(/Cash\/Float request type/i)).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText(/Cash\/Float request type/i), {
      target: { value: 'float' },
    });
    fireEvent.change(screen.getByLabelText('Business account status'), {
      target: { value: 'Active' },
    });
    await waitFor(() => {
      expect(mockKpis).toHaveBeenLastCalledWith({
        source: ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
        transactionType: null,
        requestType: 'float',
        status: 'Active',
      });
    });

    fireEvent.change(screen.getByLabelText('All Transactions source'), {
      target: { value: ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT },
    });
    await waitFor(() => {
      expect(mockKpis).toHaveBeenLastCalledWith(
        expect.objectContaining({
          source: ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
          requestType: null,
          transactionType: null,
        })
      );
    });
  });

  it('shows complete sourceCount and sourceAmount and never listing-row totals', async () => {
    renderOverview();
    await setDates();
    await waitFor(() => {
      expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('7');
    });
    expect(screen.getByTestId('live-sa-kpi-value').textContent).toBe(
      'ZMW 2,500.00'
    );
    expect(screen.getByTestId('live-sa-kpi-total').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-pending').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-failed').textContent).toBe('—');
    expect(screen.getByText('Cairo Agency')).toBeTruthy();
    expect(screen.getByTestId('live-sa-kpi-completed').textContent).not.toBe(
      '99'
    );
    expect(screen.getByTestId('live-sa-kpi-value').textContent).not.toMatch(
      /99,?000/
    );
    expect(screen.getByText(ADMIN_ALL_TXN_KPI_CP_AMOUNT_LABEL)).toBeTruthy();
    expect(screen.queryByText('Total Transaction Value')).toBeNull();
    expect(screen.queryByText(/settled volume/i)).toBeNull();
    expect(screen.queryByText(ADMIN_ALL_TXN_KPI_CP_AMOUNT_NOTE)).toBeNull();
  });

  it('displays a complete zero as 0 and ZMW 0.00', async () => {
    mockKpis.mockResolvedValue(
      kpiResponse(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, {
        eligibleBusinessCount: 0,
        sourceCount: { state: 'complete', count: 0 },
        sourceAmount: {
          state: 'complete',
          amountNgwee: 0,
          amount: '0.00',
          currency: 'ZMW',
        },
      })
    );
    renderOverview();
    await setDates();
    await waitFor(() => {
      expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('0');
    });
    expect(screen.getByTestId('live-sa-kpi-value').textContent).toBe('ZMW 0.00');
    expect(screen.getByTestId('live-sa-kpi-total').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-pending').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-failed').textContent).toBe('—');
  });

  it('keeps Total, Pending, and Failed dashed when a new complete response is supplied', async () => {
    mockKpis.mockResolvedValue(
      kpiResponse(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, {
        dateMeaning: 'currentStatusEnteredDuringWindow',
        totalTransactions: { state: 'complete', count: 9 },
        pendingOrProcessing: { state: 'complete', count: 2 },
        failedOrCancelled: { state: 'complete', count: 1 },
      })
    );
    renderOverview();
    await setDates();
    await waitFor(() => {
      expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('7');
    });
    expect(screen.getByTestId('live-sa-kpi-value').textContent).toBe(
      'ZMW 2,500.00'
    );
    expect(screen.getByTestId('live-sa-kpi-total').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-pending').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-failed').textContent).toBe('—');
    expect(screen.queryByText('9')).toBeNull();
  });

  it('labels Walk-In as Recorded and uses source-specific Cash/Float amount labels', async () => {
    renderOverview();
    fireEvent.change(screen.getByLabelText('All Transactions source'), {
      target: { value: ADMIN_ALL_TXN_SOURCE_WALK_IN },
    });
    await setDates();
    await waitFor(() => {
      expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('7');
    });
    expect(screen.getByLabelText(/Recorded: 7/)).toBeTruthy();
    expect(screen.getByText(ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_LABEL)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('All Transactions source'), {
      target: { value: ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT },
    });
    await waitFor(() => {
      expect(screen.getByText(ADMIN_ALL_TXN_KPI_PEER_AMOUNT_LABEL)).toBeTruthy();
    });
    expect(screen.queryByText(/settled/i)).toBeNull();
    expect(screen.queryByText(/revenue/i)).toBeNull();
    expect(screen.queryByText(/wallet transfer/i)).toBeNull();

    fireEvent.change(screen.getByLabelText('All Transactions source'), {
      target: { value: ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT },
    });
    await waitFor(() => {
      expect(screen.getByText(ADMIN_ALL_TXN_KPI_OWNER_AMOUNT_LABEL)).toBeTruthy();
    });
    expect(screen.queryByText(/settled volume/i)).toBeNull();
  });

  it('shows dashes for unavailable, overflow, invalid, and error responses', async () => {
    mockKpis.mockResolvedValue(
      kpiResponse(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, {
        eligibleBusinessCount: null,
        sourceCount: unavailableCount('scan overflow'),
        sourceAmount: unavailableAmount('scan overflow'),
        excludedUnmappableCount: null,
      })
    );
    renderOverview();
    await setDates();
    await waitFor(() => expect(mockKpis).toHaveBeenCalled());
    expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-value').textContent).toBe('—');

    mockKpis.mockRejectedValue({ kind: 'service_unavailable', message: 'timeout' });
    fireEvent.click(screen.getByRole('button', { name: /Refresh/i }));
    await waitFor(() => {
      expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('—');
    });
    expect(screen.getByTestId('live-sa-kpi-value').textContent).toBe('—');
    expect(screen.queryByText(/timeout/i)).toBeNull();
  });

  it('ignores a stale KPI response after source, dates, type, status, or session changes', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockKpis.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    mockKpis.mockResolvedValue(
      kpiResponse(ADMIN_ALL_TXN_SOURCE_WALK_IN, {
        sourceCount: { state: 'complete', count: 3 },
        sourceAmount: {
          state: 'complete',
          amountNgwee: 30000,
          amount: '300.00',
          currency: 'ZMW',
        },
      })
    );
    const view = renderOverview();
    await setDates();
    fireEvent.change(screen.getByLabelText('All Transactions source'), {
      target: { value: ADMIN_ALL_TXN_SOURCE_WALK_IN },
    });
    await waitFor(() => {
      expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('3');
    });
    resolveFirst(
      kpiResponse(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, {
        sourceCount: { state: 'complete', count: 88 },
        sourceAmount: {
          state: 'complete',
          amountNgwee: 880000,
          amount: '8800.00',
          currency: 'ZMW',
        },
      })
    );
    await waitFor(() => {
      expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('3');
    });
    expect(screen.queryByText('88')).toBeNull();

    let resolveSession: (value: unknown) => void = () => undefined;
    mockKpis.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSession = resolve;
        })
    );
    mockKpis.mockResolvedValue(
      kpiResponse(ADMIN_ALL_TXN_SOURCE_WALK_IN, {
        sourceCount: { state: 'complete', count: 1 },
        sourceAmount: {
          state: 'complete',
          amountNgwee: 10000,
          amount: '100.00',
          currency: 'ZMW',
        },
      })
    );
    fireEvent.change(screen.getByLabelText(/to date \(Africa\/Lusaka\)/i), {
      target: { value: '2026-08-15' },
    });
    authState.currentUser = {
      uid: 'sa-2',
      role: 'super_admin',
      authSource: 'firebase',
    };
    view.rerender(
      <MemoryRouter>
        <LiveSaAllTransactionsOverview />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('1');
    });
    resolveSession(
      kpiResponse(ADMIN_ALL_TXN_SOURCE_WALK_IN, {
        sourceCount: { state: 'complete', count: 44 },
      })
    );
    await waitFor(() => {
      expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('1');
    });
    expect(screen.queryByText('44')).toBeNull();
  });

  it('keeps listing pagination and export page size unchanged', async () => {
    mockListRows
      .mockResolvedValueOnce(
        listingPage(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, [row()], 'page-2')
      )
      .mockResolvedValueOnce(
        listingPage(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, [
          row({ businessId: 'TB-BIZ-000010', name: 'Page Two Agency' }),
        ])
      )
      .mockResolvedValue(
        listingPage(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, [row()])
      );
    renderOverview();
    await setDates();
    await waitFor(() => {
      expect(screen.getByText('Cairo Agency')).toBeTruthy();
    });
    const kpiCallsAfterFirstPage = mockKpis.mock.calls.length;
    fireEvent.click(screen.getByLabelText('Next Business page'));
    await waitFor(() => {
      expect(mockListRows).toHaveBeenLastCalledWith(
        expect.objectContaining({ pageToken: 'page-2', pageSize: 10 })
      );
    });
    expect(screen.getByText('Page Two Agency')).toBeTruthy();
    expect(mockKpis.mock.calls.length).toBe(kpiCallsAfterFirstPage);
    expect(mockListRows.mock.calls.every((call) => call[0].pageSize === 10)).toBe(
      true
    );
  });
});
