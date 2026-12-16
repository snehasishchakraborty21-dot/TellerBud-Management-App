import { describe, expect, it } from 'vitest';
import {
  LIVE_BA_PEER_CF_REQ_RECEIPT_NOTE,
  LIVE_BA_PEER_CF_REQ_SCOPE_LABEL,
  baPeerCashFloatStatusLabel,
  formatBaPeerCashFloatAgent,
  parseBusinessAdminPeerCashFloatRequestView,
  parseGetBusinessAdminPeerCashFloatRequestResponse,
  parseListBusinessAdminPeerCashFloatRequestsResponse,
} from './businessAdminPeerCashFloat';
import {
  BA_PEER_CF_REQ_STATUSES,
  BA_PEER_CF_REQ_STATUS_CANCELLED,
  BA_PEER_CF_REQ_STATUS_COMPLETED,
  BA_PEER_CF_REQ_STATUS_IN_PROGRESS,
  BA_PEER_CF_REQ_STATUS_MATCHED,
  BA_PEER_CF_REQ_STATUS_NO_AGENT,
  BA_PEER_CF_REQ_STATUS_SEARCHING,
  BA_PEER_CF_REQ_STATUS_TIMED_OUT,
} from '../types/businessAdminPeerCashFloat';

const REQUESTER = {
  publicAgentId: 'TB-AGT-000001',
  displayName: 'Requester One',
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  boothId: 'TB-BTH-000001',
  boothName: 'Counter 1',
  businessId: 'TB-BIZ-000001',
};

const MATCHED = {
  publicAgentId: 'TB-AGT-000099',
  displayName: 'Matched Peer',
  storeId: 'TB-STR-000002',
  storeName: 'Other Store',
  boothId: 'TB-BTH-000002',
  boothName: 'Booth 2',
  businessId: 'TB-BIZ-000002',
};

const RECEIPT = {
  receivedFullAmount: true,
  amount: '1500.00',
  amountNgwee: 150000,
  currency: 'ZMW',
  recordedAt: '2026-08-14T12:00:00.000Z',
  confirmedByPublicAgentId: 'TB-AGT-000001',
  vendorType: null,
  vendorName: null,
  vendorCode: null,
};

function sampleRequest(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    requestId: 'TB-ATL-000001',
    status: BA_PEER_CF_REQ_STATUS_SEARCHING,
    requestType: 'cash',
    amount: '1500.00',
    amountNgwee: 150000,
    currency: 'ZMW',
    vendorType: null,
    vendorName: null,
    vendorCode: null,
    requester: REQUESTER,
    matchedAgent: null,
    createdAt: '2026-08-14T10:00:00.000Z',
    matchedAt: null,
    inProgressAt: null,
    completedAt: null,
    timedOutAt: null,
    cancelledAt: null,
    cancellationReason: null,
    cancelledByPublicAgentId: null,
    noAgentAvailableAt: null,
    receipt: null,
    privateOffer: 'secret',
    ...overrides,
  };
}

