import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function readSrc(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), 'src', relativePath), 'utf8');
}

describe('Business Wallet Ledger live isolation', () => {
  it('uses role-specific callables and never persists ledger rows', () => {
    const service = readSrc('services/businessWalletLedgerService.ts');
    const hook = readSrc('hooks/useBusinessWalletLedger.ts');
    const page = readSrc('components/wallet-ledger/LiveBusinessWalletLedger.tsx');
    expect(service).toContain("'listAdminBusinessWalletLedger'");
    expect(service).toContain("'listBusinessOwnerWalletLedger'");
    expect(service).toContain("'listBusinessAdminWalletLedger'");
    expect(service).not.toMatch(/localStorage|sessionStorage/);
    expect(hook).not.toMatch(/localStorage|sessionStorage/);
    expect(page).not.toMatch(/localStorage|sessionStorage/);
    expect(page).not.toMatch(/TB-LED/);
    expect(page).not.toMatch(/Export|PDF|CSV/);
  });

  it('keeps Owner and Admin payloads free of client Business identifiers', () => {
    const service = readSrc('services/businessWalletLedgerService.ts');
    expect(service).toContain('buildBusinessWalletLedgerListPayload(filters)');
    expect(service).toContain(
      'buildBusinessWalletLedgerListPayload(filters, trimmed)'
    );
  });

  it('preserves live Global Wallet navigation and manual-credit safeguards', () => {
    const overview = readSrc(
      'components/wallet/LiveSharedGlobalWalletOverview.tsx'
    );
    const details = readSrc('pages/BusinessDetailsPage.tsx');
    const dashboard = readSrc(
      'components/wallet/LiveSharedWalletDashboardCard.tsx'
    );
    expect(overview).toContain('View Ledger');
    expect(overview).toContain('/business-owner/wallets/ledger');
    expect(details).toContain('View Ledger');
    expect(details).toContain('AdminBusinessWalletCredit');
    expect(dashboard).toContain('/business-owner/wallets/global-wallet');
    expect(dashboard).not.toContain('wallets/ledger');
  });
});
