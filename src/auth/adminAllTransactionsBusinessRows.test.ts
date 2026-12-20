import { describe, expect, it } from 'vitest';
import {
  canListAdminAllTransactionsBusinessRows,
  inclusiveCivilDaySpan,
  parseListAdminAllTransactionsBusinessRowsResponse,
  resolveAdminAllTransactionsSource,
  resolveAdminAllTxnDetailBackHref,
} from './adminAllTransactionsBusinessRows';
import {
  ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_WALK_IN,
} from '../types/adminAllTransactionsBusinessRows';

const unavailableCount = (reason = 'unavailable') => ({
  state: 'unavailable' as const,
  reason,
});
const unavailableAmount = (reason = 'unavailable') => ({
  state: 'unavailable' as const,
  reason,
});

function sampleRow(overrides: Record<string, unknown> = {}) {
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
    sourceCount: { state: 'complete', count: 0 },
    sourceAmount: {
      state: 'complete',
      amountNgwee: 0,
      amount: '0.00',
      currency: 'ZMW',
    },
    excludedUnmappableCount: 0,
    mixedTransactionCount: unavailableCount('mixed unavailable'),
    mixedTransactionValue: unavailableAmount('mixed unavailable'),
    pendingOrProcessing: unavailableCount('pending unavailable'),
    failedOrCancelled: unavailableCount('failed unavailable'),
    lastActivity: { state: 'unavailable', reason: 'last activity unavailable' },
    ...overrides,
  };
}

function sampleResponse(overrides: Record<string, unknown> = {}) {
  return {
    source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
    fromDate: '2026-08-01',
    toDate: '2026-08-14',
    timeZone: 'Africa/Lusaka',
    dateField: 'completedAtIso',
    amountField: 'reservationAmountNgwee',
    amountNote: 'Cash Pickup reservation principal.',
    transactionType: null,
    requestType: null,
    status: null,
    pageSize: 10,
    directoryOrder: 'activatedAtIsoDescBusinessIdDesc',
    scanDocumentLimitPerBusiness: 500,
    scanDocumentLimitPerRequest: 2000,
    scanDeadlineMs: 45000,
    agentsOnline: unavailableCount('online unavailable'),
    mixedTransactionCount: unavailableCount('mixed unavailable'),
    mixedTransactionValue: unavailableAmount('mixed unavailable'),
    pendingOrProcessing: unavailableCount('pending unavailable'),
    failedOrCancelled: unavailableCount('failed unavailable'),
    lastActivity: { state: 'unavailable', reason: 'last activity unavailable' },
    businesses: [sampleRow()],
    nextPageToken: null,
    ...overrides,
  };
}

describe('adminAllTransactionsBusinessRows contract', () => {
  it('requires both Lusaka dates and a maximum 93-day inclusive span', () => {
    expect(
      canListAdminAllTransactionsBusinessRows({
        fromDate: '2026-08-01',
        toDate: '',
      })
    ).toBe(false);
    expect(
      canListAdminAllTransactionsBusinessRows({
        fromDate: '2026-01-01',
        toDate: '2026-04-03',
      })
    ).toBe(true);
    expect(inclusiveCivilDaySpan('2026-01-01', '2026-04-03')).toBe(93);
    expect(
      canListAdminAllTransactionsBusinessRows({
        fromDate: '2026-01-01',
        toDate: '2026-04-04',
      })
    ).toBe(false);
    expect(
      canListAdminAllTransactionsBusinessRows({
        fromDate: '2026-08-14',
        toDate: '2026-08-01',
      })
    ).toBe(false);
  });

  it('resolves existing detail source aliases onto listing sources', () => {
    expect(resolveAdminAllTransactionsSource('cash_pickup')).toBe(
      ADMIN_ALL_TXN_SOURCE_CASH_PICKUP
    );
    expect(resolveAdminAllTransactionsSource('walk_in')).toBe(
      ADMIN_ALL_TXN_SOURCE_WALK_IN
    );
    expect(resolveAdminAllTransactionsSource('peer_liquidity')).toBe(
      ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT
    );
  });

  it('parses complete zero rows and unavailable scan rows without coercing to zero', () => {
    const parsed = parseListAdminAllTransactionsBusinessRowsResponse(
      sampleResponse({
        businesses: [
          sampleRow(),
          sampleRow({
            businessId: 'TB-BIZ-000002',
            name: 'Suspended Desk',
            status: 'Suspended',
            ownerName: null,
            sourceCount: unavailableCount('scan overflow'),
            sourceAmount: unavailableAmount('scan overflow'),
            excludedUnmappableCount: null,
          }),
        ],
      }),
      {
        source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
        pageSize: 10,
      }
    );
    expect(parsed.businesses[0].sourceCount).toEqual({
      state: 'complete',
      count: 0,
    });
    expect(parsed.businesses[1].sourceCount).toEqual({
      state: 'unavailable',
      reason: 'scan overflow',
    });
    expect(parsed.businesses[1].sourceAmount.state).toBe('unavailable');
  });

  it('rejects a response whose echoed source or dates do not match the request', () => {
    expect(() =>
      parseListAdminAllTransactionsBusinessRowsResponse(sampleResponse(), {
        source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
        pageSize: 10,
      })
    ).toThrow(/source/i);
    expect(() =>
      parseListAdminAllTransactionsBusinessRowsResponse(
        sampleResponse({ fromDate: '2026-08-02' }),
        {
          source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
          fromDate: '2026-08-01',
          toDate: '2026-08-14',
          pageSize: 10,
        }
      )
    ).toThrow(/dates/i);
  });

  it('returns a scoped All Transactions drilldown URL only when dates are present', () => {
    const withDates = new URLSearchParams(
      'businessId=TB-BIZ-000001&source=cash_pickup&fromDate=2026-08-01&toDate=2026-08-14'
    );
    expect(
      resolveAdminAllTxnDetailBackHref(
        withDates,
        '/super-admin/transactions/all',
        ADMIN_ALL_TXN_SOURCE_CASH_PICKUP
      )
    ).toBe(
      '/super-admin/transactions/all?source=cash_pickup&businessId=TB-BIZ-000001&fromDate=2026-08-01&toDate=2026-08-14'
    );
    const withoutDates = new URLSearchParams(
      'businessId=TB-BIZ-000001&source=cash_pickup'
    );
    expect(
      resolveAdminAllTxnDetailBackHref(
        withoutDates,
        '/super-admin/transactions/all',
        ADMIN_ALL_TXN_SOURCE_CASH_PICKUP
      )
    ).toBe('/super-admin/transactions/all');
  });
});
