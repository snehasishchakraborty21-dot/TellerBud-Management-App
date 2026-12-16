import { describe, expect, it } from 'vitest';
import {
  LIVE_BA_CP_TXN_FEE_NOTE,
  LIVE_BA_CP_TXN_SCOPE_LABEL,
  LIVE_BA_CP_TXN_STATUS_NOTE,
  formatBaCashPickupTxnAmount,
  formatBaCashPickupTxnAssignmentSnapshot,
  mapBusinessAdminCashPickupTxnError,
  baCashPickupTxnUiStatusLabel,
  parseBusinessAdminCashPickupTransactionView,
  parseGetBusinessAdminCashPickupTransactionResponse,
  parseListBusinessAdminCashPickupTransactionsResponse,
  resolveBaCashPickupTxnRequestId,
} from './businessAdminCashPickupTransactions';
import { BA_CP_TXN_FEE_FIELDS_NOTE } from '../types/businessAdminCashPickupTransactions';

function sampleTxn(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    transactionId: 'cash_pickup:req-done-1',
    requestId: 'req-done-1',
    source: 'cash_pickup',
    serviceType: 'cashPickup',
    status: 'completed',
    transactionType: 'withdrawal',
    vendorType: 'mno',
    vendorName: 'MTN',
    vendorCode: 'mtn',
    amountNgwee: 500000,
    amount: '5000.00',
    currency: 'ZMW',
    completedAt: '2026-08-14T10:00:00.000Z',
    assigned: {
      publicAgentId: 'TB-AGT-000001',
      agentDisplayName: 'Synth BoothAgent',
      businessId: 'TB-BIZ-000001',
      businessName: 'Live Agency',
      storeId: 'TB-STR-000001',
      storeName: 'Cairo Road',
      boothId: 'TB-BTH-000001',
      boothName: 'Counter 1',
      servicePointLabel: null,
      assignedAt: '2026-08-14T09:00:00.000Z',
    },
    reservationFee: '50.00',
    agentVisibleShare: '35.00',
    feeFieldsNote: BA_CP_TXN_FEE_FIELDS_NOTE,
    customerPhone: '+260977001122',
    commission: 12,
    earnings: 35,
    ...overrides,
  };
}

describe('parseBusinessAdminCashPickupTransactionView', () => {
  it('parses completed-only allowlisted facts and keeps stored fee wording', () => {
    const parsed = parseBusinessAdminCashPickupTransactionView(sampleTxn());
    expect(parsed).not.toBeNull();
    expect(parsed?.requestId).toBe('req-done-1');
    expect(parsed?.status).toBe('completed');
    expect(parsed?.reservationFee).toBe('50.00');
    expect(parsed?.agentVisibleShare).toBe('35.00');
    expect(parsed?.feeFieldsNote).toBe(BA_CP_TXN_FEE_FIELDS_NOTE);
    expect(parsed).not.toHaveProperty('customerPhone');
    expect(parsed).not.toHaveProperty('commission');
    expect(parsed).not.toHaveProperty('earnings');
    expect(JSON.stringify(parsed)).not.toMatch(
      /\+260977|paid commission|earnings settlement/i
    );
    expect(formatBaCashPickupTxnAmount(parsed!)).toBe('ZMW 5000.00');
    expect(formatBaCashPickupTxnAssignmentSnapshot(parsed!.assigned)).toBe(
      'Live Agency · Cairo Road · Counter 1'
    );
    expect(baCashPickupTxnUiStatusLabel()).toBe('Completed');
    expect(LIVE_BA_CP_TXN_SCOPE_LABEL).toMatch(/for your Business/i);
    expect(LIVE_BA_CP_TXN_STATUS_NOTE).toMatch(
      /not independent provider settlement/i
    );
    expect(LIVE_BA_CP_TXN_FEE_NOTE).toMatch(/not paid earnings/i);
  });

  it('rejects non-completed / foreign shapes', () => {
    expect(
      parseBusinessAdminCashPickupTransactionView(
        sampleTxn({ status: 'assigned' })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminCashPickupTransactionView(
        sampleTxn({ source: 'walk_in' })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminCashPickupTransactionView(
        sampleTxn({
          transactionId: 'cash_pickup:other',
          requestId: 'req-done-1',
        })
      )
    ).toBeNull();
  });
});

describe('list/get response parsers', () => {
  it('parses list pages without inventing totals', () => {
    const page = parseListBusinessAdminCashPickupTransactionsResponse({
      transactions: [sampleTxn()],
      nextPageToken: 'tok-2',
      total: 999,
      revenue: 12000,
    });
    expect(page.transactions).toHaveLength(1);
    expect(page.nextPageToken).toBe('tok-2');
    expect(page).not.toHaveProperty('total');
    expect(page).not.toHaveProperty('revenue');
  });

  it('parses get detail', () => {
    const res = parseGetBusinessAdminCashPickupTransactionResponse({
      transaction: sampleTxn(),
    });
    expect(res.transaction.requestId).toBe('req-done-1');
  });

  it('wraps invalid list/get envelopes with BA callable names in messages', () => {
    expect(() =>
      parseListBusinessAdminCashPickupTransactionsResponse({
        transactions: 'nope',
      })
    ).toThrow(
      expect.objectContaining({
        kind: 'invalid_argument',
        message: 'Invalid listBusinessAdminCashPickupTransactions response.',
      })
    );
    expect(() =>
      parseGetBusinessAdminCashPickupTransactionResponse({
        transaction: sampleTxn({ status: 'assigned' }),
      })
    ).toThrow(
      expect.objectContaining({
        kind: 'invalid_argument',
        message: 'Invalid getBusinessAdminCashPickupTransaction response.',
      })
    );
  });

  it('maps not-found for Business Admin scope', () => {
    const mapped = mapBusinessAdminCashPickupTxnError({
      code: 'functions/not-found',
      message: 'Cash Pickup transaction was not found.',
    });
    expect(mapped.kind).toBe('not_found');
    expect(mapped.message).toMatch(/Business Admin/i);
  });
});

describe('resolveBaCashPickupTxnRequestId', () => {
  it('accepts bare requestId or cash_pickup: prefix', () => {
    expect(resolveBaCashPickupTxnRequestId('req-done-1')).toBe('req-done-1');
    expect(resolveBaCashPickupTxnRequestId('cash_pickup:req-done-1')).toBe(
      'req-done-1'
    );
    expect(resolveBaCashPickupTxnRequestId('')).toBeNull();
  });
});