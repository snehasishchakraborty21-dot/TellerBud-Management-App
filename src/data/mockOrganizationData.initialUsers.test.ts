import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';
import { hashPasscode, INITIAL_USERS } from './mockOrganizationData';

const FIXTURE_IDS = [
  'USR-BO-001',
  'USR-BA-001',
  'USR-BA-002',
  'TB-AGT-1024',
  'TB-AGT-1062',
  'TB-AGT-1088',
  'TB-AGT-1095',
  'TB-AGT-1102',
  'TB-AGT-1110',
  'TB-AGT-1125',
  'TB-AGT-1140',
  'TB-AGT-2001',
] as const;

const SHARED_DEMO_PASSCODE = '12345';

describe('INITIAL_USERS development demo set', () => {
  it('keeps the 12 local demo staff rows outside production builds', () => {
    expect(import.meta.env.PROD).toBe(false);
    expect(INITIAL_USERS).toHaveLength(12);
    expect(INITIAL_USERS.map((user) => user.id)).toEqual([...FIXTURE_IDS]);
    expect(
      INITIAL_USERS.filter((user) => user.role === 'business_owner')
    ).toHaveLength(1);
    expect(
      INITIAL_USERS.filter((user) => user.role === 'business_admin')
    ).toHaveLength(2);
    expect(INITIAL_USERS.filter((user) => user.role === 'agent')).toHaveLength(
      9
    );
    expect(INITIAL_USERS.every((user) => user.email.includes('@'))).toBe(true);
    expect(INITIAL_USERS.every((user) => user.passcodeHash.length > 0)).toBe(
      true
    );
    const sharedHash = hashPasscode(SHARED_DEMO_PASSCODE);
    expect(new Set(INITIAL_USERS.map((user) => user.passcodeHash))).toEqual(
      new Set([sharedHash])
    );
  });
});

describe('INITIAL_USERS production dead-code elimination', () => {
  it('compiles to an empty directory and drops fixture identities', async () => {
    const repoRoot = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '../..'
    );
    const built = await esbuild.build({
      absWorkingDir: repoRoot,
      entryPoints: ['src/data/mockOrganizationData.ts'],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'neutral',
      minify: true,
      define: {
        'import.meta.env.PROD': 'true',
      },
    });
    const js = built.outputFiles[0].text;

    expect(js).toContain('INITIAL_USERS');
    for (const id of ['USR-BA-002', 'TB-AGT-1140']) {
      expect(js.includes(id)).toBe(false);
    }
    expect(js.includes('lusakaagency.zm')).toBe(false);
    expect(js.includes('ndolaagency.zm')).toBe(false);
    expect(js.includes(SHARED_DEMO_PASSCODE)).toBe(false);
    expect(js.includes('passcodeHash')).toBe(false);
  });
});
