import { beforeEach, describe, expect, it, vi } from 'vitest';

const httpsCallableMock = vi.fn();

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    httpsCallableMock(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  getFirebaseAuth: () => ({ currentUser: { uid: 'admin-1' } }),
  getFirebaseFunctions: () => ({ region: 'us-central1' }),
  isFirebaseClientConfigured: () => true,
}));

import {
  getCashPickupDispute,
  getCashPickupDisputeCounts,
  listCashPickupDisputes,
  recordCashPickupDisputeFinding,
  reauthorizeCashPickupCashExchange,
  registerCashPickupDisputeEvidence,
  resolveCashPickupDispute,
  submitCashPickupDisputeNote,
  updateCashPickupDisputeInvestigationState,
} from './cashPickupDisputeService';

const listItem = {
  disputeId: 'dsp_customer-p4-1_request-p4-1_e1',
  requestId: 'request-p4-1',
  customerId: 'customer-p4-1',
  transactionType: 'withdrawal',
  investigationState: 'open',
  principalAmountNgwee: 150000,
  openedAtIso: '2026-12-27T08:00:00.000Z',
  escalationDeadlineAtIso: '2026-12-28T08:00:00.000Z',
  revision: 1,
};

describe('cashPickupDisputeService', () => {
  beforeEach(() => {
    httpsCallableMock.mockReset();
  });

  it('calls shared list and count callables in us-central1', async () => {
    httpsCallableMock.mockImplementation((_fns, name: string) => {
      return async () => ({
        data:
          name === 'listCashPickupDisputes'
            ? {
                disputes: [listItem],
                nextPageToken: null,
                historicalDiscoveryComplete: true,
              }
            : {
                total: 1,
                open: 1,
                underInvestigation: 0,
                awaitingEvidence: 0,
                pendingResolution: 0,
                resolved: 0,
                escalated: 0,
                restricted: 1,
                deposit: 0,
                withdrawal: 1,
                countsComplete: true,
                historicalUnprojectedRemaining: false,
                overlappingCategoriesAreNotSummed: true,
              },
      });
    });
    await listCashPickupDisputes({ pageSize: 20 });
    await getCashPickupDisputeCounts({});
    expect(httpsCallableMock).toHaveBeenCalledWith(
      { region: 'us-central1' },
      'listCashPickupDisputes'
    );
    expect(httpsCallableMock).toHaveBeenCalledWith(
      { region: 'us-central1' },
      'getCashPickupDisputeCounts'
    );
  });

  it('does not send a Super Admin business filter for Owner or Admin lists', async () => {
    const callable = vi.fn(async (_payload: unknown) => ({
      data: {
        disputes: [],
        nextPageToken: 'token-1',
        historicalDiscoveryComplete: false,
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    await listCashPickupDisputes(
      { businessId: 'TB-BIZ-OTHER', pageSize: 20 },
      { includeBusinessFilter: false }
    );
    expect(callable).toHaveBeenCalledWith({ pageSize: 20 });
  });

  it('sends dispute identity and revision on resolution', async () => {
    const callable = vi.fn(async (_payload: unknown) => ({
      data: {
        created: true,
        disputeId: listItem.disputeId,
        investigationState: 'resolved',
        resolutionOutcome: 'uncertainty_remains_investigation_required',
        financialRestrictionRemaining: true,
        financiallySettled: false,
        pendingVerificationState: 'cleared_to_complete',
        nextPermittedAction: 'continue_investigation',
        walletModified: false,
        reservationFeeCaptured: false,
        reservationFeeReleased: false,
        cashInstructionGranted: false,
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    await resolveCashPickupDispute({
      customerId: 'customer-p4-1',
      requestId: 'request-p4-1',
      disputeId: listItem.disputeId,
      findingId: 'fnd_p4_bbbb',
      outcome: 'uncertainty_remains_investigation_required',
      reason: 'Payment uncertainty remains.',
      idempotencyKey: 'res_p4_aaaa',
      expectedRevision: 3,
    });
    expect(httpsCallableMock.mock.calls[0][1]).toBe('resolveCashPickupDispute');
    expect(callable).toHaveBeenCalledWith({
      customerId: 'customer-p4-1',
      requestId: 'request-p4-1',
      disputeId: listItem.disputeId,
      findingId: 'fnd_p4_bbbb',
      outcome: 'uncertainty_remains_investigation_required',
      reason: 'Payment uncertainty remains.',
      idempotencyKey: 'res_p4_aaaa',
      expectedRevision: 3,
    });
  });

  it('sends physical finding attempt identity when required', async () => {
    const callable = vi.fn(async (_payload: unknown) => ({
      data: {
        created: true,
        findingId: 'fnd_p4_cccc',
        category: 'cash_exchange_did_not_occur',
        cashInstructionGranted: false,
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    await recordCashPickupDisputeFinding({
      customerId: 'customer-p4-1',
      requestId: 'request-p4-1',
      disputeId: listItem.disputeId,
      category: 'cash_exchange_did_not_occur',
      explanation: 'Cash was not handed over.',
      clientFindingId: 'fnd_p4_cccc',
      exchangeAttemptId: 'csh_p4_ok',
      expectedRevision: 2,
    });
    expect(callable.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ exchangeAttemptId: 'csh_p4_ok' })
    );
  });

  it('does not call the legacy pending verification resolver', async () => {
    httpsCallableMock.mockReturnValue(async () => ({ data: {} }));
    await getCashPickupDispute({
      customerId: 'customer-p4-1',
      requestId: 'request-p4-1',
      disputeId: listItem.disputeId,
    }).catch(() => undefined);
    const names = httpsCallableMock.mock.calls.map((call) => call[1]);
    expect(names).not.toContain('resolveAdminCashPickupPendingVerification');
  });

  it('registers evidence through the backend callable with base64 content', async () => {
    const callable = vi.fn(async (_payload: unknown) => ({
      data: {
        created: true,
        evidenceId: 'evd_phase5_01',
        status: 'available',
        publicDownloadUrl: null,
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    await registerCashPickupDisputeEvidence({
      customerId: 'customer-p4-1',
      requestId: 'request-p4-1',
      disputeId: listItem.disputeId,
      fileName: 'evidence.jpg',
      contentType: 'image/jpeg',
      contentBase64: '/9j/4AAQ',
      clientEvidenceId: 'evd_phase5_01',
    });
    expect(httpsCallableMock.mock.calls[0][1]).toBe(
      'registerCashPickupDisputeEvidence'
    );
    expect(callable.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ contentBase64: '/9j/4AAQ' })
    );
  });

  it('requires expectedRevision and exchangeAttemptId for cash reauthorization', async () => {
    const callable = vi.fn(async (_payload: unknown) => ({
      data: {
        created: true,
        reauthorizationId: 'reauth_1',
        cashWindowOpened: false,
        physicalInstructionGranted: false,
        assignedAgentMustOpenWindow: true,
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    await reauthorizeCashPickupCashExchange({
      customerId: 'customer-p4-1',
      requestId: 'request-p4-1',
      disputeId: listItem.disputeId,
      reason: 'Authorize one new exchange opportunity.',
      idempotencyKey: 'reauth_p4_ok',
      expectedRevision: 5,
      exchangeAttemptId: 'csh_p4_ok',
    });
    expect(callable).toHaveBeenCalledWith(
      expect.objectContaining({
        expectedRevision: 5,
        exchangeAttemptId: 'csh_p4_ok',
      })
    );
  });

  it('sends investigation notes with a stable client identity', async () => {
    const callable = vi.fn(async (_payload: unknown) => ({
      data: {
        created: true,
        noteId: 'note_phase5_01',
        disputeId: listItem.disputeId,
        investigationState: 'under_investigation',
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    await submitCashPickupDisputeNote({
      customerId: 'customer-p4-1',
      requestId: 'request-p4-1',
      disputeId: listItem.disputeId,
      note: 'Reviewed the assigned request.',
      clientNoteId: 'note_phase5_01',
      expectedRevision: 1,
    });
    expect(callable.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ clientNoteId: 'note_phase5_01' })
    );
  });

  it('does not allow investigation status updates to send resolved', async () => {
    const callable = vi.fn(async (_payload: unknown) => ({
      data: {
        disputeId: listItem.disputeId,
        investigationState: 'under_investigation',
        financialRestrictionRemaining: true,
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    await updateCashPickupDisputeInvestigationState({
      customerId: 'customer-p4-1',
      requestId: 'request-p4-1',
      disputeId: listItem.disputeId,
      investigationState: 'under_investigation',
      reason: 'Investigation started.',
      expectedRevision: 1,
    });
    expect(callable.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ investigationState: 'under_investigation' })
    );
  });

  it('accepts a matching dispute identity from the backend', async () => {
    httpsCallableMock.mockReturnValue(async () => ({
      data: {
        ...listItem,
        publicRequestReference: 'TB-REQ-1001',
        investigationState: 'open',
      },
    }));
    const detail = await getCashPickupDispute({
      customerId: listItem.customerId,
      requestId: listItem.requestId,
      disputeId: listItem.disputeId,
    });
    expect(detail.disputeId).toBe(listItem.disputeId);
  });

  it('rejects a nonexistent episode when the backend returns another episode', async () => {
    httpsCallableMock.mockReturnValue(async () => ({
      data: {
        ...listItem,
        disputeId: 'dsp_customer-p4-1_request-p4-1_e1',
        investigationState: 'open',
      },
    }));
    await expect(
      getCashPickupDispute({
        customerId: listItem.customerId,
        requestId: listItem.requestId,
        disputeId: 'dsp_customer-p4-1_request-p4-1_e9',
      })
    ).rejects.toMatchObject({
      reason: 'dispute_identity_mismatch',
      message:
        'This dispute is unavailable or has changed. Return to the dispute queue and select it again.',
    });
  });

  it('rejects a different request or customer identity', async () => {
    httpsCallableMock.mockReturnValue(async () => ({
      data: {
        ...listItem,
        requestId: 'request-other',
        investigationState: 'open',
      },
    }));
    await expect(
      getCashPickupDispute({
        customerId: listItem.customerId,
        requestId: listItem.requestId,
        disputeId: listItem.disputeId,
      })
    ).rejects.toMatchObject({ reason: 'dispute_identity_mismatch' });

    httpsCallableMock.mockReturnValue(async () => ({
      data: {
        ...listItem,
        customerId: 'customer-other',
        investigationState: 'open',
      },
    }));
    await expect(
      getCashPickupDispute({
        customerId: listItem.customerId,
        requestId: listItem.requestId,
        disputeId: listItem.disputeId,
      })
    ).rejects.toMatchObject({ reason: 'dispute_identity_mismatch' });
  });
});
