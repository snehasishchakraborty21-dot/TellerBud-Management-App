import { describe, expect, it } from 'vitest';
import {
  dashboardCountDisplayValue,
  parseBusinessAdminDashboardSummary,
  parseDashboardCount,
  parseGetBusinessAdminDashboardSummaryResponse,
  parseRegisteredAgentCount,
} from './businessAdminDashboardSummary';

function complete(count: number) {
  return { state: 'complete', count, reason: null };
}

function unavailable(reason: string) {
  return { state: 'unavailable', count: null, reason };
}

function sampleSummary(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    registeredAgentCount: 8,
    openWorkShiftCount: complete(0),
    assignedCashPickupAgentAssignedCount: complete(3),
    ownerCashFloatPendingReviewCount: complete(2),
    ownerCashFloatOwnerFulfilledCount: complete(1),
    peerCashFloatSearchingCount: complete(4),
    peerCashFloatMatchedCount: complete(0),
    peerCashFloatInProgressCount: complete(5),
    secret: 'nope',
    ...overrides,
  };
}

describe('parseDashboardCount', () => {
  it('accepts complete zero and rejects inventing zero from unavailable', () => {
    expect(parseDashboardCount(complete(0))).toEqual({
      state: 'complete',
      count: 0,
      reason: null,
    });
    expect(dashboardCountDisplayValue(parseDashboardCount(complete(0))!)).toBe(
      0
    );

    const missing = parseDashboardCount(
      unavailable('Attendance summary not ready')
    );
    expect(missing).toEqual({
      state: 'unavailable',
      count: null,
      reason: 'Attendance summary not ready',
    });
    expect(dashboardCountDisplayValue(missing!)).toBeNull();

    const tainted = parseDashboardCount({
      state: 'unavailable',
      count: 0,
      reason: 'Partial query failed',
    });
    expect(tainted!.count).toBeNull();
    expect(dashboardCountDisplayValue(tainted!)).toBeNull();
  });

  it('rejects unmappable shapes', () => {
    expect(parseDashboardCount(null)).toBeNull();
    expect(parseDashboardCount({ state: 'complete', count: -1 })).toBeNull();
    expect(parseDashboardCount({ state: 'partial', count: 1 })).toBeNull();
    expect(parseDashboardCount({ state: 'complete' })).toBeNull();
  });
});

describe('parseRegisteredAgentCount', () => {
  it('maps a non-negative integer, including zero, to a complete count', () => {
    expect(parseRegisteredAgentCount(0)).toEqual(complete(0));
    expect(parseRegisteredAgentCount(8)).toEqual(complete(8));
  });

  it('preserves a DashboardCount when the backend supplies completeness', () => {
    expect(parseRegisteredAgentCount(unavailable('Agent count timed out'))).toEqual({
      state: 'unavailable',
      count: null,
      reason: 'Agent count timed out',
    });
  });

  it('rejects missing, malformed, and negative registered Agent counts', () => {
    expect(parseRegisteredAgentCount(undefined)).toBeNull();
    expect(parseRegisteredAgentCount(-1)).toBeNull();
    expect(parseRegisteredAgentCount(1.5)).toBeNull();
    expect(parseRegisteredAgentCount('8')).toBeNull();
  });
});

