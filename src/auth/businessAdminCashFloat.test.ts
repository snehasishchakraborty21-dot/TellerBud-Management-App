import { describe, expect, it } from 'vitest';
import {
  LIVE_BA_CASH_FLOAT_ATTESTATION_NOTE,
  LIVE_BA_CASH_FLOAT_OWNER_FULFILLED_NOTE,
  LIVE_BA_CASH_FLOAT_SCOPE_LABEL,
  baCashFloatStatusLabel,
  formatBaCashFloatAgent,
  formatBaCashFloatPlacement,
  mapBusinessAdminCashFloatError,
  parseBusinessAdminCashFloatRequestView,
  parseGetBusinessAdminCashFloatRequestResponse,
  parseListBusinessAdminCashFloatRequestsResponse,
} from './businessAdminCashFloat';
import {
  BA_CASH_FLOAT_STATUS_APPROVED,
  BA_CASH_FLOAT_STATUS_COMPLETED,
  BA_CASH_FLOAT_STATUS_OWNER_FULFILLED,
  BA_CASH_FLOAT_STATUS_PENDING_REVIEW,
  BA_CASH_FLOAT_STATUS_REJECTED,
} from '../types/businessAdminCashFloat';

function sampleRequest(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    requestId: 'TB-CFR-000001',
    status: BA_CASH_FLOAT_STATUS_PENDING_REVIEW,
    requestType: 'cash',
    amountNgwee: 250000,
    amount: '2500.00',
    currency: 'ZMW',
    businessId: 'TB-BIZ-000001',
    recipientOwnerId: 'owner-1',
    createdByPublicAgentId: 'TB-AGT-000001',
    agentDisplayName: 'Synth BoothAgent',
    storeId: 'TB-STR-000001',
    boothId: 'TB-BTH-000001',
    storeName: 'Cairo Road',
    boothName: 'Counter 1',
    servicePointName: null,
    vendorType: null,
    vendorName: null,
    vendorCode: null,
    createdAt: '2026-08-14T10:00:00.000Z',
    decidedAt: null,
    decidedByOwnerId: null,
    rejectionReason: null,
    ownerFulfilment: null,
    agentReceipt: null,
    customerPhone: '+260977001122',
    privateOffer: 'secret',
    ...overrides,
  };
}

const FULFILMENT = {
  deliveredFullAmount: true,
  amountNgwee: 250000,
  amount: '2500.00',
  currency: 'ZMW',
  requestType: 'cash',
  method: 'physical_cash_handover',
  manualReference: 'HAND-1',
  reportedAt: '2026-08-14T11:00:00.000Z',
  reportedByOwnerId: 'owner-1',
  vendorType: null,
  vendorName: null,
  vendorCode: null,
};

const RECEIPT = {
  receivedFullAmount: true,
  amountNgwee: 250000,
  amount: '2500.00',
  currency: 'ZMW',
  requestType: 'cash',
  confirmedAt: '2026-08-14T12:00:00.000Z',
  confirmedByPublicAgentId: 'TB-AGT-000001',
  vendorType: null,
  vendorName: null,
  vendorCode: null,
};

describe('parseBusinessAdminCashFloatRequestView', () => {
  it('parses all five statuses with BA labels and omits private fields', () => {
    const pending = parseBusinessAdminCashFloatRequestView(sampleRequest());
    expect(pending.status).toBe(BA_CASH_FLOAT_STATUS_PENDING_REVIEW);
    expect(baCashFloatStatusLabel(pending.status)).toBe('Pending Review');
    expect(formatBaCashFloatAgent(pending)).toBe('Synth BoothAgent');
    expect(formatBaCashFloatPlacement(pending)).toBe('Cairo Road · Counter 1');
    expect(pending).not.toHaveProperty('customerPhone');
    expect(JSON.stringify(pending)).not.toMatch(/\+260977|secret/i);

    expect(
      baCashFloatStatusLabel(BA_CASH_FLOAT_STATUS_APPROVED)
    ).toBe('Approved');
    expect(
      baCashFloatStatusLabel(BA_CASH_FLOAT_STATUS_REJECTED)
    ).toBe('Rejected');
    expect(
      baCashFloatStatusLabel(BA_CASH_FLOAT_STATUS_OWNER_FULFILLED)
    ).toBe('Awaiting Agent receipt');
    expect(
      baCashFloatStatusLabel(BA_CASH_FLOAT_STATUS_COMPLETED)
    ).toBe('Completed');
    expect(LIVE_BA_CASH_FLOAT_SCOPE_LABEL).toMatch(/your Business/i);
    expect(LIVE_BA_CASH_FLOAT_OWNER_FULFILLED_NOTE).toMatch(
      /awaiting Agent receipt/i
    );
    expect(LIVE_BA_CASH_FLOAT_ATTESTATION_NOTE).toMatch(
      /do not establish a wallet debit/i
    );
  });

  it('keeps fulfilment and receipt only for allowed statuses', () => {
    const fulfilled = parseBusinessAdminCashFloatRequestView(
      sampleRequest({
        status: BA_CASH_FLOAT_STATUS_OWNER_FULFILLED,
        decidedAt: '2026-08-14T10:30:00.000Z',
        decidedByOwnerId: 'owner-1',
        ownerFulfilment: FULFILMENT,
        agentReceipt: RECEIPT,
      })
    );
    expect(fulfilled.ownerFulfilment?.reportedAt).toBe(
      '2026-08-14T11:00:00.000Z'
    );
    expect(fulfilled.agentReceipt).toBeNull();

    const completed = parseBusinessAdminCashFloatRequestView(
      sampleRequest({
        status: BA_CASH_FLOAT_STATUS_COMPLETED,
        decidedAt: '2026-08-14T10:30:00.000Z',
        decidedByOwnerId: 'owner-1',
        ownerFulfilment: FULFILMENT,
        agentReceipt: RECEIPT,
      })
    );
    expect(completed.agentReceipt?.confirmedAt).toBe(
      '2026-08-14T12:00:00.000Z'
    );
  });
});

describe('BA Cash/Float list/get parsers and errors', () => {
  it('parses list without inventing totals and wraps BA callable names', () => {
    const list = parseListBusinessAdminCashFloatRequestsResponse({
      requests: [sampleRequest()],
      nextPageToken: 'tok-2',
      total: 99,
    });
    expect(list.requests).toHaveLength(1);
    expect(list).not.toHaveProperty('total');
    expect(() =>
      parseListBusinessAdminCashFloatRequestsResponse({})
    ).toThrowError(/listBusinessAdminCashFloatRequests/i);
    expect(() =>
      parseGetBusinessAdminCashFloatRequestResponse({})
    ).toThrowError(/getBusinessAdminCashFloatRequest/i);
  });

  it('maps not-found for Business Admin scope', () => {
    expect(
      mapBusinessAdminCashFloatError({ code: 'functions/not-found' })
    ).toMatchObject({
      kind: 'not_found',
      message: expect.stringMatching(/Business Admin/i),
    });
  });
});
