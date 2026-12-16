import { describe, expect, it } from 'vitest';
import {
  LIVE_ADMIN_PEER_CF_BUSINESS_GATE_NOTE,
  LIVE_ADMIN_PEER_CF_RECEIPT_NOTE,
  LIVE_ADMIN_PEER_CF_SCOPE_LABEL,
  LIVE_ADMIN_PEER_CF_SCOPE_NOTE,
  assertAdminPeerCashFloatBusinessId,
  formatAdminPeerCashFloatPlacement,
  mapAdminPeerCashFloatTxnError,
  parseAdminCompletedPeerCashFloatView,
  parseGetAdminCompletedPeerCashFloatTransactionResponse,
  parseListAdminCompletedPeerCashFloatTransactionsResponse,
  resolveAdminPeerCashFloatTxnRequestId,
} from './adminPeerCashFloatTransactions';
import { OWNER_PEER_CF_RECEIPT_NOTE } from '../types/businessOwnerPeerCashFloatTransactions';

function sampleTxn(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    transactionId: 'peer_cash_float:TB-ATL-000001',
    requestId: 'TB-ATL-000001',
    source: 'peer_cash_float',
    status: 'completed',
    requestType: 'float',
    amountNgwee: 150000,
    amount: '1500.00',
    currency: 'ZMW',
    completedAt: '2026-08-14T10:00:00.000Z',
    vendorType: 'mno',
    vendorName: 'MTN',
    vendorCode: 'mtn',
    requester: {
      publicAgentId: 'TB-AGT-000001',
      displayName: 'Requester Agent',
      storeId: 'TB-STR-000001',
      storeName: 'Cairo Road',
      boothId: 'TB-BTH-000001',
      boothName: 'Counter 1',
      businessId: 'TB-BIZ-000001',
    },
    matchedAgent: {
      publicAgentId: 'TB-AGT-000099',
      displayName: 'Matched Agent',
      storeId: null,
      storeName: 'Other Store',
      boothId: null,
      boothName: 'Booth A',
      businessId: 'TB-BIZ-000099',
    },
    receipt: {
      receivedFullAmount: true,
      amount: '1500.00',
      amountNgwee: 150000,
      currency: 'ZMW',
      recordedAt: '2026-08-14T09:55:00.000Z',
      confirmedByPublicAgentId: 'TB-AGT-000001',
      vendorType: 'mno',
      vendorName: 'MTN',
      vendorCode: 'mtn',
    },
    receiptNote: OWNER_PEER_CF_RECEIPT_NOTE,
    commission: 12,
    fee: 5,
    customerPhone: '+260977001122',
    ...overrides,
  };
}

describe('adminPeerCashFloatTransactions parsers/auth', () => {
  it('parses completed Float, keeps null matched IDs, and receipt honesty', () => {
    const parsed = parseAdminCompletedPeerCashFloatView(sampleTxn());
    expect(parsed).not.toBeNull();
    expect(parsed?.requestId).toBe('TB-ATL-000001');
    expect(parsed?.vendorName).toBe('MTN');
    expect(parsed?.matchedAgent.storeId).toBeNull();
    expect(parsed?.matchedAgent.boothId).toBeNull();
    expect(formatAdminPeerCashFloatPlacement(parsed!.matchedAgent)).toBe(
      'Other Store · Booth A'
    );
    expect(parsed?.receiptNote).toBe(OWNER_PEER_CF_RECEIPT_NOTE);
    expect(parsed).not.toHaveProperty('commission');
    expect(parsed).not.toHaveProperty('customerPhone');

    expect(LIVE_ADMIN_PEER_CF_SCOPE_LABEL).toBe(
      'Requests from the selected business'
    );
    expect(LIVE_ADMIN_PEER_CF_SCOPE_NOTE).toMatch(
      /does not make a request owned by another requester business appear/i
    );
    expect(LIVE_ADMIN_PEER_CF_RECEIPT_NOTE).toMatch(
      /not a wallet transfer or provider settlement/i
    );
    expect(LIVE_ADMIN_PEER_CF_BUSINESS_GATE_NOTE).toMatch(
      /Demo businesses are never used/i
    );
  });

  it('rejects non-completed / foreign shapes', () => {
    expect(
      parseAdminCompletedPeerCashFloatView(sampleTxn({ status: 'searching' }))
    ).toBeNull();
    expect(
      parseAdminCompletedPeerCashFloatView(
        sampleTxn({ source: 'cash_pickup' })
      )
    ).toBeNull();
  });

  it('parses list/get without inventing totals', () => {
    const page = parseListAdminCompletedPeerCashFloatTransactionsResponse({
      transactions: [sampleTxn()],
      nextPageToken: 'tok-2',
      total: 999,
      revenue: 12000,
    });
    expect(page.transactions).toHaveLength(1);
    expect(page.nextPageToken).toBe('tok-2');
    expect(page).not.toHaveProperty('total');

    const detail = parseGetAdminCompletedPeerCashFloatTransactionResponse({
      transaction: sampleTxn(),
    });
    expect(detail.transaction.requestId).toBe('TB-ATL-000001');
  });

  it('asserts businessId and resolves TB-ATL request ids', () => {
    expect(assertAdminPeerCashFloatBusinessId('TB-BIZ-000001')).toBe(
      'TB-BIZ-000001'
    );
    expect(() => assertAdminPeerCashFloatBusinessId('BIZ-DEMO')).toThrow();
    expect(resolveAdminPeerCashFloatTxnRequestId('TB-ATL-000001')).toBe(
      'TB-ATL-000001'
    );
    expect(
      resolveAdminPeerCashFloatTxnRequestId('peer_cash_float:TB-ATL-000001')
    ).toBe('TB-ATL-000001');
    expect(resolveAdminPeerCashFloatTxnRequestId('req-done-1')).toBeNull();
  });

  it('maps errors including business_not_found', () => {
    expect(
      mapAdminPeerCashFloatTxnError({
        code: 'functions/not-found',
        message: 'Business not found.',
      }).kind
    ).toBe('business_not_found');
    expect(
      mapAdminPeerCashFloatTxnError({
        code: 'functions/not-found',
        message: 'Peer Cash/Float transaction was not found.',
      }).kind
    ).toBe('not_found');
    expect(
      mapAdminPeerCashFloatTxnError({ code: 'functions/unauthenticated' }).kind
    ).toBe('unauthenticated');
  });
});
