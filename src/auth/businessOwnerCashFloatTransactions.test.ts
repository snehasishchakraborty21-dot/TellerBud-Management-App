import { describe, expect, it } from 'vitest';
import {
  LIVE_OWNER_CF_TXN_RECEIPT_NOTE,
  LIVE_OWNER_CF_TXN_STATUS_NOTE,
  formatOwnerCashFloatTxnPlacement,
  mapBusinessOwnerCashFloatTxnError,
  parseBusinessOwnerCompletedCashFloatTransactionView,
  parseListBusinessOwnerCompletedCashFloatTransactionsResponse,
  resolveOwnerCashFloatTxnRequestId,
} from './businessOwnerCashFloatTransactions';
import { OWNER_CF_TXN_RECEIPT_NOTE } from '../types/businessOwnerCashFloatTransactions';

function sampleTxn(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    transactionId: 'owner_cash_float:TB-CFR-000001',
    requestId: 'TB-CFR-000001',
    source: 'owner_cash_float',
    status: 'completed',
    requestType: 'float',
    amountNgwee: 200000,
    amount: '2000.00',
    currency: 'ZMW',
    completedAt: '2026-08-14T12:00:00.000Z',
    vendorType: 'mno',
    vendorName: 'Airtel',
    vendorCode: 'airtel',
    agent: {
      publicAgentId: 'TB-AGT-000001',
      displayName: 'Booth Agent',
      storeId: 'TB-STR-000001',
      storeName: 'Cairo Road',
      boothId: null,
      boothName: null,
      servicePointName: null,
    },
    ownerFulfilment: {
      deliveredFullAmount: true,
      amount: '2000.00',
      amountNgwee: 200000,
      currency: 'ZMW',
      requestType: 'float',
      method: 'manual_float_transfer',
      manualReference: 'REF-OWN-1',
      reportedAt: '2026-08-14T11:00:00.000Z',
      reportedByOwnerId: 'owner-1',
      vendorType: 'mno',
      vendorName: 'Airtel',
      vendorCode: 'airtel',
    },
    agentReceipt: {
      receivedFullAmount: true,
      amount: '2000.00',
      amountNgwee: 200000,
      currency: 'ZMW',
      requestType: 'float',
      confirmedAt: '2026-08-14T11:30:00.000Z',
      confirmedByPublicAgentId: 'TB-AGT-000001',
      vendorType: 'mno',
      vendorName: 'Airtel',
      vendorCode: 'airtel',
    },
    receiptNote: OWNER_CF_TXN_RECEIPT_NOTE,
    fee: 10,
    commission: 5,
    customerPhone: '+260977001122',
    ...overrides,
  };
}

describe('parseBusinessOwnerCompletedCashFloatTransactionView', () => {
  it('parses completed Float with separate fulfilment/receipt timestamps', () => {
    const parsed = parseBusinessOwnerCompletedCashFloatTransactionView(
      sampleTxn()
    );
    expect(parsed).not.toBeNull();
    expect(parsed?.status).toBe('completed');
    expect(parsed?.vendorName).toBe('Airtel');
    expect(parsed?.ownerFulfilment.reportedAt).toBe(
      '2026-08-14T11:00:00.000Z'
    );
    expect(parsed?.agentReceipt.confirmedAt).toBe(
      '2026-08-14T11:30:00.000Z'
    );
    expect(parsed?.receiptNote).toBe(OWNER_CF_TXN_RECEIPT_NOTE);
    expect(parsed?.agent.boothId).toBeNull();
    expect(formatOwnerCashFloatTxnPlacement(parsed!.agent)).toBe('Cairo Road');
    expect(parsed).not.toHaveProperty('fee');
    expect(parsed).not.toHaveProperty('commission');
    expect(JSON.stringify(parsed)).not.toMatch(/\+260977|paid commission/i);
    expect(LIVE_OWNER_CF_TXN_RECEIPT_NOTE).toMatch(
      /not proof of a wallet debit/i
    );
    expect(LIVE_OWNER_CF_TXN_STATUS_NOTE).toMatch(
      /approved and owner_fulfilled/i
    );
  });

  it('excludes approved / owner_fulfilled and incomplete receipts', () => {
    expect(
      parseBusinessOwnerCompletedCashFloatTransactionView(
        sampleTxn({ status: 'approved' })
      )
    ).toBeNull();
    expect(
      parseBusinessOwnerCompletedCashFloatTransactionView(
        sampleTxn({ status: 'owner_fulfilled' })
      )
    ).toBeNull();
    expect(
      parseBusinessOwnerCompletedCashFloatTransactionView(
        sampleTxn({
          agentReceipt: {
            ...(sampleTxn().agentReceipt as object),
            receivedFullAmount: false,
          },
        })
      )
    ).toBeNull();
  });
});

describe('list/get helpers', () => {
  it('parses list without inventing totals and resolves TB-CFR ids', () => {
    const page = parseListBusinessOwnerCompletedCashFloatTransactionsResponse({
      transactions: [sampleTxn()],
      nextPageToken: 'tok-2',
      total: 50,
    });
    expect(page.transactions).toHaveLength(1);
    expect(page).not.toHaveProperty('total');
    expect(resolveOwnerCashFloatTxnRequestId('TB-CFR-000001')).toBe(
      'TB-CFR-000001'
    );
    expect(
      resolveOwnerCashFloatTxnRequestId('owner_cash_float:TB-CFR-000001')
    ).toBe('TB-CFR-000001');
    expect(resolveOwnerCashFloatTxnRequestId('TB-ATL-000001')).toBeNull();
    expect(
      mapBusinessOwnerCashFloatTxnError({
        code: 'functions/not-found',
        message: 'Owner Cash/Float transaction was not found.',
      }).kind
    ).toBe('not_found');
  });
});
