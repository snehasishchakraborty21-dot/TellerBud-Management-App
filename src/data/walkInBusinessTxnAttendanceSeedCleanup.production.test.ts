import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';
import {
  deriveWalkInStatusSummary,
  MOCK_WALK_IN_TRANSACTIONS,
} from './mockWalkInData';
import { MOCK_BUSINESS_TRANSACTIONS } from './mockBusinessTransactionsData';
import {
  deriveAttendanceMetrics,
  deriveEndOfDayMetrics,
  MOCK_ATTENDANCE_RECORDS,
  MOCK_EOD_RECORDS,
} from './mockAttendanceData';

const BATCH_FILES = [
  'data/mockWalkInData.ts',
  'data/mockBusinessTransactionsData.ts',
  'data/mockAttendanceData.ts',
] as const;

const contactRe = /\+260[\d\s]{8,}|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const recordIdRe =
  /\b(?:WLK-\d{3}|TB-WLK-\d{3,}|ATT-\d{8}-\d{3,}|EOD-\d{8}-\d{3,}|TB-EOD-\d{3,}|TX-WLK-\d{3,})\b/g;
const financialRe =
  /(?:walletBalance|walletBalanceBefore|walletBalanceAfter|availableBalance|reservedFunds|amount|feeAmount|tellerBudChargeOrCommission|expectedCash|declaredCash|cashVariance)\s*[:=]\s*(\d+(?:\.\d+)?)/g;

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
  const dir = mkdtempSync(path.join(tmpdir(), 'tb-walkin-txn-att-'));
  const outfile = path.join(dir, 'mod.cjs');
  writeFileSync(outfile, js);
  return { js, exports: createRequire(import.meta.url)(outfile) as Record<string, any> };
}

describe('walk-in, business-transaction, and attendance demo seed development rows', () => {
  it('keeps local demo Walk-In, Business transactions, Attendance, and EOD populated', () => {
    expect(import.meta.env.PROD).toBe(false);
    expect(MOCK_WALK_IN_TRANSACTIONS.length).toBeGreaterThan(0);
    expect(MOCK_WALK_IN_TRANSACTIONS[0].reference).toBe('TB-WLK-3301');
    const walkInSummary = deriveWalkInStatusSummary(MOCK_WALK_IN_TRANSACTIONS);
    expect(walkInSummary.all).toBe(MOCK_WALK_IN_TRANSACTIONS.length);
    expect(walkInSummary.completed).toBeGreaterThan(0);

    expect(MOCK_BUSINESS_TRANSACTIONS.length).toBeGreaterThan(0);
    expect(MOCK_BUSINESS_TRANSACTIONS.some((row) => row.reference === 'TB-WLK-3301')).toBe(
      true
    );
    expect(
      MOCK_BUSINESS_TRANSACTIONS.reduce((sum, row) => sum + row.amount, 0)
    ).toBeGreaterThan(0);

    expect(MOCK_ATTENDANCE_RECORDS.length).toBeGreaterThan(0);
    expect(MOCK_EOD_RECORDS.length).toBeGreaterThan(0);
    expect(deriveAttendanceMetrics(MOCK_ATTENDANCE_RECORDS).totalAgents).toBeGreaterThan(0);
    expect(deriveEndOfDayMetrics(MOCK_EOD_RECORDS).totalAgents).toBeGreaterThan(0);
  });
});