describe('parseBusinessAdminDashboardSummary', () => {
  it('maps the backend response fields onto the existing dashboard cards', () => {
    const summary = parseBusinessAdminDashboardSummary(sampleSummary());
    expect(summary).not.toBeNull();
    expect(summary!.registeredAgentCount).toEqual(complete(8));
    expect(summary!.openAttendanceShifts.count).toBe(0);
    expect(summary!.assignedCashPickup.count).toBe(3);
    expect(summary!.cashFloatPendingReview.count).toBe(2);
    expect(summary!.cashFloatAwaitingAgentReceipt.count).toBe(1);
    expect(summary!.peerLiquiditySearching.count).toBe(4);
    expect(summary!.peerLiquidityMatched.count).toBe(0);
    expect(summary!.peerLiquidityInProgress.count).toBe(5);
    expect(summary!.businessId).toBe('');
    expect(summary!.businessName).toBeNull();
    expect(summary!.accountStatus).toBeNull();
    expect(summary).not.toHaveProperty('secret');
  });

  it('accepts an empty business with valid zero counts', () => {
    const summary = parseBusinessAdminDashboardSummary(
      sampleSummary({
        registeredAgentCount: 0,
        openWorkShiftCount: complete(0),
        assignedCashPickupAgentAssignedCount: complete(0),
        ownerCashFloatPendingReviewCount: complete(0),
        ownerCashFloatOwnerFulfilledCount: complete(0),
        peerCashFloatSearchingCount: complete(0),
        peerCashFloatMatchedCount: complete(0),
        peerCashFloatInProgressCount: complete(0),
      })
    );
    expect(summary).not.toBeNull();
    expect(summary!.registeredAgentCount.count).toBe(0);
    expect(summary!.openAttendanceShifts.count).toBe(0);
    expect(summary!.assignedCashPickup.count).toBe(0);
    expect(summary!.cashFloatPendingReview.count).toBe(0);
    expect(summary!.cashFloatAwaitingAgentReceipt.count).toBe(0);
    expect(summary!.peerLiquiditySearching.count).toBe(0);
    expect(summary!.peerLiquidityMatched.count).toBe(0);
    expect(summary!.peerLiquidityInProgress.count).toBe(0);
  });

  it('keeps individual unavailable counts independent', () => {
    const summary = parseBusinessAdminDashboardSummary(
      sampleSummary({
        assignedCashPickupAgentAssignedCount: unavailable(
          'Cash Pickup list timed out'
        ),
        peerCashFloatMatchedCount: unavailable('Peer matched query failed'),
      })
    );
    expect(summary!.assignedCashPickup.state).toBe('unavailable');
    expect(summary!.assignedCashPickup.count).toBeNull();
    expect(summary!.assignedCashPickup.reason).toMatch(/timed out/i);
    expect(summary!.peerLiquidityMatched.state).toBe('unavailable');
    expect(summary!.cashFloatPendingReview.count).toBe(2);
  });

  it('does not take business identity from the summary response', () => {
    const summary = parseBusinessAdminDashboardSummary(
      sampleSummary({
        businessId: 'TB-BIZ-000001',
        businessName: 'Cairo Road Agency',
        accountStatus: 'Active',
      })
    );
    expect(summary!.businessId).toBe('');
    expect(summary!.businessName).toBeNull();
    expect(summary!.accountStatus).toBeNull();
  });

  it('rejects missing, malformed, and negative values instead of showing zero', () => {
    expect(
      parseBusinessAdminDashboardSummary(
        sampleSummary({ registeredAgentCount: -1 })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminDashboardSummary(
        sampleSummary({ registeredAgentCount: undefined })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminDashboardSummary(
        sampleSummary({ openWorkShiftCount: { state: 'complete' } })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminDashboardSummary(
        sampleSummary({
          ownerCashFloatPendingReviewCount: complete(-2),
        })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminDashboardSummary(
        sampleSummary({ peerCashFloatInProgressCount: 5 })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminDashboardSummary({
        registeredAgentCount: 8,
        openAttendanceShifts: complete(0),
      })
    ).toBeNull();
    expect(() =>
      parseGetBusinessAdminDashboardSummaryResponse({ summary: null })
    ).toThrow(/Invalid getBusinessAdminDashboardSummary response/);
    expect(() =>
      parseGetBusinessAdminDashboardSummaryResponse({
        summary: sampleSummary({ registeredAgentCount: '0' }),
      })
    ).toThrow(/Invalid getBusinessAdminDashboardSummary response/);
  });
});
