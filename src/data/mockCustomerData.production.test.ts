import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';
import {
  filterAndSortCustomers,
  getCustomerById,
  getCustomerByName,
  getCustomerSummary,
  MOCK_REGISTERED_CUSTOMERS,
} from './mockCustomerData';

const GATED_REL = new Set([
  'data/mockWalletFundingData.ts',
  'data/mockBusinessData.ts',
  'data/mockBusinessProfileData.ts',
  'data/mockBusinessOnboardingData.ts',
  'data/mockNotificationsData.ts',
  'data/mockBusinessWalletData.ts',
]);

const emptyFilters = {
  search: '',
  quickFilter: 'ALL' as const,
  accountStatus: 'ALL' as const,
  requestState: 'ALL' as const,
  withdrawalState: 'ALL' as const,
  fromDate: '',
  toDate: '',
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

function quoted(source: string, value: string): boolean {
  return source.includes(`'${value}'`) || source.includes(`"${value}"`);
}

function exclusiveSeedLiterals(root: string, field: string): string[] {
  const srcRoot = path.join(root, 'src');
  const dataRel = 'data/mockCustomerData.ts';
  const texts = new Map(
    walk(srcRoot).map((file) => [
      path.relative(srcRoot, file).replaceAll('\\', '/'),
      readFileSync(file, 'utf8'),
    ])
  );
  const values = [...new Set(fieldValues(texts.get(dataRel) || '', field))].filter(
    (value) => value.length > 0
  );
  return values.filter((value) => {
    for (const [rel, source] of texts) {
      if (rel === dataRel || GATED_REL.has(rel)) continue;
      if (quoted(source, value)) return false;
    }
    return true;
  });
}

function containedCount(js: string, values: string[]): number {
  return values.reduce((sum, value) => sum + (js.includes(value) ? 1 : 0), 0);
}

async function buildProdModule(root: string, entry: string) {
  const built = await esbuild.build({
    absWorkingDir: root,
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    minify: true,
    define: { 'import.meta.env.PROD': 'true' },
  });
  const dir = mkdtempSync(path.join(tmpdir(), 'tb-customers-'));
  const outfile = path.join(dir, 'mod.cjs');
  writeFileSync(outfile, built.outputFiles[0].text);
  return { js: built.outputFiles[0].text, outfile };
}

describe('mock customer development rows', () => {
  it('keeps 37 customers and working helpers', () => {
    expect(import.meta.env.PROD).toBe(false);
    expect(MOCK_REGISTERED_CUSTOMERS.length).toBe(37);
    const summary = getCustomerSummary();
    expect(summary.totalCustomers).toBe(MOCK_REGISTERED_CUSTOMERS.length);
    for (const row of MOCK_REGISTERED_CUSTOMERS) {
      expect(row.id.startsWith('TB-CUS-')).toBe(true);
      expect(row.name.length).toBeGreaterThan(0);
      expect(row.phone.startsWith('+')).toBe(true);
      expect(typeof row.walletBalance).toBe('number');
    }
    const first = MOCK_REGISTERED_CUSTOMERS[0];
    expect(getCustomerById(first.id)?.id === first.id).toBe(true);
    expect(getCustomerByName(first.name)?.id === first.id).toBe(true);
    expect(
      filterAndSortCustomers(MOCK_REGISTERED_CUSTOMERS, emptyFilters, {
        field: 'registeredDateIso',
        direction: 'desc',
      }).length
    ).toBe(37);
  });
});

describe('production customer seed elimination', () => {
  it('imports an empty list, zero summary, and drops exclusive seed literals', async () => {
    const root = repoRoot();
    const phones = exclusiveSeedLiterals(root, 'phone');
    const names = exclusiveSeedLiterals(root, 'name');
    const ids = exclusiveSeedLiterals(root, 'id');
    expect(phones.length).toBe(11);
    expect(names.length).toBe(9);
    expect(ids.length).toBe(14);

    const customerBuild = await buildProdModule(root, 'src/data/mockCustomerData.ts');
    const walletBuild = await buildProdModule(root, 'src/data/mockCustomerWalletData.ts');
    expect(containedCount(customerBuild.js, phones)).toBe(0);
    expect(containedCount(customerBuild.js, names)).toBe(0);
    expect(containedCount(customerBuild.js, ids)).toBe(0);
    expect(containedCount(walletBuild.js, phones)).toBe(0);
    expect(containedCount(walletBuild.js, names)).toBe(0);
    expect(containedCount(walletBuild.js, ids)).toBe(0);

    const customers = createRequire(import.meta.url)(customerBuild.outfile) as {
      MOCK_REGISTERED_CUSTOMERS: unknown[];
      getCustomerSummary: () => {
        totalCustomers: number;
        activeAccounts: number;
        activeRequests: number;
        pendingWithdrawals: number;
        recoverySupport: number;
      };
      getCustomerById: (id: string) => unknown;
      getCustomerByName: (name: string) => unknown;
    };
    const wallets = createRequire(import.meta.url)(walletBuild.outfile) as {
      MOCK_CUSTOMER_WALLETS: unknown[];
    };
    expect(customers.MOCK_REGISTERED_CUSTOMERS).toEqual([]);
    expect(customers.getCustomerSummary()).toEqual({
      totalCustomers: 0,
      activeAccounts: 0,
      activeRequests: 0,
      pendingWithdrawals: 0,
      recoverySupport: 0,
    });
    expect(customers.getCustomerById('TB-CUS-LOCAL')).toBeUndefined();
    expect(customers.getCustomerByName('Local Empty')).toBeUndefined();
    expect(wallets.MOCK_CUSTOMER_WALLETS).toEqual([]);
  });

  it('keeps live customer and wallet-credit callables off this seed', () => {
    const root = repoRoot();
    const customersPage = readFileSync(path.join(root, 'src/pages/CustomersPage.tsx'), 'utf8');
    const profilePage = readFileSync(
      path.join(root, 'src/pages/CustomerProfilePage.tsx'),
      'utf8'
    );
    const adminCustomers = readFileSync(
      path.join(root, 'src/services/adminCustomersService.ts'),
      'utf8'
    );
    const walletCredit = readFileSync(
      path.join(root, 'src/services/walletCreditService.ts'),
      'utf8'
    );
    const seed = readFileSync(path.join(root, 'src/data/mockCustomerData.ts'), 'utf8');
    expect(customersPage.includes('LiveAdminCustomersDirectory')).toBe(true);
    expect(customersPage.includes('DemoCustomersPage')).toBe(true);
    expect(profilePage.includes('LiveAdminCustomerDetail')).toBe(true);
    expect(adminCustomers.includes("'listAdminCustomers'")).toBe(true);
    expect(adminCustomers.includes("'getAdminCustomer'")).toBe(true);
    expect(walletCredit.includes("'lookupCustomerForWalletCredit'")).toBe(true);
    expect(walletCredit.includes("'creditCustomerWallet'")).toBe(true);
    expect(seed.includes('listAdminCustomers')).toBe(false);
    expect(seed.includes('getAdminCustomer')).toBe(false);
    expect(seed.includes('lookupCustomerForWalletCredit')).toBe(false);
    expect(seed.includes('creditCustomerWallet')).toBe(false);
  });
});
