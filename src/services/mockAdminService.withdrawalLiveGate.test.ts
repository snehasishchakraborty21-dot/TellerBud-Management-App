import { describe, expect, it } from 'vitest';
import { adminService } from './mockAdminService';
import { LIVE_PORTAL_MOCK_WITHDRAWAL_READ_BLOCKED_MESSAGE } from '../auth/liveFinancialSession';

describe('mockAdminService Customer Withdrawal live read gate', () => {
  it('refuses mock withdrawal list/detail/summary for live Firebase Super Admin', async () => {
    const live = {
      role: 'super_admin' as const,
      authSource: 'firebase' as const,
    };
    const list = await adminService.getCustomerWithdrawals(
      undefined,
      undefined,
      live
    );
    expect(list.items).toEqual([]);
    expect(list.total).toBe(0);
    expect(list.summary.pendingReview).toBe(0);

    const detail = await adminService.getCustomerWithdrawalByReference(
      'TB-WDL-008812',
      live
    );
    expect(detail).toBeNull();

    const wallet = await adminService.getWithdrawalWalletPosition(
      'TB-WDL-008812',
      live
    );
    expect(wallet).toBeNull();

    const summary = await adminService.getWithdrawalStatusSummary(live);
    expect(summary.pendingReview).toBe(0);
    expect(summary.all).toBe(0);

    const metrics = await adminService.getOperationalMetrics(live);
    expect(metrics.pendingWithdrawals).toBe(0);

    const attention = await adminService.getRequiresAttentionItems(live);
    const withdrawalAtt = attention.find(
      (i) => i.id === 'att-1' || i.type === 'withdrawal_review'
    );
    expect(withdrawalAtt?.count).toBe(0);
    expect(LIVE_PORTAL_MOCK_WITHDRAWAL_READ_BLOCKED_MESSAGE).toMatch(
      /not a withdrawal payout/i
    );
  });

  it('refuses mock withdrawal reads for live Firebase Owner and Business Admin', async () => {
    for (const role of ['business_owner', 'business_admin'] as const) {
      const live = { role, authSource: 'firebase' as const };
      const list = await adminService.getCustomerWithdrawals(
        undefined,
        undefined,
        live
      );
      expect(list.items).toEqual([]);
      expect(
        await adminService.getCustomerWithdrawalByReference('TB-WDL-008812', live)
      ).toBeNull();
    }
  });

  it('preserves demo Super Admin mock withdrawal reads', async () => {
    const demo = {
      role: 'super_admin' as const,
      authSource: 'local' as const,
    };
    const list = await adminService.getCustomerWithdrawals(
      undefined,
      undefined,
      demo
    );
    expect(list.total).toBeGreaterThan(0);
    const detail = await adminService.getCustomerWithdrawalByReference(
      list.items[0].reference,
      demo
    );
    expect(detail).not.toBeNull();
  });
});
