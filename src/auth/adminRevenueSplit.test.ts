import { describe, expect, it } from 'vitest';
import {
  cashPickupFeeShareSemanticLabel,
  formatConfiguredRate,
  parseGetAdminRevenueSplitSettingsResponse,
} from './adminRevenueSplit';

const feeShareNotes =
  'agentVisibleSharePercent is stored on config/reservationFees and used to compute a display-only share.';

const unsupported = {
  platformBusinessOwnerSplit: {
    status: 'unavailable' as const,
    reason: 'No saved tellerBudShare / businessOwnerShare document.',
    tellerBudSharePercent: null,
    businessOwnerSharePercent: null,
  },
  versionHistory: {
    status: 'unavailable' as const,
    reason: 'No versioned revenue-split history collection exists.',
  },
  scheduledChanges: {
    status: 'unavailable' as const,
    reason: 'No scheduled revenue-split change model exists.',
  },
  ledgerPayoutSettlement: {
    status: 'unavailable' as const,
    reason: 'No authoritative Agent or Business Owner fee-share payout ledger.',
  },
  businessWalletFeeCredit: {
    status: 'unavailable' as const,
    reason: 'Business wallet is never credited from agentVisibleSharePercent.',
  },
};

function configuredResponse(
  overrides: {
    agentVisibleSharePercent?: number;
    percentageRatePercent?: number;
    timeRatePerMinuteZmw?: number;
    flatComponentZmw?: number;
  } = {}
) {
  return {
    revenueSplit: {
      configSource: 'config/reservationFees',
      configStatus: 'configured',
      configReason: null,
      currency: 'ZMW',
      applicableService: 'cashPickup',
      cashPickupFeeShare: {
        status: 'configured',
        reason: null,
        agentVisibleSharePercent: overrides.agentVisibleSharePercent ?? 40,
        semantic: 'display_only_share_of_reservation_fee',
        notes: feeShareNotes,
        feeRateContext: {
          percentageRatePercent: overrides.percentageRatePercent ?? 1.2,
          timeRatePerMinuteZmw: overrides.timeRatePerMinuteZmw ?? 0.1,
          flatComponentZmw: overrides.flatComponentZmw ?? 20,
        },
        formulaSummary: 'totalNgwee = roundHalfUp…',
      },
      ...unsupported,
    },
  };
}

