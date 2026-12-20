import { describe, expect, it } from 'vitest';
import {
  buildAdminAllTransactionsBusinessKpisPayload,
  canGetAdminAllTransactionsBusinessKpis,
  parseGetAdminAllTransactionsBusinessKpisResponse,
} from './adminAllTransactionsBusinessKpis';
import {
  ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_WALK_IN,
} from '../types/adminAllTransactionsBusinessRows';
import {
  ADMIN_ALL_TXN_KPI_CP_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_CP_AMOUNT_NOTE,
  ADMIN_ALL_TXN_KPI_OWNER_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_OWNER_AMOUNT_NOTE,
  ADMIN_ALL_TXN_KPI_PEER_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_PEER_AMOUNT_NOTE,
  ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_NOTE,
} from '../types/adminAllTransactionsBusinessKpis';

const unavailableCount = (reason: string) => ({
  state: 'unavailable' as const,
  reason,
});
const unavailableAmount = (reason: string) => ({
  state: 'unavailable' as const,
  reason,
});

function envelope(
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
    eligibleBusinessCount: 2,
    sourceCount: { state: 'complete', count: 4 },
    sourceAmount: {
      state: 'complete',
      amountNgwee: 150050,
      amount: '1500.50',
      currency: 'ZMW',
    },
    excludedUnmappableCount: 0,
    totalTransactions: unavailableCount('total unavailable'),
    pendingOrProcessing: unavailableCount('pending unavailable'),
    failedOrCancelled: unavailableCount('failed unavailable'),
    ...overrides,
  };
}

describe('adminAllTransactionsBusinessKpis request mapping', () => {
  it('requires both Lusaka dates and a span of at most 93 inclusive days', () => {
    expect(
      canGetAdminAllTransactionsBusinessKpis({ fromDate: '', toDate: '' })
    ).toBe(false);
    expect(
      canGetAdminAllTransactionsBusinessKpis({
        fromDate: '2026-08-01',
        toDate: '',
      })
    ).toBe(false);
    expect(
      canGetAdminAllTransactionsBusinessKpis({
        fromDate: '2026-08-14',
        toDate: '2026-08-01',
      })
    ).toBe(false);
    expect(
      canGetAdminAllTransactionsBusinessKpis({
        fromDate: '2026-01-01',
        toDate: '2026-04-04',
      })
    ).toBe(false);
    expect(
      canGetAdminAllTransactionsBusinessKpis({
        fromDate: '2026-01-01',
        toDate: '2026-04-03',
      })
    ).toBe(true);
  });

  it('maps all four sources without businessId, pageSize, or pageToken', () => {
    expect(
      buildAdminAllTransactionsBusinessKpisPayload({
        source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
      })
    ).toEqual({
      source: 'completedCashPickup',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
    });
    expect(
      buildAdminAllTransactionsBusinessKpisPayload({
        source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
      })
    ).toEqual({
      source: 'recordedWalkIn',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
    });
    expect(
      buildAdminAllTransactionsBusinessKpisPayload({
        source: ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
      })
    ).toEqual({
      source: 'completedPeerCashFloat',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
    });
    expect(
      buildAdminAllTransactionsBusinessKpisPayload({
        source: ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
      })
    ).toEqual({
      source: 'completedOwnerCashFloat',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
    });
  });

  it('sends source-valid Walk-In and Cash/Float type filters and Active or Suspended status', () => {
    expect(
      buildAdminAllTransactionsBusinessKpisPayload({
        source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
        transactionType: 'withdrawal',
        status: 'Suspended',
      })
    ).toEqual({
      source: 'recordedWalkIn',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      transactionType: 'withdrawal',
      status: 'Suspended',
    });
    expect(
      buildAdminAllTransactionsBusinessKpisPayload({
        source: ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
        requestType: 'float',
        status: 'Active',
      })
    ).toEqual({
      source: 'completedPeerCashFloat',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      requestType: 'float',
      status: 'Active',
    });
    expect(
      buildAdminAllTransactionsBusinessKpisPayload({
        source: ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
        requestType: 'cash',
      })
    ).toEqual({
      source: 'completedOwnerCashFloat',
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
      requestType: 'cash',
    });
  });

  it('rejects listing pagination fields by never placing them on the payload', () => {
    const payload = buildAdminAllTransactionsBusinessKpisPayload({
      source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
      fromDate: '2026-08-01',
      toDate: '2026-08-14',
    });
    expect(payload).not.toHaveProperty('businessId');
    expect(payload).not.toHaveProperty('pageSize');
    expect(payload).not.toHaveProperty('pageToken');
  });

  it('rejects Cash Pickup type filters', () => {
    expect(() =>
      buildAdminAllTransactionsBusinessKpisPayload({
        source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
        transactionType: 'deposit',
      })
    ).toThrow(/Cash Pickup/);
  });
});

