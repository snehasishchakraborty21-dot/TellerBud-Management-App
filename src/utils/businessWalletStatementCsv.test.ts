import { describe, expect, it } from 'vitest';
import {
  makeEligibleStatement,
  makeEmptyEligibleStatement,
} from '../auth/businessWalletStatement.testFixtures';
import {
  buildBusinessWalletStatementCsv,
  protectStatementSpreadsheetText,
} from './businessWalletStatementCsv';

function parseCsvRows(csv: string): string[][] {
  const text = csv.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let current = '';
  let row: string[] = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === ',') {
      row.push(current);
      current = '';
      continue;
    }
    if (char === '\n') {
      row.push(current.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      current = '';
      continue;
    }
    current += char;
  }
  if (current !== '' || row.length > 0) {
    row.push(current.replace(/\r$/, ''));
    rows.push(row);
  }
  return rows.filter((entry) => entry.some((cell) => cell !== ''));
}

describe('businessWalletStatementCsv', () => {
  it('emits metadata, balances and worked-example credits for Owner CSV', () => {
    const csv = buildBusinessWalletStatementCsv(
      makeEligibleStatement({ format: 'csv' }),
      'business_owner',
      'Lusaka Traders'
    );
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"Opening Available Balance","1000.00"');
    expect(csv).toContain('"Total Credits","750.00"');
    expect(csv).toContain('"Closing Available Balance","1750.00"');
    expect(csv).toContain('"500.00"');
    expect(csv).toContain('"250.00"');
    expect(csv).toContain('"1750.00"');
    expect(csv).toContain('"Currency","ZMW"');
    expect(csv).toContain('"Generation Started Timestamp"');
    expect(csv).toContain('"Financial Snapshot Timestamp"');
    expect(csv).not.toContain('1,750.00');
    expect(csv).not.toContain('ZMW 1');
    expect(csv).not.toContain('Manual top-up');
    expect(csv).not.toMatch(/Reason/);
    const rows = parseCsvRows(csv);
    const widths = new Set(rows.map((row) => row.length));
    expect(widths.size).toBe(1);
  });

  it('includes Super Admin reason and protects formula injection', () => {
    const statement = makeEligibleStatement({ format: 'csv' }, 'super_admin');
    statement.entries[0].reason = '=cmd|" /C calc"!A0';
    statement.tradingName = '  +SUM(A1)';
    const csv = buildBusinessWalletStatementCsv(
      statement,
      'super_admin',
      'Lusaka Traders'
    );
    expect(csv).toContain('Reason');
    expect(csv).toContain(`"'=cmd|"" /C calc""!A0"`);
    expect(csv).toContain(`"'  +SUM(A1)"`);
    expect(protectStatementSpreadsheetText('\t=1+1')).toBe("'\t=1+1");
    expect(protectStatementSpreadsheetText('\n@SUM(1)')).toBe("'\n@SUM(1)");
  });

  it('keeps complete metadata for a zero-transaction statement', () => {
    const csv = buildBusinessWalletStatementCsv(
      makeEmptyEligibleStatement({ format: 'csv' }),
      'business_admin',
      'Lusaka Traders'
    );
    expect(csv).toContain('"Transaction Count","0"');
    expect(csv).toContain('"Opening Available Balance","1000.00"');
    expect(csv).toContain('"Closing Available Balance","1000.00"');
    expect(csv).toContain('"Date and Time"');
  });

  it('escapes commas, quotes and newlines in textual fields', () => {
    const statement = makeEligibleStatement({ format: 'csv' });
    statement.entries[0].entryId = 'ref,"quoted"\nline';
    const csv = buildBusinessWalletStatementCsv(
      statement,
      'business_owner',
      'Lusaka Traders'
    );
    expect(csv).toContain('"ref,""quoted""\nline"');
  });

  it('retains precise timestamps and labels generation start truthfully', () => {
    const csv = buildBusinessWalletStatementCsv(
      makeEligibleStatement({
        format: 'csv',
        generatedAt: '2026-12-23T19:57:43.253Z',
        financialCutoffAt: '2026-12-23T19:57:43.265660000Z',
        fromDate: '2026-12-10',
        toDate: '2026-12-20',
        effectiveFromAt: '2026-12-09T22:00:00.000Z',
        effectiveToAt: '2026-12-20T22:00:00.000Z',
      }),
      'business_owner',
      'Lusaka Traders'
    );
    expect(csv).toContain('"Generation Started"');
    expect(csv).toContain('2026-12-23T19:57:43.253Z');
    expect(csv).toContain('2026-12-23T19:57:43.265660000Z');
    expect(csv).toContain('10 December 2026 – 20 December 2026');
    expect(csv).not.toContain('exclusive end');
  });
});
