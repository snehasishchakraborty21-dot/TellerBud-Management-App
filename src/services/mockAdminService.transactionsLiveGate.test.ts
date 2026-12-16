import { describe, expect, it } from 'vitest';
import { adminService } from './mockAdminService';
import {
  LIVE_BA_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE,
  LIVE_BA_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE,
  LIVE_BA_MOCK_WALK_IN_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE,
} from '../auth/liveOwnerSession';
import { exportMobileMoneyTransactionsToExcel } from '../utils/mobileMoneyExport';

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

describe('mockAdminService transaction live gates', () => {
  it('returns empty Walk-In / Mobile Money / business txn for live Firebase BA', async () => {
    const walkIn = await adminService.getWalkInTransactions(
      {},
      undefined,
      undefined,
      firebaseBa
    );
    expect(walkIn.items).toEqual([]);
    expect(walkIn.total).toBe(0);
    expect(
      await adminService.getWalkInTransactionByReference(
        'TB-WLK-3301',
        undefined,
        firebaseBa
      )
    ).toBeNull();

    const mm = await adminService.getMobileMoneyTransactions(
      {},
      undefined,
      undefined,
      firebaseBa
    );
    expect(mm.items).toEqual([]);
    expect(
      await adminService.getMobileMoneyTransactionByReference(
        'TB-TXN-9081',
        undefined,
        firebaseBa
      )
    ).toBeNull();

    const biz = await adminService.getBusinessTransactions(
      {},
      'BIZ-LUS-001',
      firebaseBa
    );
    expect(biz.items).toEqual([]);
    expect(biz.total).toBe(0);
    expect(
      await adminService.getBusinessTransactionByReference(
        'TB-WLK-3301',
        'BIZ-LUS-001',
        firebaseBa
      )
    ).toBeNull();
  });

  it('blocks live Owner mock All Transactions at the service layer', async () => {
    const biz = await adminService.getBusinessTransactions(
      {},
      undefined,
      firebaseOwner
    );
    expect(biz.items).toEqual([]);
    expect(LIVE_OWNER_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE).toMatch(
      /Completed Cash Pickup/i
    );
  });

  it('preserves demo transaction reads for local BA', async () => {
    const walkIn = await adminService.getWalkInTransactions(
      {},
      undefined,
      undefined,
      localBa
    );
    expect(walkIn.items.length).toBeGreaterThan(0);

    const mm = await adminService.getMobileMoneyTransactions(
      {},
      undefined,
      undefined,
      localBa
    );
    expect(mm.items.length).toBeGreaterThan(0);

    const biz = await adminService.getBusinessTransactions(
      {},
      'BIZ-LUS-001',
      localBa
    );
    expect(biz.items.length).toBeGreaterThan(0);
  });

  it('no-ops Mobile Money export for live Firebase BA', () => {
    expect(() =>
      exportMobileMoneyTransactionsToExcel(
        [
          {
            id: 'mm-1',
            reference: 'TB-MM-DEMO',
            businessName: 'Demo Agency',
            businessId: 'BIZ-LUS-001',
          } as any,
        ],
        '2026-01-01',
        '2026-01-31',
        'Demo Agency',
        firebaseBa
      )
    ).not.toThrow();
  });
});

describe('live BA transaction refuse messages', () => {
  it('documents distinct BA Walk-In / MM / All Txn blocked copy', () => {
    expect(LIVE_BA_MOCK_WALK_IN_BLOCKED_MESSAGE).toMatch(
      /Firebase Business Admin Agent-Reported Walk-In Activity/i
    );
    expect(LIVE_BA_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE).toMatch(
      /no Firebase Business Admin Mobile Money/i
    );
    expect(LIVE_BA_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE).toMatch(
      /Mock All Transactions data is not available in a live Business Admin session/i
    );
    expect(LIVE_BA_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE).toMatch(
      /Owner and Super Admin directories are not used as a substitute/i
    );
  });
});
