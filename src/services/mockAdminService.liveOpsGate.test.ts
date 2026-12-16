import { describe, expect, it } from 'vitest';
import { adminService } from './mockAdminService';

describe('mockAdminService Live Ops live Owner gate', () => {
  it('returns empty mock Live Ops list for live Firebase Owners', async () => {
    const live = await adminService.getLivePickupOperations('BIZ-LUS-001', {
      role: 'business_owner',
      authSource: 'firebase',
    });
    expect(live).toEqual([]);

    const paged = await adminService.getLiveRequests({
      businessId: 'BIZ-LUS-001',
      session: { role: 'business_owner', authSource: 'firebase' },
    });
    expect(paged.items).toEqual([]);
    expect(paged.total).toBe(0);
  });

  it('refuses mock Live Ops detail for live Firebase Owners', async () => {
    const result = await adminService.getLiveRequestById(
      'REQ-001',
      'BIZ-LUS-001',
      { role: 'business_owner', authSource: 'firebase' }
    );
    expect(result.success).toBe(false);
    expect(result.error).toBe('not_found');
    expect(result.data).toBeUndefined();
  });

  it('preserves demo Live Ops reads for local Owners', async () => {
    const live = await adminService.getLivePickupOperations('BIZ-LUS-001', {
      role: 'business_owner',
      authSource: 'local',
    });
    expect(Array.isArray(live)).toBe(true);
    // Demo seed data is present for the Lusaka business in the prototype.
    expect(live.length).toBeGreaterThan(0);
  });
});
