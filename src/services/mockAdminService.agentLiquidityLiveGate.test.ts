import { describe, expect, it } from 'vitest';
import { adminService } from './mockAdminService';

describe('mockAdminService Agent Liquidity live gate', () => {
  it('refuses mock list/detail/summary for live Firebase Super Admin', async () => {
    const live = { role: 'super_admin' as const, authSource: 'firebase' as const };
    const list = await adminService.getAgentLiquidityRequests(
      undefined,
      undefined,
      undefined,
      live
    );
    expect(list.items).toEqual([]);
    expect(list.total).toBe(0);
    expect(list.summary.all).toBe(0);
    expect(list.summary.matching).toBe(0);
    expect(list.summary.completed).toBe(0);

    const detail = await adminService.getAgentLiquidityRequestByReference(
      'TB-ATL-7001',
      undefined,
      live
    );
    expect(detail).toBeNull();

    const summary = await adminService.getAgentLiquidityStatusSummary(
      undefined,
      live
    );
    expect(summary.all).toBe(0);
    expect(summary.inProgress).toBe(0);

    const attention = await adminService.getRequiresAttentionItems(live);
    const liquidity = attention.find(
      (item) => item.id === 'att-2' || item.type === 'agent_liquidity'
    );
    expect(liquidity?.count).toBe(0);
    expect(liquidity?.label).toMatch(/unavailable in live portal/i);
  });

  it('allows demo Super Admin mock Agent Liquidity reads', async () => {
    const demo = { role: 'super_admin' as const, authSource: 'local' as const };
    const list = await adminService.getAgentLiquidityRequests(
      undefined,
      undefined,
      undefined,
      demo
    );
    expect(list.total).toBeGreaterThan(0);
    expect(list.items.length).toBeGreaterThan(0);

    const first = list.items[0];
    const detail = await adminService.getAgentLiquidityRequestByReference(
      first.reference,
      undefined,
      demo
    );
    expect(detail?.reference).toBe(first.reference);
  });

  it('clears mock rows when switching from demo to live Super Admin session', async () => {
    const demo = { role: 'super_admin' as const, authSource: 'local' as const };
    const live = { role: 'super_admin' as const, authSource: 'firebase' as const };

    const demoList = await adminService.getAgentLiquidityRequests(
      undefined,
      undefined,
      undefined,
      demo
    );
    expect(demoList.total).toBeGreaterThan(0);

    const liveList = await adminService.getAgentLiquidityRequests(
      undefined,
      undefined,
      undefined,
      live
    );
    expect(liveList.items).toEqual([]);
    expect(liveList.total).toBe(0);

    const liveDetail = await adminService.getAgentLiquidityRequestByReference(
      demoList.items[0].reference,
      undefined,
      live
    );
    expect(liveDetail).toBeNull();
  });

  it('keeps Owner live gate separate from Super Admin gate', async () => {
    const liveOwner = {
      role: 'business_owner' as const,
      authSource: 'firebase' as const,
    };
    const list = await adminService.getAgentLiquidityRequests(
      undefined,
      undefined,
      undefined,
      liveOwner
    );
    expect(list.items).toEqual([]);
    expect(list.total).toBe(0);
  });
});
