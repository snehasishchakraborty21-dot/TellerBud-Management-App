import { describe, expect, it } from 'vitest';
import { organizationService } from './organizationService';
import type { AuthenticatedUser } from '../types/auth';
import {
  LIVE_OWNER_MOCK_BALANCE_ADJUSTMENT_READ_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE,
} from '../auth/liveOwnerSession';

function makeUser(
  authSource: 'firebase' | 'local',
  overrides: Partial<AuthenticatedUser> = {}
): AuthenticatedUser {
  return {
    uid: 'USR-BO-LIVE',
    fullName: 'Live Owner',
    email: 'owner@example.com',
    role: 'business_owner',
    roleLabel: 'Business Owner',
    businessId: 'BIZ-LUS-001',
    businessName: 'Live Biz',
    initials: 'LO',
    accountStatus: 'Active',
    authSource,
    ...overrides,
  };
}

const firebaseOwner = makeUser('firebase');
const firebaseAdmin = makeUser('firebase', {
  uid: 'USR-BA-LIVE',
  role: 'business_admin',
  roleLabel: 'Business Admin',
  fullName: 'Live BA',
  initials: 'LB',
});
const localOwner = makeUser('local', {
  uid: 'USR-BO-DEMO',
  fullName: 'Demo Owner',
  initials: 'DO',
});

describe('organizationService Balance Adjustment live read gate', () => {
  it('refuses mock list/get/balance preview for live Firebase Owner', () => {
    expect(organizationService.getBalanceAdjustments(firebaseOwner)).toEqual([]);
    expect(
      organizationService.getBalanceAdjustmentById(firebaseOwner, 'ADJ-2026-0038')
    ).toBeUndefined();
    expect(
      organizationService.getAgentCurrentBalance(
        firebaseOwner,
        'TB-AGT-1024',
        'Cash Balance'
      )
    ).toBe(0);
    expect(LIVE_OWNER_MOCK_BALANCE_ADJUSTMENT_READ_BLOCKED_MESSAGE).toMatch(
      /Balance Adjustments/i
    );
  });

  it('refuses mock reads for live Firebase Business Admin', () => {
    expect(organizationService.getBalanceAdjustments(firebaseAdmin)).toEqual([]);
    expect(
      organizationService.getBalanceAdjustmentById(firebaseAdmin, 'ADJ-001')
    ).toBeUndefined();
  });

  it('keeps Step 18R create mutation blocked without inventing a success row', () => {
    const before = organizationService.getBalanceAdjustments(localOwner).length;
    const res = organizationService.createBalanceAdjustment(firebaseOwner, {
      staffUserId: 'TB-AGT-1024',
      balanceType: 'Cash Balance',
      direction: 'Increase',
      amount: 50,
      reason: 'should not apply',
      idempotencyKey: `live-adj-block-${Date.now()}`,
    });
    expect(res).toEqual({
      success: false,
      error: LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE,
    });
    expect(res.adjustment).toBeUndefined();
    expect(organizationService.getBalanceAdjustments(localOwner).length).toBe(
      before
    );
  });

  it('preserves demo Owner list/get and create', () => {
    const list = organizationService.getBalanceAdjustments(localOwner);
    expect(list.length).toBeGreaterThan(0);
    const sample = list[0];
    expect(
      organizationService.getBalanceAdjustmentById(
        localOwner,
        sample.adjustmentReference
      )
    ).toBeTruthy();
    expect(
      organizationService.getAgentCurrentBalance(
        localOwner,
        sample.staffUserId,
        'Cash Balance'
      )
    ).toBeGreaterThan(0);

    const agents = organizationService
      .getUsers(localOwner)
      .filter((u) => u.role === 'agent');
    expect(agents.length).toBeGreaterThan(0);
    const created = organizationService.createBalanceAdjustment(localOwner, {
      staffUserId: agents[0].id,
      balanceType: 'Cash Balance',
      direction: 'Increase',
      amount: 11.25,
      reason: 'Demo adjustment retained by Step 20J.7 gate tests',
      idempotencyKey: `demo-adj-20j7-${Date.now()}`,
    });
    expect(created.success).toBe(true);
    expect(created.adjustment?.amount).toBe(11.25);
  });
});