describe('parseBusinessAdminPeerCashFloatRequestView', () => {
  it('parses all seven saved statuses with BA labels', () => {
    const labels: Record<string, string> = {
      [BA_PEER_CF_REQ_STATUS_SEARCHING]: 'Searching',
      [BA_PEER_CF_REQ_STATUS_MATCHED]: 'Matched',
      [BA_PEER_CF_REQ_STATUS_IN_PROGRESS]: 'In progress',
      [BA_PEER_CF_REQ_STATUS_COMPLETED]: 'Completed',
      [BA_PEER_CF_REQ_STATUS_TIMED_OUT]: 'Timed out',
      [BA_PEER_CF_REQ_STATUS_CANCELLED]: 'Cancelled',
      [BA_PEER_CF_REQ_STATUS_NO_AGENT]: 'No Agent available',
    };
    expect(BA_PEER_CF_REQ_STATUSES).toHaveLength(7);
    for (const status of BA_PEER_CF_REQ_STATUSES) {
      const row = parseBusinessAdminPeerCashFloatRequestView(
        sampleRequest({
          status,
          requestId: `TB-ATL-00000${BA_PEER_CF_REQ_STATUSES.indexOf(status) + 1}`,
          matchedAgent:
            status === BA_PEER_CF_REQ_STATUS_MATCHED ||
            status === BA_PEER_CF_REQ_STATUS_IN_PROGRESS ||
            status === BA_PEER_CF_REQ_STATUS_COMPLETED
              ? MATCHED
              : null,
        })
      );
      expect(row).not.toBeNull();
      expect(row!.status).toBe(status);
      expect(baPeerCashFloatStatusLabel(row!.status)).toBe(labels[status]);
      expect(LIVE_BA_PEER_CF_REQ_SCOPE_LABEL).toMatch(/Requests from your business/i);
    }
  });

  it('keeps pre-match matched Agent unavailable and does not invent identity', () => {
    const searching = parseBusinessAdminPeerCashFloatRequestView(
      sampleRequest({
        status: BA_PEER_CF_REQ_STATUS_SEARCHING,
        matchedAgent: MATCHED,
      })
    );
    expect(searching!.matchedAgent).toBeNull();
    expect(formatBaPeerCashFloatAgent(searching!.matchedAgent)).toBe(
      'Unavailable'
    );

    const noAgent = parseBusinessAdminPeerCashFloatRequestView(
      sampleRequest({
        status: BA_PEER_CF_REQ_STATUS_NO_AGENT,
        matchedAgent: { publicAgentId: '' },
      })
    );
    expect(noAgent!.matchedAgent).toBeNull();
  });

  it('shows receipt only for completed with valid attestation — never invents', () => {
    const withReceipt = parseBusinessAdminPeerCashFloatRequestView(
      sampleRequest({
        status: BA_PEER_CF_REQ_STATUS_COMPLETED,
        matchedAgent: MATCHED,
        completedAt: '2026-08-14T12:00:00.000Z',
        receipt: RECEIPT,
      })
    );
    expect(withReceipt!.receipt).not.toBeNull();
    expect(withReceipt!.receiptNote).toBe(LIVE_BA_PEER_CF_REQ_RECEIPT_NOTE);
    expect(withReceipt!.receiptNote).toMatch(/not a wallet transfer/i);

    const completedNull = parseBusinessAdminPeerCashFloatRequestView(
      sampleRequest({
        status: BA_PEER_CF_REQ_STATUS_COMPLETED,
        matchedAgent: MATCHED,
        receipt: null,
      })
    );
    expect(completedNull!.receipt).toBeNull();
    expect(completedNull!.receiptNote).toBeNull();

    const matchedWithReceiptNoise = parseBusinessAdminPeerCashFloatRequestView(
      sampleRequest({
        status: BA_PEER_CF_REQ_STATUS_MATCHED,
        matchedAgent: MATCHED,
        receipt: RECEIPT,
      })
    );
    expect(matchedWithReceiptNoise!.status).toBe(BA_PEER_CF_REQ_STATUS_MATCHED);
    expect(matchedWithReceiptNoise!.receipt).toBeNull();
    expect(matchedWithReceiptNoise!.receiptNote).toBeNull();

    const inProgressNoise = parseBusinessAdminPeerCashFloatRequestView(
      sampleRequest({
        status: BA_PEER_CF_REQ_STATUS_IN_PROGRESS,
        matchedAgent: MATCHED,
        receipt: RECEIPT,
      })
    );
    expect(inProgressNoise!.receipt).toBeNull();
  });

  it('rejects unmappable shapes and skips them in list parse', () => {
    expect(
      parseBusinessAdminPeerCashFloatRequestView(
        sampleRequest({ requestId: 'BAD-ID' })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminPeerCashFloatRequestView(
        sampleRequest({ status: 'processing' })
      )
    ).toBeNull();

    const list = parseListBusinessAdminPeerCashFloatRequestsResponse({
      requests: [
        sampleRequest({ requestId: 'TB-ATL-000010' }),
        sampleRequest({ requestId: 'FOREIGN' }),
        sampleRequest({
          requestId: 'TB-ATL-000011',
          status: BA_PEER_CF_REQ_STATUS_TIMED_OUT,
        }),
      ],
      nextPageToken: 'tok',
    });
    expect(list.requests).toHaveLength(2);
    expect(list.nextPageToken).toBe('tok');
  });

  it('get parse throws for missing/unmappable detail — never substitutes list data', () => {
    expect(() =>
      parseGetBusinessAdminPeerCashFloatRequestResponse({ request: null })
    ).toThrow();
    expect(() =>
      parseGetBusinessAdminPeerCashFloatRequestResponse({
        request: sampleRequest({ requestId: 'NOT-OURS' }),
      })
    ).toThrow();
  });
});
