import { describe, expect, it } from 'vitest';
import {
  LIVE_OWNER_CP_TXN_FEE_NOTE,
  LIVE_OWNER_CP_TXN_STATUS_NOTE,
  formatOwnerCashPickupTxnAmount,
  formatOwnerCashPickupTxnAssignmentSnapshot,
  mapBusinessOwnerCashPickupTxnError,
  ownerCashPickupTxnUiStatusLabel,
  parseBusinessOwnerCashPickupTransactionView,
  parseGetBusinessOwnerCashPickupTransactionResponse,
  parseListBusinessOwnerCashPickupTransactionsResponse,
  resolveOwnerCashPickupTxnRequestId,
} from './businessOwnerCashPickupTransactions';
import { OWNER_CP_TXN_FEE_FIELDS_NOTE } from '../types/businessOwnerCashPickupTransactions';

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
    feeFieldsNote: OWNER_CP_TXN_FEE_FIELDS_NOTE,
    customerPhone: '+260977001122',
    commission: 12,
    earnings: 35,
    ...overrides,
  };
}

describe('parseBusinessOwnerCashPickupTransactionView', () => {
  it('parses completed-only allowlisted facts and keeps stored fee wording', () => {
    const parsed = parseBusinessOwnerCashPickupTransactionView(sampleTxn());
    expect(parsed).not.toBeNull();
    expect(parsed?.requestId).toBe('req-done-1');
    expect(parsed?.status).toBe('completed');
    expect(parsed?.reservationFee).toBe('50.00');
    expect(parsed?.agentVisibleShare).toBe('35.00');
    expect(parsed?.feeFieldsNote).toBe(OWNER_CP_TXN_FEE_FIELDS_NOTE);
    expect(parsed).not.toHaveProperty('customerPhone');
    expect(parsed).not.toHaveProperty('commission');
    expect(parsed).not.toHaveProperty('earnings');
    expect(JSON.stringify(parsed)).not.toMatch(
      /\+260977|paid commission|earnings settlement/i
    );
    expect(formatOwnerCashPickupTxnAmount(parsed!)).toBe('ZMW 5000.00');
    expect(formatOwnerCashPickupTxnAssignmentSnapshot(parsed!.assigned)).toBe(
      'Live Agency · Cairo Road · Counter 1'
    );
    expect(ownerCashPickupTxnUiStatusLabel()).toBe('Completed');
    expect(LIVE_OWNER_CP_TXN_STATUS_NOTE).toMatch(
      /not independent provider settlement/i
    );
    expect(LIVE_OWNER_CP_TXN_FEE_NOTE).toMatch(/not paid earnings/i);
  });

  it('rejects non-completed / foreign shapes', () => {
    expect(
      parseBusinessOwnerCashPickupTransactionView(
        sampleTxn({ status: 'assigned' })
      )
    ).toBeNull();
    expect(
      parseBusinessOwnerCashPickupTransactionView(
        sampleTxn({ source: 'walk_in' })
      )
    ).toBeNull();
    expect(
      parseBusinessOwnerCashPickupTransactionView(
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
    const page = parseListBusinessOwnerCashPickupTransactionsResponse({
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

  it('parses get detail and maps not-found', () => {
    const res = parseGetBusinessOwnerCashPickupTransactionResponse({
      transaction: sampleTxn(),
    });
    expect(res.transaction.requestId).toBe('req-done-1');
    expect(
      mapBusinessOwnerCashPickupTxnError({
        code: 'functions/not-found',
        message: 'Cash Pickup transaction was not found.',
      }).kind
    ).toBe('not_found');
  });
});

describe('resolveOwnerCashPickupTxnRequestId', () => {
  it('accepts bare requestId or cash_pickup: prefix', () => {
    expect(resolveOwnerCashPickupTxnRequestId('req-done-1')).toBe('req-done-1');
    expect(resolveOwnerCashPickupTxnRequestId('cash_pickup:req-done-1')).toBe(
      'req-done-1'
    );
    expect(resolveOwnerCashPickupTxnRequestId('')).toBeNull();
  });
});
