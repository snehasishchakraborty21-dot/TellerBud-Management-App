import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function readSrc(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), 'src', relativePath), 'utf8');
}

describe('Owner/Admin Shared Global Wallet live isolation', () => {
  it('uses role-specific empty-payload callables and no client Business identity', () => {
    const service = readSrc('services/sharedBusinessWalletSummaryService.ts');
    expect(service).toContain("'getBusinessOwnerWalletSummary'");
    expect(service).toContain("'getBusinessAdminWalletSummary'");
    expect(service).toContain('EMPTY_WALLET_SUMMARY_PAYLOAD');
    expect(service).not.toContain('businessId');
    expect(service).not.toContain('getAdminBusinessWalletSummary');
    expect(service).not.toContain('creditBusinessWallet');
  });

  it('keeps live Owner and Admin wallet UI free of mock fallbacks', () => {
    const overview = readSrc(
      'components/wallet/LiveSharedGlobalWalletOverview.tsx'
    );
    const card = readSrc('components/wallet/LiveSharedWalletDashboardCard.tsx');
    const page = readSrc('pages/GlobalWalletPage.tsx');
    expect(overview).not.toMatch(/164350|145900|12400/);
    expect(card).not.toMatch(/164350|145900|12400/);
    expect(page).toContain('LiveSharedGlobalWalletOverview');
    expect(page).toContain('wallet.currentBalance ?? 164350.0');
  });

  it('does not persist wallet balances or enable live financial mutations', () => {
    const hook = readSrc('hooks/useSharedBusinessWalletSummary.ts');
    const overview = readSrc(
      'components/wallet/LiveSharedGlobalWalletOverview.tsx'
    );
    expect(hook).not.toMatch(/localStorage|sessionStorage|indexedDB/i);
    expect(overview).not.toMatch(/Add Funds|Request Withdrawal|creditBusinessWallet/);
    const cards = readSrc('components/wallet/LiveSharedWalletBalanceCards.tsx');
    expect(overview).toContain('LiveSharedWalletBalanceCards');
    expect(cards).toContain('global-wallet-balance-cards');
    expect(cards).toContain('bg-[#001A41]');
    expect(overview).not.toMatch(/truncate/);
    expect(cards).not.toMatch(/truncate/);
  });

  it('preserves Super Admin Business Details wallet summary', () => {
    const details = readSrc('pages/BusinessDetailsPage.tsx');
    const adminService = readSrc('services/adminBusinessesService.ts');
    expect(details).toContain('getAdminBusinessWalletSummary');
    expect(adminService).toContain("'getAdminBusinessWalletSummary'");
  });
});
