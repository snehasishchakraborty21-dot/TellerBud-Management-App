import { describe, expect, it } from 'vitest';
import {
  LIVE_BA_WALK_IN_PROVIDER_NOTE,
  LIVE_BA_WALK_IN_SCOPE_LABEL,
  baWalkInUiStatusLabel,
  formatBaWalkInAmount,
  mapBusinessAdminWalkInError,
  parseBusinessAdminWalkInRecordView,
  parseGetBusinessAdminWalkInRecordResponse,
  parseListBusinessAdminWalkInRecordsResponse,
} from './businessAdminWalkIn';
import { BA_WALK_IN_STATUS_LABEL } from '../types/businessAdminWalkIn';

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

describe('businessAdminWalkIn auth parsers', () => {
  it('parses allowlisted BA Walk-In facts without fees/phone/provider refs', () => {
    const parsed = parseBusinessAdminWalkInRecordView(sampleRecord());
    expect(parsed?.walkInId).toBe('TB-WLK-000001');
    expect(parsed?.status).toBe('recorded');
    expect(formatBaWalkInAmount(parsed!)).toBe('ZMW 250.00');
    expect(baWalkInUiStatusLabel()).toMatch(/not provider verified/i);
    expect(BA_WALK_IN_STATUS_LABEL).toBe('Recorded (Agent-reported activity)');
    expect(LIVE_BA_WALK_IN_PROVIDER_NOTE).toMatch(
      /Provider verification not recorded/i
    );
    expect(LIVE_BA_WALK_IN_SCOPE_LABEL).toMatch(/Walk-In Activity/i);
    expect(JSON.stringify(parsed)).not.toMatch(
      /PROV-SECRET|\+260977|Completed|settled/i
    );
  });

  it('rejects completed/settled statuses', () => {
    expect(
      parseBusinessAdminWalkInRecordView(sampleRecord({ status: 'Completed' }))
    ).toBeNull();
  });

  it('parses list/get envelopes with BA-named invalid errors', () => {
    const list = parseListBusinessAdminWalkInRecordsResponse({
      records: [sampleRecord()],
      nextPageToken: 'tok-2',
    });
    expect(list.records).toHaveLength(1);
    expect(list.nextPageToken).toBe('tok-2');

    const get = parseGetBusinessAdminWalkInRecordResponse({
      record: sampleRecord({ walkInId: 'TB-WLK-000002' }),
    });
    expect(get.record.walkInId).toBe('TB-WLK-000002');

    expect(() =>
      parseListBusinessAdminWalkInRecordsResponse({ records: 'nope' })
    ).toThrow(
      expect.objectContaining({
        kind: 'invalid_argument',
        message: 'Invalid listBusinessAdminWalkInRecords response.',
      })
    );
  });

  it('maps not-found for foreign BA records', () => {
    const mapped = mapBusinessAdminWalkInError({
      code: 'functions/not-found',
      message: 'Walk-In was not found.',
    });
    expect(mapped.kind).toBe('not_found');
    expect(mapped.message).toMatch(/Business Admin/i);
  });
});
