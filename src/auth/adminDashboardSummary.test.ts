import { describe, expect, it } from 'vitest';
import {
  adminDashboardMetricDisplayValue,
  parseAdminDashboardMetric,
  parseGetAdminDashboardSummaryResponse,
} from './adminDashboardSummary';

function complete(count: number, definition = 'def') {
  return { state: 'complete' as const, count, definition };
}

function unavailable(reason = 'Count query failed; try again.') {
  return { state: 'unavailable' as const, reason };
}

function fullSummary(
  overrides: Record<string, ReturnType<typeof complete> | ReturnType<typeof unavailable>> = {}
) {
  return {
    summary: {
      businessesActiveCount: complete(2),
      businessesSuspendedCount: complete(1),
      customersRegistrationIncompleteCount: complete(3),
      customersRegistrationActiveCount: complete(4),
      cashPickupAwaitingAgentCount: complete(5),
      cashPickupAgentAssignedCount: complete(6),
      cashPickupCompletedCount: complete(7),
      cashPickupCancelledCount: complete(8),
      cashPickupExpiredCount: complete(9),
      cashPickupAssignedRequiringAttentionCount: unavailable(
        'No precise saved platform rule for Cash Pickup “requiring attention”.'
      ),
      registeredAgentsPlatformCount: unavailable(
        'Platform-wide Agent count is unavailable.'
      ),
      ...overrides,
    },
  };
}

describe('adminDashboardSummary parsers', () => {
  it('parses allowlisted summary and drops invented prototype fields', () => {
    const parsed = parseGetAdminDashboardSummaryResponse({
      summary: {
        ...fullSummary().summary,
        onlineAgents: 12,
        walletBalance: 5000,
        todaysTransactions: 99,
        attentionBadge: true,
      },
    });
    expect(parsed.summary.businessesActiveCount).toEqual(complete(2));
    expect(
      (parsed.summary as { onlineAgents?: unknown }).onlineAgents
    ).toBeUndefined();
    expect(
      (parsed.summary as { walletBalance?: unknown }).walletBalance
    ).toBeUndefined();
    expect(
      (parsed.summary as { todaysTransactions?: unknown }).todaysTransactions
    ).toBeUndefined();
  });

  it('preserves complete zero and never invents zero for unavailable', () => {
    const zero = parseAdminDashboardMetric(complete(0), 'businessesActiveCount');
    expect(zero).toEqual(complete(0));
    expect(adminDashboardMetricDisplayValue(zero)).toBe(0);

    const missing = parseAdminDashboardMetric(
      unavailable('Count query failed; try again.'),
      'businessesActiveCount'
    );
    expect(missing.state).toBe('unavailable');
    expect(adminDashboardMetricDisplayValue(missing)).toBeNull();

    expect(() =>
      parseAdminDashboardMetric(
        { state: 'unavailable', reason: 'x', count: 0 },
        'businessesActiveCount'
      )
    ).toThrow(/must not invent a count/);
  });

  it('allows partial metric failure in one summary response', () => {
    const parsed = parseGetAdminDashboardSummaryResponse(
      fullSummary({
        businessesActiveCount: complete(0),
        cashPickupAwaitingAgentCount: unavailable('Count query failed; try again.'),
      })
    );
    expect(parsed.summary.businessesActiveCount).toEqual(complete(0));
    expect(parsed.summary.cashPickupAwaitingAgentCount.state).toBe('unavailable');
    expect(parsed.summary.cashPickupCompletedCount).toEqual(complete(7));
  });

  it('keeps stored-status labels for assigned and expired metrics', () => {
    const parsed = parseGetAdminDashboardSummaryResponse(
      fullSummary({
        cashPickupAgentAssignedCount: complete(
          2,
          'collectionGroup(requests) where serviceType == cashPickup and status == agent_assigned (stored status).'
        ),
        cashPickupExpiredCount: complete(
          1,
          'collectionGroup(requests) where serviceType == cashPickup and status == expired (stored status).'
        ),
      })
    );
    expect(
      parsed.summary.cashPickupAgentAssignedCount.state === 'complete' &&
        parsed.summary.cashPickupAgentAssignedCount.definition
    ).toMatch(/agent_assigned \(stored status\)/);
    expect(
      parsed.summary.cashPickupExpiredCount.state === 'complete' &&
        parsed.summary.cashPickupExpiredCount.definition
    ).toMatch(/expired \(stored status\)/);
    expect(parsed.summary.cashPickupAssignedRequiringAttentionCount.state).toBe(
      'unavailable'
    );
  });

  it('rejects invalid payload shapes and empty payload objects are service-side only', () => {
    expect(() => parseGetAdminDashboardSummaryResponse(null)).toThrow(
      /Invalid getAdminDashboardSummary/
    );
    expect(() =>
      parseAdminDashboardMetric(
        { state: 'complete', count: -1, definition: 'x' },
        'x'
      )
    ).toThrow(/count/);
    expect(() =>
      parseAdminDashboardMetric({ state: 'online', count: 1 }, 'x')
    ).toThrow(/state/);
  });
});
