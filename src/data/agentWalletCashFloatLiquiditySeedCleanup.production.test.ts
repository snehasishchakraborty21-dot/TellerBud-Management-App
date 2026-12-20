import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';
import {
  deriveAgentStatusSummary,
  MOCK_AGENTS,
  sortAgentsByOperationalPriority,
} from './mockAgentData';
import {
  MOCK_BUSINESS_WALLET,
  MOCK_BUSINESS_WALLET_LEDGER,
  MOCK_GLOBAL_WALLET_ACTIVITIES,
  MOCK_GLOBAL_WALLET_LEDGER_RECORDS,
} from './mockWalletData';
import {
  deriveCashFloatStatusSummary,
  MOCK_CASH_FLOAT_REQUESTS,
} from './mockCashFloatData';
import {
  deriveAgentLiquidityStatusSummary,
  DESIGN_SAMPLE_BIZ_CONFIG,
  MOCK_AGENT_LIQUIDITY_REQUESTS,
} from './mockAgentLiquidityData';

const BATCH_FILES = [
  'data/mockAgentData.ts',
  'data/mockWalletData.ts',
  'data/mockCashFloatData.ts',
  'data/mockAgentLiquidityData.ts',
] as const;

const contactRe = /\+260[\d\s•]{8,}|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const recordIdRe =
  /\b(?:TB-AGT-\d{3,}|TB-CFR-\d{3,}|TB-ATL-\d{3,}|TB-FND-\d{3,}|TB-CHG-\d{3,}|TB-CMS-\d{3,}|TB-WDL-\d{3,}|CFR-\d{3,}|GWA-\d{3,}|ATL-\d{8}-\d{3}-\d+|BWL-\d{3,}|ACT-[A-Z]{2}-\d+)\b/g;
const financialRe =
  /(?:cashPosition|floatPosition|currentBalance|availableBalance|totalBalance|amount|debit|credit|balanceBefore|balanceAfter)\s*[:=]\s*(\d+(?:\.\d+)?)/g;

function repoRoot(): string {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
}

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes('.test.')) {
      out.push(full);
    }
  }
  return out;
}

function uniqueMatches(text: string, re: RegExp, group = 0): string[] {
  const values = new Set<string>();
  for (const match of text.matchAll(re)) {
    const value = (group ? match[group] : match[0]).replace(/\s+/g, ' ').trim();
    if (value) values.add(value);
  }
  return [...values];
}

function exclusiveBatchLiterals(root: string): {
  contacts: string[];
  recordIds: string[];
  financial: string[];
  overlappingContacts: string[];
  overlappingRecordIds: string[];
  overlappingFinancial: string[];
} {
  const srcRoot = path.join(root, 'src');
  const texts = new Map(
    walk(srcRoot).map((file) => [
      path.relative(srcRoot, file).replaceAll('\\', '/'),
      readFileSync(file, 'utf8'),
    ])
  );
  const batch = {
    contacts: new Set<string>(),
    recordIds: new Set<string>(),
    financial: new Set<string>(),
  };
  const other = {
    contacts: new Set<string>(),
    recordIds: new Set<string>(),
    financial: new Set<string>(),
  };

  for (const [rel, source] of texts) {
    const target = (BATCH_FILES as readonly string[]).includes(rel) ? batch : other;
    for (const value of uniqueMatches(source, contactRe)) target.contacts.add(value);
    for (const value of uniqueMatches(source, recordIdRe)) target.recordIds.add(value);
    for (const value of uniqueMatches(source, financialRe, 1)) target.financial.add(value);
  }

  const exclusive = (batchSet: Set<string>, otherSet: Set<string>) =>
    [...batchSet].filter((value) => !otherSet.has(value)).sort();
  const overlapping = (batchSet: Set<string>, otherSet: Set<string>) =>
    [...batchSet].filter((value) => otherSet.has(value)).sort();

  const otherSourceText = [...texts.entries()]
    .filter(([rel]) => !(BATCH_FILES as readonly string[]).includes(rel))
    .map(([, source]) => source)
    .join('\n');

  return {
    contacts: exclusive(batch.contacts, other.contacts),
    recordIds: exclusive(batch.recordIds, other.recordIds),
    financial: exclusive(batch.financial, other.financial).filter(
      (value) => !financialPresent(otherSourceText, value)
    ),
    overlappingContacts: overlapping(batch.contacts, other.contacts),
    overlappingRecordIds: overlapping(batch.recordIds, other.recordIds),
    overlappingFinancial: overlapping(batch.financial, other.financial),
  };
}

