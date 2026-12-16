import { describe, expect, it } from 'vitest';
import {
  LIVE_ADMIN_CP_TXN_FEE_NOTE,
  LIVE_ADMIN_CP_TXN_STATUS_NOTE,
  assertAdminCashPickupBusinessId,
  formatAdminCashPickupTxnAmount,
  mapAdminCashPickupTxnError,
  parseAdminCompletedCashPickupTransactionView,
  parseGetAdminCompletedCashPickupTransactionResponse,
  parseListAdminCompletedCashPickupTransactionsResponse,
  resolveAdminCashPickupTxnRequestId,
} from './adminCashPickupTransactions';
import { ADMIN_CP_TXN_FEE_FIELDS_NOTE } from '../types/adminCashPickupTransactions';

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
    feeFieldsNote: ADMIN_CP_TXN_FEE_FIELDS_NOTE,
    customerPhone: '+260977001122',
    commission: 12,
    earnings: 35,
    ...overrides,
  };
}

describe('adminCashPickupTransactions parsers/auth', () => {
  it('parses completed-only allowlisted facts and keeps fee wording', () => {
    const parsed = parseAdminCompletedCashPickupTransactionView(sampleTxn());
    expect(parsed).not.toBeNull();
    expect(parsed?.requestId).toBe('req-done-1');
    expect(parsed?.reservationFee).toBe('50.00');
    expect(parsed?.agentVisibleShare).toBe('35.00');
    expect(parsed?.feeFieldsNote).toBe(ADMIN_CP_TXN_FEE_FIELDS_NOTE);
    expect(parsed).not.toHaveProperty('customerPhone');
    expect(parsed).not.toHaveProperty('earnings');
    expect(formatAdminCashPickupTxnAmount(parsed!)).toBe('ZMW 5000.00');
    expect(LIVE_ADMIN_CP_TXN_STATUS_NOTE).toMatch(
      /not independent provider settlement/i
    );
    expect(LIVE_ADMIN_CP_TXN_FEE_NOTE).toMatch(/not paid earnings/i);
  });

  it('rejects non-completed / foreign shapes', () => {
    expect(
      parseAdminCompletedCashPickupTransactionView(
        sampleTxn({ status: 'assigned' })
      )
    ).toBeNull();
    expect(
      parseAdminCompletedCashPickupTransactionView(
        sampleTxn({ source: 'walk_in' })
      )
    ).toBeNull();
  });

  it('parses list/get without inventing totals', () => {
    const page = parseListAdminCompletedCashPickupTransactionsResponse({
      transactions: [sampleTxn()],
      nextPageToken: 'tok-2',
      total: 999,
      revenue: 12000,
    });
    expect(page.transactions).toHaveLength(1);
    expect(page.nextPageToken).toBe('tok-2');
    expect(page).not.toHaveProperty('total');

    const detail = parseGetAdminCompletedCashPickupTransactionResponse({
      transaction: sampleTxn(),
    });
    expect(detail.transaction.requestId).toBe('req-done-1');
  });

  it('maps auth errors and distinguishes Business not found', () => {
    expect(
      mapAdminCashPickupTxnError({
        code: 'functions/unauthenticated',
      }).kind
    ).toBe('unauthenticated');
    expect(
      mapAdminCashPickupTxnError({
        code: 'functions/permission-denied',
      }).kind
    ).toBe('permission');
    expect(
      mapAdminCashPickupTxnError({
        code: 'functions/not-found',
        message: 'Business not found.',
      }).kind
    ).toBe('business_not_found');
    expect(
      mapAdminCashPickupTxnError({
        code: 'functions/not-found',
        message: 'Cash Pickup transaction was not found.',
      }).kind
    ).toBe('not_found');
  });

  it('requires canonical businessId and resolves route requestId', () => {
    expect(assertAdminCashPickupBusinessId('TB-BIZ-000001')).toBe(
      'TB-BIZ-000001'
    );
    expect(() => assertAdminCashPickupBusinessId('BIZ-LUS-001')).toThrow();
    expect(resolveAdminCashPickupTxnRequestId('cash_pickup:req-1')).toBe(
      'req-1'
    );
    expect(resolveAdminCashPickupTxnRequestId('req-1')).toBe('req-1');
    expect(resolveAdminCashPickupTxnRequestId('')).toBeNull();
  });
});
