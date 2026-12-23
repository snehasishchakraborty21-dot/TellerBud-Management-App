import type {
  BusinessWalletStatementEntry,
  BusinessWalletStatementRole,
  BusinessWalletStatementSuccess,
} from '../types/businessWalletStatement';

export const STATEMENT_GENERATION_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

export function makeStatementEntry(
  overrides: Partial<BusinessWalletStatementEntry> = {}
): BusinessWalletStatementEntry {
  return {
    entryId: 'credit-1',
    createdAt: '2026-12-10T08:15:00.000Z',
    type: 'manual_credit',
    direction: 'credit',
    amountNgwee: 50000,
    settledBalanceNgweeAfter: 150000,
    heldBalanceNgweeAfter: 0,
    availableBalanceNgweeAfter: 150000,
    ...overrides,
  };
}

export function makeEligibleStatement(
  overrides: Partial<BusinessWalletStatementSuccess> = {},
  role: BusinessWalletStatementRole = 'business_owner'
): BusinessWalletStatementSuccess {
  const entries =
    overrides.entries ??
    ([
      makeStatementEntry(),
      makeStatementEntry({
        entryId: 'credit-2',
        createdAt: '2026-12-11T09:00:00.000Z',
        amountNgwee: 25000,
        settledBalanceNgweeAfter: 175000,
        availableBalanceNgweeAfter: 175000,
      }),
    ] as BusinessWalletStatementEntry[]);
  if (role === 'super_admin') {
    for (const entry of entries) {
      if (!entry.reason) entry.reason = 'Manual top-up';
    }
  }
  const totalCreditsNgwee = entries.reduce(
    (sum, entry) => sum + entry.amountNgwee,
    0
  );
  const openingAvailable = 100000;
  const closingAvailable = openingAvailable + totalCreditsNgwee;
  return {
    generationId: STATEMENT_GENERATION_ID,
    businessId: 'TB-BIZ-996001',
    tradingName: 'Lusaka Traders',
    legalBusinessName: 'Lusaka Traders Limited',
    format: 'pdf',
    currency: 'ZMW',
    timeZone: 'Africa/Lusaka',
    fromDate: '2026-12-01',
    toDate: '2026-12-23',
    effectiveFromAt: '2026-11-30T22:00:00.000Z',
    effectiveToAt: '2026-12-23T22:00:00.000Z',
    effectiveToInclusive: false,
    financialCutoffAt: '2026-12-24T08:00:00.000Z',
    generatedAt: '2026-12-24T08:00:01.000Z',
    partialCurrentDay: false,
    statementEligibility: 'eligible',
    historyCompleteness: 'provable_complete',
    openingSettledBalanceNgwee: 100000,
    openingHeldBalanceNgwee: 0,
    openingAvailableBalanceNgwee: 100000,
    totalCreditsNgwee,
    totalDebitsNgwee: null,
    totalHoldsNgwee: null,
    totalReleasesNgwee: null,
    debitTotalApplicability: 'not_applicable',
    holdMovementApplicability: 'not_applicable',
    releaseMovementApplicability: 'not_applicable',
    transactionCount: entries.length,
    entries,
    closingSettledBalanceNgwee: closingAvailable,
    closingHeldBalanceNgwee: 0,
    closingAvailableBalanceNgwee: closingAvailable,
    ...overrides,
  };
}

export function makeEmptyEligibleStatement(
  overrides: Partial<BusinessWalletStatementSuccess> = {}
): BusinessWalletStatementSuccess {
  return makeEligibleStatement({
    entries: [],
    transactionCount: 0,
    totalCreditsNgwee: 0,
    openingSettledBalanceNgwee: 100000,
    openingAvailableBalanceNgwee: 100000,
    closingSettledBalanceNgwee: 100000,
    closingAvailableBalanceNgwee: 100000,
    ...overrides,
  });
}
