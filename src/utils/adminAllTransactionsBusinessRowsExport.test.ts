import { describe, expect, it, vi } from 'vitest';
import type {
  AdminAllTransactionsBusinessRow,
  ListAdminAllTransactionsBusinessRowsResponse,
} from '../types/adminAllTransactionsBusinessRows';
import {
  ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  ADMIN_ALL_TXN_SOURCE_WALK_IN,
} from '../types/adminAllTransactionsBusinessRows';
import {
  AdminAllTxnExportError,
  buildAdminAllTransactionsExportCsv,
  buildAdminAllTransactionsExportFile,
  buildAdminAllTransactionsExportPdf,
  collectAdminAllTransactionsExportReport,
  escapeCsvCell,
  protectSpreadsheetText,
  type AdminAllTxnExportFilterSnapshot,
} from './adminAllTransactionsBusinessRowsExport';

const snapshot: AdminAllTxnExportFilterSnapshot = {
  source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  fromDate: '2026-08-01',
  toDate: '2026-08-14',
  transactionType: null,
  requestType: null,
  status: null,
};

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
    agentsOnline: { state: 'unavailable', reason: 'online unavailable' },
    sourceCountKind: 'completed',
    sourceCount: { state: 'complete', count: 2 },
    sourceAmount: {
      state: 'complete',
      amountNgwee: 150000,
      amount: '1500.00',
      currency: 'ZMW',
    },
    excludedUnmappableCount: 0,
    mixedTransactionCount: { state: 'unavailable', reason: 'unavailable' },
    mixedTransactionValue: { state: 'unavailable', reason: 'unavailable' },
    pendingOrProcessing: { state: 'unavailable', reason: 'unavailable' },
    failedOrCancelled: { state: 'unavailable', reason: 'unavailable' },
    lastActivity: { state: 'unavailable', reason: 'unavailable' },
    ...overrides,
  };
}

function page(
  businesses: AdminAllTransactionsBusinessRow[],
  nextPageToken: string | null = null,
  overrides: Partial<ListAdminAllTransactionsBusinessRowsResponse> = {}
): ListAdminAllTransactionsBusinessRowsResponse {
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
    pageSize: 20,
    directoryOrder: 'activatedAtIsoDescBusinessIdDesc',
    scanDocumentLimitPerBusiness: 500,
    scanDocumentLimitPerRequest: 2000,
    scanDeadlineMs: 45000,
    agentsOnline: { state: 'unavailable', reason: 'unavailable' },
    mixedTransactionCount: { state: 'unavailable', reason: 'unavailable' },
    mixedTransactionValue: { state: 'unavailable', reason: 'unavailable' },
    pendingOrProcessing: { state: 'unavailable', reason: 'unavailable' },
    failedOrCancelled: { state: 'unavailable', reason: 'unavailable' },
    lastActivity: { state: 'unavailable', reason: 'unavailable' },
    businesses,
    nextPageToken,
    ...overrides,
  };
}

function collect(
  listPage: (
    input: unknown
  ) => Promise<ListAdminAllTransactionsBusinessRowsResponse>,
  extras: Partial<Parameters<typeof collectAdminAllTransactionsExportReport>[0]> = {}
) {
  return collectAdminAllTransactionsExportReport({
    snapshot,
    sessionKey: 'sa-1|super_admin|firebase',
    getSessionKey: () => 'sa-1|super_admin|firebase',
    getCurrentSnapshot: () => snapshot,
    listPage: listPage as never,
    ...extras,
  });
}

