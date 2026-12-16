import { describe, expect, it } from 'vitest';
import {
  LIVE_ADMIN_CF_TXN_BUSINESS_GATE_NOTE,
  LIVE_ADMIN_CF_TXN_EVENTS_NOTE,
  LIVE_ADMIN_CF_TXN_RECEIPT_NOTE,
  LIVE_ADMIN_CF_TXN_SCOPE_LABEL,
  LIVE_ADMIN_CF_TXN_SCOPE_NOTE,
  assertAdminCashFloatBusinessId,
  formatAdminCashFloatTxnPlacement,
  mapAdminCashFloatTxnError,
  parseAdminCompletedCashFloatTransactionView,
  parseGetAdminCompletedCashFloatTransactionResponse,
  parseListAdminCompletedCashFloatTransactionsResponse,
  resolveAdminCashFloatTxnRequestId,
} from './adminCashFloatTransactions';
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

describe('adminCashFloatTransactions parsers/auth', () => {
  it('parses completed Float with separate events and omits absent booth', () => {
    const parsed = parseAdminCompletedCashFloatTransactionView(sampleTxn());
    expect(parsed).not.toBeNull();
    expect(parsed?.requestId).toBe('TB-CFR-000001');
    expect(parsed?.vendorName).toBe('Airtel');
    expect(parsed?.ownerFulfilment.reportedAt).toBe(
      '2026-08-14T11:00:00.000Z'
    );
    expect(parsed?.agentReceipt.confirmedAt).toBe(
      '2026-08-14T11:30:00.000Z'
    );
    expect(parsed?.agent.boothId).toBeNull();
    expect(formatAdminCashFloatTxnPlacement(parsed!.agent)).toBe('Cairo Road');
    expect(parsed?.receiptNote).toBe(OWNER_CF_TXN_RECEIPT_NOTE);
    expect(parsed).not.toHaveProperty('fee');
    expect(parsed).not.toHaveProperty('commission');

    expect(LIVE_ADMIN_CF_TXN_SCOPE_LABEL).toMatch(
      /selected Business/i
    );
    expect(LIVE_ADMIN_CF_TXN_SCOPE_NOTE).toMatch(
      /never an Owner session or Agent employment/i
    );
    expect(LIVE_ADMIN_CF_TXN_EVENTS_NOTE).toMatch(/separate events/i);
    expect(LIVE_ADMIN_CF_TXN_RECEIPT_NOTE).toMatch(
      /not proof of a wallet debit/i
    );
    expect(LIVE_ADMIN_CF_TXN_BUSINESS_GATE_NOTE).toMatch(
      /Demo businesses are never used/i
    );
  });

  it('excludes approved / owner_fulfilled / rejected shapes', () => {
    expect(
      parseAdminCompletedCashFloatTransactionView(
        sampleTxn({ status: 'approved' })
      )
    ).toBeNull();
    expect(
      parseAdminCompletedCashFloatTransactionView(
        sampleTxn({ status: 'owner_fulfilled' })
      )
    ).toBeNull();
    expect(
      parseAdminCompletedCashFloatTransactionView(
        sampleTxn({ status: 'rejected' })
      )
    ).toBeNull();
  });

  it('parses list/get without inventing totals', () => {
    const page = parseListAdminCompletedCashFloatTransactionsResponse({
      transactions: [sampleTxn()],
      nextPageToken: 'tok-2',
      total: 999,
      revenue: 12000,
    });
    expect(page.transactions).toHaveLength(1);
    expect(page.nextPageToken).toBe('tok-2');
    expect(page).not.toHaveProperty('total');

    const detail = parseGetAdminCompletedCashFloatTransactionResponse({
      transaction: sampleTxn(),
    });
    expect(detail.transaction.requestId).toBe('TB-CFR-000001');
  });

  it('asserts businessId and resolves TB-CFR request ids', () => {
    expect(assertAdminCashFloatBusinessId('TB-BIZ-000001')).toBe(
      'TB-BIZ-000001'
    );
    expect(() => assertAdminCashFloatBusinessId('BIZ-DEMO')).toThrow();
    expect(resolveAdminCashFloatTxnRequestId('TB-CFR-000001')).toBe(
      'TB-CFR-000001'
    );
    expect(
      resolveAdminCashFloatTxnRequestId('owner_cash_float:TB-CFR-000001')
    ).toBe('TB-CFR-000001');
    expect(resolveAdminCashFloatTxnRequestId('TB-ATL-000001')).toBeNull();
  });

  it('maps errors including business_not_found', () => {
    expect(
      mapAdminCashFloatTxnError({
        code: 'functions/not-found',
        message: 'Business not found.',
      }).kind
    ).toBe('business_not_found');
    expect(
      mapAdminCashFloatTxnError({
        code: 'functions/not-found',
        message: 'Owner Cash/Float transaction was not found.',
      }).kind
    ).toBe('not_found');
    expect(
      mapAdminCashFloatTxnError({ code: 'functions/unauthenticated' }).kind
    ).toBe('unauthenticated');
  });
});
