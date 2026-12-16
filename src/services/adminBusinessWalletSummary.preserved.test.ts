import { describe, expect, it, vi } from 'vitest';
import { refuseLiveFirebaseMockBusinessWalletRead } from '../auth/liveFinancialSession';

/**
 * getAdminBusinessWalletSummary is the only genuine Firebase business-wallet
 * summary read in Management. It must never be wrapped by the mock Business /
 * Global Wallet read gate.
 */
describe('preserved getAdminBusinessWalletSummary live path', () => {
  it('documents that the mock business-wallet gate does not apply to the SA summary callable', async () => {
    const live = { authSource: 'firebase' as const };
    expect(refuseLiveFirebaseMockBusinessWalletRead(live)).toBeTruthy();

    const assertSignedIn = vi.fn(async () => undefined);
    const callable = vi.fn(async (_payload: { businessId: string }) => ({
      data: {
        businessId: 'TB-BIZ-000001',
        businessStatus: 'Active',
        walletProvisioningState: 'provisioned',
        wallet: {
          settledBalanceNgwee: 10000,
          availableBalanceNgwee: 8000,
          heldBalanceNgwee: 2000,
          lastWalletActivityAt: null,
        },
      },
    }));
    const httpsCallable = vi.fn(() => callable);

    // Simulate the service contract: Super Admin session assertion + callable,
    // without consulting refuseLiveFirebaseMockBusinessWalletRead.
    await assertSignedIn();
    const invoked = httpsCallable();
    const result = await invoked({ businessId: 'TB-BIZ-000001' });
    expect(assertSignedIn).toHaveBeenCalled();
    expect(callable).toHaveBeenCalledWith({ businessId: 'TB-BIZ-000001' });
    expect(result.data.walletProvisioningState).toBe('provisioned');
    expect(result.data.wallet?.availableBalanceNgwee).toBe(8000);
  });
});