describe('adminRevenueSplit parsers', () => {
  it('parses configured allowlist and drops invented prototype write fields', () => {
    const parsed = parseGetAdminRevenueSplitSettingsResponse({
      ...configuredResponse(),
      revenueSplit: {
        ...configuredResponse().revenueSplit,
        tellerBudShare: 20,
        applyImmediately: true,
        historyCsv: 'x',
        payoutChart: [],
      },
    });
    expect(parsed.revenueSplit.configSource).toBe('config/reservationFees');
    expect(parsed.revenueSplit.cashPickupFeeShare.agentVisibleSharePercent).toBe(
      40
    );
    expect(parsed.revenueSplit.cashPickupFeeShare.semantic).toBe(
      'display_only_share_of_reservation_fee'
    );
    expect(
      (parsed.revenueSplit as { tellerBudShare?: unknown }).tellerBudShare
    ).toBeUndefined();
    expect(
      (parsed.revenueSplit as { applyImmediately?: unknown }).applyImmediately
    ).toBeUndefined();
    expect(
      (parsed.revenueSplit as { historyCsv?: unknown }).historyCsv
    ).toBeUndefined();
    expect(
      (parsed.revenueSplit as { payoutChart?: unknown }).payoutChart
    ).toBeUndefined();
  });

  it('preserves configured zero rates and never invents zeros when unavailable', () => {
    const zero = parseGetAdminRevenueSplitSettingsResponse(
      configuredResponse({
        agentVisibleSharePercent: 0,
        percentageRatePercent: 0,
        timeRatePerMinuteZmw: 0,
        flatComponentZmw: 0,
      })
    );
    expect(
      zero.revenueSplit.cashPickupFeeShare.agentVisibleSharePercent
    ).toBe(0);
    expect(
      zero.revenueSplit.cashPickupFeeShare.feeRateContext.percentageRatePercent
    ).toBe(0);
    expect(formatConfiguredRate(0, '%')).toBe('0%');

    const missing = parseGetAdminRevenueSplitSettingsResponse({
      revenueSplit: {
        configSource: 'config/reservationFees',
        configStatus: 'unavailable',
        configReason: 'Reservation fee configuration could not be loaded.',
        currency: null,
        applicableService: null,
        cashPickupFeeShare: {
          status: 'unavailable',
          reason: 'Reservation fee configuration could not be loaded.',
          agentVisibleSharePercent: null,
          semantic: 'display_only_share_of_reservation_fee',
          notes: feeShareNotes,
          feeRateContext: {
            percentageRatePercent: null,
            timeRatePerMinuteZmw: null,
            flatComponentZmw: null,
          },
          formulaSummary: 'totalNgwee = roundHalfUp…',
        },
        ...unsupported,
      },
    });
    expect(
      missing.revenueSplit.cashPickupFeeShare.agentVisibleSharePercent
    ).toBeNull();
    expect(
      formatConfiguredRate(
        missing.revenueSplit.cashPickupFeeShare.agentVisibleSharePercent,
        '%'
      )
    ).toBe('Unavailable');
    expect(() =>
      parseGetAdminRevenueSplitSettingsResponse({
        revenueSplit: {
          ...missing.revenueSplit,
          cashPickupFeeShare: {
            ...missing.revenueSplit.cashPickupFeeShare,
            agentVisibleSharePercent: 0,
          },
        },
      })
    ).toThrow(/invent agentVisibleSharePercent/);
  });

  it('labels fee-share semantic and keeps unsupported dimensions unavailable', () => {
    const parsed = parseGetAdminRevenueSplitSettingsResponse(
      configuredResponse()
    );
    expect(
      cashPickupFeeShareSemanticLabel(parsed.revenueSplit.cashPickupFeeShare.semantic)
    ).toBe('Display-only share of reservation fee');
    expect(parsed.revenueSplit.platformBusinessOwnerSplit.status).toBe(
      'unavailable'
    );
    expect(parsed.revenueSplit.platformBusinessOwnerSplit.tellerBudSharePercent).toBeNull();
    expect(parsed.revenueSplit.versionHistory.status).toBe('unavailable');
    expect(parsed.revenueSplit.scheduledChanges.status).toBe('unavailable');
    expect(parsed.revenueSplit.ledgerPayoutSettlement.status).toBe(
      'unavailable'
    );
    expect(parsed.revenueSplit.businessWalletFeeCredit.status).toBe(
      'unavailable'
    );
  });

  it('rejects invalid configSource, semantic, and fabricated platform shares', () => {
    expect(() =>
      parseGetAdminRevenueSplitSettingsResponse({
        revenueSplit: {
          ...configuredResponse().revenueSplit,
          configSource: 'mock/localStorage',
        },
      })
    ).toThrow(/configSource/);

    expect(() =>
      parseGetAdminRevenueSplitSettingsResponse({
        revenueSplit: {
          ...configuredResponse().revenueSplit,
          cashPickupFeeShare: {
            ...configuredResponse().revenueSplit.cashPickupFeeShare,
            semantic: 'platform_take',
          },
        },
      })
    ).toThrow(/semantic/);

    expect(() =>
      parseGetAdminRevenueSplitSettingsResponse({
        revenueSplit: {
          ...configuredResponse().revenueSplit,
          platformBusinessOwnerSplit: {
            status: 'unavailable',
            reason: 'x',
            tellerBudSharePercent: 20,
            businessOwnerSharePercent: 80,
          },
        },
      })
    ).toThrow(/tellerBudSharePercent/);
  });
});
