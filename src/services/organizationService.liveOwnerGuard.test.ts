/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../types/auth';
import { LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE } from '../auth/liveOwnerSession';
import { organizationService } from './organizationService';

function makeOwner(
  authSource: 'firebase' | 'local',
  overrides: Partial<AuthenticatedUser> = {}
): AuthenticatedUser {
  return {
    uid: 'USR-BO-001',
    fullName: 'Chileshe Mwamba',
    email: 'chileshe.mwamba@lusakaagency.zm',
    role: 'business_owner',
    roleLabel: 'Business Owner',
    businessId: 'BIZ-LUS-001',
    businessName: 'Lusaka Central Express Agency',
    initials: 'CM',
    accountStatus: 'Active',
    authSource,
    ...overrides,
  };
}

const firebaseOwner = makeOwner('firebase');
const localOwner = makeOwner('local');

describe('organizationService live Owner mock mutation guard', () => {
  it('refuses Owner-facing mock mutators for Firebase Business Owner sessions', () => {
    const cases: Array<{ name: string; run: () => { success: boolean; error?: string } }> = [
      {
        name: 'createStore',
        run: () =>
          organizationService.createStore(firebaseOwner, {
            storeName: 'Should Not Persist',
            cityId: 'CITY-LUS',
            physicalAddress: 'Plot 1',
          }),
      },
      {
        name: 'updateStore',
        run: () =>
          organizationService.updateStore(firebaseOwner, 'STR-LUS-001', {
            storeName: 'Should Not Persist',
            cityId: 'CITY-LUS',
            physicalAddress: 'Plot 1',
          }),
      },
      {
        name: 'deleteStore',
        run: () => organizationService.deleteStore(firebaseOwner, 'STR-LUS-001'),
      },
      {
        name: 'createBooth',
        run: () =>
          organizationService.createBooth(firebaseOwner, {
            storeId: 'STR-LUS-001',
            boothName: 'Should Not Persist',
          }),
      },
      {
        name: 'updateBooth',
        run: () =>
          organizationService.updateBooth(firebaseOwner, 'BTH-LUS-001', {
            boothName: 'Should Not Persist',
          }),
      },
      {
        name: 'deleteBooth',
        run: () => organizationService.deleteBooth(firebaseOwner, 'BTH-LUS-001'),
      },
      {
        name: 'assignOrMoveStaff',
        run: () =>
          organizationService.assignOrMoveStaff(firebaseOwner, {
            userId: 'USR-AG-001',
            newStoreId: 'STR-LUS-001',
            newBoothId: 'BTH-LUS-001',
            reason: 'test',
          }),
      },
      {
        name: 'createUser',
        run: () =>
          organizationService.createUser(firebaseOwner, {
            firstName: 'Ada',
            lastName: 'Agent',
            username: 'ada.agent.liveblock',
            email: 'ada.liveblock@example.com',
            role: 'agent',
            passcode: '12345',
          }),
      },
      {
        name: 'updateUser',
        run: () =>
          organizationService.updateUser(firebaseOwner, {
            userId: 'USR-AG-001',
            firstName: 'Changed',
            lastName: 'Name',
            email: 'changed@example.com',
          }),
      },
      {
        name: 'setUserStatus',
        run: () =>
          organizationService.setUserStatus(firebaseOwner, 'USR-AG-001', 'Inactive'),
      },
      {
        name: 'resetPasscode',
        run: () =>
          organizationService.resetPasscode(firebaseOwner, {
            userId: 'USR-AG-001',
            newPasscode: '54321',
            reason: 'test',
          }),
      },
      {
        name: 'deleteUser',
        run: () => organizationService.deleteUser(firebaseOwner, 'USR-AG-001'),
      },
      {
        name: 'createBalanceAdjustment',
        run: () =>
          organizationService.createBalanceAdjustment(firebaseOwner, {
            staffUserId: 'USR-AG-001',
            balanceType: 'Cash Balance',
            direction: 'Increase',
            amount: 10,
            reason: 'test',
          }),
      },
      {
        name: 'assignDevice',
        run: () =>
          organizationService.assignDevice(firebaseOwner, {
            deviceId: 'TB-DEV-000001',
            staffUserId: 'USR-AG-001',
            storeId: 'STR-LUS-001',
            boothId: 'BTH-LUS-001',
            reason: 'test',
          }),
      },
      {
        name: 'moveDevice',
        run: () =>
          organizationService.moveDevice(firebaseOwner, {
            deviceId: 'TB-DEV-000001',
            newStoreId: 'STR-LUS-001',
            newBoothId: 'BTH-LUS-001',
            reason: 'test',
          }),
      },
      {
        name: 'unmapDevice',
        run: () =>
          organizationService.unmapDevice(firebaseOwner, 'TB-DEV-000001', 'test'),
      },
    ];

    for (const { name, run } of cases) {
      const res = run();
      expect(res.success, name).toBe(false);
      expect(res.error, name).toBe(LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE);
    }
  });

  it('keeps prototype createStore available for local demo Owner sessions', () => {
    const uniqueName = `Demo Guard Store ${Date.now()}`;
    const res = organizationService.createStore(localOwner, {
      storeName: uniqueName,
      cityId: 'CITY-LUS',
      physicalAddress: 'Plot 99 Demo Road',
    });
    expect(res.success).toBe(true);
    expect(res.store?.storeName).toBe(uniqueName);
  });

  it('keeps prototype createBalanceAdjustment available for local demo Owner sessions', () => {
    const agents = organizationService
      .getUsers(localOwner)
      .filter((u) => u.role === 'agent');
    expect(agents.length).toBeGreaterThan(0);

    const res = organizationService.createBalanceAdjustment(localOwner, {
      staffUserId: agents[0].id,
      balanceType: 'Cash Balance',
      direction: 'Increase',
      amount: 25.5,
      reason: 'Local demo adjustment retained by Step 18R guard tests',
      idempotencyKey: `demo-adj-${Date.now()}`,
    });
    expect(res.success).toBe(true);
    expect(res.adjustment?.amount).toBe(25.5);
  });

  it('blocks mock Super Admin device registration for live Firebase SA (live uses globalDevices callables)', () => {
    const firebaseSa: AuthenticatedUser = {
      uid: 'sa-1',
      fullName: 'Super Admin',
      email: 'admin@tellerbud.com',
      role: 'super_admin',
      roleLabel: 'Super Admin',
      initials: 'SA',
      accountStatus: 'Active',
      authSource: 'firebase',
    };
    const liveRes = organizationService.registerDevice(firebaseSa, {
      deviceName: `Guard Tablet ${Date.now()}`,
      serialNumber: `SN-GUARD-${Date.now()}`,
      deviceType: 'Tablet',
    });
    expect(liveRes.success).toBe(false);
    expect(liveRes.error).toMatch(/listGlobalDevices|Device Allocation/i);

    const localSa: AuthenticatedUser = {
      ...firebaseSa,
      uid: 'sa-local-1',
      authSource: 'local',
    };
    const demoRes = organizationService.registerDevice(localSa, {
      deviceName: `Demo Tablet ${Date.now()}`,
      serialNumber: `SN-DEMO-${Date.now()}`,
      deviceType: 'Tablet',
    });
    expect(demoRes.success).toBe(true);
  });
});
