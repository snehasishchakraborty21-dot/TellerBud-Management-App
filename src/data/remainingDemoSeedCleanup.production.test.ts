import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';
import {
  ALL_TRANSACTIONS_SUMMARY,
  CORE_SAMPLE_TRANSACTIONS,
  MOCK_ALL_TRANSACTIONS,
} from './mockAllTransactionsData';
import {
  getAllCustomerRequests,
  getCustomerRequestsSummary,
  MOCK_HISTORICAL_CUSTOMER_REQUESTS,
} from './mockCustomerRequestsData';
import {
  MOCK_MOBILE_MONEY_TRANSACTIONS,
  queryMobileMoneyTransactions,
} from './mockMobileMoneyData';
import {
  getMockReconciliationById,
  listMockApiConnections,
  listMockCallbackEvents,
  listMockReconciliationRecords,
  MOCK_API_CONNECTIONS,
  MOCK_CALLBACK_EVENTS,
  MOCK_RECONCILIATION_RECORDS,
} from './mockReconciliationData';
import { INITIAL_TELLERBUD_NOTIFICATIONS } from './mockTellerBudNotifications';
import { MOCK_LIVE_PICKUP_OPERATIONS } from './mockAdminData';

const BATCH_FILES = [
  'data/mockMobileMoneyData.ts',
  'data/mockCustomerRequestsData.ts',
  'data/mockAllTransactionsData.ts',
  'data/mockReconciliationData.ts',
  'data/mockTellerBudNotifications.ts',
] as const;

const contactRe = /\+260[\d\s]{8,}|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const customerIdRe = /TB-CUS-\d{3,}/g;
const financialRe =
  /(?:walletBalance|availableBalance|reservedFunds|amount|reservationCharge|tellerBudCharge|businessRevenue|totalWalletBalances|customerWalletsBalance|businessWalletsBalance|postedBalance|initialPostedBalance)\s*[:=]\s*(\d+(?:\.\d+)?)/g;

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
  customerIds: string[];
  financial: string[];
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
    customerIds: new Set<string>(),
    financial: new Set<string>(),
  };
  const other = {
    contacts: new Set<string>(),
    customerIds: new Set<string>(),
    financial: new Set<string>(),
  };

  for (const [rel, source] of texts) {
    const target = (BATCH_FILES as readonly string[]).includes(rel) ? batch : other;
    for (const value of uniqueMatches(source, contactRe)) target.contacts.add(value);
    for (const value of uniqueMatches(source, customerIdRe)) target.customerIds.add(value);
    for (const value of uniqueMatches(source, financialRe, 1)) target.financial.add(value);
  }

  const exclusive = (batchSet: Set<string>, otherSet: Set<string>) =>
    [...batchSet].filter((value) => !otherSet.has(value));

  return {
    contacts: exclusive(batch.contacts, other.contacts),
    customerIds: exclusive(batch.customerIds, other.customerIds),
    financial: exclusive(batch.financial, other.financial),
  };
}

