import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function readSrc(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), 'src', relativePath), 'utf8');
}

describe('Business Global Wallets live isolation', () => {
  it('uses listAdminBusinessWallets and never persists financial responses', () => {
    const service = readSrc('services/adminBusinessWalletDirectoryService.ts');
    const directory = readSrc(
      'components/businessWallets/LiveAdminBusinessWalletsDirectory.tsx'
    );
    const detail = readSrc(
      'components/businessWallets/LiveAdminBusinessWalletDetail.tsx'
    );
    expect(service).toContain("'listAdminBusinessWallets'");
    expect(service).not.toMatch(/localStorage|sessionStorage|indexedDB/i);
    expect(directory).not.toMatch(/localStorage|sessionStorage|indexedDB/i);
    expect(detail).not.toMatch(/localStorage|sessionStorage|indexedDB/i);
    expect(directory).not.toContain('getAdminBusinessWalletSummary');
    expect(directory).not.toContain('getAdminBusiness(');
    expect(detail).toContain('getAdminBusinessWalletSummary');
    expect(detail).toContain('AdminBusinessWalletCredit');
    expect(detail).toContain('BusinessWalletStatementDialog');
    expect(detail).not.toContain('TB-BWL');
    expect(detail).not.toContain('Back to Business Global Wallets');
    expect(directory).toContain('Available Balance');
    expect(directory).toContain('Settled Balance');
    expect(directory).toContain('Held Balance');
    expect(directory).toContain('Available (ZMW)');
    expect(directory).not.toContain('end of loaded pages');
    const header = readSrc('components/admin/AdminHeader.tsx');
    expect(header).toContain('Back to Business Global Wallets');
    expect(header).toContain('hidden lg:inline text-xs font-semibold whitespace-nowrap');
    expect(header).toContain('Business Wallets');
    expect(header).toContain('aria-label');
    expect(header).toContain('Business Global Wallets');
  });
});
