import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockCallable,
  mockHttpsCallable,
  mockGetFirebaseAuth,
  mockGetFirebaseFunctions,
  mockIsFirebaseClientConfigured,
} = vi.hoisted(() => {
  const mockCallable = vi.fn();
  const mockHttpsCallable = vi.fn(
    (_functions: unknown, _name: string) => mockCallable
  );
  const mockGetFirebaseAuth = vi.fn(() => ({
    currentUser: { uid: 'reviewer-uid' },
  }));
  const mockGetFirebaseFunctions = vi.fn(() => ({ region: 'us-central1' }));
  const mockIsFirebaseClientConfigured = vi.fn(() => true);
  return {
    mockCallable,
    mockHttpsCallable,
    mockGetFirebaseAuth,
    mockGetFirebaseFunctions,
    mockIsFirebaseClientConfigured,
  };
});

vi.mock('firebase/functions', () => ({
  httpsCallable: mockHttpsCallable,
}));

vi.mock('../lib/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
  getFirebaseFunctions: () => mockGetFirebaseFunctions(),
  isFirebaseClientConfigured: () => mockIsFirebaseClientConfigured(),
}));

import {
  getBusinessAdminEndOfDayDeclaration,
  listBusinessAdminEndOfDayDeclarationsPage,
  reviewBusinessAdminEndOfDayDeclaration,
} from './businessAdminEndOfDayDeclarationService';
import {
  getBusinessOwnerEndOfDayDeclaration,
  listBusinessOwnerEndOfDayDeclarationsPage,
  reviewBusinessOwnerEndOfDayDeclaration,
} from './businessOwnerEndOfDayDeclarationService';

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
    storeName: null,
    boothName: null,
    servicePointName: null,
    startedAt: '2026-12-06T05:45:00.000Z',
    endedAt: '2026-12-06T14:10:00.000Z',
    currency: 'ZMW',
    declaredCashNgwee: 125000,
    declaredCash: '1250.00',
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
    revision: 2,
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

const LIST = {
  businessDate: '2026-12-06',
  timeZone: 'Africa/Lusaka',
  declarations: [wire()],
  nextPageToken: 'page-2',
};

const DETAIL = {
  declaration: {
    ...wire(),
    history: [],
  },
};

const FORBIDDEN = [
  'businessId',
  'agentId',
  'role',
  'authUid',
  'declaredByRole',
  'reviewedByRole',
];

describe('end of day declaration callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseFunctions.mockClear();
    mockIsFirebaseClientConfigured.mockReturnValue(true);
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'reviewer-uid' } });
  });

  it('lists and gets with the Owner callables only', async () => {
    mockCallable.mockResolvedValueOnce({ data: LIST });
    await listBusinessOwnerEndOfDayDeclarationsPage({
      businessDate: '2026-12-06',
      publicAgentId: 'TB-AGT-000002',
      status: 'submitted',
      pageSize: 20,
      pageToken: 'tok',
    });
    expect(mockGetFirebaseFunctions).toHaveBeenCalled();
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessOwnerEndOfDayDeclarations'
    );
    const listPayload = mockCallable.mock.calls[0][0];
    expect(listPayload).toEqual({
      businessDate: '2026-12-06',
      pageSize: 20,
      publicAgentId: 'TB-AGT-000002',
      status: 'submitted',
      pageToken: 'tok',
    });
    for (const key of FORBIDDEN) expect(listPayload).not.toHaveProperty(key);

    mockCallable.mockResolvedValueOnce({ data: DETAIL });
    await getBusinessOwnerEndOfDayDeclaration('TB-SHF-000002');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessOwnerEndOfDayDeclaration'
    );
    expect(mockCallable).toHaveBeenLastCalledWith({ shiftId: 'TB-SHF-000002' });
    const names = mockHttpsCallable.mock.calls.map((call) => call[1]);
    expect(names).not.toContain('listBusinessAdminEndOfDayDeclarations');
    expect(names).not.toContain('getBusinessAdminEndOfDayDeclaration');
  });

  it('lists and gets with the Business Admin callables only', async () => {
    mockCallable.mockResolvedValueOnce({ data: { ...LIST, nextPageToken: null } });
    await listBusinessAdminEndOfDayDeclarationsPage({
      businessDate: '2026-12-06',
      pageToken: null,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessAdminEndOfDayDeclarations'
    );
    expect(mockCallable.mock.calls[0][0]).toEqual({
      businessDate: '2026-12-06',
      pageSize: 20,
    });
    mockCallable.mockResolvedValueOnce({ data: DETAIL });
    await getBusinessAdminEndOfDayDeclaration(' TB-SHF-000002 ');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessAdminEndOfDayDeclaration'
    );
    expect(mockCallable).toHaveBeenLastCalledWith({ shiftId: 'TB-SHF-000002' });
    const names = mockHttpsCallable.mock.calls.map((call) => call[1]);
    expect(names).not.toContain('listBusinessOwnerEndOfDayDeclarations');
    expect(names).not.toContain('reviewBusinessOwnerEndOfDayDeclaration');
  });

  it('sends acknowledge without a reason code and retries the same flag payload', async () => {
    mockCallable.mockResolvedValue({
      data: { created: true, declaration: wire({ status: 'acknowledged', revision: 3 }) },
    });
    await reviewBusinessOwnerEndOfDayDeclaration({
      shiftId: 'TB-SHF-000002',
      action: 'acknowledge',
      expectedRevision: 2,
      idempotencyKey: 'retry-key1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'reviewBusinessOwnerEndOfDayDeclaration'
    );
    expect(mockCallable.mock.calls[0][0]).toEqual({
      shiftId: 'TB-SHF-000002',
      action: 'acknowledge',
      expectedRevision: 2,
      idempotencyKey: 'retry-key1',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('reasonCode');

    const flag = {
      shiftId: 'TB-SHF-000002',
      action: 'flag_exception' as const,
      expectedRevision: 2,
      idempotencyKey: 'retry-key1',
      reasonCode: 'other' as const,
      note: 'Count is short',
    };
    await reviewBusinessAdminEndOfDayDeclaration(flag);
    await reviewBusinessAdminEndOfDayDeclaration(flag);
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'reviewBusinessAdminEndOfDayDeclaration'
    );
    expect(mockCallable.mock.calls[1][0]).toEqual(flag);
    expect(mockCallable.mock.calls[2][0]).toEqual(flag);
    expect(mockCallable.mock.calls[2][0]).not.toHaveProperty('businessId');
    expect(mockCallable.mock.calls[2][0]).not.toHaveProperty('role');
  });
});