function financialPresent(js: string, value: string): boolean {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\d.])${escaped}(?![\\d.])`).test(js);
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
  const dir = mkdtempSync(path.join(tmpdir(), 'tb-seed-cleanup-'));
  const outfile = path.join(dir, 'mod.cjs');
  writeFileSync(outfile, js);
  return { js, exports: createRequire(import.meta.url)(outfile) as Record<string, any> };
}

describe('remaining demo seed cleanup development rows', () => {
  it('keeps local demo requests, mobile money, transactions, reconciliation, and notifications populated', () => {
    expect(import.meta.env.PROD).toBe(false);
    expect(MOCK_HISTORICAL_CUSTOMER_REQUESTS.length).toBe(230);
    expect(getAllCustomerRequests().length).toBe(
      MOCK_LIVE_PICKUP_OPERATIONS.length + MOCK_HISTORICAL_CUSTOMER_REQUESTS.length
    );
    const summary = getCustomerRequestsSummary(getAllCustomerRequests());
    expect(summary.total).toBe(getAllCustomerRequests().length);
    expect(summary.completed).toBeGreaterThan(0);

    expect(MOCK_MOBILE_MONEY_TRANSACTIONS.length).toBeGreaterThan(0);
    expect(
      MOCK_MOBILE_MONEY_TRANSACTIONS.some((row) => row.id.startsWith('MMT-HIST-'))
    ).toBe(true);
    const queried = queryMobileMoneyTransactions(MOCK_MOBILE_MONEY_TRANSACTIONS);
    expect(queried.total).toBe(MOCK_MOBILE_MONEY_TRANSACTIONS.length);
    expect(queried.summary.totalTransactions).toBe(MOCK_MOBILE_MONEY_TRANSACTIONS.length);

    expect(CORE_SAMPLE_TRANSACTIONS.length).toBe(10);
    expect(MOCK_ALL_TRANSACTIONS.length).toBe(328);
    expect(ALL_TRANSACTIONS_SUMMARY.total).toBe(328);
    expect(ALL_TRANSACTIONS_SUMMARY.totalValue).toBeGreaterThan(0);

    expect(MOCK_RECONCILIATION_RECORDS.length).toBe(64);
    expect(MOCK_CALLBACK_EVENTS.length).toBeGreaterThan(0);
    expect(MOCK_API_CONNECTIONS.length).toBe(2);
    const demoSession = { authSource: 'local' as const };
    expect(listMockReconciliationRecords(demoSession).length).toBe(64);
    expect(getMockReconciliationById(MOCK_RECONCILIATION_RECORDS[0].id, demoSession)?.id).toBe(
      MOCK_RECONCILIATION_RECORDS[0].id
    );
    expect(listMockCallbackEvents(demoSession).length).toBe(MOCK_CALLBACK_EVENTS.length);
    expect(listMockApiConnections(demoSession).length).toBe(2);

    expect(INITIAL_TELLERBUD_NOTIFICATIONS.length).toBe(24);
    for (const row of INITIAL_TELLERBUD_NOTIFICATIONS) {
      expect(row.id.startsWith('TB-NTF-')).toBe(true);
      expect(row.title.length).toBeGreaterThan(0);
    }
  });
});

describe('remaining demo seed cleanup production elimination', () => {
  it('compiles empty production seeds, keeps helper shapes, and drops exclusive batch literals', async () => {
    const exclusive = exclusiveBatchLiterals(repoRoot());
    expect(exclusive.contacts.length).toBeGreaterThan(0);
    expect(exclusive.customerIds.length).toBeGreaterThan(0);

    const requests = await compileProduction('src/data/mockCustomerRequestsData.ts');
    expect(requests.exports.MOCK_HISTORICAL_CUSTOMER_REQUESTS).toEqual([]);
    expect(requests.exports.getAllCustomerRequests()).toEqual([]);
    expect(requests.exports.getCustomerRequestsSummary([])).toEqual({
      total: 0,
      active: 0,
      completed: 0,
      cancelled: 0,
      noAgentAvailable: 0,
    });

    const mobileMoney = await compileProduction('src/data/mockMobileMoneyData.ts');
    expect(mobileMoney.exports.MOCK_MOBILE_MONEY_TRANSACTIONS).toEqual([]);
    expect(mobileMoney.exports.queryMobileMoneyTransactions([]).total).toBe(0);
    expect(mobileMoney.exports.queryMobileMoneyTransactions([]).summary.totalTransactions).toBe(0);

    const allTransactions = await compileProduction('src/data/mockAllTransactionsData.ts');
    expect(allTransactions.exports.CORE_SAMPLE_TRANSACTIONS).toEqual([]);
    expect(allTransactions.exports.MOCK_ALL_TRANSACTIONS).toEqual([]);
    expect(allTransactions.exports.ALL_TRANSACTIONS_SUMMARY).toEqual({
      total: 0,
      completed: 0,
      pendingOrProcessing: 0,
      failedOrCancelled: 0,
      totalValue: 0,
    });

    const reconciliation = await compileProduction('src/data/mockReconciliationData.ts');
    expect(reconciliation.exports.MOCK_RECONCILIATION_RECORDS).toEqual([]);
    expect(reconciliation.exports.MOCK_CALLBACK_EVENTS).toEqual([]);
    expect(reconciliation.exports.MOCK_API_CONNECTIONS).toEqual([]);
    expect(reconciliation.exports.listMockReconciliationRecords()).toEqual([]);
    expect(reconciliation.exports.getMockReconciliationById('TB-REC-LOCAL')).toBeUndefined();
    expect(reconciliation.exports.listMockCallbackEvents()).toEqual([]);
    expect(reconciliation.exports.listMockApiConnections()).toEqual([]);

    const notifications = await compileProduction('src/data/mockTellerBudNotifications.ts');
    expect(notifications.exports.INITIAL_TELLERBUD_NOTIFICATIONS).toEqual([]);

    const compiled = [
      requests.js,
      mobileMoney.js,
      allTransactions.js,
      reconciliation.js,
      notifications.js,
    ].join('\n');
    expect(exclusive.contacts.filter((value) => compiled.includes(value)).length).toBe(0);
    expect(exclusive.customerIds.filter((value) => compiled.includes(value)).length).toBe(0);
    expect(exclusive.financial.filter((value) => financialPresent(compiled, value)).length).toBe(0);
  });

  it('imports dependent modules against empty production seeds without throwing', async () => {
    const profile = await compileProduction('src/data/mockCustomerProfileData.ts');
    expect(profile.exports.getCustomerProfileData('TB-CUS-LOCAL')).toBeNull();
    expect(profile.exports.getCustomerRequestsList({ id: 'TB-CUS-LOCAL' })).toEqual([]);
    expect(profile.exports.getCustomerTransactionsList({ id: 'TB-CUS-LOCAL' })).toEqual([]);

    const notificationService = await compileProduction(
      'src/services/tellerBudNotificationService.ts'
    );
    expect(
      notificationService.exports.tellerBudNotificationService.getAdminNotifications({
        role: 'super_admin',
        authSource: 'local',
      })
    ).toEqual([]);

    const compileOnlyDependents = [
      'src/services/mockAdminService.ts',
      'src/pages/CustomerRequestsPage.tsx',
      'src/pages/AllTransactionsPage.tsx',
      'src/pages/TransactionDetailPage.tsx',
      'src/pages/MobileMoneyTransactionsPage.tsx',
      'src/pages/ApiLedgerReconciliationPage.tsx',
      'src/pages/ApiLedgerReconciliationDetailPage.tsx',
      'src/pages/NotificationsPage.tsx',
      'src/pages/CustomerProfilePage.tsx',
    ];
    for (const entry of compileOnlyDependents) {
      const compiled = await compileProduction(entry, {
        evaluate: false,
        platform: 'browser',
      });
      expect(compiled.js.length).toBeGreaterThan(0);
    }
  }, 60000);

  it('keeps live Super Admin callers on live or unavailable branches', () => {
    const root = repoRoot();
    const requestsPage = readFileSync(path.join(root, 'src/pages/CustomerRequestsPage.tsx'), 'utf8');
    const allTxPage = readFileSync(path.join(root, 'src/pages/AllTransactionsPage.tsx'), 'utf8');
    const detailPage = readFileSync(path.join(root, 'src/pages/TransactionDetailPage.tsx'), 'utf8');
    const momoPage = readFileSync(
      path.join(root, 'src/pages/MobileMoneyTransactionsPage.tsx'),
      'utf8'
    );
    const reconPage = readFileSync(
      path.join(root, 'src/pages/ApiLedgerReconciliationPage.tsx'),
      'utf8'
    );
    const reconDetail = readFileSync(
      path.join(root, 'src/pages/ApiLedgerReconciliationDetailPage.tsx'),
      'utf8'
    );
    const notificationsPage = readFileSync(
      path.join(root, 'src/pages/NotificationsPage.tsx'),
      'utf8'
    );
    const allowList = readFileSync(path.join(root, 'src/config/productionSafety.ts'), 'utf8');

    expect(requestsPage.includes('AdminCashPickupMonitor')).toBe(true);
    expect(requestsPage.includes('DemoCustomerRequestsPage')).toBe(true);
    expect(allTxPage.includes('liveSaCompleted')).toBe(true);
    expect(allTxPage.includes('DemoAllTransactionsPage')).toBe(true);
    expect(detailPage.includes('LiveAdminCashPickupTransactionDetailPage')).toBe(true);
    expect(momoPage.includes('Mobile Money Transactions unavailable')).toBe(true);
    expect(reconPage.includes('API & Ledger Reconciliation unavailable')).toBe(true);
    expect(reconDetail.includes('never substitute from URL in live')).toBe(true);
    expect(notificationsPage.includes('LiveSuperAdminNotificationsPanel')).toBe(true);
    expect(allowList.includes("'/super-admin/operations/requests'")).toBe(true);
    expect(allowList.includes("'/super-admin/transactions/all'")).toBe(true);
    expect(allowList.includes("'/super-admin/wallets/reconciliation'")).toBe(false);
    expect(allowList.includes("'/super-admin/mobile-money-transactions'")).toBe(false);
  });
});
