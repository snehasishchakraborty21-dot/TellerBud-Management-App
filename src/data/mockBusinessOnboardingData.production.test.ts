import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';
import { INITIAL_MOCK_ONBOARDING_APPLICATIONS } from './mockBusinessOnboardingData';

const DEMO_IDS = [
  'app_biz_onb_1011',
  'app_biz_onb_1012',
  'app_biz_onb_1013',
  'app_biz_onb_1014',
  'app_biz_onb_1001',
  'app_biz_onb_1002',
  'app_biz_onb_1005',
  'app_biz_onb_1003',
  'app_biz_onb_1004',
  'app_biz_onb_1010',
  'app_biz_onb_1006',
  'app_biz_onb_1008',
  'app_biz_onb_1007',
  'app_biz_onb_1009',
] as const;

const STORAGE_KEY = 'tellerbud_business_onboarding_apps_v5';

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

function seedOnlyMarkers(root: string) {
  const dataPath = path.join(root, 'src/data/mockBusinessOnboardingData.ts');
  const data = readFileSync(dataPath, 'utf8');
  const other = walk(path.join(root, 'src'))
    .filter((file) => path.normalize(file) !== path.normalize(dataPath))
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n');
  const unique = (values: string[]) =>
    [...new Set(values)].filter((value) => value.length > 0 && !other.includes(value));
  return {
    emails: unique(fieldValues(data, 'email').concat(fieldValues(data, 'ownerEmail'))),
    phones: unique(fieldValues(data, 'phone').concat(fieldValues(data, 'ownerPhone'))),
    nrcs: unique(fieldValues(data, 'ownerNrcNumber')),
    setupLinks: unique(fieldValues(data, 'securePasscodeSetupLink')),
  };
}

const STORAGE_BANNER = `
globalThis.__tbOnboardingStore = globalThis.__tbOnboardingPreset
  ? { ${JSON.stringify(STORAGE_KEY)}: globalThis.__tbOnboardingPreset }
  : {};
var localStorage = {
  getItem(key) {
    return Object.prototype.hasOwnProperty.call(globalThis.__tbOnboardingStore, key)
      ? globalThis.__tbOnboardingStore[key]
      : null;
  },
  setItem(key, value) {
    globalThis.__tbOnboardingStore[key] = String(value);
  },
  removeItem(key) {
    delete globalThis.__tbOnboardingStore[key];
  },
};
`;

async function buildService(root: string) {
  const built = await esbuild.build({
    absWorkingDir: root,
    entryPoints: ['src/services/businessOnboardingService.ts'],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    minify: true,
    define: { 'import.meta.env.PROD': 'true' },
    banner: { js: STORAGE_BANNER },
  });
  const dir = mkdtempSync(path.join(tmpdir(), 'tb-onb-'));
  const outfile = path.join(dir, 'onboarding.cjs');
  writeFileSync(outfile, built.outputFiles[0].text);
  return { js: built.outputFiles[0].text, outfile };
}

describe('INITIAL_MOCK_ONBOARDING_APPLICATIONS development demo set', () => {
  it('keeps 14 demo applications and representative field shapes', () => {
    expect(import.meta.env.PROD).toBe(false);
    expect(INITIAL_MOCK_ONBOARDING_APPLICATIONS.map((row) => row.id)).toEqual([
      ...DEMO_IDS,
    ]);
    for (const row of INITIAL_MOCK_ONBOARDING_APPLICATIONS) {
      expect(row.status.length).toBeGreaterThan(0);
      expect(row.websiteData.ownerFullName.trim().length).toBeGreaterThan(1);
      expect(row.websiteData.businessName.trim().length).toBeGreaterThan(1);
      expect(row.websiteData.email || '').toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
      expect((row.websiteData.phone || '').replace(/\D/g, '').length).toBeGreaterThanOrEqual(
        11
      );
    }
    const links = INITIAL_MOCK_ONBOARDING_APPLICATIONS.filter(
      (row) =>
        typeof row.securePasscodeSetupLink === 'string' &&
        row.securePasscodeSetupLink.length > 0
    );
    expect(links).toHaveLength(1);
    const nrcs = INITIAL_MOCK_ONBOARDING_APPLICATIONS.flatMap((row) =>
      row.digitalOnboarding?.ownerNrcNumber
        ? [row.digitalOnboarding.ownerNrcNumber.replace(/\D/g, '')]
        : []
    );
    expect(nrcs.length).toBeGreaterThan(0);
    expect(nrcs.every((digits) => digits.length >= 6)).toBe(true);
  });
});