describe('collectAdminAllTransactionsExportReport', () => {
  it('fetches consecutive pages with one frozen filter snapshot', async () => {
    const listPage = vi
      .fn()
      .mockResolvedValueOnce(
        page(
          [row({ businessId: 'TB-BIZ-000001', name: 'Page One Agency' })],
          'token-2'
        )
      )
      .mockResolvedValueOnce(
        page(
          [row({ businessId: 'TB-BIZ-000002', name: 'Page Two Agency' })],
          null
        )
      );

    const report = await collect(listPage);
    expect(listPage).toHaveBeenCalledTimes(2);
    expect(listPage).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
        transactionType: null,
        requestType: null,
        status: null,
        pageSize: 20,
        pageToken: null,
      })
    );
    expect(listPage).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ pageToken: 'token-2', pageSize: 20 })
    );
    expect(report.businessCount).toBe(2);
    expect(report.rows.map((item) => item.business)).toEqual([
      'Page One Agency (TB-BIZ-000001)',
      'Page Two Agency (TB-BIZ-000002)',
    ]);
    expect(report.title).toContain('Completed Cash Pickup');
    expect(report.title).toContain('2026-08-01 to 2026-08-14');
  });

  it('keeps Walk-In type and status on every export page request', async () => {
    const walkInSnapshot: AdminAllTxnExportFilterSnapshot = {
      source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      transactionType: 'deposit',
      requestType: null,
      status: 'Suspended',
    };
    const listPage = vi.fn().mockResolvedValue(
      page(
        [
          row({
            sourceCountKind: 'recorded',
            sourceCount: { state: 'complete', count: 0 },
            sourceAmount: {
              state: 'complete',
              amountNgwee: 0,
              amount: '0.00',
              currency: 'ZMW',
            },
          }),
        ],
        null,
        {
          source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
          dateField: 'recordedAtIso',
          amountField: 'amountNgwee',
          transactionType: 'deposit',
          status: 'Suspended',
        }
      )
    );

    const report = await collectAdminAllTransactionsExportReport({
      snapshot: walkInSnapshot,
      sessionKey: 'sa-1|super_admin|firebase',
      getSessionKey: () => 'sa-1|super_admin|firebase',
      getCurrentSnapshot: () => walkInSnapshot,
      listPage,
    });
    expect(listPage).toHaveBeenCalledWith(
      expect.objectContaining({
        source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
        transactionType: 'deposit',
        status: 'Suspended',
      })
    );
    expect(report.countHeader).toBe('Recorded Count');
    expect(report.rows[0].count).toBe('0');
    expect(report.rows[0].amount).toBe('ZMW 0.00');
  });

  it('allows a complete empty result', async () => {
    const report = await collect(vi.fn().mockResolvedValue(page([])));
    expect(report.businessCount).toBe(0);
    expect(report.rows).toEqual([]);
    const csv = buildAdminAllTransactionsExportCsv(report);
    expect(csv).toContain('0 Businesses');
  });

  it('stops with no report when a later page fails', async () => {
    const listPage = vi
      .fn()
      .mockResolvedValueOnce(page([row()], 'token-2'))
      .mockRejectedValueOnce(new Error('backend unavailable'));
    await expect(collect(listPage)).rejects.toMatchObject({
      kind: 'read_failed',
    });
  });

  it('stops when a Business field is unavailable', async () => {
    await expect(
      collect(
        vi.fn().mockResolvedValue(
          page([
            row({
              sourceAmount: { state: 'unavailable', reason: 'scan overflow' },
            }),
          ])
        )
      )
    ).rejects.toMatchObject({ kind: 'unavailable' });
  });

  it('stops when the next page would exceed the Business cap', async () => {
    const listPage = vi
      .fn()
      .mockResolvedValueOnce(
        page(
          [
            row({ businessId: 'TB-BIZ-000001' }),
            row({ businessId: 'TB-BIZ-000002', name: 'Second Agency' }),
          ],
          'token-2'
        )
      );
    await expect(collect(listPage, { maxBusinesses: 2 })).rejects.toMatchObject({
      kind: 'cap',
    });
  });

  it('stops when listing exceeds the time limit', async () => {
    let now = 0;
    const listPage = vi.fn().mockImplementation(async () => {
      now = 200;
      return page([row()]);
    });
    await expect(
      collect(listPage, { now: () => now, maxDurationMs: 100 })
    ).rejects.toMatchObject({ kind: 'timeout' });
  });

  it('stops when a pagination token repeats', async () => {
    const listPage = vi
      .fn()
      .mockResolvedValueOnce(page([row()], 'token-2'))
      .mockResolvedValueOnce(
        page([row({ businessId: 'TB-BIZ-000002' })], 'token-2')
      );
    await expect(collect(listPage)).rejects.toMatchObject({
      kind: 'repeated_token',
    });
  });

  it('stops when filters change while loading', async () => {
    let current = snapshot;
    const listPage = vi.fn().mockImplementation(async () => {
      current = { ...snapshot, status: 'Active' };
      return page([row()]);
    });
    await expect(
      collect(listPage, { getCurrentSnapshot: () => current })
    ).rejects.toBeInstanceOf(AdminAllTxnExportError);
    await expect(
      collect(listPage, { getCurrentSnapshot: () => current })
    ).rejects.toMatchObject({ kind: 'filters_changed' });
  });

  it('stops when the session changes while loading', async () => {
    let sessionKey = 'sa-1|super_admin|firebase';
    const listPage = vi.fn().mockImplementation(async () => {
      sessionKey = 'sa-2|super_admin|firebase';
      return page([row()]);
    });
    await expect(
      collect(listPage, { getSessionKey: () => sessionKey })
    ).rejects.toMatchObject({ kind: 'session_changed' });
  });
});

