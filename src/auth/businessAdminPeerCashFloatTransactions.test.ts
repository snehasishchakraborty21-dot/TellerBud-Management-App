import { describe, expect, it } from 'vitest';
import {
  LIVE_BA_PEER_CF_RECEIPT_NOTE,
  LIVE_BA_PEER_CF_SCOPE_LABEL,
  LIVE_BA_PEER_CF_SCOPE_NOTE,
  LIVE_BA_PEER_CF_STATUS_NOTE,
  formatBaPeerCashFloatPlacement,
  mapBusinessAdminPeerCashFloatTxnError,
  baPeerCashFloatUiStatusLabel,
  parseBusinessAdminCompletedPeerCashFloatView,
  parseGetBusinessAdminCompletedPeerCashFloatResponse,
  parseListBusinessAdminCompletedPeerCashFloatResponse,
  resolveBaPeerCashFloatRequestId,
} from './businessAdminPeerCashFloatTransactions';
import { BA_PEER_CF_RECEIPT_NOTE } from '../types/businessAdminPeerCashFloatTransactions';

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
    receiptNote: BA_PEER_CF_RECEIPT_NOTE,
    commission: 12,
    fee: 5,
    customerPhone: '+260977001122',
    chat: 'secret',
    ...overrides,
  };
}

describe('parseBusinessAdminCompletedPeerCashFloatView', () => {
  it('parses completed Float with vendor, Agent receipt attestation note, and omits null matched IDs', () => {
    const parsed = parseBusinessAdminCompletedPeerCashFloatView(sampleTxn());
    expect(parsed).not.toBeNull();
    expect(parsed?.requestType).toBe('float');
    expect(parsed?.vendorName).toBe('MTN');
    expect(parsed?.receipt.receivedFullAmount).toBe(true);
    expect(parsed?.receiptNote).toBe(BA_PEER_CF_RECEIPT_NOTE);
    expect(parsed?.matchedAgent.storeId).toBeNull();
    expect(parsed?.matchedAgent.boothId).toBeNull();
    expect(formatBaPeerCashFloatPlacement(parsed!.matchedAgent)).toBe(
      'Other Store · Booth A'
    );
    expect(parsed).not.toHaveProperty('commission');
    expect(parsed).not.toHaveProperty('customerPhone');
    expect(JSON.stringify(parsed)).not.toMatch(/\+260977|secret|paid commission/i);
    expect(parsed).not.toHaveProperty('chat');

    expect(LIVE_BA_PEER_CF_SCOPE_LABEL).toBe('Requests from your business');
    expect(LIVE_BA_PEER_CF_SCOPE_NOTE).toMatch(
      /does not give that other Owner access/i
    );
    expect(LIVE_BA_PEER_CF_RECEIPT_NOTE).toMatch(/attest/i);
    expect(LIVE_BA_PEER_CF_STATUS_NOTE).toMatch(/Agent receipt attestation/i);
    expect(LIVE_BA_PEER_CF_RECEIPT_NOTE).toMatch(
      /not a wallet transfer or provider settlement/i
    );
    expect(baPeerCashFloatUiStatusLabel()).toBe('Completed');
  });

  it('rejects non-completed / searching / in-progress shapes and bad receipt', () => {
    expect(
      parseBusinessAdminCompletedPeerCashFloatView(
        sampleTxn({ status: 'searching' })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminCompletedPeerCashFloatView(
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
    const page = parseListBusinessAdminCompletedPeerCashFloatResponse({
      transactions: [sampleTxn()],
      nextPageToken: 'tok-2',
      total: 99,
      revenue: 1000,
    });
    expect(page.transactions).toHaveLength(1);
    expect(page).not.toHaveProperty('total');
  });

  it('resolves TB-ATL ids and maps not-found for Business Admin', () => {
    expect(resolveBaPeerCashFloatRequestId('TB-ATL-000001')).toBe(
      'TB-ATL-000001'
    );
    expect(
      resolveBaPeerCashFloatRequestId('peer_cash_float:TB-ATL-000001')
    ).toBe('TB-ATL-000001');
    expect(resolveBaPeerCashFloatRequestId('req-done-1')).toBeNull();

    expect(() =>
      parseListBusinessAdminCompletedPeerCashFloatResponse({
        transactions: 'nope',
      })
    ).toThrow(
      expect.objectContaining({
        kind: 'invalid_argument',
        message: 'Invalid listBusinessAdminCompletedPeerCashFloat response.',
      })
    );
    expect(() =>
      parseGetBusinessAdminCompletedPeerCashFloatResponse({
        transaction: sampleTxn({ status: 'searching' }),
      })
    ).toThrow(
      expect.objectContaining({
        kind: 'invalid_argument',
        message: 'Invalid getBusinessAdminCompletedPeerCashFloat response.',
      })
    );

    const mapped = mapBusinessAdminPeerCashFloatTxnError({
      code: 'functions/not-found',
      message: 'Peer Cash/Float transaction was not found.',
    });
    expect(mapped.kind).toBe('not_found');
    expect(mapped.message).toMatch(/Business Admin/i);
  });
});