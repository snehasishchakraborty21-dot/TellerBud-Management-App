import { describe, expect, it } from 'vitest';
import {
  buildBusinessWalletLedgerListPayload,
  formatBusinessWalletLedgerNgweeAsZmw,
  isValidCivilDate,
  parseListBusinessWalletLedgerResponse,
} from './businessWalletLedger';

const supported = {
  entryId: 'led-1',
  type: 'manual_credit',
  direction: 'credit',
  amountNgwee: 15000,
  createdAt: '2026-12-01T08:00:00.000Z',
  settledBalanceNgweeAfter: 15000,
  heldBalanceNgweeAfter: 0,
  availableBalanceNgweeAfter: 15000,
};

const page = {
  businessId: 'TB-BIZ-000001',
  walletProvisioningState: 'provisioned',
  ledgerStatus: 'ok',
  historyCompleteness: 'not_established',
  currency: 'ZMW',
  entries: [supported],
  nextPageToken: null,
};

describe('businessWalletLedger validation', () => {
  it('accepts a valid Super Admin page including reason', () => {
    const parsed = parseListBusinessWalletLedgerResponse(
      {
        ...page,
        entries: [{ ...supported, reason: 'Opening float' }],
      },
      { expectedBusinessId: 'TB-BIZ-000001', role: 'super_admin' }
    );
    expect(parsed.entries[0]).toMatchObject({ reason: 'Opening float' });
  });

  it('rejects Owner responses that include reason', () => {
    expect(() =>
      parseListBusinessWalletLedgerResponse(
        {
          ...page,
          entries: [{ ...supported, reason: 'Opening float' }],
        },
        { expectedBusinessId: 'TB-BIZ-000001', role: 'business_owner' }
      )
    ).toThrow();
  });

  it('rejects sensitive fields and Business identity mismatches', () => {
    expect(() =>
      parseListBusinessWalletLedgerResponse(
        { ...page, adminUid: 'secret' },
        { expectedBusinessId: 'TB-BIZ-000001', role: 'super_admin' }
      )
    ).toThrow();
    expect(() =>
      parseListBusinessWalletLedgerResponse(page, {
        expectedBusinessId: 'TB-BIZ-000002',
        role: 'business_admin',
      })
    ).toThrow(/authorised Business/);
  });

  it('accepts unsupported rows with null financial fields', () => {
    const parsed = parseListBusinessWalletLedgerResponse(
      {
        ...page,
        ledgerStatus: 'unsupported_ledger_activity',
        entries: [
          {
            entryId: 'bad-1',
            type: 'unsupported',
            direction: null,
            amountNgwee: null,
            createdAt: null,
            settledBalanceNgweeAfter: null,
            heldBalanceNgweeAfter: null,
            availableBalanceNgweeAfter: null,
          },
        ],
      },
      { expectedBusinessId: 'TB-BIZ-000001', role: 'business_owner' }
    );
    expect(parsed.entries[0].type).toBe('unsupported');
  });

  it('rejects inconsistent credit arithmetic', () => {
    expect(() =>
      parseListBusinessWalletLedgerResponse(
        {
          ...page,
          entries: [{ ...supported, availableBalanceNgweeAfter: 1 }],
        },
        { expectedBusinessId: 'TB-BIZ-000001', role: 'super_admin' }
      )
    ).toThrow();
  });

  it('builds Owner payloads without Business identifiers', () => {
    const payload = buildBusinessWalletLedgerListPayload({
      fromDate: '2026-12-01',
      toDate: '2026-12-02',
    });
    expect(payload).toEqual({
      fromDate: '2026-12-01',
      toDate: '2026-12-02',
      pageSize: 20,
    });
    expect(payload).not.toHaveProperty('businessId');
  });

  it('rejects invalid civil dates and inverted ranges', () => {
    expect(isValidCivilDate('2026-02-30')).toBe(false);
    expect(() =>
      buildBusinessWalletLedgerListPayload({
        fromDate: '2026-12-10',
        toDate: '2026-12-01',
      })
    ).toThrow(/on or before/);
  });

  it('formats large ngwee amounts without truncation', () => {
    expect(formatBusinessWalletLedgerNgweeAsZmw(12500000099)).toBe(
      'ZMW 125,000,000.99'
    );
    expect(formatBusinessWalletLedgerNgweeAsZmw(0)).toBe('ZMW 0.00');
  });
});
