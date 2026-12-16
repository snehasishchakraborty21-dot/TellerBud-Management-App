import { describe, expect, it } from 'vitest';
import { adminService } from './mockAdminService';

describe('mockAdminService Customer Requests live Super Admin gate', () => {
  it('returns empty mock Customer Requests for live Firebase Super Admin', async () => {
    const live = await adminService.getCustomerRequests({
      role: 'super_admin',
      authSource: 'firebase',
    });
    expect(live).toEqual([]);
  });

  it('preserves demo Customer Requests for local Super Admin', async () => {
    const demo = await adminService.getCustomerRequests({
      role: 'super_admin',
      authSource: 'local',
    });
    expect(Array.isArray(demo)).toBe(true);
    expect(demo.length).toBeGreaterThan(0);
  });
});
