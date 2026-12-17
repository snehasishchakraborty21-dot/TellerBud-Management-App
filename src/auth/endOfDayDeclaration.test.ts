import { describe, expect, it } from 'vitest';
import {
  createEndOfDayReviewRequest,
  isEndOfDayRevisionConflict,
  isUncertainEndOfDayReviewError,
  mapEndOfDayDeclarationError,
  parseEndOfDayDeclarationView,
  parseGetEndOfDayDeclarationResponse,
  readEndOfDayDeclarationPresence,
} from './endOfDayDeclaration';
import { parseBusinessOwnerAgentWorkShiftView } from './businessOwnerAgentWorkShift';

const OPEN_SHIFT = {
  shiftId: 'TB-SHF-000001',
  status: 'open_shift',
  attendanceKind: 'agent_attendance_shift',
  businessId: 'TB-BIZ-009901',
  businessDate: '2026-12-06',
  timeZone: 'Africa/Lusaka',
  publicAgentId: 'TB-AGT-000001',
  agentDisplayName: 'Synth BoothAgent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Booth A',
  servicePointName: null,
  startedAt: '2026-12-06T05:45:00.000Z',
  endedAt: null,
  durationMs: null,
};

function wire(overrides: Record<string, unknown> = {}) {
  return {
    declarationId: 'TB-EOD-000001',
    recordKind: 'agent_cash_declaration',
    businessId: 'TB-BIZ-009901',
    shiftId: 'TB-SHF-000002',
    businessDate: '2026-12-06',
    timeZone: 'Africa/Lusaka',
    publicAgentId: 'TB-AGT-000002',
    agentDisplayName: 'Ended Agent',
    storeId: 'TB-STR-000001',
    boothId: 'TB-BTH-000001',
    storeName: 'Cairo Road',
    boothName: 'Booth A',
    servicePointName: null,
    startedAt: '2026-12-06T05:45:00.000Z',
    endedAt: '2026-12-06T14:10:00.000Z',
    currency: 'ZMW',
    declaredCashNgwee: 0,
    declaredCash: '0.00',
    declaredAt: '2026-12-06T15:00:00.000Z',
    declaredByRole: 'agent',
    declaredByPublicId: 'TB-AGT-000002',
    submittedAt: '2026-12-06T14:30:00.000Z',
    expectedCashState: 'not_established',
    expectedCashNgwee: null,
    varianceNgwee: null,
    formulaId: null,
    formulaVersion: null,
    ledgerFrozen: false,
    status: 'submitted',
    revision: 1,
    correctionCount: 0,
    reviewAction: null,
    flagReasonCode: null,
    reviewNote: null,
    reviewedAt: null,
    reviewedByRole: null,
    reviewedByPublicId: null,
    supersedesDeclarationId: null,
    amendmentReason: null,
    ...overrides,
  };
}

