/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../types/auth';
import {
  LIVE_BA_MOCK_ORG_DIRECTORY_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE,
} from '../auth/liveOwnerSession';
import { organizationService } from './organizationService';

function makeUser(
  role: 'business_owner' | 'business_admin',
  authSource: 'firebase' | 'local'
): AuthenticatedUser {
  return {
    uid: 'USR-TEST-001',
    fullName: 'Test User',
    email: 'test@example.com',
    role,
    roleLabel: role,
    businessId: 'BIZ-LUS-001',
    businessName: 'Lusaka Central Express Agency',
    initials: 'TU',
    accountStatus: 'Active',
    authSource,
  };
}

const firebaseBa = makeUser('business_admin', 'firebase');
const localBa = makeUser('business_admin', 'local');
const firebaseOwner = makeUser('business_owner', 'firebase');
const localOwner = makeUser('business_owner', 'local');

describe('organizationService BA organization-directory live gate', () => {
  it('returns empty directory reads for live Firebase BA', () => {
    expect(organizationService.getUsers(firebaseBa)).toEqual([]);
    expect(organizationService.getStores(firebaseBa)).toEqual([]);
    expect(organizationService.getBooths(firebaseBa)).toEqual([]);
    expect(organizationService.getStoreById(firebaseBa, 'STR-LUS-001')).toBeNull();
    expect(organizationService.getDevices(firebaseBa)).toEqual([]);
    expect(organizationService.getStaffAssignmentHistory(firebaseBa)).toEqual(
      []
    );
    expect(organizationService.getAuditTrail(firebaseBa)).toEqual([]);
    expect(organizationService.getSupportedCities(firebaseBa)).toEqual({
      success: false,
      cities: [],
      error: LIVE_BA_MOCK_ORG_DIRECTORY_BLOCKED_MESSAGE,
    });
  });

  it('blocks mock user/store mutations for live Firebase BA', () => {
    expect(
      organizationService.createUser(firebaseBa, {
        firstName: 'Should',
        lastName: 'Fail',
        username: 'should.fail',
        email: 'fail@example.com',
        role: 'agent',
        passcode: '123456',
      })
    ).toEqual({
      success: false,
      error: LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE,
    });
    expect(
      organizationService.createStore(firebaseBa, {
        storeName: 'Should Fail',
        cityId: 'CITY-LUS',
        physicalAddress: 'Plot 1',
      })
    ).toEqual({
      success: false,
      error: LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE,
    });
    expect(
      organizationService.resetPasscode(firebaseBa, {
        userId: 'USR-AG-001',
        newPasscode: '654321',
        reason: 'test',
      })
    ).toEqual({
      success: false,
      error: LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE,
    });
  });

  it('preserves Owner firebase mock getUsers for live Owner assignment pickers', () => {
    expect(organizationService.getUsers(firebaseOwner).length).toBeGreaterThan(
      0
    );
    expect(organizationService.getStores(firebaseOwner).length).toBeGreaterThan(
      0
    );
  });

  it('preserves demo directory for local BA and local Owner', () => {
    expect(organizationService.getUsers(localBa).length).toBeGreaterThan(0);
    expect(organizationService.getStores(localBa).length).toBeGreaterThan(0);
    expect(organizationService.getBooths(localOwner).length).toBeGreaterThan(0);
  });
});
