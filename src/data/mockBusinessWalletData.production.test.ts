import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';
import {
  calculateBusinessWalletSummary,
  filterAndSortBusinessWallets,
  formatZMW as formatWalletZmw,
  getMockBusinessGlobalWalletById,
  listMockBusinessGlobalWallets,
  MOCK_BUSINESS_WALLET_AUDIT_LOGS,
  MOCK_BUSINESS_WALLETS,
  updateBusinessWalletState,
} from './mockBusinessWalletData';
import {
  calculateWalletFundingSummary,
  filterAndSortWalletFunding,
  formatZMW as formatFundingZmw,
  getFundingExtendedDetails,
  getWalletFundingByReference,
  listMockWalletFundingRecords,
  MOCK_WALLET_FUNDING_RECORDS,
} from './mockWalletFundingData';

const emptyWalletFilters = {
  state: 'ALL' as const,
  balanceRange: 'ALL' as const,
  updatedFrom: '',
  updatedTo: '',
  kpiFilter: 'ALL' as const,
};

const emptyFundingFilters = {
  search: '',
  ownerType: 'ALL' as const,
  provider: 'ALL' as const,
  status: 'ALL' as const,
  initiatedFrom: '',
  initiatedTo: '',
  kpiFilter: 'ALL' as const,
};

function repoRoot(): string {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, name.name);
    if (name.isDirectory()) {
      if (name.name === 'node_modules' || name.name === 'dist') continue;
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(name.name) && !name.name.includes('.test.')) {
      out.push(full);
    }
  }
  return out;
}

function fieldValues(source: string, field: string): string[] {
  return [...source.matchAll(new RegExp(`${field}: '([^']*)'`, 'g'))].map(
    (match) => match[1]
  );
}

function exclusive(root: string, dataFile: string, values: string[]): string[] {
  const dataPath = path.join(root, dataFile);
  const other = walk(path.join(root, 'src'))
    .filter((file) => path.normalize(file) !== path.normalize(dataPath))
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n');
  return [...new Set(values)].filter(
    (value) => value.length > 0 && !other.includes(value)
  );
}

function containedCount(js: string, values: string[]): number {
  return values.reduce((sum, value) => sum + (js.includes(value) ? 1 : 0), 0);
}

async function buildProdModule(root: string, entry: string, phoneStub: boolean) {
  const built = await esbuild.build({
    absWorkingDir: root,
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    minify: true,
    define: { 'import.meta.env.PROD': 'true' },
    plugins: phoneStub
      ? [
          {
            name: 'count-phone-enrichment',
            setup(build) {
              build.onResolve({ filter: /mockCustomerData\.ts$/ }, (args) => ({
                path: args.path,
                namespace: 'phone-stub',
              }));
              build.onLoad({ filter: /.*/, namespace: 'phone-stub' }, () => ({
                loader: 'js',
                contents: `
                  export function getCustomerRegisteredPhone() {
                    globalThis.__tbPhoneEnrichmentCalls =
                      (globalThis.__tbPhoneEnrichmentCalls || 0) + 1;
                    return '';
                  }
                `,
              }));
            },
          },
        ]
      : [],
  });
  const dir = mkdtempSync(path.join(tmpdir(), 'tb-wallet-'));
  const outfile = path.join(dir, 'mod.cjs');
  writeFileSync(outfile, built.outputFiles[0].text);
  return { js: built.outputFiles[0].text, outfile };
}

