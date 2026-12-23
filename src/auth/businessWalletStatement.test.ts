import { describe, expect, it } from 'vitest';
import {
  buildBusinessWalletStatementFilename,
  buildBusinessWalletStatementPayload,
  comparePreciseTimestamps,
  defaultStatementPeriod,
  describeBusinessWalletStatementPresentation,
  formatBusinessWalletStatementCatInstant,
  formatBusinessWalletStatementLusakaInstant,
  formatBusinessWalletStatementPeriod,
  inclusiveCalendarDays,
  lusakaCivilDateFromUtcMs,
  mapBusinessWalletStatementError,
  parseBusinessWalletStatementResponse,
  parsePreciseIsoTimestamp,
  validateStatementDateRange,
} from './businessWalletStatement';
import {
  makeEligibleStatement,
  makeEmptyEligibleStatement,
} from './businessWalletStatement.testFixtures';


const parseOwner = (data: unknown) =>
  parseBusinessWalletStatementResponse(data, {
    expectedBusinessId: 'TB-BIZ-996001',
    expectedFromDate: '2026-12-01',
    expectedToDate: '2026-12-23',
    expectedFormat: 'pdf',
    role: 'business_owner',
  });

describe('businessWalletStatement validation', () => {
  it('accepts the worked-example eligible statement', () => {
    const parsed = parseOwner(makeEligibleStatement());
    expect(parsed.openingAvailableBalanceNgwee).toBe(100000);
    expect(parsed.totalCreditsNgwee).toBe(75000);
    expect(parsed.closingAvailableBalanceNgwee).toBe(175000);
    expect(parsed.entries).toHaveLength(2);
  });

  it('keeps verified opening and closing balances on an empty eligible statement', () => {
    const parsed = parseOwner(makeEmptyEligibleStatement());
    expect(parsed.transactionCount).toBe(0);
    expect(parsed.openingAvailableBalanceNgwee).toBe(100000);
    expect(parsed.closingAvailableBalanceNgwee).toBe(100000);
  });

  it('rejects an inclusive current-day statement whose cutoff does not match the effective end', () => {
    const statement = makeEmptyEligibleStatement({
      fromDate: '2026-12-23',
      toDate: '2026-12-23',
      partialCurrentDay: true,
      effectiveToInclusive: true,
      effectiveFromAt: '2026-12-22T22:00:00.000Z',
      effectiveToAt: '2026-12-23T10:00:00.000Z',
      financialCutoffAt: '2026-12-23T10:00:01.000Z',
      generatedAt: '2026-12-23T10:00:02.000Z',
    });
    expect(() =>
      parseBusinessWalletStatementResponse(statement, {
        expectedBusinessId: 'TB-BIZ-996001',
        expectedFromDate: '2026-12-23',
        expectedToDate: '2026-12-23',
        expectedFormat: 'pdf',
        role: 'business_owner',
      })
    ).toThrow();
  });

  it('rejects Owner responses that include an internal reason', () => {
    const statement = makeEligibleStatement();
    statement.entries[0] = { ...statement.entries[0], reason: 'secret' };
    expect(() => parseOwner(statement)).toThrow();
  });

  it('accepts Super Admin reasons and rejects identity leakage', () => {
    const statement = makeEligibleStatement({}, 'super_admin');
    const parsed = parseBusinessWalletStatementResponse(statement, {
      expectedBusinessId: 'TB-BIZ-996001',
      expectedFromDate: '2026-12-01',
      expectedToDate: '2026-12-23',
      expectedFormat: 'pdf',
      role: 'super_admin',
    });
    expect(parsed.entries[0].reason).toBe('Manual top-up');
    expect(() =>
      parseOwner({ ...makeEligibleStatement(), walletId: 'hidden' })
    ).toThrow();
  });

  it('rejects mismatched Business, dates, format, currency and incomplete history', () => {
    expect(() =>
      parseOwner({ ...makeEligibleStatement(), businessId: 'TB-BIZ-000002' })
    ).toThrow();
    expect(() =>
      parseOwner({ ...makeEligibleStatement(), fromDate: '2026-12-02' })
    ).toThrow();
    expect(() =>
      parseOwner({ ...makeEligibleStatement(), format: 'csv' })
    ).toThrow();
    expect(() =>
      parseOwner({ ...makeEligibleStatement(), currency: 'USD' })
    ).toThrow();
    expect(() =>
      parseOwner({
        ...makeEligibleStatement(),
        historyCompleteness: 'incomplete_history',
      })
    ).toThrow();
  });

  it('rejects inconsistent running balances and fabricated debit totals', () => {
    const broken = makeEligibleStatement();
    broken.entries[1] = {
      ...broken.entries[1],
      availableBalanceNgweeAfter: 1,
    };
    expect(() => parseOwner(broken)).toThrow();
    expect(() =>
      parseOwner({ ...makeEligibleStatement(), totalDebitsNgwee: 0 })
    ).toThrow();
  });

  it('preserves nanosecond timestamp order without Date rounding', () => {
    const left = parsePreciseIsoTimestamp('2026-12-10T08:15:00.123456789Z');
    const right = parsePreciseIsoTimestamp('2026-12-10T08:15:00.123456788Z');
    expect(left && right && comparePreciseTimestamps(left, right)).toBe(1);
  });

  it('validates Lusaka date rules including same-day and 93-day limits', () => {
    const now = Date.parse('2026-12-24T10:00:00.000Z');
    expect(lusakaCivilDateFromUtcMs(now)).toBe('2026-12-24');
    expect(defaultStatementPeriod(now)).toEqual({
      fromDate: '2026-12-01',
      toDate: '2026-12-24',
    });
    expect(inclusiveCalendarDays('2026-12-24', '2026-12-24')).toBe(1);
    expect(
      formatBusinessWalletStatementLusakaInstant('2026-12-09T22:00:00.000Z')
    ).toContain('10 Dec 2026');
    expect(
      formatBusinessWalletStatementLusakaInstant('2026-12-09T22:00:00.000Z')
    ).toContain('Africa/Lusaka');
    expect(
      formatBusinessWalletStatementLusakaInstant(
        '2026-12-23T19:41:16.930611000Z'
      )
    ).toContain('.930611000');
    expect(() =>
      validateStatementDateRange('2026-12-24', '2026-12-24', now)
    ).not.toThrow();
    expect(() =>
      validateStatementDateRange('2026-12-25', '2026-12-25', now)
    ).toThrow();
    expect(() =>
      validateStatementDateRange('2026-09-22', '2026-12-24', now)
    ).toThrow();
    expect(() =>
      validateStatementDateRange('2026-12-10', '2026-12-09', now)
    ).toThrow();
    expect(formatBusinessWalletStatementPeriod('2026-12-10', '2026-12-20')).toBe(
      '10 December 2026 – 20 December 2026'
    );
    expect(
      formatBusinessWalletStatementCatInstant('2026-12-23T19:57:43.265660000Z')
    ).toBe('23 December 2026, 21:57:43 CAT');
    const historical = describeBusinessWalletStatementPresentation(
      makeEligibleStatement({
        fromDate: '2026-12-10',
        toDate: '2026-12-20',
        effectiveFromAt: '2026-12-09T22:00:00.000Z',
        effectiveToAt: '2026-12-20T22:00:00.000Z',
        effectiveToInclusive: false,
        financialCutoffAt: '2026-12-23T19:57:43.265660000Z',
        generatedAt: '2026-12-23T19:57:43.253Z',
        partialCurrentDay: false,
      }),
      'Lusaka Traders'
    );
    expect(historical.statementPeriod).toBe(
      '10 December 2026 – 20 December 2026'
    );
    expect(historical.financialSnapshot).toBe('23 December 2026, 21:57:43 CAT');
    expect(historical.generationStarted).toBe('23 December 2026, 21:57:43 CAT');
    expect(historical.effectiveStartNote).toBeNull();
    expect(historical.includedThroughNote).toBeNull();
    const partial = describeBusinessWalletStatementPresentation(
      makeEmptyEligibleStatement({
        fromDate: '2026-12-23',
        toDate: '2026-12-23',
        partialCurrentDay: true,
        effectiveToInclusive: true,
        effectiveFromAt: '2026-12-22T22:00:00.000Z',
        effectiveToAt: '2026-12-23T19:57:43.265660000Z',
        financialCutoffAt: '2026-12-23T19:57:43.265660000Z',
        generatedAt: '2026-12-23T19:57:43.253Z',
      }),
      'Lusaka Traders'
    );
    expect(partial.includedThroughNote).toContain('23 December 2026, 21:57:43 CAT');
  });

  it('builds Super Admin payloads with Business ID and Owner payloads without identity fields', () => {
    expect(
      buildBusinessWalletStatementPayload(
        { fromDate: '2026-12-01', toDate: '2026-12-23', format: 'csv' },
        'TB-BIZ-996001'
      )
    ).toEqual({
      businessId: 'TB-BIZ-996001',
      fromDate: '2026-12-01',
      toDate: '2026-12-23',
      format: 'csv',
    });
    expect(
      Object.keys(
        buildBusinessWalletStatementPayload({
          fromDate: '2026-12-01',
          toDate: '2026-12-23',
          format: 'pdf',
        })
      )
    ).toEqual(['fromDate', 'toDate', 'format']);
  });

  it('maps backend statementFailure classifications without exposing diagnostics', () => {
    const mapped = mapBusinessWalletStatementError({
      code: 'functions/failed-precondition',
      message: 'internal receipt fingerprint abc',
      details: { statementFailure: 'incomplete_history' },
    });
    expect(mapped.kind).toBe('incomplete_history');
    expect(mapped.message).toBe(
      'Statement unavailable. Wallet history is incomplete.'
    );
    expect(mapped.message).not.toMatch(/fingerprint|receipt/i);
    expect(
      mapBusinessWalletStatementError({
        details: { statementFailure: 'excessive_transaction_volume' },
      }).message
    ).toMatch(/shorter date range/i);
  });

  it('builds sanitized filenames from canonical Business ID and period', () => {
    expect(
      buildBusinessWalletStatementFilename(
        'TB-BIZ-996001',
        '2026-12-01',
        '2026-12-23',
        'pdf'
      )
    ).toBe(
      'TellerBud_Wallet_Statement_TB-BIZ-996001_2026-12-01_to_2026-12-23.pdf'
    );
  });
});
