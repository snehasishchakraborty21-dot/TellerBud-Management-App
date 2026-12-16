import { describe, expect, it } from 'vitest';
import { adminService } from './mockAdminService';
import {
  LIVE_BA_MOCK_CASH_FLOAT_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_CASH_FLOAT_BLOCKED_MESSAGE,
} from '../auth/liveOwnerSession';

const firebaseBa = {
  role: 'business_admin' as const,
  authSource: 'firebase' as const,
};

const firebaseOwner = {
  role: 'business_owner' as const,
  authSource: 'firebase' as const,
};

const localBa = {
  role: 'business_admin' as const,
  authSource: 'local' as const,
};

describe('mockAdminService Cash/Float live gate', () => {
  it('returns empty list/detail/summary for live Firebase BA', async () => {
    const list = await adminService.getCashFloatRequests(
      {},
      undefined,
      'Live Agency',
      firebaseBa
    );
    expect(list.items).toEqual([]);
    expect(list.total).toBe(0);
    expect(list.summary.pendingReview).toBe(0);

    const detail = await adminService.getCashFloatRequestByReference(
      'TB-CFR-5001',
      firebaseBa
    );
    expect(detail).toBeNull();

    const summary = await adminService.getCashFloatStatusSummary(
      'Live Agency',
      firebaseBa
    );
    expect(summary.all).toBe(0);
  });

  it('blocks mock status transitions for live Firebase BA without success/notification', async () => {
    const before = await adminService.getCashFloatRequestByReference(
      'TB-CFR-5001',
      localBa
    );
    expect(before).not.toBeNull();

    const blocked = await adminService.updateCashFloatStatus(
      'TB-CFR-5001',
      'Approved',
      'Live Admin',
      { reason: 'should not apply' },
      firebaseBa
    );
    expect(blocked.success).toBe(false);
    expect(blocked.error).toBe(LIVE_BA_MOCK_CASH_FLOAT_BLOCKED_MESSAGE);

    const after = await adminService.getCashFloatRequestByReference(
      'TB-CFR-5001',
      localBa
    );
    expect(after?.status).toBe(before?.status);
  });

  it('blocks mock Cash/Float reads for live Firebase Owner at service layer', async () => {
    const list = await adminService.getCashFloatRequests(
      {},
      undefined,
      undefined,
      firebaseOwner
    );
    expect(list.items).toEqual([]);
    expect(
      (
        await adminService.updateCashFloatStatus(
          'TB-CFR-5001',
          'Approved',
          'Owner',
          undefined,
          firebaseOwner
        )
      ).error
    ).toBe(LIVE_OWNER_MOCK_CASH_FLOAT_BLOCKED_MESSAGE);
  });

  it('preserves demo Cash/Float for local BA', async () => {
    const list = await adminService.getCashFloatRequests(
      {},
      undefined,
      undefined,
      localBa
    );
    expect(list.items.length).toBeGreaterThan(0);
  });
});
