import { describe, expect, it } from 'vitest';
import {
  LIVE_ADMIN_CASH_PICKUP_DEADLINE_PASSED_LABEL,
  LIVE_ADMIN_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL,
  adminCashPickupDispatchSummaryLabel,
  adminCashPickupHoldStateDescription,
  adminCashPickupStatusLabel,
  formatAdminCashPickupAssignment,
  mapAdminCashPickupError,
  parseAdminCashPickupRequestView,
  parseGetAdminCashPickupRequestResponse,
  parseListAdminCashPickupRequestsResponse,
} from './adminCashPickup';
import {
  ADMIN_CASH_PICKUP_ASSIGNMENT_ASSIGNED,
  ADMIN_CASH_PICKUP_ASSIGNMENT_BUSINESS_UNKNOWN,
  ADMIN_CASH_PICKUP_ASSIGNMENT_UNASSIGNED,
  ADMIN_CASH_PICKUP_HOLD_HELD,
  ADMIN_CASH_PICKUP_STATUS_AWAITING_AGENT,
  ADMIN_CASH_PICKUP_STATUS_COMPLETED,
} from '../types/adminCashPickup';

function sampleRequest(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    requestId: 'TB-CPR-000100',
    serviceType: 'cashPickup',
    transactionType: 'withdrawal',
    currency: 'ZMW',
    amount: '500.00',
    reservationFee: '10.00',
    vendorType: 'mno',
    vendorName: 'MTN',
    vendorCode: 'mtn',
    status: ADMIN_CASH_PICKUP_STATUS_AWAITING_AGENT,
    acceptanceDeadlinePassed: false,
    hasProviderConfirmation: false,
    providerConfirmationNote:
      'hasProviderConfirmation reflects an Agent-entered provider reference only.',
    holdState: ADMIN_CASH_PICKUP_HOLD_HELD,
    assignment: {
      state: ADMIN_CASH_PICKUP_ASSIGNMENT_UNASSIGNED,
      publicAgentId: null,
      agentDisplayName: null,
      businessId: null,
      businessName: null,
      storeId: null,
      storeName: null,
      boothId: null,
      boothName: null,
      servicePointLabel: null,
      assignedAt: null,
      businessUnknownNote: null,
    },
    dispatch: {
      ledgerStatus: 'offers_sent',
      summary: 'offers_sent',
      note: 'Dispatch ledger reflects the last recorded offer fan-out outcome.',
    },
    createdAt: '2026-12-06T09:00:00.000Z',
    assignedAt: null,
    cancelledAt: null,
    expiredAt: null,
    completedAt: null,
    customerPhone: '+260977000000',
    customerNrc: '123456/78/1',
    countdownSeconds: 90,
    ...overrides,
  };
}

describe('parseAdminCashPickupRequestView', () => {
  it('parses allowlisted facts and drops PII/countdown', () => {
    const parsed = parseAdminCashPickupRequestView(sampleRequest());
    expect(parsed).not.toBeNull();
    expect(parsed?.status).toBe(ADMIN_CASH_PICKUP_STATUS_AWAITING_AGENT);
    expect(parsed?.acceptanceDeadlinePassed).toBe(false);
    expect(parsed).not.toHaveProperty('customerPhone');
    expect(JSON.stringify(parsed)).not.toMatch(
      /\+260977|123456\/78\/1|countdown/i
    );
  });

  it('keeps awaiting_agent when acceptanceDeadlinePassed is true', () => {
    const parsed = parseAdminCashPickupRequestView(
      sampleRequest({ acceptanceDeadlinePassed: true })
    );
    expect(parsed?.status).toBe(ADMIN_CASH_PICKUP_STATUS_AWAITING_AGENT);
    expect(parsed?.acceptanceDeadlinePassed).toBe(true);
    expect(LIVE_ADMIN_CASH_PICKUP_DEADLINE_PASSED_LABEL).toMatch(
      /Acceptance deadline passed/i
    );
    expect(LIVE_ADMIN_CASH_PICKUP_DEADLINE_PASSED_LABEL).toMatch(
      /not Expired/i
    );
  });

  it('labels legacy assigned_business_unknown without inventing business', () => {
    const parsed = parseAdminCashPickupRequestView(
      sampleRequest({
        status: 'agent_assigned',
        assignment: {
          state: ADMIN_CASH_PICKUP_ASSIGNMENT_BUSINESS_UNKNOWN,
          publicAgentId: 'TB-AGT-000001',
          agentDisplayName: null,
          businessId: null,
          businessName: null,
          storeId: null,
          storeName: null,
          boothId: null,
          boothName: null,
          servicePointLabel: null,
          assignedAt: '2026-12-06T10:00:00.000Z',
          businessUnknownNote: null,
        },
      })
    );
    expect(parsed?.assignment.state).toBe(
      ADMIN_CASH_PICKUP_ASSIGNMENT_BUSINESS_UNKNOWN
    );
    expect(formatAdminCashPickupAssignment(parsed!.assignment)).toBe(
      'Business assignment unavailable'
    );
    expect(parsed?.assignment.businessUnknownNote).toMatch(
      /not inferred from the Agent/i
    );
  });

  it('excludes non-monitor statuses as represented by the API', () => {
    expect(
      parseAdminCashPickupRequestView(
        sampleRequest({ status: 'Finding an Agent' })
      )
    ).toBeNull();
    expect(
      parseAdminCashPickupRequestView(sampleRequest({ status: 'pending' }))
    ).toBeNull();
  });
});

