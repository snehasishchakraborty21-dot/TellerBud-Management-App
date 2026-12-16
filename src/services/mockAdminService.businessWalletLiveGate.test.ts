import { describe, expect, it } from 'vitest';
import { adminService } from './mockAdminService';
import {
  LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE,
  LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE,
} from '../auth/liveFinancialSession';
import {
  getMockBusinessGlobalWalletById,
  listMockBusinessGlobalWallets,
  updateBusinessWalletState,
} from '../data/mockBusinessWalletData';
import {
  getWalletFundingByReference,
  listMockWalletFundingRecords,
} from '../data/mockWalletFundingData';
import {
  getMockAuthoritativeLedgerById,
  getMockLedgerKpis,
  listMockAuthoritativeLedger,
} from '../data/mockWalletLedgerData';

describe('mockAdminService Business/Global Wallet live read gate', () => {
  it('refuses mock wallet overview/ledger/activity for live Firebase Super Admin', async () => {
    const live = {
      role: 'super_admin' as const,
      authSource: 'firebase' as const,
    };
    expect(await adminService.getBusinessWallet('BIZ-LUS-001', live)).toBeNull();
    expect(await adminService.getBusinessWalletLedger('BIZ-LUS-001', live)).toEqual(
      []
    );
    expect(
      await adminService.getGlobalWalletLedgerRecords('BIZ-LUS-001', live)
    ).toEqual([]);
    expect(
      await adminService.getGlobalWalletActivities('BIZ-LUS-001', live)
    ).toEqual([]);
    expect(
      await adminService.getGlobalWalletActivityById('TB-FND-1001', 'BIZ-LUS-001', live)
    ).toBeNull();
    expect(LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE).toMatch(
      /getAdminBusinessWalletSummary/i
    );
  });

  it('refuses mock wallet reads for live Firebase Owner and Business Admin', async () => {
    for (const role of ['business_owner', 'business_admin'] as const) {
      const live = { role, authSource: 'firebase' as const };
      expect(await adminService.getBusinessWallet('BIZ-LUS-001', live)).toBeNull();
      expect(
        await adminService.getGlobalWalletActivities('BIZ-LUS-001', live)
      ).toEqual([]);
      expect(listMockBusinessGlobalWallets(live)).toEqual([]);
      expect(getMockBusinessGlobalWalletById('TB-BWL-000002', live)).toBeUndefined();
      expect(listMockWalletFundingRecords(live)).toEqual([]);
      expect(getWalletFundingByReference('TB-FND-1052-01', live)).toBeUndefined();
      expect(listMockAuthoritativeLedger(live)).toEqual([]);
      expect(getMockLedgerKpis(live).totalLedgerEntries).toBe(0);
      expect(
        getMockAuthoritativeLedgerById('TB-LED-BWL-1007-08', live)
      ).toBeUndefined();
    }
  });

  it('preserves demo Super Admin / Owner mock wallet reads', async () => {
    const demo = {
      role: 'super_admin' as const,
      authSource: 'local' as const,
    };
    const wallet = await adminService.getBusinessWallet('BIZ-LUS-001', demo);
    expect(wallet).not.toBeNull();
    expect(wallet!.currentBalance).toBeGreaterThan(0);
    expect(
      (await adminService.getGlobalWalletActivities('BIZ-LUS-001', demo)).length
    ).toBeGreaterThan(0);
    expect(listMockBusinessGlobalWallets(demo).length).toBeGreaterThan(0);
    expect(getMockBusinessGlobalWalletById('TB-BWL-000002', demo)).toBeTruthy();
    expect(listMockWalletFundingRecords(demo).length).toBeGreaterThan(0);
    expect(listMockAuthoritativeLedger(demo).length).toBeGreaterThan(0);
    expect(
      getMockAuthoritativeLedgerById('TB-LED-BWL-1007-08', demo)
    ).toBeTruthy();
  });

  it('keeps Step 18S mutation blocks without inventing success records', async () => {
    const live = {
      role: 'business_owner' as const,
      authSource: 'firebase' as const,
    };
    const funding = await adminService.submitGlobalWalletFunding({
      provider: 'MTN Mobile Money',
      phoneNumber: '+260971234567',
      amount: 100,
      session: live,
    });
    expect(funding).toEqual({
      success: false,
      error: LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE,
    });
    expect(funding.activity).toBeUndefined();

    const withdrawal = await adminService.submitGlobalWalletWithdrawal({
      provider: 'MTN Mobile Money',
      destinationNumber: '+260971234567',
      amount: 50,
      session: live,
    });
    expect(withdrawal.success).toBe(false);
    expect(withdrawal.activity).toBeUndefined();

    expect(
      updateBusinessWalletState(
        'TB-BWL-000002',
        'Suspended',
        'Admin',
        'test',
        live
      )
    ).toBeNull();
  });
});
