import { describe, expect, it } from 'vitest';
import {
  LIVE_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL,
  LIVE_CASH_PICKUP_SCOPE_LABEL,
  formatOwnerCashPickupAssignment,
  mapBusinessOwnerCashPickupError,
  ownerCashPickupHoldStateDescription,
  ownerCashPickupHoldStateLabel,
  ownerCashPickupStatusLabel,
  parseBusinessOwnerCashPickupRequestView,
  parseGetBusinessOwnerCashPickupRequestResponse,
  parseListBusinessOwnerCashPickupRequestsResponse,
} from './businessOwnerCashPickup';
import {
  OWNER_CASH_PICKUP_HOLD_HELD,
  OWNER_CASH_PICKUP_HOLD_RELEASED,
  OWNER_CASH_PICKUP_HOLD_SETTLED,
  OWNER_CASH_PICKUP_HOLD_UNKNOWN,
  OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
  OWNER_CASH_PICKUP_STATUS_COMPLETED,
} from '../types/businessOwnerCashPickup';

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
    status: OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
    hasProviderConfirmation: false,
    providerConfirmationNote:
      'hasProviderConfirmation reflects an Agent-entered provider reference only.',
    holdState: OWNER_CASH_PICKUP_HOLD_HELD,
    assigned: ASSIGNED,
    createdAt: '2026-12-06T09:00:00.000Z',
    completedAt: null,
    // Prototype / forbidden fields — must never surface via allowlisted parse
    customerPhone: '+260977000000',
    customerNrc: '123456/78/1',
    countdownSeconds: 120,
    trackingUrl: 'https://example.test/track',
    ...overrides,
  };
}

describe('parseBusinessOwnerCashPickupRequestView allowlist', () => {
  it('parses assigned/completed allowlisted facts only', () => {
    const assigned = parseBusinessOwnerCashPickupRequestView(sampleRequest());
    expect(assigned).not.toBeNull();
    expect(assigned?.status).toBe(OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED);
    expect(assigned?.amount).toBe('250.00');
    expect(assigned?.reservationFee).toBe('5.00');
    expect(assigned?.holdState).toBe(OWNER_CASH_PICKUP_HOLD_HELD);
    expect(assigned?.assigned.publicAgentId).toBe('TB-AGT-000001');
    expect(assigned).not.toHaveProperty('customerPhone');
    expect(assigned).not.toHaveProperty('customerNrc');
    expect(assigned).not.toHaveProperty('countdownSeconds');
    expect(JSON.stringify(assigned)).not.toMatch(/\+260977|123456\/78\/1|countdown|tracking/i);

    const completed = parseBusinessOwnerCashPickupRequestView(
      sampleRequest({
        status: OWNER_CASH_PICKUP_STATUS_COMPLETED,
        completedAt: '2026-12-06T12:00:00.000Z',
        holdState: OWNER_CASH_PICKUP_HOLD_SETTLED,
        hasProviderConfirmation: true,
      })
    );
    expect(completed?.status).toBe(OWNER_CASH_PICKUP_STATUS_COMPLETED);
    expect(completed?.holdState).toBe(OWNER_CASH_PICKUP_HOLD_SETTLED);
    expect(completed?.hasProviderConfirmation).toBe(true);
  });

  it('excludes legacy / finding-agent / foreign statuses as represented by the API', () => {
    expect(
      parseBusinessOwnerCashPickupRequestView(
        sampleRequest({ status: 'Finding an Agent' })
      )
    ).toBeNull();
    expect(
      parseBusinessOwnerCashPickupRequestView(
        sampleRequest({ status: 'finding_agent' })
      )
    ).toBeNull();
    expect(
      parseBusinessOwnerCashPickupRequestView(
        sampleRequest({ status: 'pending' })
      )
    ).toBeNull();
    expect(
      parseBusinessOwnerCashPickupRequestView(
        sampleRequest({ assigned: { ...ASSIGNED, publicAgentId: '' } })
      )
    ).toBeNull();
    expect(
      parseBusinessOwnerCashPickupRequestView(
        sampleRequest({ assigned: null })
      )
    ).toBeNull();
  });
});

