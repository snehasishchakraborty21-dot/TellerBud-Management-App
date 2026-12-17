import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';
import {
  MOCK_AGENT_AVAILABILITY,
  MOCK_LIVE_PICKUP_OPERATIONS,
  MOCK_OPERATIONAL_METRICS,
  MOCK_RECENT_FINANCIAL_ACTIVITY,
} from './mockAdminData';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

async function compileProduction(entry: string): Promise<Record<string, any>> {
  const result = await esbuild.build({
    absWorkingDir: repoRoot,
    entryPoints: [entry],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    define: { 'import.meta.env.PROD': 'true' },
  });
  const module: { exports: Record<string, any> } = { exports: {} };
  new Function('module', 'exports', result.outputFiles[0].text)(module, module.exports);
  return module.exports;
}

describe('admin demo rows', () => {
  it('keeps demo rows and count objects during development', () => {
    expect(import.meta.env.PROD).toBe(false);
    expect(MOCK_LIVE_PICKUP_OPERATIONS).toHaveLength(21);
    expect(MOCK_RECENT_FINANCIAL_ACTIVITY).toHaveLength(4);
    expect(Object.keys(MOCK_OPERATIONAL_METRICS)).toHaveLength(6);
    expect(Object.keys(MOCK_AGENT_AVAILABILITY)).toHaveLength(4);
  });

  it('compiles empty production rows while dependent data modules still import', async () => {
    const admin = await compileProduction('src/data/mockAdminData.ts');
    expect(admin.MOCK_LIVE_PICKUP_OPERATIONS).toEqual([]);
    expect(admin.MOCK_RECENT_FINANCIAL_ACTIVITY).toEqual([]);
    expect(Object.keys(admin.MOCK_OPERATIONAL_METRICS)).toHaveLength(6);
    expect(Object.keys(admin.MOCK_AGENT_AVAILABILITY)).toHaveLength(4);

    const requests = await compileProduction('src/data/mockCustomerRequestsData.ts');
    expect(requests.getAllCustomerRequests()).toHaveLength(230);

    const mobileMoney = await compileProduction('src/data/mockMobileMoneyData.ts');
    expect(Array.isArray(mobileMoney.MOCK_MOBILE_MONEY_TRANSACTIONS)).toBe(true);
  });
});
