import { describe, expect, it } from 'vitest';
import { adminService } from './mockAdminService';
import { LIVE_OWNER_MOCK_WALK_IN_BLOCKED_MESSAGE } from '../auth/liveOwnerSession';

describe('mockAdminService Walk-In / Mobile Money live Owner gate', () => {
  it('returns empty mock Walk-In for live Firebase Owners', async () => {
    const live = await adminService.getWalkInTransactions(
      {},
      undefined,
      'BIZ-LUS-001',
      { role: 'business_owner', authSource: 'firebase' }
    );
    expect(live.items).toEqual([]);
    expect(live.total).toBe(0);

    const detail = await adminService.getWalkInTransactionByReference(
      'TB-WLK-0001',
      undefined,
      { role: 'business_owner', authSource: 'firebase' }
    );
    expect(detail).toBeNull();
  });

  it('blocks mock Mobile Money reads for live Firebase Owners', async () => {
    const live = await adminService.getMobileMoneyTransactions(
      {},
      undefined,
      'BIZ-LUS-001',
      { role: 'business_owner', authSource: 'firebase' }
    );
    expect(live.items).toEqual([]);
    const kpis = await adminService.getMobileMoneyKPIs(
      'BIZ-LUS-001',
      '2026-12-06',
      { role: 'business_owner', authSource: 'firebase' }
    );
    expect(kpis.todayCount).toBe(0);
    expect(LIVE_OWNER_MOCK_WALK_IN_BLOCKED_MESSAGE).toMatch(
      /Agent-Reported Walk-In Activity/i
    );
  });

  it('preserves demo Walk-In for local Owners', async () => {
    const demo = await adminService.getWalkInTransactions(
      {},
      undefined,
      'BIZ-LUS-001',
      { role: 'business_owner', authSource: 'local' }
    );
    expect(demo.items.length).toBeGreaterThan(0);
  });

  it('blocks mock Walk-In / Mobile Money for live Firebase Super Admins', async () => {
    const live = await adminService.getWalkInTransactions(
      {},
      undefined,
      undefined,
      { role: 'super_admin', authSource: 'firebase' }
    );
    expect(live.items).toEqual([]);
    const mm = await adminService.getMobileMoneyTransactions(
      {},
      undefined,
      undefined,
      { role: 'super_admin', authSource: 'firebase' }
    );
    expect(mm.items).toEqual([]);
  });
});