describe('CSV and PDF export files', () => {
  it('escapes CSV cells and protects spreadsheet formulas in text', () => {
    expect(escapeCsvCell('Cairo, Agency')).toBe('"Cairo, Agency"');
    expect(escapeCsvCell('He said "hello"')).toBe('"He said ""hello"""');
    expect(protectSpreadsheetText('=CMD()')).toBe("'=CMD()");
    expect(protectSpreadsheetText('+123')).toBe("'+123");
    expect(protectSpreadsheetText('@SUM(A1)')).toBe("'@SUM(A1)");
  });

  it('writes a UTF-8 CSV with source, dates, and complete zero amounts', async () => {
    const report = await collect(
      vi.fn().mockResolvedValue(
        page([
          row({
            name: '=Hacked, Agency',
            ownerName: '+Owner',
            sourceCount: { state: 'complete', count: 0 },
            sourceAmount: {
              state: 'complete',
              amountNgwee: 0,
              amount: '0.00',
              currency: 'ZMW',
            },
          }),
        ])
      )
    );
    const file = buildAdminAllTransactionsExportFile(report, 'csv');
    expect(Array.from(file.bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const csv = new TextDecoder('utf-8', { ignoreBOM: true }).decode(file.bytes);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Completed Cash Pickup');
    expect(csv).toContain('2026-08-01');
    expect(csv).toContain('2026-08-14');
    expect(csv).toContain('Completed Count');
    expect(csv).toContain('Completed Cash Pickup Amount (ZMW)');
    expect(csv).toContain('Business Account Status');
    expect(csv).toContain(`"'=Hacked, Agency (TB-BIZ-000001)"`);
    expect(csv).toContain(`"'+Owner"`);
    expect(csv).toContain('ZMW 0.00');
    expect(csv).not.toMatch(/online/i);
    expect(csv).not.toMatch(/settled|fee|revenue|last activity/i);
  });

  it('paginates a PDF when Business rows overflow one page', async () => {
    const businesses = Array.from({ length: 40 }, (_, index) =>
      row({
        businessId: `TB-BIZ-${String(index + 1).padStart(6, '0')}`,
        name: `Agency ${index + 1} with a longer registered trading name`,
      })
    );
    const report = await collect(vi.fn().mockResolvedValue(page(businesses)));
    const pdf = buildAdminAllTransactionsExportPdf(report);
    const text = new TextDecoder().decode(pdf);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('All Transactions Business Summary');
    expect(text).toContain('Completed Cash Pickup');
    expect(text).toContain('2026-08-01 to 2026-08-14');
    expect(text).toContain('Page 1 of ');
    expect(text).toMatch(/\/Count [2-9]/);
    expect(text).not.toContain('screenshot');
    const file = buildAdminAllTransactionsExportFile(report, 'pdf');
    expect(file.mimeType).toBe('application/pdf');
    expect(file.filename.endsWith('.pdf')).toBe(true);
  });
});
