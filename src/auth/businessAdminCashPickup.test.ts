import { describe, expect, it } from 'vitest';
import {
  LIVE_BA_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL,
  LIVE_BA_CASH_PICKUP_SCOPE_LABEL,
  baCashPickupHoldStateDescription,
  baCashPickupHoldStateLabel,
  baCashPickupStatusLabel,
  formatBaCashPickupAssignment,
  mapBusinessAdminCashPickupError,
  parseBusinessAdminCashPickupRequestView,
  parseGetBusinessAdminCashPickupRequestResponse,
  parseListBusinessAdminCashPickupRequestsResponse,
} from './businessAdminCashPickup';
import {
  BA_CASH_PICKUP_HOLD_HELD,
  BA_CASH_PICKUP_HOLD_SETTLED,
  BA_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
  BA_CASH_PICKUP_STATUS_COMPLETED,
} from '../types/businessAdminCashPickup';

const ASSIGNED = {
  publicAgentId: 'TB-AGT-000001',
  agentDisplayName: 'Synth BoothAgent',
  businessId: 'TB-BIZ-009901',
  businessName: 'Live Agency',
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  boothId: 'TB-BTH-000001',
  boothName: 'Counter 1',
  servicePointLabel: null,
  assignedAt: '2026-12-06T10:00:00.000Z',
};

function sampleRequest(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    requestId: 'TB-CPR-000001',
    serviceType: 'cashPickup',
    transactionType: 'withdrawal',
    currency: 'ZMW',
    amount: '250.00',
    reservationFee: '5.00',
    vendorType: 'mno',
    vendorName: 'MTN',
    vendorCode: 'mtn',
    status: BA_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
    hasProviderConfirmation: false,
    providerConfirmationNote:
      'hasProviderConfirmation reflects an Agent-entered provider reference only.',
    holdState: BA_CASH_PICKUP_HOLD_HELD,
    assigned: ASSIGNED,
    createdAt: '2026-12-06T09:00:00.000Z',
    completedAt: null,
    customerPhone: '+260977000000',
    customerNrc: '123456/78/1',
    countdownSeconds: 120,
    trackingUrl: 'https://example.test/track',
    ...overrides,
  };
}

describe('parseBusinessAdminCashPickupRequestView allowlist', () => {
  it('parses assigned/completed allowlisted facts only', () => {
    const assigned = parseBusinessAdminCashPickupRequestView(sampleRequest());
    expect(assigned).not.toBeNull();
    expect(assigned?.status).toBe(BA_CASH_PICKUP_STATUS_AGENT_ASSIGNED);
    expect(assigned?.amount).toBe('250.00');
    expect(assigned?.holdState).toBe(BA_CASH_PICKUP_HOLD_HELD);
    expect(assigned).not.toHaveProperty('customerPhone');
    expect(assigned).not.toHaveProperty('countdownSeconds');
    expect(JSON.stringify(assigned)).not.toMatch(
      /\+260977|123456\/78\/1|countdown|tracking/i
    );
    expect(formatBaCashPickupAssignment(assigned!.assigned)).toBe(
      'Synth BoothAgent · Cairo Road · Counter 1'
    );
    expect(baCashPickupStatusLabel(assigned!.status)).toBe('Agent assigned');
    expect(baCashPickupHoldStateLabel(assigned!.holdState)).toBe('Held');
    expect(baCashPickupHoldStateDescription(assigned!.holdState)).toMatch(
      /Business Admins cannot pay or release/i
    );
    expect(LIVE_BA_CASH_PICKUP_SCOPE_LABEL).toBe(
      'Cash Pickup assigned to your business.'
    );
    expect(LIVE_BA_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL).toMatch(
      /not independently verified provider settlement/i
    );

    const completed = parseBusinessAdminCashPickupRequestView(
      sampleRequest({
        status: BA_CASH_PICKUP_STATUS_COMPLETED,
        completedAt: '2026-12-06T12:00:00.000Z',
        holdState: BA_CASH_PICKUP_HOLD_SETTLED,
        hasProviderConfirmation: true,
      })
    );
    expect(completed?.status).toBe(BA_CASH_PICKUP_STATUS_COMPLETED);
    expect(completed?.holdState).toBe(BA_CASH_PICKUP_HOLD_SETTLED);
  });

  it('excludes awaiting_agent / Finding an Agent / foreign statuses', () => {
    expect(
      parseBusinessAdminCashPickupRequestView(
        sampleRequest({ status: 'Finding an Agent' })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminCashPickupRequestView(
        sampleRequest({ status: 'awaiting_agent' })
      )
    ).toBeNull();
  });
});

describe('BA Cash Pickup list/get parsers and errors', () => {
  it('parses list without inventing totals and wraps BA callable names', () => {
    const list = parseListBusinessAdminCashPickupRequestsResponse({
      requests: [sampleRequest()],
      nextPageToken: 'tok-2',
      total: 99,
    });
    expect(list.requests).toHaveLength(1);
    expect(list).not.toHaveProperty('total');
    expect(() =>
      parseListBusinessAdminCashPickupRequestsResponse({ requests: null })
    ).toThrowError(/listBusinessAdminCashPickupRequests/i);
    expect(() =>
      parseGetBusinessAdminCashPickupRequestResponse({})
    ).toThrowError(/getBusinessAdminCashPickupRequest/i);
  });

  it('maps not-found for Business Admin scope', () => {
    expect(
      mapBusinessAdminCashPickupError({ code: 'functions/not-found' })
    ).toMatchObject({
      kind: 'not_found',
      message: expect.stringMatching(/Business Admin/i),
    });
  });

  it('parses get detail', () => {
    const get = parseGetBusinessAdminCashPickupRequestResponse({
      request: sampleRequest(),
    });
    expect(get.request.requestId).toBe('TB-CPR-000001');
  });
});
