import { describe, expect, it } from 'vitest';
import {
  LIVE_OWNER_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE,
} from '../auth/liveOwnerSession';
import { adminService } from './mockAdminService';

const firebaseOwner = {
  role: 'business_owner' as const,
  authSource: 'firebase' as const,
};
const firebaseAdmin = {
  role: 'business_admin' as const,
  authSource: 'firebase' as const,
};
const localOwner = {
  role: 'business_owner' as const,
  authSource: 'local' as const,
};

describe('adminService Business Profile live gate', () => {
  it('blocks get for live Owner/BA and never returns BIZ-LUS-001 for TB-BIZ', async () => {
    expect(
      await adminService.getBusinessProfile('TB-BIZ-009901', firebaseOwner)
    ).toBeNull();
    expect(
      await adminService.getBusinessProfile('TB-BIZ-009901', firebaseAdmin)
    ).toBeNull();
    expect(
      await adminService.getBusinessProfile(undefined, firebaseOwner)
    ).toBeNull();
    expect(
      await adminService.getBusinessProfile('', firebaseOwner)
    ).toBeNull();
  });

  it('blocks update for live Owner/BA without writing or succeeding', async () => {
    const before = await adminService.getBusinessProfile(
      'BIZ-LUS-001',
      localOwner
    );
    expect(before?.primaryContactPerson).toBeTruthy();

    const blocked = await adminService.updateBusinessProfile(
      'BIZ-LUS-001',
      {
        primaryContactPerson: 'Should Not Persist',
        businessPhone: '+260 97 000 0000',
        businessEmail: 'blocked@example.com',
        alternativePhone: '',
        streetAddress: 'Nowhere',
        area: 'Area',
        city: 'Lusaka',
        province: 'Lusaka Province',
        logoUrl: undefined,
      },
      firebaseOwner
    );
    expect(blocked.success).toBe(false);
    expect(blocked.error).toBe(LIVE_OWNER_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE);
    expect(blocked.profile).toBeUndefined();

    const after = await adminService.getBusinessProfile(
      'BIZ-LUS-001',
      localOwner
    );
    expect(after?.primaryContactPerson).toBe(before?.primaryContactPerson);
  });

  it('refuses update when businessId is missing (no BIZ-LUS-001 invent)', async () => {
    const res = await adminService.updateBusinessProfile(
      '',
      {
        primaryContactPerson: 'X',
        businessPhone: '+260 97 000 0000',
        businessEmail: 'x@example.com',
        alternativePhone: '',
        streetAddress: 'S',
        area: 'A',
        city: 'Lusaka',
        province: 'Lusaka Province',
        logoUrl: undefined,
      },
      localOwner
    );
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/not found/i);
  });

  it('preserves demo get/update for local Owner', async () => {
    const demo = await adminService.getBusinessProfile(
      'BIZ-LUS-001',
      localOwner
    );
    expect(demo?.businessId).toBe('BIZ-LUS-001');
    expect(demo?.businessName).toMatch(/Lusaka/i);

    const updated = await adminService.updateBusinessProfile(
      'BIZ-LUS-001',
      {
        primaryContactPerson: demo!.primaryContactPerson,
        businessPhone: demo!.businessPhone,
        businessEmail: demo!.businessEmail,
        alternativePhone: demo!.alternativePhone || '',
        streetAddress: demo!.streetAddress,
        area: demo!.area,
        city: demo!.city,
        province: demo!.province,
        logoUrl: demo!.logoUrl,
      },
      localOwner
    );
    expect(updated.success).toBe(true);
    expect(updated.profile?.businessId).toBe('BIZ-LUS-001');
  });

  it('mutation gate message remains distinct for live portal writes', () => {
    expect(LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE).toMatch(
      /not available in a live Business Owner session/i
    );
  });
});
