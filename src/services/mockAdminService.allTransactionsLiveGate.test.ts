import { describe, expect, it } from 'vitest';
import { adminService } from './mockAdminService';

describe('mockAdminService All Transactions live gate', () => {
  it('refuses mock business transactions / charges for live Firebase Owners', async () => {
    const live = { role: 'business_owner' as const, authSource: 'firebase' as const };
    const list = await adminService.getBusinessTransactions(
      undefined,
      'BIZ-LUS-001',
      live
    );
    expect(list.items).toEqual([]);
    expect(list.total).toBe(0);
    expect(list.totalValue).toBe(0);

    const detail = await adminService.getBusinessTransactionByReference(
      'TX-ANY',
      'BIZ-LUS-001',
      live
    );
    expect(detail).toBeNull();

    const charges = await adminService.getChargesAndCommissions(
      undefined,
      'BIZ-LUS-001',
      live
    );
    expect(charges.items).toEqual([]);
    expect(charges.summary.totalCommissions).toBe(0);
  });

  it('allows demo Owner mock All Transactions reads', async () => {
    const demo = { role: 'business_owner' as const, authSource: 'local' as const };
    const list = await adminService.getBusinessTransactions(
      undefined,
      'BIZ-LUS-001',
      demo
    );
    expect(list.total).toBeGreaterThanOrEqual(0);
  });

  it('refuses mock business transactions for live Firebase Super Admins', async () => {
    const live = { role: 'super_admin' as const, authSource: 'firebase' as const };
    const list = await adminService.getBusinessTransactions(
      undefined,
      undefined,
      live
    );
    expect(list.items).toEqual([]);
    expect(list.totalValue).toBe(0);

    const detail = await adminService.getBusinessTransactionByReference(
      'TX-ANY',
      undefined,
      live
    );
    expect(detail).toBeNull();
  });

  it('allows demo Super Admin mock All Transactions reads', async () => {
    const demo = { role: 'super_admin' as const, authSource: 'local' as const };
    const list = await adminService.getBusinessTransactions(
      undefined,
      'BIZ-LUS-001',
      demo
    );
    expect(list.total).toBeGreaterThanOrEqual(0);
  });
});
