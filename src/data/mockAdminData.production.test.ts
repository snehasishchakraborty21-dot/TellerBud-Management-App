import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';
import {
  MOCK_AGENT_AVAILABILITY,
  MOCK_LIVE_PICKUP_OPERATIONS,
  MOCK_NOTIFICATIONS,
  MOCK_OPERATIONAL_METRICS,
  MOCK_RECENT_FINANCIAL_ACTIVITY,
  MOCK_REQUIRES_ATTENTION,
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
    expect(MOCK_OPERATIONAL_METRICS.activePickupRequests).toBe(4);
    expect(MOCK_REQUIRES_ATTENTION.length).toBeGreaterThan(0);
    expect(Object.keys(MOCK_AGENT_AVAILABILITY)).toHaveLength(4);
    expect(MOCK_NOTIFICATIONS.length).toBeGreaterThan(0);
  });

  it('compiles empty production rows while dependent data modules still import', async () => {
    const admin = await compileProduction('src/data/mockAdminData.ts');
    expect(admin.MOCK_LIVE_PICKUP_OPERATIONS).toEqual([]);
    expect(admin.MOCK_RECENT_FINANCIAL_ACTIVITY).toEqual([]);
    expect(admin.MOCK_OPERATIONAL_METRICS).toEqual({
      activePickupRequests: 0,
      matchingCount: 0,
      pendingWithdrawals: 0,
      businessOwnerCashFloat: 0,
      agentsOnline: 0,
      apiFundingExceptions: 0,
    });
    expect(admin.MOCK_REQUIRES_ATTENTION).toEqual([]);
    expect(admin.MOCK_AGENT_AVAILABILITY).toEqual({
      online: 0,
      assigned: 0,
      available: 0,
      offline: 0,
    });
    expect(admin.MOCK_NOTIFICATIONS).toEqual([]);

    const requests = await compileProduction('src/data/mockCustomerRequestsData.ts');
    expect(requests.MOCK_HISTORICAL_CUSTOMER_REQUESTS).toEqual([]);
    expect(requests.getAllCustomerRequests()).toEqual([]);

    const mobileMoney = await compileProduction('src/data/mockMobileMoneyData.ts');
    expect(mobileMoney.MOCK_MOBILE_MONEY_TRANSACTIONS).toEqual([]);
  });
});
