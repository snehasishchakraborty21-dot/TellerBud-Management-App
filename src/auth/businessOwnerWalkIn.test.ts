import { describe, expect, it } from 'vitest';
import {
  LIVE_OWNER_WALK_IN_AMOUNT_NOTE,
  formatOwnerWalkInAmount,
  formatOwnerWalkInPlacementSnapshot,
  mapBusinessOwnerWalkInError,
  ownerWalkInTransactionTypeLabel,
  ownerWalkInUiStatusLabel,
  parseBusinessOwnerWalkInRecordView,
  parseGetBusinessOwnerWalkInRecordResponse,
  parseListBusinessOwnerWalkInRecordsResponse,
} from './businessOwnerWalkIn';

function sampleRecord(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    walkInId: 'TB-WLK-000001',
    status: 'recorded',
    activityKind: 'agent_reported_walk_in',
    statusLabel: 'Recorded (Agent-reported activity)',
    statusDescription:
      'Agent-reported Walk-In activity. Not provider-verified completion.',
    transactionType: 'withdrawal',
    vendorType: 'mno',
    vendorName: 'MTN',
    vendorCode: 'mtn',
    amountNgwee: 25000,
    amount: '250.00',
    currency: 'ZMW',
    publicAgentId: 'TB-AGT-000001',
    agentDisplayName: 'Synth BoothAgent',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: 'TB-BTH-000001',
    boothName: 'Counter 1',
    servicePointName: null,
    recordedAt: '2026-12-06T10:00:00.000Z',
    providerVerificationStatus: 'unverified',
    providerConfirmedAt: null,
    fee: 5,
    commission: 2,
    providerReference: 'PROV-SECRET',
    customerPhone: '+260977000000',
    ...overrides,
  };
}

describe('parseBusinessOwnerWalkInRecordView', () => {
  it('parses allowlisted facts and drops fees/provider/customer claims', () => {
    const parsed = parseBusinessOwnerWalkInRecordView(sampleRecord());
    expect(parsed).not.toBeNull();
    expect(parsed?.walkInId).toBe('TB-WLK-000001');
    expect(parsed?.status).toBe('recorded');
    expect(parsed?.providerConfirmedAt).toBeNull();
    expect(parsed).not.toHaveProperty('fee');
    expect(parsed).not.toHaveProperty('commission');
    expect(parsed).not.toHaveProperty('providerReference');
    expect(JSON.stringify(parsed)).not.toMatch(
      /PROV-SECRET|\+260977|Completed|Pending Confirmation/i
    );
    expect(formatOwnerWalkInAmount(parsed!)).toBe('ZMW 250.00');
    expect(formatOwnerWalkInPlacementSnapshot(parsed!)).toBe(
      'Cairo Road · Counter 1'
    );
    expect(ownerWalkInUiStatusLabel()).toBe(
      'Recorded — not provider verified'
    );
    expect(LIVE_OWNER_WALK_IN_AMOUNT_NOTE).toMatch(/not settled volume/i);
  });

  it('rejects Completed/Processing/Failed statuses and peer types', () => {
    expect(
      parseBusinessOwnerWalkInRecordView(
        sampleRecord({ status: 'Completed' })
      )
    ).toBeNull();
    expect(
      parseBusinessOwnerWalkInRecordView(
        sampleRecord({ transactionType: 'liquidity_transfer' })
      )
    ).toBeNull();
    expect(
      parseBusinessOwnerWalkInRecordView(
        sampleRecord({ providerConfirmedAt: '2026-12-06T12:00:00.000Z' })
      )
    ).toBeNull();
  });
});

describe('list/get response parsers', () => {
  it('parses list pages without inventing totals or charts', () => {
    const page = parseListBusinessOwnerWalkInRecordsResponse({
      records: [sampleRecord()],
      nextPageToken: 'tok-2',
      total: 999,
      todayCount: 12,
    });
    expect(page.records).toHaveLength(1);
    expect(page.nextPageToken).toBe('tok-2');
    expect(page).not.toHaveProperty('total');
    expect(page).not.toHaveProperty('todayCount');
  });

  it('parses get and maps Deposit/Withdrawal/Purchase labels', () => {
    const res = parseGetBusinessOwnerWalkInRecordResponse({
      record: sampleRecord({ transactionType: 'deposit' }),
    });
    expect(res.record.transactionType).toBe('deposit');
    expect(ownerWalkInTransactionTypeLabel('deposit')).toBe('Deposit');
    expect(ownerWalkInTransactionTypeLabel('purchase')).toBe('Purchase');
  });

  it('maps not-found for stale/foreign detail', () => {
    expect(
      mapBusinessOwnerWalkInError({ code: 'functions/not-found' }).kind
    ).toBe('not_found');
  });
});