describe('list/get response parsing', () => {
  it('filters invalid rows from list and keeps pagination token', () => {
    const parsed = parseListBusinessOwnerCashPickupRequestsResponse({
      requests: [
        sampleRequest(),
        sampleRequest({ status: 'Finding an Agent', requestId: 'TB-CPR-LEGACY' }),
        sampleRequest({
          requestId: 'TB-CPR-000002',
          status: OWNER_CASH_PICKUP_STATUS_COMPLETED,
        }),
      ],
      nextPageToken: 'page-2',
    });
    expect(parsed.requests.map((r) => r.requestId)).toEqual([
      'TB-CPR-000001',
      'TB-CPR-000002',
    ]);
    expect(parsed.nextPageToken).toBe('page-2');
  });

  it('rejects stale/foreign get payloads without an allowlisted request', () => {
    let legacyErr: unknown;
    try {
      parseGetBusinessOwnerCashPickupRequestResponse({
        request: sampleRequest({ status: 'Finding an Agent' }),
      });
    } catch (err) {
      legacyErr = err;
    }
    expect(legacyErr).toMatchObject({ kind: 'invalid_argument' });

    let missingErr: unknown;
    try {
      parseGetBusinessOwnerCashPickupRequestResponse({ request: null });
    } catch (err) {
      missingErr = err;
    }
    expect(missingErr).toMatchObject({ kind: 'invalid_argument' });
  });
});

describe('Owner Cash Pickup labels', () => {
  it('labels scope and Agent-entered provider confirmation honestly', () => {
    expect(LIVE_CASH_PICKUP_SCOPE_LABEL).toBe('Assigned to your business');
    expect(LIVE_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL).toMatch(
      /Agent-entered/i
    );
    expect(LIVE_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL).toMatch(
      /not independently verified/i
    );
  });

  it('distinguishes hold states without implying Owner pay/release controls', () => {
    expect(ownerCashPickupStatusLabel(OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED)).toBe(
      'Agent assigned'
    );
    expect(ownerCashPickupStatusLabel(OWNER_CASH_PICKUP_STATUS_COMPLETED)).toBe(
      'Completed'
    );
    expect(ownerCashPickupHoldStateLabel(OWNER_CASH_PICKUP_HOLD_HELD)).toBe('Held');
    expect(ownerCashPickupHoldStateLabel(OWNER_CASH_PICKUP_HOLD_SETTLED)).toBe(
      'Settled'
    );
    expect(ownerCashPickupHoldStateLabel(OWNER_CASH_PICKUP_HOLD_RELEASED)).toBe(
      'Released'
    );
    expect(ownerCashPickupHoldStateLabel(OWNER_CASH_PICKUP_HOLD_UNKNOWN)).toBe(
      'Unknown'
    );
    for (const state of [
      OWNER_CASH_PICKUP_HOLD_HELD,
      OWNER_CASH_PICKUP_HOLD_SETTLED,
      OWNER_CASH_PICKUP_HOLD_RELEASED,
      OWNER_CASH_PICKUP_HOLD_UNKNOWN,
    ] as const) {
      const description = ownerCashPickupHoldStateDescription(state);
      expect(description).toMatch(/cannot (pay|release)|not Owner-controlled/i);
      expect(description).not.toMatch(/Pay now|Click to release|Mark complete/i);
    }
  });

  it('formats assignment snapshot from returned fields', () => {
    expect(formatOwnerCashPickupAssignment(ASSIGNED as never)).toContain(
      'Synth BoothAgent'
    );
    expect(formatOwnerCashPickupAssignment(ASSIGNED as never)).toContain(
      'Cairo Road'
    );
  });
});

describe('mapBusinessOwnerCashPickupError', () => {
  it('maps not-found for stale/foreign detail', () => {
    expect(
      mapBusinessOwnerCashPickupError({
        code: 'functions/not-found',
        message: 'not found',
      }).kind
    ).toBe('not_found');
  });
});
