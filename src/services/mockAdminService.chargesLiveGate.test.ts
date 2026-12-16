import { describe, expect, it } from 'vitest';
import { adminService } from './mockAdminService';
import { LIVE_SUPER_ADMIN_MOCK_CHARGES_BLOCKED_MESSAGE } from '../auth/liveSuperAdminSession';

describe('mockAdminService Charges & Commissions live Super Admin gate', () => {
  it('refuses mock charges list/detail for live Firebase Super Admins', async () => {
    const live = {
      role: 'super_admin' as const,
      authSource: 'firebase' as const,
    };
    const list = await adminService.getChargesAndCommissions(
      undefined,
      undefined,
      live
    );
    expect(list.items).toEqual([]);
    expect(list.total).toBe(0);
    expect(list.summary.totalCharges).toBe(0);
    expect(list.summary.totalCommissions).toBe(0);
    expect(list.summary.netWalletImpact).toBe(0);
    expect(list.summary.currentWalletBalance).toBe(0);

    const detail = await adminService.getChargeOrCommissionByReference(
      'CHG-ANY',
      undefined,
      live
    );
    expect(detail).toBeNull();
    expect(LIVE_SUPER_ADMIN_MOCK_CHARGES_BLOCKED_MESSAGE).toMatch(
      /Completed Cash Pickup/i
    );
    expect(LIVE_SUPER_ADMIN_MOCK_CHARGES_BLOCKED_MESSAGE).toMatch(
      /not paid earnings/i
    );
  });

  it('preserves demo Super Admin mock charges reads', async () => {
    const demo = {
      role: 'super_admin' as const,
      authSource: 'local' as const,
    };
    const list = await adminService.getChargesAndCommissions(
      undefined,
      'BIZ-LUS-001',
      demo
    );
    expect(list.total).toBeGreaterThanOrEqual(0);
  });

  it('keeps Firebase Business Owner charges service gate', async () => {
    const liveOwner = {
      role: 'business_owner' as const,
      authSource: 'firebase' as const,
    };
    const list = await adminService.getChargesAndCommissions(
      undefined,
      'BIZ-LUS-001',
      liveOwner
    );
    expect(list.items).toEqual([]);
    expect(list.summary.totalCommissions).toBe(0);

    const detail = await adminService.getChargeOrCommissionByReference(
      'CHG-ANY',
      'BIZ-LUS-001',
      liveOwner
    );
    expect(detail).toBeNull();
  });

  it('refuses mock charges for live Firebase Business Admin portal', async () => {
    const liveAdmin = {
      role: 'business_admin' as const,
      authSource: 'firebase' as const,
    };
    const list = await adminService.getChargesAndCommissions(
      undefined,
      'BIZ-LUS-001',
      liveAdmin
    );
    expect(list.items).toEqual([]);
    expect(list.summary.totalCharges).toBe(0);
    const detail = await adminService.getChargeOrCommissionByReference(
      'CHG-ANY',
      'BIZ-LUS-001',
      liveAdmin
    );
    expect(detail).toBeNull();
  });

  it('preserves demo Business Owner mock charges reads', async () => {
    const demo = {
      role: 'business_owner' as const,
      authSource: 'local' as const,
    };
    const list = await adminService.getChargesAndCommissions(
      undefined,
      'BIZ-LUS-001',
      demo
    );
    expect(list.total).toBeGreaterThanOrEqual(0);
  });
});
