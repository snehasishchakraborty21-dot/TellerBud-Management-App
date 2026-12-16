import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';
import { MOCK_BO_NOTIFICATIONS } from './mockNotificationsData';

const DEMO_NOTIFICATION_IDS = [
  'NOTIF-CFR-001',
  'NOTIF-CFR-002',
  'NOTIF-CFR-003',
  'NOTIF-CFR-004',
  'NOTIF-CFR-005',
  'NOTIF-CFR-006',
  'NOTIF-ASN-001',
  'NOTIF-ASN-002',
  'NOTIF-ASN-003',
  'NOTIF-ASN-004',
  'NOTIF-ATL-001',
  'NOTIF-ATL-002',
  'NOTIF-ATL-003',
  'NOTIF-ATL-004',
  'NOTIF-ATL-005',
  'NOTIF-ATL-006',
  'NOTIF-WLK-001',
  'NOTIF-WLK-002',
  'NOTIF-WLK-003',
  'NOTIF-WLK-004',
  'NOTIF-ATN-001',
  'NOTIF-ATN-002',
  'NOTIF-ATN-003',
  'NOTIF-ATN-004',
  'NOTIF-EOD-001',
  'NOTIF-EOD-002',
  'NOTIF-EOD-003',
  'NOTIF-EOD-004',
  'NOTIF-GWL-001',
  'NOTIF-GWL-002',
  'NOTIF-GWL-003',
  'NOTIF-GWL-004',
  'NOTIF-CHG-001',
  'NOTIF-CHG-002',
  'NOTIF-CHG-003',
  'NOTIF-CHG-004',
  'NOTIF-SYS-001',
  'NOTIF-SYS-002',
] as const;

const UNIQUE_TITLE = 'Daily Compliance Health Check Passed';

describe('MOCK_BO_NOTIFICATIONS development demo set', () => {
  it('keeps all 38 local demo notification ids outside production builds', () => {
    expect(import.meta.env.PROD).toBe(false);
    expect(MOCK_BO_NOTIFICATIONS).toHaveLength(38);
    expect(MOCK_BO_NOTIFICATIONS.map((item) => item.id)).toEqual([
      ...DEMO_NOTIFICATION_IDS,
    ]);
    expect(
      MOCK_BO_NOTIFICATIONS.some((item) => item.title === UNIQUE_TITLE)
    ).toBe(true);
  });
});

describe('MOCK_BO_NOTIFICATIONS production dead-code elimination', () => {
  it('compiles to an empty list and drops a demo id and unique title', async () => {
    const repoRoot = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '../..'
    );
    const built = await esbuild.build({
      absWorkingDir: repoRoot,
      entryPoints: ['src/services/notificationService.ts'],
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

    expect(js.includes('NOTIF-SYS-002')).toBe(false);
    expect(js.includes(UNIQUE_TITLE)).toBe(false);
    for (const id of DEMO_NOTIFICATION_IDS) {
      expect(js.includes(id)).toBe(false);
    }
  });
});