describe('list/get parsing and errors', () => {
  it('filters invalid list rows and keeps pagination', () => {
    const page = parseListAdminCashPickupRequestsResponse({
      requests: [
        sampleRequest(),
        sampleRequest({ status: 'Finding an Agent', requestId: 'LEGACY' }),
        sampleRequest({
          requestId: 'TB-CPR-000101',
          status: ADMIN_CASH_PICKUP_STATUS_COMPLETED,
          assignment: {
            state: ADMIN_CASH_PICKUP_ASSIGNMENT_ASSIGNED,
            publicAgentId: 'TB-AGT-000002',
            agentDisplayName: 'Agent Two',
            businessId: 'TB-BIZ-009901',
            businessName: 'Live Agency',
            storeId: 'TB-STR-000001',
            storeName: 'Cairo',
            boothId: 'TB-BTH-000001',
            boothName: 'B1',
            servicePointLabel: null,
            assignedAt: '2026-12-06T11:00:00.000Z',
            businessUnknownNote: null,
          },
        }),
      ],
      nextPageToken: 'tok-2',
    });
    expect(page.requests.map((r) => r.requestId)).toEqual([
      'TB-CPR-000100',
      'TB-CPR-000101',
    ]);
    expect(page.nextPageToken).toBe('tok-2');
  });

  it('maps not-found and ambiguous_request_id distinctly', () => {
    expect(
      mapAdminCashPickupError({
        code: 'functions/not-found',
        message: 'not found',
      }).kind
    ).toBe('not_found');
    expect(
      mapAdminCashPickupError({
        code: 'functions/failed-precondition',
        message: 'ambiguous',
        details: { reason: 'ambiguous_request_id' },
      }).kind
    ).toBe('ambiguous_request_id');
  });

  it('rejects invalid get payloads', () => {
    let err: unknown;
    try {
      parseGetAdminCashPickupRequestResponse({
        request: sampleRequest({ status: 'Finding an Agent' }),
      });
    } catch (e) {
      err = e;
    }
    expect(err).toMatchObject({ kind: 'invalid_argument' });
  });
});

describe('Admin Cash Pickup labels', () => {
  it('labels statuses, dispatch ledger, hold, and provider confirmation honestly', () => {
    expect(adminCashPickupStatusLabel(ADMIN_CASH_PICKUP_STATUS_AWAITING_AGENT)).toBe(
      'Awaiting agent'
    );
    expect(adminCashPickupDispatchSummaryLabel('offers_sent')).toMatch(
      /saved ledger/i
    );
    expect(LIVE_ADMIN_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL).toMatch(
      /Agent-entered/i
    );
    expect(
      adminCashPickupHoldStateDescription(ADMIN_CASH_PICKUP_HOLD_HELD)
    ).toMatch(/does not offer pay or release/i);
  });
});
