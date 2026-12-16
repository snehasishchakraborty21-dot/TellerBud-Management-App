import { describe, expect, it } from 'vitest';
import {
  LIVE_ADMIN_WALK_IN_BUSINESS_GATE_NOTE,
  adminWalkInUiStatusLabel,
  mapAdminWalkInError,
  parseAdminWalkInRecordView,
  parseListAdminWalkInRecordsResponse,
} from './adminWalkIn';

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
    customerPhone: '+260977000000',
    fee: 5,
    ...overrides,
  };
}

describe('adminWalkIn parsers and errors', () => {
  it('reuses Owner allowlist and drops financial/PII claims', () => {
    const parsed = parseAdminWalkInRecordView(sampleRecord());
    expect(parsed?.walkInId).toBe('TB-WLK-000001');
    expect(parsed).not.toHaveProperty('customerPhone');
    expect(parsed).not.toHaveProperty('fee');
    expect(adminWalkInUiStatusLabel()).toBe(
      'Recorded — not provider verified'
    );
    expect(LIVE_ADMIN_WALK_IN_BUSINESS_GATE_NOTE).toMatch(
      /Select a Business/i
    );
  });

  it('distinguishes Business not found from Walk-In not found', () => {
    expect(
      mapAdminWalkInError({
        code: 'functions/not-found',
        message: 'Business not found.',
      }).kind
    ).toBe('business_not_found');
    expect(
      mapAdminWalkInError({
        code: 'functions/not-found',
        message: 'Walk-In activity was not found.',
      }).kind
    ).toBe('not_found');
  });

  it('parses list pages without totals', () => {
    const page = parseListAdminWalkInRecordsResponse({
      records: [sampleRecord()],
      nextPageToken: null,
      total: 9,
    });
    expect(page.records).toHaveLength(1);
    expect(page).not.toHaveProperty('total');
  });
});
