import { describe, expect, it } from 'vitest';
import { customerWalletService } from './customerWalletService';
import { LIVE_PORTAL_MOCK_CUSTOMER_WALLET_READ_BLOCKED_MESSAGE } from '../auth/liveFinancialSession';

describe('customerWalletService live Customer Wallet read gate', () => {
  it('refuses mock wallet list/detail for live Firebase sessions', () => {
    const live = { authSource: 'firebase' as const };
    expect(customerWalletService.getWallets(live)).toEqual([]);
    expect(
      customerWalletService.getWalletById('TB-WAL-1046', live)
    ).toBeUndefined();
    expect(LIVE_PORTAL_MOCK_CUSTOMER_WALLET_READ_BLOCKED_MESSAGE).toMatch(
      /Credit Customer Wallet/i
    );
  });

  it('preserves demo reads and keeps suspend mutation blocked for Firebase', () => {
    const demo = { authSource: 'local' as const };
    const wallets = customerWalletService.getWallets(demo);
    expect(wallets.length).toBeGreaterThan(0);
    const sample = wallets[0];
    expect(
      customerWalletService.getWalletById(sample.walletId, demo)
    ).toBeTruthy();

    const suspended = customerWalletService.suspendWallet(
      sample.walletId,
      'should not apply',
      'Admin',
      { authSource: 'firebase' }
    );
    expect(suspended).toBe(false);
    expect(
      customerWalletService.getWalletById(sample.walletId, demo)?.walletState
    ).toBe(sample.walletState);
  });

  it('blocks Owner and Business Admin live reads the same way', () => {
    for (const role of ['business_owner', 'business_admin'] as const) {
      const live = { role, authSource: 'firebase' as const };
      expect(customerWalletService.getWallets(live)).toEqual([]);
    }
  });
});