describe('mock wallet and funding development rows', () => {
  it('keeps 8 wallets, 1 audit row, and 40 funding records', () => {
    expect(import.meta.env.PROD).toBe(false);
    expect(MOCK_BUSINESS_WALLETS).toHaveLength(8);
    expect(MOCK_BUSINESS_WALLET_AUDIT_LOGS).toHaveLength(1);
    expect(MOCK_WALLET_FUNDING_RECORDS).toHaveLength(40);

    for (const wallet of MOCK_BUSINESS_WALLETS) {
      expect(wallet.walletId.startsWith('TB-BWL-')).toBe(true);
      expect(wallet.businessId.startsWith('TB-BIZ-')).toBe(true);
      expect(['Active', 'Pending', 'Suspended']).toContain(wallet.state);
      expect(typeof wallet.postedBalance).toBe('number');
    }
    expect(MOCK_BUSINESS_WALLET_AUDIT_LOGS[0].id.startsWith('WAL-AUD-')).toBe(true);
    expect(['SUSPEND', 'REACTIVATE']).toContain(
      MOCK_BUSINESS_WALLET_AUDIT_LOGS[0].action
    );

    const customers = MOCK_WALLET_FUNDING_RECORDS.filter(
      (row) => row.ownerType === 'Customer'
    );
    const businesses = MOCK_WALLET_FUNDING_RECORDS.filter(
      (row) => row.ownerType === 'Business'
    );
    expect(customers).toHaveLength(32);
    expect(businesses).toHaveLength(8);
    for (const row of MOCK_WALLET_FUNDING_RECORDS) {
      expect(row.fundingReference.startsWith('TB-FND-')).toBe(true);
      expect(row.status.length).toBeGreaterThan(0);
    }

    const demo = { role: 'super_admin' as const, authSource: 'local' as const };
    expect(
      getMockBusinessGlobalWalletById(MOCK_BUSINESS_WALLETS[0].walletId, demo)?.walletId
    ).toBe(MOCK_BUSINESS_WALLETS[0].walletId);
    expect(
      getWalletFundingByReference(MOCK_WALLET_FUNDING_RECORDS[0].fundingReference, demo)
        ?.fundingReference
    ).toBe(MOCK_WALLET_FUNDING_RECORDS[0].fundingReference);
  });

  it('runs helpers on an empty list', () => {
    expect(formatWalletZmw(0)).toBe('ZMW 0.00');
    expect(formatFundingZmw(0)).toBe('ZMW 0.00');
    expect(calculateBusinessWalletSummary([])).toEqual({
      totalWallets: 0,
      totalWalletBalance: 0,
      totalAvailableBalance: 0,
      totalReservedFunds: 0,
      walletsNeedingReview: 0,
    });
    expect(calculateWalletFundingSummary([])).toEqual({
      totalAttempts: 0,
      completedAmount: 0,
      pendingVerificationCount: 0,
      failedExpiredCount: 0,
      reversedCount: 0,
    });
    expect(
      filterAndSortBusinessWallets([], emptyWalletFilters, {
        field: 'businessName',
        direction: 'asc',
      })
    ).toEqual([]);
    expect(
      filterAndSortWalletFunding([], emptyFundingFilters, {
        field: 'initiated',
        direction: 'desc',
      })
    ).toEqual([]);
    const details = getFundingExtendedDetails({
      id: 'local-empty',
      fundingReference: 'TB-FND-LOCAL',
      walletId: 'TB-WAL-LOCAL',
      maskedMobileNumber: '',
      provider: 'MTN Mobile Money',
      amount: 0,
      providerReference: '',
      status: 'Failed',
      walletCreditReference: null,
      initiatedAt: '',
      initiatedTimestamp: '2026-01-01T00:00:00Z',
      lastUpdated: '',
      lastUpdatedTimestamp: '2026-01-01T00:00:00Z',
      timeline: [],
    });
    expect(details.providerStatus).toBe('FAILED');
    expect(details.fundingCredit).toBe(0);
  });
});