describe('adminAllTransactionsBusinessKpis response validation', () => {
  const cashPickupExpected = {
    source: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
    fromDate: '2026-08-01',
    toDate: '2026-08-14',
  };

  it('accepts a complete scan, including a complete zero', () => {
    const parsed = parseGetAdminAllTransactionsBusinessKpisResponse(
      envelope(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, {
        eligibleBusinessCount: 0,
        sourceCount: { state: 'complete', count: 0 },
        sourceAmount: {
          state: 'complete',
          amountNgwee: 0,
          amount: '0.00',
          currency: 'ZMW',
        },
        excludedUnmappableCount: 0,
      }),
      cashPickupExpected
    );
    expect(parsed.sourceCount).toEqual({ state: 'complete', count: 0 });
    expect(parsed.sourceAmount).toEqual({
      state: 'complete',
      amountNgwee: 0,
      amount: '0.00',
      currency: 'ZMW',
    });
  });

  it('accepts unavailable and overflow scans only when both numeric figures are unavailable', () => {
    const unavailable = parseGetAdminAllTransactionsBusinessKpisResponse(
      envelope(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, {
        eligibleBusinessCount: null,
        sourceCount: unavailableCount('scan incomplete'),
        sourceAmount: unavailableAmount('scan incomplete'),
        excludedUnmappableCount: null,
      }),
      cashPickupExpected
    );
    expect(unavailable.sourceCount.state).toBe('unavailable');
    expect(unavailable.sourceAmount.state).toBe('unavailable');

    expect(() =>
      parseGetAdminAllTransactionsBusinessKpisResponse(
        envelope(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, {
          sourceCount: { state: 'complete', count: 4 },
          sourceAmount: unavailableAmount('amount overflow'),
        }),
        cashPickupExpected
      )
    ).toThrow(/complete together/);
  });

  it('rejects malformed responses and mismatched echoed scope', () => {
    expect(() =>
      parseGetAdminAllTransactionsBusinessKpisResponse(null, cashPickupExpected)
    ).toThrow(/Invalid/);
    expect(() =>
      parseGetAdminAllTransactionsBusinessKpisResponse(
        envelope(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, { extra: true }),
        cashPickupExpected
      )
    ).toThrow(/Unexpected/);
    expect(() =>
      parseGetAdminAllTransactionsBusinessKpisResponse(
        envelope(ADMIN_ALL_TXN_SOURCE_WALK_IN),
        cashPickupExpected
      )
    ).toThrow(/source/);
    expect(() =>
      parseGetAdminAllTransactionsBusinessKpisResponse(
        envelope(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, {
          fromDate: '2026-08-02',
        }),
        cashPickupExpected
      )
    ).toThrow(/dates/);
    expect(() =>
      parseGetAdminAllTransactionsBusinessKpisResponse(
        envelope(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, {
          status: 'Active',
        }),
        cashPickupExpected
      )
    ).toThrow(/status/);
    expect(() =>
      parseGetAdminAllTransactionsBusinessKpisResponse(
        envelope(ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, {
          amountLabel: 'Total Transaction Value',
        }),
        cashPickupExpected
      )
    ).toThrow(/amountLabel/);
  });

  it('accepts Walk-In recorded scope and peer amount labels', () => {
    const walkIn = parseGetAdminAllTransactionsBusinessKpisResponse(
      envelope(ADMIN_ALL_TXN_SOURCE_WALK_IN, { transactionType: 'purchase' }),
      {
        source: ADMIN_ALL_TXN_SOURCE_WALK_IN,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
        transactionType: 'purchase',
      }
    );
    expect(walkIn.countKind).toBe('recorded');
    expect(walkIn.amountLabel).toBe(ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_LABEL);

    const peer = parseGetAdminAllTransactionsBusinessKpisResponse(
      envelope(ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT, { requestType: 'cash' }),
      {
        source: ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
        requestType: 'cash',
      }
    );
    expect(peer.amountLabel).toBe(ADMIN_ALL_TXN_KPI_PEER_AMOUNT_LABEL);
    expect(peer.amountNote).toMatch(/not a wallet transfer/);
  });
});
