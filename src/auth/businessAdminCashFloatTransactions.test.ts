import { describe, expect, it } from 'vitest';
import {
  LIVE_BA_CF_TXN_EVENTS_NOTE,
  LIVE_BA_CF_TXN_RECEIPT_NOTE,
  LIVE_BA_CF_TXN_SCOPE_LABEL,
  LIVE_BA_CF_TXN_STATUS_NOTE,
  formatBaCashFloatTxnPlacement,
  mapBusinessAdminCashFloatTxnError,
  baCashFloatTxnUiStatusLabel,
  parseBusinessAdminCompletedCashFloatTransactionView,
  parseGetBusinessAdminCompletedCashFloatTransactionResponse,
  parseListBusinessAdminCompletedCashFloatTransactionsResponse,
  resolveBaCashFloatTxnRequestId,
} from './businessAdminCashFloatTransactions';
import { BA_CF_TXN_RECEIPT_NOTE } from '../types/businessAdminCashFloatTransactions';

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
    receiptNote: BA_CF_TXN_RECEIPT_NOTE,
    fee: 10,
    commission: 5,
    customerPhone: '+260977001122',
    ...overrides,
  };
}

describe('parseBusinessAdminCompletedCashFloatTransactionView', () => {
  it('parses completed Float with separate fulfilment/receipt timestamps', () => {
    const parsed = parseBusinessAdminCompletedCashFloatTransactionView(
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
    expect(parsed?.receiptNote).toBe(BA_CF_TXN_RECEIPT_NOTE);
    expect(parsed?.agent.boothId).toBeNull();
    expect(formatBaCashFloatTxnPlacement(parsed!.agent)).toBe('Cairo Road');
    expect(parsed).not.toHaveProperty('fee');
    expect(parsed).not.toHaveProperty('commission');
    expect(JSON.stringify(parsed)).not.toMatch(/\+260977|paid commission/i);
    expect(LIVE_BA_CF_TXN_SCOPE_LABEL).toMatch(/Owner→Agent Cash\/Float/i);
    expect(LIVE_BA_CF_TXN_RECEIPT_NOTE).toMatch(/not proof of a wallet debit/i);
    expect(LIVE_BA_CF_TXN_STATUS_NOTE).toMatch(/approved and owner_fulfilled/i);
    expect(LIVE_BA_CF_TXN_EVENTS_NOTE).toMatch(
      /separate events with their own server timestamps/i
    );
    expect(baCashFloatTxnUiStatusLabel()).toBe('Completed');
  });

  it('excludes approved / owner_fulfilled and incomplete receipts', () => {
    expect(
      parseBusinessAdminCompletedCashFloatTransactionView(
        sampleTxn({ status: 'approved' })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminCompletedCashFloatTransactionView(
        sampleTxn({ status: 'owner_fulfilled' })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminCompletedCashFloatTransactionView(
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
    const page = parseListBusinessAdminCompletedCashFloatTransactionsResponse({
      transactions: [sampleTxn()],
      nextPageToken: 'tok-2',
      total: 50,
    });
    expect(page.transactions).toHaveLength(1);
    expect(page).not.toHaveProperty('total');
    expect(resolveBaCashFloatTxnRequestId('TB-CFR-000001')).toBe(
      'TB-CFR-000001'
    );
    expect(
      resolveBaCashFloatTxnRequestId('owner_cash_float:TB-CFR-000001')
    ).toBe('TB-CFR-000001');
    expect(resolveBaCashFloatTxnRequestId('TB-ATL-000001')).toBeNull();

    expect(() =>
      parseListBusinessAdminCompletedCashFloatTransactionsResponse({
        transactions: 'nope',
      })
    ).toThrow(
      expect.objectContaining({
        kind: 'invalid_argument',
        message:
          'Invalid listBusinessAdminCompletedCashFloatTransactions response.',
      })
    );
    expect(() =>
      parseGetBusinessAdminCompletedCashFloatTransactionResponse({
        transaction: sampleTxn({ status: 'approved' }),
      })
    ).toThrow(
      expect.objectContaining({
        kind: 'invalid_argument',
        message:
          'Invalid getBusinessAdminCompletedCashFloatTransaction response.',
      })
    );

    const mapped = mapBusinessAdminCashFloatTxnError({
      code: 'functions/not-found',
      message: 'Owner Cash/Float transaction was not found.',
    });
    expect(mapped.kind).toBe('not_found');
    expect(mapped.message).toMatch(/Business Admin/i);
  });
});