function financialPresent(js: string, value: string): boolean {
  const variants = new Set([value]);
  if (value.endsWith('.0')) variants.add(value.slice(0, -2));
  for (const variant of variants) {
    const escaped = variant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?<![\\d.])${escaped}(?![\\d.])`).test(js)) return true;
  }
  return false;
}

async function compileProduction(
  entry: string,
  options?: { evaluate?: boolean; platform?: 'node' | 'browser' }
): Promise<{ js: string; exports: Record<string, any> }> {
  const evaluate = options?.evaluate ?? true;
  const platform = options?.platform ?? 'node';
  const result = await esbuild.build({
    absWorkingDir: repoRoot(),
    entryPoints: [entry],
    bundle: true,
    write: false,
    platform,
    format: platform === 'browser' ? 'esm' : 'cjs',
    minify: true,
    define: {
      'import.meta.env.PROD': 'true',
      'import.meta.env.DEV': 'false',
      'import.meta.env': JSON.stringify({ PROD: true, DEV: false }),
    },
    banner:
      platform === 'node'
        ? {
            js: 'var localStorage={getItem(){return null},setItem(){},removeItem(){}};',
          }
        : undefined,
  });
  const js = result.outputFiles[0].text;
  if (!evaluate) {
    return { js, exports: {} };
  }
  const dir = mkdtempSync(path.join(tmpdir(), 'tb-agent-wallet-cf-liq-'));
  const outfile = path.join(dir, 'mod.cjs');
  writeFileSync(outfile, js);
  return { js, exports: createRequire(import.meta.url)(outfile) as Record<string, any> };
}

describe('agent, wallet, cash-float, and liquidity demo seed development rows', () => {
  it('keeps local demo agents, wallet, cash-float, and liquidity populated', () => {
    expect(import.meta.env.PROD).toBe(false);

    expect(MOCK_AGENTS).toHaveLength(8);
    expect(MOCK_AGENTS[0].id).toBe('TB-AGT-1024');
    expect(MOCK_AGENTS[0].phone).toBe('+260 97 234 5678');
    expect(MOCK_AGENTS[0].cashPosition).toBe(12400);
    expect(deriveAgentStatusSummary(MOCK_AGENTS).all).toBe(8);
    expect(sortAgentsByOperationalPriority(MOCK_AGENTS).length).toBe(8);

    expect(MOCK_BUSINESS_WALLET).not.toBeNull();
    expect(MOCK_BUSINESS_WALLET?.currentBalance).toBe(164350);
    expect(MOCK_BUSINESS_WALLET?.availableBalance).toBe(164350);
    expect(MOCK_GLOBAL_WALLET_ACTIVITIES).toHaveLength(9);
    expect(MOCK_GLOBAL_WALLET_ACTIVITIES[0].reference).toBe('TB-FND-8091');
    expect(MOCK_GLOBAL_WALLET_LEDGER_RECORDS).toHaveLength(9);
    expect(MOCK_BUSINESS_WALLET_LEDGER).toHaveLength(9);

    expect(MOCK_CASH_FLOAT_REQUESTS).toHaveLength(24);
    expect(MOCK_CASH_FLOAT_REQUESTS[0].reference).toBe('TB-CFR-5001');
    expect(deriveCashFloatStatusSummary(MOCK_CASH_FLOAT_REQUESTS).all).toBe(24);

    expect(DESIGN_SAMPLE_BIZ_CONFIG).toHaveLength(8);
    expect(MOCK_AGENT_LIQUIDITY_REQUESTS.length).toBeGreaterThan(70);
    expect(deriveAgentLiquidityStatusSummary(MOCK_AGENT_LIQUIDITY_REQUESTS).all).toBe(
      MOCK_AGENT_LIQUIDITY_REQUESTS.length
    );
  });
});

describe('agent, wallet, cash-float, and liquidity production elimination', () => {
  it('compiles empty production seeds, keeps helper shapes, and drops exclusive batch literals', async () => {
    const exclusive = exclusiveBatchLiterals(repoRoot());
    expect(exclusive.contacts.length).toBeGreaterThan(0);
    expect(exclusive.recordIds.length).toBeGreaterThan(0);
    expect(exclusive.financial.length).toBeGreaterThan(0);

    const agents = await compileProduction('src/data/mockAgentData.ts');
    expect(agents.exports.MOCK_AGENTS).toEqual([]);
    expect(agents.exports.deriveAgentStatusSummary([])).toEqual({
      all: 0,
      online: 0,
      available: 0,
      assigned: 0,
      offline: 0,
    });
    expect(agents.exports.sortAgentsByOperationalPriority([])).toEqual([]);

    const wallet = await compileProduction('src/data/mockWalletData.ts');
    expect(wallet.exports.MOCK_BUSINESS_WALLET).toBeNull();
    expect(wallet.exports.MOCK_GLOBAL_WALLET_ACTIVITIES).toEqual([]);
    expect(wallet.exports.MOCK_GLOBAL_WALLET_LEDGER_RECORDS).toEqual([]);
    expect(wallet.exports.MOCK_BUSINESS_WALLET_LEDGER).toEqual([]);

    const cashFloat = await compileProduction('src/data/mockCashFloatData.ts');
    expect(cashFloat.exports.MOCK_CASH_FLOAT_REQUESTS).toEqual([]);
    expect(cashFloat.exports.deriveCashFloatStatusSummary([])).toEqual({
      all: 0,
      pendingReview: 0,
      approved: 0,
      processing: 0,
      fulfilled: 0,
      fulfilmentReported: 0,
      completed: 0,
      rejected: 0,
      cancelled: 0,
    });

    const liquidity = await compileProduction('src/data/mockAgentLiquidityData.ts');
    expect(liquidity.exports.DESIGN_SAMPLE_BIZ_CONFIG).toEqual([]);
    expect(liquidity.exports.MOCK_AGENT_LIQUIDITY_REQUESTS).toEqual([]);
    expect(liquidity.exports.deriveAgentLiquidityStatusSummary([])).toEqual({
      all: 0,
      matching: 0,
      agentMatched: 0,
      inProgress: 0,
      completed: 0,
      noAgentAvailable: 0,
      expired: 0,
      cancelled: 0,
    });

    const compiled = [agents.js, wallet.js, cashFloat.js, liquidity.js].join('\n');
    expect(exclusive.contacts.filter((value) => compiled.includes(value))).toEqual([]);
    expect(exclusive.recordIds.filter((value) => compiled.includes(value))).toEqual([]);
    expect(exclusive.financial.filter((value) => financialPresent(compiled, value))).toEqual(
      []
    );
  });

  it('imports dependent modules against empty production seeds without throwing', async () => {
    const history = await compileProduction('src/utils/agentHistoryUtils.ts');
    const liveHistory = history.exports.getAgentOperationalHistory(
      { id: 'TB-AGT-1024', name: 'Kelvin Phiri', recentActivity: [] },
      { authSource: 'firebase' }
    );
    expect(liveHistory.available).toBe(false);

    const demoHistory = history.exports.getAgentOperationalHistory(
      { id: 'TB-AGT-1024', name: 'Kelvin Phiri', recentActivity: [] },
      { authSource: 'local' }
    );
    expect(demoHistory.available).toBe(true);
    expect(demoHistory.records.some((row: { reference: string }) => row.reference === 'TB-CFR-5001')).toBe(
      false
    );
    expect(
      demoHistory.records.some(
        (row: { id: string; reference: string }) =>
          row.id === 'ATL-20261006-001-101' || row.reference === 'TB-ATL-261006101'
      )
    ).toBe(false);

    const compileOnlyDependents = [
      'src/services/mockAdminService.ts',
      'src/services/organizationService.ts',
      'src/pages/AgentsPage.tsx',
      'src/pages/CashFloatRequestsPage.tsx',
      'src/pages/AgentLiquidityPage.tsx',
      'src/pages/GlobalWalletPage.tsx',
      'src/pages/BusinessOwnerDashboardPage.tsx',
    ];
    for (const entry of compileOnlyDependents) {
      const compiled = await compileProduction(entry, {
        evaluate: false,
        platform: 'browser',
      });
      expect(compiled.js.length).toBeGreaterThan(0);
    }
  }, 60000);

  it('keeps live callers on live or unavailable branches', () => {
    const root = repoRoot();
    const agentsPage = readFileSync(path.join(root, 'src/pages/AgentsPage.tsx'), 'utf8');
    const cashFloatPage = readFileSync(
      path.join(root, 'src/pages/CashFloatRequestsPage.tsx'),
      'utf8'
    );
    const liquidityPage = readFileSync(
      path.join(root, 'src/pages/AgentLiquidityPage.tsx'),
      'utf8'
    );
    const globalWalletPage = readFileSync(
      path.join(root, 'src/pages/GlobalWalletPage.tsx'),
      'utf8'
    );
    const history = readFileSync(path.join(root, 'src/utils/agentHistoryUtils.ts'), 'utf8');
    const adminService = readFileSync(
      path.join(root, 'src/services/mockAdminService.ts'),
      'utf8'
    );

    expect(agentsPage.includes('OwnerAgentsMonitor')).toBe(true);
    expect(agentsPage.includes('BusinessAdminAgentsMonitor')).toBe(true);
    expect(cashFloatPage.includes('BusinessAdminCashFloatRequestsMonitor')).toBe(true);
    expect(cashFloatPage.includes('listAllBusinessOwnerCashFloatRequests')).toBe(true);
    expect(liquidityPage.includes('OwnerPeerCashFloatTransactionsMonitor')).toBe(true);
    expect(liquidityPage.includes('BusinessAdminPeerCashFloatRequestsMonitor')).toBe(true);
    expect(liquidityPage.includes('LiveUnavailablePage')).toBe(true);
    expect(globalWalletPage.includes('LiveUnavailablePage')).toBe(true);
    expect(globalWalletPage.includes('isLiveFirebaseSession')).toBe(true);
    expect(history.includes('refuseLiveFirebaseMockAgentHistoryRead')).toBe(true);
    expect(adminService.includes('refuseLiveFirebaseMockBusinessWalletRead')).toBe(true);
    expect(adminService.includes('refuseLiveOwnerMockAgentsRead')).toBe(true);
    expect(adminService.includes('refuseLiveOwnerMockCashFloatRead')).toBe(true);
    expect(adminService.includes('refuseLiveOwnerMockAgentLiquidityRead')).toBe(true);
  });
});
