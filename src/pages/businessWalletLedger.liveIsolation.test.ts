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
    expect(page).toContain('Download Statement');
    expect(page).not.toMatch(/Export|PDF|CSV/);
    const statementService = readSrc(
      'services/businessWalletStatementService.ts'
    );
    const statementHook = readSrc('hooks/useBusinessWalletStatement.ts');
    const statementDialog = readSrc(
      'components/wallet-ledger/BusinessWalletStatementDialog.tsx'
    );
    expect(statementService).toContain("'getAdminBusinessWalletStatement'");
    expect(statementService).toContain("'getBusinessOwnerWalletStatement'");
    expect(statementService).toContain("'getBusinessAdminWalletStatement'");
    expect(statementService).not.toMatch(/localStorage|sessionStorage|indexedDB/i);
    expect(statementHook).not.toMatch(/localStorage|sessionStorage|indexedDB/i);
    expect(statementDialog).not.toMatch(/localStorage|sessionStorage|indexedDB/i);
    expect(statementDialog).toContain('wallet-statement-format');
    expect(statementDialog).toContain('FileText');
    expect(statementDialog).toContain('FileSpreadsheet');
    expect(page).toContain('wallet-ledger-actions');
    expect(page).toContain('min-[390px]:grid-cols-2');
    expect(page).toContain('flex flex-col gap-2 sm:flex-row');
    const pdf = readSrc('utils/businessWalletStatementPdf.ts');
    const csv = readSrc('utils/businessWalletStatementCsv.ts');
    const download = readSrc('utils/businessWalletStatementDownload.ts');
    expect(pdf).toContain('/assets/branding/tellerbud-statement-logo.png');
    expect(pdf).toContain('/assets/fonts/NotoSans-Regular.ttf');
    expect(pdf).not.toContain('src/assets/fonts');
    expect(csv).not.toMatch(/pdf-lib|fontkit|businessWalletStatementPdf/);
    expect(download).toContain("await import('./businessWalletStatementPdf')");
    expect(statementService).toContain(
      'buildBusinessWalletStatementPayload(request)'
    );
    expect(statementService).toContain(
      'buildBusinessWalletStatementPayload(request, trimmed)'
    );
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
