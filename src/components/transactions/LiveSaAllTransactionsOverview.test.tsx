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
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { AdminAllTransactionsBusinessRow } from '../../types/adminAllTransactionsBusinessRows';

const mockListRows = vi.fn();
const mockKpis = vi.fn();
const mockDownload = vi.fn();

vi.mock('../../services/adminAllTransactionsBusinessRowsService', () => ({
  listAdminAllTransactionsBusinessRowsPage: (...args: unknown[]) =>
    mockListRows(...args),
}));

vi.mock('../../services/adminAllTransactionsBusinessKpisService', () => ({
  getAdminAllTransactionsBusinessKpis: (...args: unknown[]) => mockKpis(...args),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: {
      uid: 'sa-1',
      role: 'super_admin',
      authSource: 'firebase',
    },
  }),
}));

vi.mock('../../utils/adminAllTransactionsBusinessRowsExport', async () => {
  const actual = await vi.importActual<
    typeof import('../../utils/adminAllTransactionsBusinessRowsExport')
  >('../../utils/adminAllTransactionsBusinessRowsExport');
  return {
    ...actual,
    downloadAdminAllTransactionsExportFile: (...args: unknown[]) =>
      mockDownload(...args),
  };
});

import { LiveSaAllTransactionsOverview } from './LiveSaAllTransactionsOverview';
import {
  ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_WALK_IN,
} from '../../types/adminAllTransactionsBusinessRows';
import {
  ADMIN_ALL_TXN_KPI_CP_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_CP_AMOUNT_NOTE,
} from '../../types/adminAllTransactionsBusinessKpis';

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
    sourceCount: { state: 'complete', count: 2 },
    sourceAmount: {
      state: 'complete',
      amountNgwee: 150000,
      amount: '1500.00',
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

function page(businesses: AdminAllTransactionsBusinessRow[], nextPageToken: string | null = null) {
  return {
    source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
    fromDate: '2026-08-01',
    toDate: '2026-08-14',
    timeZone: 'Africa/Lusaka',
    dateField: 'completedAtIso',
    amountField: 'reservationAmountNgwee',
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

function LocationProbe() {
  const location = useLocation();
  return (
    <div data-testid="location">
      {location.pathname}
      {location.search}
    </div>
  );
}

function renderOverview(
  props: React.ComponentProps<typeof LiveSaAllTransactionsOverview> = {}
) {
  return render(
    <MemoryRouter initialEntries={['/super-admin/transactions/all']}>
      <Routes>
        <Route
          path="/super-admin/transactions/all"
          element={
            <>
              <LiveSaAllTransactionsOverview {...props} />
              <LocationProbe />
            </>
          }
        />
      </Routes>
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
  mockListRows.mockResolvedValue(page([row()]));
  mockKpis.mockResolvedValue({
    source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
    fromDate: '2026-08-01',
    toDate: '2026-08-14',
    timeZone: 'Africa/Lusaka',
    transactionType: null,
    requestType: null,
    status: null,
    dateField: 'completedAtIso',
    countKind: 'completed',
    amountField: 'reservationAmountNgwee',
    amountLabel: ADMIN_ALL_TXN_KPI_CP_AMOUNT_LABEL,
    amountNote: ADMIN_ALL_TXN_KPI_CP_AMOUNT_NOTE,
    directoryOrder: 'activatedAtIsoDescBusinessIdDesc',
    scanDirectoryDocumentLimit: 500,
    scanMatchingDocumentLimit: 2000,
    scanDocumentLimitPerBusiness: 500,
    scanRequestDocumentLimit: 2500,
    scanDeadlineMs: 45000,
    eligibleBusinessCount: null,
    sourceCount: unavailableCount('unavailable'),
    sourceAmount: unavailableAmount('unavailable'),
    excludedUnmappableCount: null,
    totalTransactions: unavailableCount('unavailable'),
    pendingOrProcessing: unavailableCount('unavailable'),
    failedOrCancelled: unavailableCount('unavailable'),
  });
});

describe('LiveSaAllTransactionsOverview', () => {
  it('does not list Businesses until both Lusaka dates are selected', async () => {
    renderOverview();
    expect(screen.getByText('Select From and To dates')).toBeTruthy();
    expect(mockListRows).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/from date \(Africa\/Lusaka\)/i), {
      target: { value: '2026-08-01' },
    });
    expect(mockListRows).not.toHaveBeenCalled();
  });

  it('rejects a span longer than 93 inclusive days', async () => {
    renderOverview();
    fireEvent.change(screen.getByLabelText(/from date \(Africa\/Lusaka\)/i), {
      target: { value: '2026-01-01' },
    });
    fireEvent.change(screen.getByLabelText(/to date \(Africa\/Lusaka\)/i), {
      target: { value: '2026-04-04' },
    });
    expect(screen.getByText('Date range must be at most 93 days.')).toBeTruthy();
    expect(mockListRows).not.toHaveBeenCalled();
  });

  it('renders one row per Business including zero and unavailable scans', async () => {
    mockListRows.mockResolvedValue(
      page([
        row({
          sourceCount: { state: 'complete', count: 0 },
          sourceAmount: {
            state: 'complete',
            amountNgwee: 0,
            amount: '0.00',
            currency: 'ZMW',
          },
        }),
        row({
          businessId: 'TB-BIZ-000002',
          name: 'Suspended Desk',
          status: 'Suspended',
          ownerName: null,
          registeredAgentCount: unavailableCount('roster unavailable'),
          sourceCount: unavailableCount('scan overflow'),
          sourceAmount: unavailableAmount('scan overflow'),
        }),
      ])
    );
    renderOverview();
    await setDates();
    await waitFor(() => {
      expect(screen.getByText('Cairo Agency')).toBeTruthy();
    });
    expect(screen.getByText('TB-BIZ-000001')).toBeTruthy();
    expect(screen.getByText('Amina Banda')).toBeTruthy();
    expect(screen.getByText('3 Agents')).toBeTruthy();
    expect(screen.getByText('0')).toBeTruthy();
    expect(screen.getByText('ZMW 0.00')).toBeTruthy();
    expect(screen.getByText('Suspended Desk')).toBeTruthy();
    const suspendedRow = screen.getByText('Suspended Desk').closest('tr');
    expect(suspendedRow?.textContent).toContain('Suspended');
    expect(suspendedRow?.textContent).toContain('—');
    expect(suspendedRow?.textContent).not.toMatch(/\b0\b/);
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(screen.queryByText(/online/i)).toBeNull();
    expect(screen.queryByText(/Total Volume/i)).toBeNull();
    expect(screen.queryByText(/settled/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Export' })).toBeTruthy();
    expect(screen.getByTestId('live-sa-kpi-total').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-value').textContent).toBe('—');
    expect(screen.queryByText(/All Transaction Types/i)).toBeNull();
    expect(screen.queryByLabelText(/vendor/i)).toBeNull();
  });

  it('shows only source-supported type filters and maps them onto the listing request', async () => {
    renderOverview();
    await setDates();
    await waitFor(() => expect(mockListRows).toHaveBeenCalled());
    expect(screen.queryByLabelText(/Walk-In transaction type/i)).toBeNull();
    expect(screen.queryByLabelText(/Cash\/Float request type/i)).toBeNull();

    fireEvent.change(screen.getByLabelText('All Transactions source'), {
      target: { value: ADMIN_ALL_TXN_SOURCE_WALK_IN },
    });
    await waitFor(() => {
      expect(screen.getByLabelText(/Walk-In transaction type/i)).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText(/Walk-In transaction type/i), {
      target: { value: 'withdrawal' },
    });
    await waitFor(() => {
      expect(mockListRows).toHaveBeenLastCalledWith(
        expect.objectContaining({
          source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
          transactionType: 'withdrawal',
          requestType: null,
          pageToken: null,
        })
      );
    });
    expect(screen.getAllByText('Recorded').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('All Transactions source'), {
      target: { value: ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT },
    });
    await waitFor(() => {
      expect(screen.getByLabelText(/Cash\/Float request type/i)).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText(/Cash\/Float request type/i), {
      target: { value: 'float' },
    });
    await waitFor(() => {
      expect(mockListRows).toHaveBeenLastCalledWith(
        expect.objectContaining({
          source: ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
          requestType: 'float',
          transactionType: null,
        })
      );
    });

    fireEvent.change(screen.getByLabelText('All Transactions source'), {
      target: { value: ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT },
    });
    await waitFor(() => {
      expect(mockListRows).toHaveBeenLastCalledWith(
        expect.objectContaining({
          source: ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
        })
      );
    });
  });

  it('keeps pagination server-driven and resets it when a filter changes', async () => {
    mockListRows
      .mockResolvedValueOnce(page([row()], 'page-2'))
      .mockResolvedValueOnce(
        page(
          [
            row({
              businessId: 'TB-BIZ-000010',
              name: 'Page Two Agency',
            }),
          ],
          null
        )
      )
      .mockResolvedValue(page([row()]));
    renderOverview();
    await setDates();
    await waitFor(() => {
      expect(screen.getByText('Cairo Agency')).toBeTruthy();
    });
    fireEvent.click(screen.getByLabelText('Next Business page'));
    await waitFor(() => {
      expect(mockListRows).toHaveBeenLastCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
    });
    expect(screen.getByText('Page Two Agency')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Business account status'), {
      target: { value: 'Suspended' },
    });
    await waitFor(() => {
      expect(mockListRows).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: 'Suspended',
          pageToken: null,
        })
      );
    });
    expect(screen.getByText('Page 1')).toBeTruthy();
  });

  it('ignores a stale listing response after the filters change', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockListRows.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    mockListRows.mockResolvedValueOnce(
      page([
        row({
          businessId: 'TB-BIZ-000009',
          name: 'Fresh Agency',
        }),
      ])
    );
    renderOverview();
    await setDates();
    fireEvent.change(screen.getByLabelText('All Transactions source'), {
      target: { value: ADMIN_ALL_TXN_SOURCE_WALK_IN },
    });
    await waitFor(() => {
      expect(screen.getByText('Fresh Agency')).toBeTruthy();
    });
    resolveFirst(
      page([
        row({
          name: 'Stale Agency',
        }),
      ])
    );
    await waitFor(() => {
      expect(screen.queryByText('Stale Agency')).toBeNull();
    });
    expect(screen.getByText('Fresh Agency')).toBeTruthy();
  });

  it('opens a Business-scoped source view with the same dates and type filters', async () => {
    renderOverview();
    fireEvent.change(screen.getByLabelText('All Transactions source'), {
      target: { value: ADMIN_ALL_TXN_SOURCE_WALK_IN },
    });
    await setDates();
    await waitFor(() => {
      expect(screen.getByLabelText(/Walk-In transaction type/i)).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText(/Walk-In transaction type/i), {
      target: { value: 'purchase' },
    });
    await waitFor(() => {
      expect(screen.getByText('Cairo Agency')).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /View Details/i }));
    await waitFor(() => {
      expect(screen.getByTestId('location').textContent).toContain(
        'source=walk_in'
      );
    });
    const location = screen.getByTestId('location').textContent || '';
    expect(location).toContain('businessId=TB-BIZ-000001');
    expect(location).toContain('fromDate=2026-08-01');
    expect(location).toContain('toDate=2026-08-14');
    expect(location).toContain('transactionType=purchase');
    expect(location).not.toContain('/businesses/');
  });

  it('keeps Export disabled until both Lusaka dates are valid', async () => {
    renderOverview();
    expect(screen.getByRole('button', { name: 'Export' })).toHaveProperty(
      'disabled',
      true
    );
    await setDates();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Export' })).toHaveProperty(
        'disabled',
        false
      );
    });
  });

  it('exports every listing page for the frozen filters', async () => {
    mockListRows.mockImplementation(async (input: { pageToken?: string | null; pageSize?: number }) => {
      if (input.pageSize === 20 && input.pageToken === 'export-2') {
        return page(
          [
            row({
              businessId: 'TB-BIZ-000002',
              name: 'Second Agency',
            }),
          ],
          null
        );
      }
      if (input.pageSize === 20) {
        return page([row()], 'export-2');
      }
      return page([row()]);
    });
    renderOverview();
    await setDates();
    await waitFor(() => {
      expect(screen.getByText('Cairo Agency')).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'CSV' }));
    await waitFor(() => {
      expect(mockDownload).toHaveBeenCalledTimes(1);
    });
    const file = mockDownload.mock.calls[0][0] as { bytes: Uint8Array };
    const csv = new TextDecoder().decode(file.bytes);
    expect(csv).toContain('Cairo Agency');
    expect(csv).toContain('Second Agency');
    expect(mockListRows).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 20, pageToken: 'export-2' })
    );
  });

  it('does not download a file when export stops on an unavailable row', async () => {
    mockListRows.mockImplementation(async (input: { pageSize?: number }) => {
      if (input.pageSize === 20) {
        return page([
          row({
            sourceCount: unavailableCount('scan overflow'),
          }),
        ]);
      }
      return page([row()]);
    });
    renderOverview();
    await setDates();
    await waitFor(() => {
      expect(screen.getByText('Cairo Agency')).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'PDF' }));
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeTruthy();
    });
    expect(screen.getByText(/unavailable/i)).toBeTruthy();
    expect(mockDownload).not.toHaveBeenCalled();
  });
});