describe('walk-in, business-transaction, and attendance production elimination', () => {
  it('compiles empty production seeds, keeps helper shapes, and drops exclusive batch literals', async () => {
    const exclusive = exclusiveBatchLiterals(repoRoot());
    expect(exclusive.contacts.length).toBeGreaterThan(0);
    expect(exclusive.recordIds.length).toBeGreaterThan(0);
    expect(exclusive.financial.length).toBeGreaterThan(0);

    const walkIn = await compileProduction('src/data/mockWalkInData.ts');
    expect(walkIn.exports.MOCK_WALK_IN_TRANSACTIONS).toEqual([]);
    expect(walkIn.exports.deriveWalkInStatusSummary([])).toEqual({
      all: 0,
      completed: 0,
      processing: 0,
      pending: 0,
      failed: 0,
      cancelled: 0,
    });

    const businessTx = await compileProduction('src/data/mockBusinessTransactionsData.ts');
    expect(businessTx.exports.MOCK_BUSINESS_TRANSACTIONS).toEqual([]);
    expect(businessTx.exports.CATEGORY_TYPE_MAPPING['Walk-In Transaction']).toEqual([
      'Deposit',
      'Withdrawal',
      'Bill Payment',
    ]);

    const attendance = await compileProduction('src/data/mockAttendanceData.ts');
    expect(attendance.exports.MOCK_ATTENDANCE_RECORDS).toEqual([]);
    expect(attendance.exports.MOCK_EOD_RECORDS).toEqual([]);
    expect(attendance.exports.TODAY_DATE).toBe('22-09-2026');
    expect(attendance.exports.deriveAttendanceMetrics([])).toEqual({
      totalAgents: 0,
      checkedIn: 0,
      checkedOut: 0,
      notCheckedIn: 0,
      noAttendanceRecord: 0,
    });
    expect(attendance.exports.deriveEndOfDayMetrics([])).toEqual({
      totalAgents: 0,
      pendingSubmission: 0,
      pendingReview: 0,
      reconciled: 0,
      exceptions: 0,
    });
    expect(attendance.exports.filterAttendanceRecords([], { status: 'ALL', assignment: 'ALL' })).toEqual(
      []
    );
    expect(
      attendance.exports.filterEndOfDayRecords([], { status: 'ALL', availability: 'ALL' })
    ).toEqual([]);

    const compiled = [walkIn.js, businessTx.js, attendance.js].join('\n');
    expect(exclusive.contacts.filter((value) => compiled.includes(value))).toEqual([]);
    expect(exclusive.recordIds.filter((value) => compiled.includes(value))).toEqual([]);
    expect(exclusive.financial.filter((value) => financialPresent(compiled, value))).toEqual([]);
  });

  it('imports dependent modules against empty production seeds without throwing', async () => {
    const mobileMoney = await compileProduction('src/data/mockMobileMoneyData.ts');
    expect(mobileMoney.exports.MOCK_MOBILE_MONEY_TRANSACTIONS).toEqual([]);

    const history = await compileProduction('src/utils/agentHistoryUtils.ts');
    const liveHistory = history.exports.getAgentOperationalHistory(
      { id: 'TB-AGT-1024', name: 'Kelvin Phiri', recentActivity: [] },
      { authSource: 'firebase' }
    );
    expect(liveHistory.available).toBe(false);

    const compileOnlyDependents = [
      'src/services/mockAdminService.ts',
      'src/pages/WalkInTransactionsPage.tsx',
      'src/pages/WalkInDetailPage.tsx',
      'src/pages/AttendanceEndOfDayPage.tsx',
      'src/pages/AttendanceDetailPage.tsx',
      'src/pages/EndOfDayDetailPage.tsx',
      'src/pages/DashboardPage.tsx',
      'src/components/dashboard/MonthlyBusinessTransactionChart.tsx',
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
    const walkInPage = readFileSync(path.join(root, 'src/pages/WalkInTransactionsPage.tsx'), 'utf8');
    const walkInDetail = readFileSync(path.join(root, 'src/pages/WalkInDetailPage.tsx'), 'utf8');
    const attendancePage = readFileSync(
      path.join(root, 'src/pages/AttendanceEndOfDayPage.tsx'),
      'utf8'
    );
    const attendanceDetail = readFileSync(
      path.join(root, 'src/pages/AttendanceDetailPage.tsx'),
      'utf8'
    );
    const dashboard = readFileSync(path.join(root, 'src/pages/DashboardPage.tsx'), 'utf8');
    const history = readFileSync(path.join(root, 'src/utils/agentHistoryUtils.ts'), 'utf8');

    expect(walkInPage.includes('authSource === \'firebase\'')).toBe(true);
    expect(walkInPage.includes('BusinessAdminWalkInMonitor')).toBe(true);
    expect(walkInDetail.includes('isLiveFirebaseBusinessAdminSession')).toBe(true);
    expect(attendancePage.includes('listAllBusinessOwnerAgentWorkShifts')).toBe(true);
    expect(attendancePage.includes('listAllBusinessAdminAgentWorkShifts')).toBe(true);
    expect(attendanceDetail.includes('isLiveFirebaseBusinessAdminSession')).toBe(true);
    expect(dashboard.includes('LiveAdminDashboardSummary')).toBe(true);
    expect(dashboard.includes('isLiveFirebaseSuperAdminSession')).toBe(true);
    expect(history.includes('refuseLiveFirebaseMockAgentHistoryRead')).toBe(true);
  });
});
