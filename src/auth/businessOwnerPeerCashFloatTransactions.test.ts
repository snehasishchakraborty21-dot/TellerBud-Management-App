import { describe, expect, it } from 'vitest';
import {
  LIVE_OWNER_PEER_CF_RECEIPT_NOTE,
  LIVE_OWNER_PEER_CF_SCOPE_LABEL,
  LIVE_OWNER_PEER_CF_SCOPE_NOTE,
  formatOwnerPeerCashFloatPlacement,
  mapBusinessOwnerPeerCashFloatTxnError,
  parseBusinessOwnerCompletedPeerCashFloatView,
  parseListBusinessOwnerCompletedPeerCashFloatResponse,
  resolveOwnerPeerCashFloatRequestId,
} from './businessOwnerPeerCashFloatTransactions';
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
    chat: 'secret',
    ...overrides,
  };
}

describe('parseBusinessOwnerCompletedPeerCashFloatView', () => {
  it('parses completed Float with vendor, receipt note, and omits null matched IDs', () => {
    const parsed = parseBusinessOwnerCompletedPeerCashFloatView(sampleTxn());
    expect(parsed).not.toBeNull();
    expect(parsed?.requestType).toBe('float');
    expect(parsed?.vendorName).toBe('MTN');
    expect(parsed?.receipt.receivedFullAmount).toBe(true);
    expect(parsed?.receiptNote).toBe(OWNER_PEER_CF_RECEIPT_NOTE);
    expect(parsed?.matchedAgent.storeId).toBeNull();
    expect(parsed?.matchedAgent.boothId).toBeNull();
    expect(formatOwnerPeerCashFloatPlacement(parsed!.matchedAgent)).toBe(
      'Other Store · Booth A'
    );
    expect(parsed).not.toHaveProperty('commission');
    expect(parsed).not.toHaveProperty('customerPhone');
    expect(JSON.stringify(parsed)).not.toMatch(/\+260977|secret|paid commission/i);
    expect(parsed).not.toHaveProperty('chat');

    expect(LIVE_OWNER_PEER_CF_SCOPE_LABEL).toBe('Requests from your business');
    expect(LIVE_OWNER_PEER_CF_SCOPE_NOTE).toMatch(
      /does not give that other Owner access/i
    );
    expect(LIVE_OWNER_PEER_CF_RECEIPT_NOTE).toMatch(
      /not a wallet transfer or provider settlement/i
    );
  });

  it('rejects non-completed / searching / in-progress shapes and bad receipt', () => {
    expect(
      parseBusinessOwnerCompletedPeerCashFloatView(
        sampleTxn({ status: 'searching' })
      )
    ).toBeNull();
    expect(
      parseBusinessOwnerCompletedPeerCashFloatView(
        sampleTxn({
          receipt: {
            ...(sampleTxn().receipt as object),
            receivedFullAmount: false,
          },
        })
      )
    ).toBeNull();
  });
});

describe('list response + resolve helpers', () => {
  it('parses list without inventing totals', () => {
    const page = parseListBusinessOwnerCompletedPeerCashFloatResponse({
      transactions: [sampleTxn()],
      nextPageToken: 'tok-2',
      total: 99,
      revenue: 1000,
    });
    expect(page.transactions).toHaveLength(1);
    expect(page).not.toHaveProperty('total');
  });

  it('resolves TB-ATL ids and maps not-found', () => {
    expect(resolveOwnerPeerCashFloatRequestId('TB-ATL-000001')).toBe(
      'TB-ATL-000001'
    );
    expect(
      resolveOwnerPeerCashFloatRequestId('peer_cash_float:TB-ATL-000001')
    ).toBe('TB-ATL-000001');
    expect(resolveOwnerPeerCashFloatRequestId('req-done-1')).toBeNull();
    expect(
      mapBusinessOwnerPeerCashFloatTxnError({
        code: 'functions/not-found',
        message: 'Peer Cash/Float transaction was not found.',
      }).kind
    ).toBe('not_found');
  });
});
