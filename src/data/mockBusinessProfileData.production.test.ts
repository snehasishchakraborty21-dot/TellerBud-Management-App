import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';
import { adminService } from '../services/mockAdminService';
import {
  isValidEmail,
  isValidZambianPhoneNumber,
  MOCK_BUSINESS_PROFILES,
} from './mockBusinessProfileData';

const BASE_IDS = [
  'BIZ-LUS-001',
  'BIZ-KAB-001',
  'BIZ-COP-002',
  'BIZ-COP-003',
  'BIZ-NDO-001',
  'BIZ-LIV-001',
  'BIZ-CHI-001',
  'BIZ-KBW-001',
] as const;

const ALIAS_IDS = [
  'TB-BIZ-000001',
  'TB-BIZ-000002',
  'TB-BIZ-000003',
  'TB-BIZ-000004',
  'TB-BIZ-000005',
  'TB-BIZ-000006',
  'TB-BIZ-000007',
  'TB-BIZ-000008',
] as const;

const firebaseOwner = {
  role: 'business_owner' as const,
  authSource: 'firebase' as const,
};
const firebaseAdmin = {
  role: 'business_admin' as const,
  authSource: 'firebase' as const,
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

function profileOnlyMarkers(root: string): {
  emails: string[];
  phones: string[];
  ownerNames: string[];
  addresses: string[];
} {
  const dataPath = path.join(root, 'src/data/mockBusinessProfileData.ts');
  const data = readFileSync(dataPath, 'utf8');
  const other = walk(path.join(root, 'src'))
    .filter((file) => path.normalize(file) !== path.normalize(dataPath))
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n');
  const unique = (values: string[]) =>
    [...new Set(values)].filter((value) => value.length > 0 && !other.includes(value));
  return {
    emails: unique(fieldValues(data, 'businessEmail').concat(fieldValues(data, 'ownerEmail'))),
    phones: unique(fieldValues(data, 'businessPhone').concat(fieldValues(data, 'ownerPhone'))),
    ownerNames: unique(fieldValues(data, 'ownerName')),
    addresses: unique(fieldValues(data, 'streetAddress')),
  };
}

describe('MOCK_BUSINESS_PROFILES development demo set', () => {
  it('keeps demo profile keys and representative field shapes', () => {
    expect(import.meta.env.PROD).toBe(false);
    expect(Object.keys(MOCK_BUSINESS_PROFILES).sort()).toEqual(
      [...BASE_IDS, ...ALIAS_IDS].sort()
    );
    for (const id of BASE_IDS) {
      const profile = MOCK_BUSINESS_PROFILES[id];
      expect(profile.businessId).toBe(id);
      expect(profile.businessEmail).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
      expect(profile.ownerEmail).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
      expect(profile.businessPhone.replace(/\D/g, '')).toHaveLength(12);
      expect(profile.ownerPhone.replace(/\D/g, '')).toHaveLength(12);
      expect(profile.ownerName.trim().length).toBeGreaterThan(1);
      expect(profile.streetAddress.trim().length).toBeGreaterThan(3);
      expect(isValidEmail(profile.businessEmail)).toBe(true);
      expect(isValidZambianPhoneNumber(profile.businessPhone)).toBe(true);
    }
    for (const [index, alias] of ALIAS_IDS.entries()) {
      expect(MOCK_BUSINESS_PROFILES[alias].businessId).toBe(alias);
      expect(MOCK_BUSINESS_PROFILES[alias].businessName).toBe(
        MOCK_BUSINESS_PROFILES[BASE_IDS[index]].businessName
      );
    }
  });
});

describe('MOCK_BUSINESS_PROFILES production dead-code elimination', () => {
  it('compiles to an empty object and drops profile-only contact literals', async () => {
    const root = repoRoot();
    const markers = profileOnlyMarkers(root);
    const dataSource = readFileSync(
      path.join(root, 'src/data/mockBusinessProfileData.ts'),
      'utf8'
    );
    const profilePhones = [
      ...new Set(
        fieldValues(dataSource, 'businessPhone').concat(
          fieldValues(dataSource, 'ownerPhone')
        )
      ),
    ];
    const profileEmails = [
      ...new Set(
        fieldValues(dataSource, 'businessEmail').concat(
          fieldValues(dataSource, 'ownerEmail')
        )
      ),
    ];
    const profileNames = [...new Set(fieldValues(dataSource, 'ownerName'))];
    const profileAddresses = [...new Set(fieldValues(dataSource, 'streetAddress'))];
    expect(markers.emails.length).toBeGreaterThan(0);
    expect(profileEmails.length).toBeGreaterThan(0);
    expect(profilePhones.length).toBeGreaterThan(0);
    expect(profileNames.length).toBeGreaterThan(0);
    expect(profileAddresses.length).toBeGreaterThan(0);

    const dataBuilt = await esbuild.build({
      absWorkingDir: root,
      entryPoints: ['src/data/mockBusinessProfileData.ts'],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'neutral',
      minify: true,
      define: {
        'import.meta.env.PROD': 'true',
      },
    });
    const dataJs = dataBuilt.outputFiles[0].text;
    for (const value of [
      ...profileEmails,
      ...profilePhones,
      ...profileNames,
      ...profileAddresses,
    ]) {
      expect(dataJs.includes(value)).toBe(false);
    }

    const built = await esbuild.build({
      absWorkingDir: root,
      entryPoints: ['src/services/mockAdminService.ts'],
      bundle: true,
      write: false,
      format: 'cjs',
      platform: 'node',
      minify: true,
      define: {
        'import.meta.env.PROD': 'true',
      },
      banner: {
        js: 'var localStorage={getItem(){return null},setItem(){},removeItem(){}};',
      },
    });
    const js = built.outputFiles[0].text;
    for (const value of [
      ...markers.emails,
      ...markers.phones,
      ...markers.ownerNames,
      ...markers.addresses,
    ]) {
      expect(js.includes(value)).toBe(false);
    }

    const dir = mkdtempSync(path.join(tmpdir(), 'tb-profile-'));
    const outfile = path.join(dir, 'profile.cjs');
    writeFileSync(outfile, js);
    const loaded = createRequire(import.meta.url)(outfile) as {
      adminService: { getBusinessProfile: typeof adminService.getBusinessProfile };
    };
    expect(loaded.adminService).toBeTruthy();
    await expect(
      loaded.adminService.getBusinessProfile('BIZ-LUS-001', firebaseOwner)
    ).resolves.toBeNull();
    await expect(
      loaded.adminService.getBusinessProfile('TB-BIZ-000001', firebaseAdmin)
    ).resolves.toBeNull();
  });

  it('keeps validators when the production object is empty', async () => {
    const root = repoRoot();
    const built = await esbuild.build({
      absWorkingDir: root,
      entryPoints: ['src/data/mockBusinessProfileData.ts'],
      bundle: true,
      write: false,
      format: 'cjs',
      platform: 'neutral',
      minify: true,
      define: {
        'import.meta.env.PROD': 'true',
      },
    });
    const dir = mkdtempSync(path.join(tmpdir(), 'tb-profile-data-'));
    const outfile = path.join(dir, 'data.cjs');
    writeFileSync(outfile, built.outputFiles[0].text);
    const loaded = createRequire(import.meta.url)(outfile) as {
      MOCK_BUSINESS_PROFILES: Record<string, unknown>;
      isValidEmail: (value: string) => boolean;
      isValidZambianPhoneNumber: (value: string) => boolean;
    };
    expect(Object.keys(loaded.MOCK_BUSINESS_PROFILES)).toEqual([]);
    expect(() => ({ ...loaded.MOCK_BUSINESS_PROFILES })).not.toThrow();
    expect(loaded.isValidEmail('person@example.com')).toBe(true);
    expect(loaded.isValidEmail('not-an-email')).toBe(false);
    expect(loaded.isValidZambianPhoneNumber('+260971234567')).toBe(true);
    expect(loaded.isValidZambianPhoneNumber('123')).toBe(false);
  });
});

describe('live profile sessions do not fall back to mock profiles', () => {
  it('returns null for a Firebase Owner or Business Admin', async () => {
    await expect(
      adminService.getBusinessProfile('BIZ-LUS-001', firebaseOwner)
    ).resolves.toBeNull();
    await expect(
      adminService.getBusinessProfile('BIZ-LUS-001', firebaseAdmin)
    ).resolves.toBeNull();
    await expect(
      adminService.getBusinessProfile('TB-BIZ-000001', firebaseOwner)
    ).resolves.toBeNull();
  });
});