describe('production wallet and funding seed elimination', () => {
  it('imports empty arrays and does not run phone enrichment', async () => {
    const root = repoRoot();
    const fundingPhones = exclusive(
      root,
      'src/data/mockWalletFundingData.ts',
      fieldValues(readFileSync(path.join(root, 'src/data/mockWalletFundingData.ts'), 'utf8'), 'phone')
        .concat(
          fieldValues(
            readFileSync(path.join(root, 'src/data/mockWalletFundingData.ts'), 'utf8'),
            'maskedMobileNumber'
          )
        )
    );
    const providerRefs = exclusive(
      root,
      'src/data/mockWalletFundingData.ts',
      fieldValues(
        readFileSync(path.join(root, 'src/data/mockWalletFundingData.ts'), 'utf8'),
        'providerReference'
      )
    );
    const auditReasons = exclusive(
      root,
      'src/data/mockBusinessWalletData.ts',
      fieldValues(
        readFileSync(path.join(root, 'src/data/mockBusinessWalletData.ts'), 'utf8'),
        'reason'
      )
    );
    expect(fundingPhones.length).toBeGreaterThan(0);
    expect(providerRefs.length).toBeGreaterThan(0);
    expect(auditReasons).toHaveLength(1);

    const walletBuild = await buildProdModule(
      root,
      'src/data/mockBusinessWalletData.ts',
      false
    );
    const fundingBuild = await buildProdModule(
      root,
      'src/data/mockWalletFundingData.ts',
      true
    );
    expect(containedCount(walletBuild.js, auditReasons)).toBe(0);
    expect(containedCount(fundingBuild.js, fundingPhones)).toBe(0);
    expect(containedCount(fundingBuild.js, providerRefs)).toBe(0);
    expect(fundingBuild.js.includes('getCustomerRegisteredPhone')).toBe(false);

    (globalThis as { __tbPhoneEnrichmentCalls?: number }).__tbPhoneEnrichmentCalls = 0;
    const wallet = createRequire(import.meta.url)(walletBuild.outfile) as {
      MOCK_BUSINESS_WALLETS: unknown[];
      MOCK_BUSINESS_WALLET_AUDIT_LOGS: unknown[];
      formatZMW: (amount: number) => string;
      calculateBusinessWalletSummary: (rows: unknown[]) => { totalWallets: number };
      listMockBusinessGlobalWallets: (session?: { authSource?: string }) => unknown[];
    };
    const funding = createRequire(import.meta.url)(fundingBuild.outfile) as {
      MOCK_WALLET_FUNDING_RECORDS: unknown[];
      formatZMW: (amount: number) => string;
      calculateWalletFundingSummary: (rows: unknown[]) => { totalAttempts: number };
      listMockWalletFundingRecords: (session?: { authSource?: string }) => unknown[];
    };
    expect(wallet.MOCK_BUSINESS_WALLETS).toEqual([]);
    expect(wallet.MOCK_BUSINESS_WALLET_AUDIT_LOGS).toEqual([]);
    expect(funding.MOCK_WALLET_FUNDING_RECORDS).toEqual([]);
    expect(wallet.formatZMW(0)).toBe('ZMW 0.00');
    expect(funding.formatZMW(0)).toBe('ZMW 0.00');
    expect(wallet.calculateBusinessWalletSummary([]).totalWallets).toBe(0);
    expect(funding.calculateWalletFundingSummary([]).totalAttempts).toBe(0);
    expect(wallet.listMockBusinessGlobalWallets()).toEqual([]);
    expect(funding.listMockWalletFundingRecords()).toEqual([]);
    expect(
      (globalThis as { __tbPhoneEnrichmentCalls?: number }).__tbPhoneEnrichmentCalls
    ).toBe(0);
  });
});

describe('live mock wallet refusal and Business Details callable', () => {
  it('refuses Firebase Owner, Business Admin, and Super Admin sessions', () => {
    for (const role of ['business_owner', 'business_admin', 'super_admin'] as const) {
      const live = { role, authSource: 'firebase' as const };
      expect(listMockBusinessGlobalWallets(live)).toEqual([]);
      expect(getMockBusinessGlobalWalletById('blocked-wallet', live)).toBeUndefined();
      expect(listMockWalletFundingRecords(live)).toEqual([]);
      expect(getWalletFundingByReference('blocked-funding', live)).toBeUndefined();
      expect(
        updateBusinessWalletState('blocked-wallet', 'Suspended', 'Admin', 'test', live)
      ).toBeNull();
    }
  });

  it('keeps Business Details on getAdminBusinessWalletSummary', () => {
    const root = repoRoot();
    const details = readFileSync(
      path.join(root, 'src/pages/BusinessDetailsPage.tsx'),
      'utf8'
    );
    const service = readFileSync(
      path.join(root, 'src/services/adminBusinessesService.ts'),
      'utf8'
    );
    const wallet = readFileSync(
      path.join(root, 'src/data/mockBusinessWalletData.ts'),
      'utf8'
    );
    const funding = readFileSync(
      path.join(root, 'src/data/mockWalletFundingData.ts'),
      'utf8'
    );
    expect(details.includes('getAdminBusinessWalletSummary')).toBe(true);
    expect(service.includes("'getAdminBusinessWalletSummary'")).toBe(true);
    expect(wallet.includes('getAdminBusinessWalletSummary')).toBe(false);
    expect(funding.includes('getAdminBusinessWalletSummary')).toBe(false);
  });
});
