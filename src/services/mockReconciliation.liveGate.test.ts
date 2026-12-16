import { describe, expect, it } from 'vitest';
import { adminService } from './mockAdminService';
import {
  LIVE_PORTAL_MOCK_RECONCILIATION_READ_BLOCKED_MESSAGE,
} from '../auth/liveFinancialSession';
import {
  getMockReconciliationById,
  listMockApiConnections,
  listMockCallbackEvents,
  listMockReconciliationRecords,
  refuseLiveMockReconciliationAction,
} from '../data/mockReconciliationData';

describe('mock reconciliation live read/action gate', () => {
  it('refuses mock reconciliation directory/detail/callbacks/connections for live SA', () => {
    const live = {
      role: 'super_admin' as const,
      authSource: 'firebase' as const,
    };
    expect(listMockReconciliationRecords(live)).toEqual([]);
    expect(getMockReconciliationById('TB-REC-1041-02', live)).toBeUndefined();
    expect(listMockCallbackEvents(live)).toEqual([]);
    expect(listMockApiConnections(live)).toEqual([]);
    expect(LIVE_PORTAL_MOCK_RECONCILIATION_READ_BLOCKED_MESSAGE).toMatch(
      /not a reconciled ledger/i
    );
  });

  it('refuses Owner and Business Admin live reads the same way', () => {
    for (const role of ['business_owner', 'business_admin'] as const) {
      const live = { role, authSource: 'firebase' as const };
      expect(listMockReconciliationRecords(live)).toEqual([]);
      expect(getMockReconciliationById('TB-REC-1041-02', live)).toBeUndefined();
      expect(refuseLiveMockReconciliationAction(live)?.success).toBe(false);
    }
  });

  it('zeros live dashboard metrics and attention derived from mock reconciliation', async () => {
    const live = {
      role: 'super_admin' as const,
      authSource: 'firebase' as const,
    };
    const metrics = await adminService.getOperationalMetrics(live);
    expect(metrics.apiFundingExceptions).toBe(0);

    const attention = await adminService.getRequiresAttentionItems(live);
    const fundingAtt = attention.find(
      (i) => i.id === 'att-3' || i.type === 'api_funding_exception'
    );
    expect(fundingAtt?.count).toBe(0);
    expect(fundingAtt?.label).toMatch(/unavailable in live portal/i);
  });

  it('preserves demo Super Admin mock reconciliation reads and allows actions', async () => {
    const demo = {
      role: 'super_admin' as const,
      authSource: 'local' as const,
    };
    const list = listMockReconciliationRecords(demo);
    expect(list.length).toBeGreaterThan(0);
    expect(getMockReconciliationById(list[0].reconciliationRef, demo)).toBeTruthy();
    expect(listMockCallbackEvents(demo).length).toBeGreaterThan(0);
    expect(listMockApiConnections(demo).length).toBeGreaterThan(0);
    expect(refuseLiveMockReconciliationAction(demo)).toBeNull();

    const metrics = await adminService.getOperationalMetrics(demo);
    expect(metrics.apiFundingExceptions).toBeGreaterThan(0);
  });

  it('blocks prototype retry/refresh actions without inventing success', () => {
    const live = { authSource: 'firebase' as const };
    const blocked = refuseLiveMockReconciliationAction(live);
    expect(blocked).toEqual({
      success: false,
      error: LIVE_PORTAL_MOCK_RECONCILIATION_READ_BLOCKED_MESSAGE,
    });
  });
});
