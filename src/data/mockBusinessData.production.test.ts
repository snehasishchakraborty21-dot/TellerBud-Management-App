import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';
import { MOCK_MOBILE_MONEY_TRANSACTIONS } from './mockMobileMoneyData';
import {
  filterAndSortBusinesses,
  getBusinessSummary,
  maskZambianPhoneNumber,
  MOCK_BUSINESSES,
} from './mockBusinessData';

const DEMO_IDS = [
  'TB-BIZ-000001',
  'TB-BIZ-000002',
  'TB-BIZ-000003',
  'TB-BIZ-000004',
  'TB-BIZ-000005',
  'TB-BIZ-000006',
  'TB-BIZ-000007',
  'TB-BIZ-000008',
] as const;

const EMPTY_FILTERS = {
  search: '',
  quickFilter: 'ALL' as const,
  status: 'ALL' as const,
  province: 'ALL',
  walletState: 'ALL' as const,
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
  const re = new RegExp(`${field}: '([^']*)'`, 'g');
  return [...source.matchAll(re)].map((match) => match[1]);
}

function businessOnlyMarkers(root: string): {
  emails: string[];
  phones: string[];
  addresses: string[];
} {
  const dataPath = path.join(root, 'src/data/mockBusinessData.ts');
  const profilePath = path.join(root, 'src/data/mockBusinessProfileData.ts');
  const data = readFileSync(dataPath, 'utf8');
  const other = walk(path.join(root, 'src'))
    .filter((file) => {
      const normal = path.normalize(file);
      return normal !== path.normalize(dataPath) && normal !== path.normalize(profilePath);
    })
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n');
  const unique = (values: string[]) =>
    [...new Set(values)].filter((value) => value.length > 0 && !other.includes(value));
  return {
    emails: unique(fieldValues(data, 'ownerEmail')),
    phones: unique(fieldValues(data, 'ownerPhone')),
    addresses: unique(fieldValues(data, 'streetAddress')),
  };
}

async function buildProd(root: string, entry: string, format: 'esm' | 'cjs') {
  return esbuild.build({
    absWorkingDir: root,
    entryPoints: [entry],
    bundle: true,
    write: false,
    format,
    platform: format === 'cjs' ? 'node' : 'neutral',
    minify: true,
    define: {
      'import.meta.env.PROD': 'true',
    },
    banner: {
      js: 'var localStorage={getItem(){return null},setItem(){},removeItem(){}};',
    },
  });
}

describe('MOCK_BUSINESSES development demo set', () => {
  it('keeps all eight demo rows and the directory helpers', () => {
    expect(import.meta.env.PROD).toBe(false);
    expect(MOCK_BUSINESSES.map((row) => row.id)).toEqual([...DEMO_IDS]);
    for (const row of MOCK_BUSINESSES) {
      expect(row.ownerEmail).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
      expect(row.ownerPhone.replace(/\D/g, '')).toHaveLength(12);
      expect(row.ownerName.trim().length).toBeGreaterThan(1);
      expect(row.streetAddress.trim().length).toBeGreaterThan(3);
      expect(maskZambianPhoneNumber(row.ownerPhone)).toContain('•••');
    }
    expect(getBusinessSummary(MOCK_BUSINESSES).totalBusinesses).toBe(8);
    expect(
      filterAndSortBusinesses(MOCK_BUSINESSES, EMPTY_FILTERS, {
        field: 'name',
        direction: 'asc',
      })
    ).toHaveLength(8);
    expect(
      MOCK_MOBILE_MONEY_TRANSACTIONS.some((row) => row.id.startsWith('MMT-HIST-'))
    ).toBe(true);
  });
});

describe('MOCK_BUSINESSES production dead-code elimination', () => {
  it('drops business-only contact literals and still exports the helpers', async () => {
    const root = repoRoot();
    const markers = businessOnlyMarkers(root);
    const dataSource = readFileSync(path.join(root, 'src/data/mockBusinessData.ts'), 'utf8');
    const seedEmails = [...new Set(fieldValues(dataSource, 'ownerEmail'))];
    const seedPhones = [...new Set(fieldValues(dataSource, 'ownerPhone'))];
    const seedAddresses = [...new Set(fieldValues(dataSource, 'streetAddress'))];
    expect(markers.emails.length).toBeGreaterThan(0);
    expect(markers.addresses.length).toBeGreaterThan(0);
    expect(seedEmails.length).toBe(8);
    expect(seedPhones.length).toBeGreaterThan(0);
    expect(seedAddresses.length).toBe(8);

    const dataBuilt = await buildProd(root, 'src/data/mockBusinessData.ts', 'cjs');
    const dataJs = dataBuilt.outputFiles[0].text;
    for (const value of [...seedEmails, ...seedPhones, ...seedAddresses]) {
      expect(dataJs.includes(value)).toBe(false);
    }
    const dataDir = mkdtempSync(path.join(tmpdir(), 'tb-biz-data-'));
    const dataFile = path.join(dataDir, 'data.cjs');
    writeFileSync(dataFile, dataJs);
    const dataLoaded = createRequire(import.meta.url)(dataFile) as {
      MOCK_BUSINESSES: unknown[];
      maskZambianPhoneNumber: (phone: string) => string;
      getBusinessSummary: (rows: unknown[]) => { totalBusinesses: number };
      filterAndSortBusinesses: (rows: unknown[], filters: unknown, sort: unknown) => unknown[];
    };
    expect(dataLoaded.MOCK_BUSINESSES).toEqual([]);
    expect(dataLoaded.maskZambianPhoneNumber('+260971111111')).toBe('+260 97 ••• 1111');
    expect(dataLoaded.getBusinessSummary([]).totalBusinesses).toBe(0);
    expect(
      dataLoaded.filterAndSortBusinesses([], EMPTY_FILTERS, {
        field: 'name',
        direction: 'asc',
      })
    ).toEqual([]);

    const serviceBuilt = await buildProd(root, 'src/services/mockAdminService.ts', 'cjs');
    const serviceJs = serviceBuilt.outputFiles[0].text;
    for (const value of [...markers.emails, ...markers.phones, ...markers.addresses]) {
      expect(serviceJs.includes(value)).toBe(false);
    }
    const serviceDir = mkdtempSync(path.join(tmpdir(), 'tb-biz-admin-'));
    const serviceFile = path.join(serviceDir, 'admin.cjs');
    writeFileSync(serviceFile, serviceJs);
    expect(() => createRequire(import.meta.url)(serviceFile)).not.toThrow();
  });

  it('imports the mobile-money module without indexing an empty business list', async () => {
    const root = repoRoot();
    const built = await buildProd(root, 'src/data/mockMobileMoneyData.ts', 'cjs');
    const dir = mkdtempSync(path.join(tmpdir(), 'tb-biz-mm-'));
    const outfile = path.join(dir, 'mm.cjs');
    writeFileSync(outfile, built.outputFiles[0].text);
    const loaded = createRequire(import.meta.url)(outfile) as {
      MOCK_MOBILE_MONEY_TRANSACTIONS: Array<{ id: string }>;
    };
    expect(Array.isArray(loaded.MOCK_MOBILE_MONEY_TRANSACTIONS)).toBe(true);
    expect(
      loaded.MOCK_MOBILE_MONEY_TRANSACTIONS.some((row) => row.id.startsWith('MMT-HIST-'))
    ).toBe(false);
  });
});
