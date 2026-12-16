import { describe, expect, it } from 'vitest';
import {
  parseAdminServiceModeDetails,
  parseAdminServiceModeListItem,
  parseGetAdminServiceModeResponse,
  parseListAdminServiceModesResponse,
} from './adminServiceModes';

const listRow = {
  serviceCode: 'cashPickup',
  displayName: 'Cash Pickup',
  catalogSource: 'PHASE1_SERVICE_MODES',
  modeDefinitionSource: 'server_owned_code',
  initiatorRoles: ['customer', 'agent'],
  customerCanInitiate: true,
  agentCanInitiate: false,
  businessOwnerParticipates: false,
  scheduling: 'now_or_later',
  requestOrTransactionTypes: {
    status: 'defined',
    values: ['deposit', 'withdrawal', 'purchase'],
    reason: null,
  },
  outcomeKind: 'request_requiring_completion',
  outcomeNotes:
    'Customer completion settles the hold. Not settled by Agent confirmation alone.',
  reservationFee: {
    status: 'configured',
    source: 'config/reservationFees + reservation_fee_calculator.ts',
    reason:
      'Live rates loaded on getAdminServiceMode; list only reports that Cash Pickup enforces a reservation fee hold.',
  },
  durableIdentifiers: 'customers/{uid}/requests/{requestId}',
};

const configuredFee = {
  status: 'configured',
  source: 'config/reservationFees',
  reason: null,
  currency: 'ZMW',
  percentageRatePercent: 1.2,
  timeRatePerMinuteZmw: 0.1,
  flatComponentZmw: 20,
  agentVisibleSharePercent: 40,
  formulaSummary: 'totalNgwee = …',
  walletHoldRule: 'On Customer confirm: createHold…',
};

describe('adminServiceModes parsers', () => {
  it('parses allowlisted list rows and drops invented prototype fields', () => {
    const row = parseAdminServiceModeListItem({
      ...listRow,
      id: 'TB-SVC-CP-001',
      status: 'Active',
      eligibleProvidersCount: 7,
      cashDelivery: true,
    });
    expect(row.serviceCode).toBe('cashPickup');
    expect(JSON.stringify(row)).not.toMatch(
      /TB-SVC|eligibleProvidersCount|Active|cashDelivery/
    );

    const page = parseListAdminServiceModesResponse({
      serviceModes: [listRow],
      nextPageToken: 'tok-1',
      total: 4,
    });
    expect(page.nextPageToken).toBe('tok-1');
    expect(page.serviceModes).toHaveLength(1);
    expect((page as { total?: number }).total).toBeUndefined();
  });

  it('rejects unknown legacy codes and invalid catalogs', () => {
    expect(() =>
      parseAdminServiceModeListItem({
        ...listRow,
        serviceCode: 'TB-SVC-CP-001',
      })
    ).toThrow(/serviceCode/);
    expect(() =>
      parseAdminServiceModeListItem({
        ...listRow,
        serviceCode: 'cashDelivery',
      })
    ).toThrow(/serviceCode/);
    expect(() =>
      parseListAdminServiceModesResponse({ serviceModes: null })
    ).toThrow(/listAdminServiceModes/);
  });

  it('parses four mode outcome meanings without conflating settlement', () => {
    const meanings = [
      {
        code: 'cashPickup',
        kind: 'request_requiring_completion',
        notes: 'Customer completion settles the hold.',
      },
      {
        code: 'walkIn',
        kind: 'recorded_agent_assertion',
        notes: 'Agent-reported recorded activity.',
      },
      {
        code: 'peerCashFloat',
        kind: 'liquidity_request_with_receipts',
        notes: 'Peer receipt attestations.',
      },
      {
        code: 'ownerCashFloat',
        kind: 'liquidity_request_with_receipts',
        notes: 'Owner Cash/Float receipt attestations.',
      },
    ] as const;

    for (const m of meanings) {
      const parsed = parseAdminServiceModeListItem({
        ...listRow,
        serviceCode: m.code,
        displayName: m.code,
        outcomeKind: m.kind,
        outcomeNotes: m.notes,
        reservationFee:
          m.code === 'cashPickup'
            ? listRow.reservationFee
            : {
                status: 'not_applicable',
                source: 'server_owned_code',
                reason: 'No reservation fee for this mode.',
              },
        customerCanInitiate: m.code === 'cashPickup',
        agentCanInitiate: m.code !== 'cashPickup',
        businessOwnerParticipates: m.code === 'ownerCashFloat',
        scheduling:
          m.code === 'cashPickup'
            ? 'now_or_later'
            : m.code === 'ownerCashFloat'
              ? 'owner_review_then_fulfil'
              : 'immediate',
        initiatorRoles:
          m.code === 'cashPickup'
            ? ['customer', 'agent']
            : m.code === 'ownerCashFloat'
              ? ['agent', 'business_owner']
              : ['agent'],
      });
      expect(parsed.outcomeKind).toBe(m.kind);
      expect(parsed.outcomeNotes).toMatch(/attest|record|completion|receipt/i);
      expect(parsed.outcomeNotes.toLowerCase()).not.toMatch(
        /provider settlement|wallet transfer/
      );
    }
  });

  it('parses Cash Pickup fee configured vs unavailable without inventing zeros', () => {
    const configured = parseAdminServiceModeDetails({
      ...listRow,
      primaryModules: ['customer_request_confirm.ts'],
      reservationFeeDetails: configuredFee,
      reservationFee: {
        status: 'configured',
        source: 'config/reservationFees',
        reason: null,
      },
    });
    expect(configured.reservationFeeDetails.percentageRatePercent).toBe(1.2);

    const unavailable = parseGetAdminServiceModeResponse({
      serviceMode: {
        ...listRow,
        primaryModules: ['customer_request_confirm.ts'],
        reservationFee: {
          status: 'unavailable',
          source: 'config/reservationFees',
          reason: 'Reservation fee configuration could not be loaded.',
        },
        reservationFeeDetails: {
          status: 'unavailable',
          source: 'config/reservationFees',
          reason: 'Reservation fee configuration could not be loaded.',
          currency: null,
          percentageRatePercent: null,
          timeRatePerMinuteZmw: null,
          flatComponentZmw: null,
          agentVisibleSharePercent: null,
          formulaSummary: 'totalNgwee = …',
          walletHoldRule: 'On Customer confirm…',
        },
      },
    });
    expect(
      unavailable.serviceMode.reservationFeeDetails.status
    ).toBe('unavailable');
    expect(
      unavailable.serviceMode.reservationFeeDetails.percentageRatePercent
    ).toBeNull();

    expect(() =>
      parseAdminServiceModeDetails({
        ...listRow,
        primaryModules: ['x.ts'],
        reservationFee: {
          status: 'unavailable',
          source: 'config/reservationFees',
          reason: 'missing',
        },
        reservationFeeDetails: {
          status: 'unavailable',
          source: 'config/reservationFees',
          reason: 'missing',
          currency: 'ZMW',
          percentageRatePercent: 0,
          timeRatePerMinuteZmw: 0,
          flatComponentZmw: 0,
          agentVisibleSharePercent: 0,
          formulaSummary: null,
          walletHoldRule: null,
        },
      })
    ).toThrow(/must not invent rate values/);
  });
});