describe('INITIAL_MOCK_ONBOARDING_APPLICATIONS production dead-code elimination', () => {
  it('omits seed-only contact literals from a minified production compile', async () => {
    const root = repoRoot();
    const markers = seedOnlyMarkers(root);
    expect(markers.emails.length).toBeGreaterThan(0);
    expect(markers.phones.length).toBeGreaterThan(0);
    expect(markers.nrcs.length).toBeGreaterThan(0);
    expect(markers.setupLinks).toHaveLength(1);

    const built = await esbuild.build({
      absWorkingDir: root,
      entryPoints: ['src/data/mockBusinessOnboardingData.ts'],
      bundle: true,
      write: false,
      format: 'cjs',
      platform: 'neutral',
      minify: true,
      define: { 'import.meta.env.PROD': 'true' },
    });
    const js = built.outputFiles[0].text;
    for (const value of [
      ...markers.emails,
      ...markers.phones,
      ...markers.nrcs,
      ...markers.setupLinks,
    ]) {
      expect(js.includes(value)).toBe(false);
    }
    const dir = mkdtempSync(path.join(tmpdir(), 'tb-onb-data-'));
    const outfile = path.join(dir, 'data.cjs');
    writeFileSync(outfile, js);
    const loaded = createRequire(import.meta.url)(outfile) as {
      INITIAL_MOCK_ONBOARDING_APPLICATIONS: unknown[];
    };
    expect(loaded.INITIAL_MOCK_ONBOARDING_APPLICATIONS).toEqual([]);
  });

  it('imports the service with an empty seed and empty storage', async () => {
    const root = repoRoot();
    const markers = seedOnlyMarkers(root);
    (globalThis as { __tbOnboardingPreset?: string | null }).__tbOnboardingPreset = null;
    const { js, outfile } = await buildService(root);
    for (const value of [
      ...markers.emails,
      ...markers.phones,
      ...markers.nrcs,
      ...markers.setupLinks,
    ]) {
      expect(js.includes(value)).toBe(false);
    }
    const loaded = createRequire(import.meta.url)(outfile) as {
      businessOnboardingService: {
        getApplications: () => Array<{ id: string }>;
        submitWebsiteApplication: (data: Record<string, unknown>) => {
          success: boolean;
          applicationId?: string;
        };
      };
    };
    expect(loaded.businessOnboardingService.getApplications()).toEqual([]);
    const store = (globalThis as { __tbOnboardingStore?: Record<string, string> })
      .__tbOnboardingStore;
    expect(JSON.parse(store?.[STORAGE_KEY] || 'null')).toEqual([]);

    const result = loaded.businessOnboardingService.submitWebsiteApplication({
      ownerFullName: 'Local Applicant',
      businessName: 'Local Only Agency',
      email: 'local.applicant@example.com',
      phone: '+260970000001',
      operatingCities: ['Lusaka'],
      cityLocations: { Lusaka: 'Plot 1' },
      numberOfAgents: 1,
      selectedProviders: ['MTN Mobile Money'],
      additionalInformation: '',
      submittedAt: '2026-12-16T00:00:00.000Z',
    });
    expect(result.success).toBe(true);
    const saved = JSON.parse(store?.[STORAGE_KEY] || '[]') as Array<{ id: string }>;
    expect(saved).toHaveLength(1);
    expect(saved[0].id).toBe(result.applicationId);
    expect(saved[0].id.startsWith('app_biz_onb_')).toBe(false);
  });

  it('keeps an already stored local list instead of replacing it with the empty seed', async () => {
    const preset = JSON.stringify([
      {
        id: 'app_local_existing',
        status: 'Pending Review',
        websiteData: {
          ownerFullName: 'Stored Applicant',
          businessName: 'Stored Agency',
          email: 'stored.applicant@example.com',
          phone: '+260970000002',
          operatingCities: ['Lusaka'],
          cityLocations: { Lusaka: 'Plot 2' },
          numberOfAgents: 1,
          selectedProviders: ['Airtel Money'],
          submittedAt: '2026-01-01T00:00:00.000Z',
        },
        businessId: null,
        businessOwnerId: null,
        statusHistory: [],
        auditLogs: [],
        documentAccessLogs: [],
      },
    ]);
    (globalThis as { __tbOnboardingPreset?: string }).__tbOnboardingPreset = preset;
    const { outfile } = await buildService(repoRoot());
    const loaded = createRequire(import.meta.url)(outfile) as {
      businessOnboardingService: {
        getApplications: () => Array<{ id: string }>;
      };
    };
    expect(loaded.businessOnboardingService.getApplications().map((row) => row.id)).toEqual([
      'app_local_existing',
    ]);
    const modal = readFileSync(
      path.join(repoRoot(), 'src/components/website/WebsiteBusinessOwnerSignUpModal.tsx'),
      'utf8'
    );
    expect(modal.includes('submitWebsiteApplication')).toBe(true);
    expect(modal.includes('listBusinessOnboardingApplications')).toBe(false);
    expect(modal.includes('getBusinessOnboardingApplication')).toBe(false);
  });
});