describe('endOfDayDeclaration contract parsers', () => {
  it('keeps a missing attendance overlay empty', () => {
    expect(readEndOfDayDeclarationPresence(OPEN_SHIFT)).toBeNull();
    const parsed = parseBusinessOwnerAgentWorkShiftView(OPEN_SHIFT);
    expect(parsed?.declarationPresence).toBeNull();
  });

  it('reads declaration required and not applicable without inventing an id', () => {
    expect(
      readEndOfDayDeclarationPresence({
        declarationState: 'not_applicable',
        declarationStateLabel: 'Not applicable',
        activeDeclarationId: null,
      })?.declarationStateLabel
    ).toBe('Not applicable');
    const required = readEndOfDayDeclarationPresence({
      declarationState: 'declaration_required',
      declarationStateLabel: 'Declaration required',
      activeDeclarationId: null,
    });
    expect(required).toEqual({
      declarationState: 'declaration_required',
      declarationStateLabel: 'Declaration required',
      activeDeclarationId: null,
    });
  });

  it('drops a reconciled label instead of displaying it', () => {
    expect(
      readEndOfDayDeclarationPresence({
        declarationState: 'reconciled',
        declarationStateLabel: 'Reconciled',
        activeDeclarationId: null,
      })
    ).toBeNull();
  });

  it('parses a zero count and hides unavailable money fields', () => {
    const view = parseEndOfDayDeclarationView(wire());
    expect(view?.declaredCash).toBe('0.00');
    expect(view).not.toHaveProperty('businessId');
    expect(view).not.toHaveProperty('expectedCashNgwee');
    expect(view).not.toHaveProperty('varianceNgwee');
    expect(view).not.toHaveProperty('formulaId');
    expect(parseEndOfDayDeclarationView(wire({ expectedCashNgwee: 100 }))).toBeNull();
    expect(parseEndOfDayDeclarationView(wire({ status: 'reconciled' }))).toBeNull();
    expect(parseEndOfDayDeclarationView(wire({ status: 'balanced' }))).toBeNull();
  });

  it('keeps amendment history and rejects a broken ancestor', () => {
    const detail = parseGetEndOfDayDeclarationResponse({
      declaration: {
        ...wire({
          status: 'submitted',
          revision: 1,
          supersedesDeclarationId: 'TB-EOD-000100',
        }),
        history: [
          {
            declarationId: 'TB-EOD-000100',
            revision: 3,
            status: 'acknowledged',
            declaredCash: '10.00',
            submittedAt: '2026-12-05T14:30:00.000Z',
            reviewedAt: '2026-12-05T16:00:00.000Z',
            reviewAction: 'acknowledge',
            flagReasonCode: null,
            reviewNote: 'Accepted the count',
            supersedesDeclarationId: null,
            amendmentReason: null,
          },
        ],
      },
    });
    expect(detail.declaration.history).toHaveLength(1);
    expect(detail.declaration.history[0]?.status).toBe('acknowledged');
    expect(() =>
      parseGetEndOfDayDeclarationResponse({
        declaration: {
          ...wire(),
          history: [{ declarationId: 'TB-EOD-000100', status: 'reconciled' }],
        },
      })
    ).toThrow(expect.objectContaining({ kind: 'invalid_argument' }));
  });

  it('builds an acknowledge request with no reason code', () => {
    const request = createEndOfDayReviewRequest({
      shiftId: 'TB-SHF-000002',
      action: 'acknowledge',
      expectedRevision: 2,
      idempotencyKey: 'retry-key1',
    });
    expect(request).toEqual({
      shiftId: 'TB-SHF-000002',
      action: 'acknowledge',
      expectedRevision: 2,
      idempotencyKey: 'retry-key1',
    });
    expect(request).not.toHaveProperty('reasonCode');
    expect(request).not.toHaveProperty('note');
    expect(() =>
      createEndOfDayReviewRequest({
        shiftId: 'TB-SHF-000002',
        action: 'acknowledge',
        expectedRevision: 2,
        idempotencyKey: 'retry-key1',
        reasonCode: 'other',
      })
    ).toThrow(expect.objectContaining({ kind: 'invalid_argument' }));
  });

  it('validates a flag note and reuses the same key', () => {
    expect(() =>
      createEndOfDayReviewRequest({
        shiftId: 'TB-SHF-000002',
        action: 'flag_exception',
        expectedRevision: 2,
        idempotencyKey: 'retry-key1',
        reasonCode: 'count_disputed',
        note: ' ',
      })
    ).toThrow(expect.objectContaining({ message: 'note is required.' }));
    expect(() =>
      createEndOfDayReviewRequest({
        shiftId: 'TB-SHF-000002',
        action: 'flag_exception',
        expectedRevision: 2,
        idempotencyKey: 'retry-key1',
        reasonCode: 'count_disputed',
        note: 'x'.repeat(501),
      })
    ).toThrow(
      expect.objectContaining({
        message: 'note must be at most 500 characters.',
      })
    );
    const first = createEndOfDayReviewRequest({
      shiftId: 'TB-SHF-000002',
      action: 'flag_exception',
      expectedRevision: 2,
      idempotencyKey: 'retry-key1',
      reasonCode: 'count_incomplete',
      note: '  Count is short  ',
    });
    const retry = createEndOfDayReviewRequest({
      ...first,
      note: first.action === 'flag_exception' ? first.note : '',
      reasonCode: first.action === 'flag_exception' ? first.reasonCode : '',
    });
    expect(retry).toEqual(first);
    expect(first).toMatchObject({
      reasonCode: 'count_incomplete',
      note: 'Count is short',
      idempotencyKey: 'retry-key1',
    });
  });

  it('classifies revision conflicts and uncertain reviews', () => {
    const conflict = mapEndOfDayDeclarationError({
      code: 'functions/failed-precondition',
      message: 'The declaration was updated. Retry with the current revision.',
    });
    expect(isEndOfDayRevisionConflict(conflict)).toBe(true);
    const unavailable = mapEndOfDayDeclarationError({
      code: 'functions/unavailable',
      message: 'unavailable',
    });
    expect(isUncertainEndOfDayReviewError(unavailable)).toBe(true);
    expect(isUncertainEndOfDayReviewError(conflict)).toBe(false);
  });
});
