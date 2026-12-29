/** @vitest-environment jsdom */
import React from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { getNavigationConfigForRole } from '../config/navigation';
import { CashPickupDisputesQueuePage } from './CashPickupDisputesQueuePage';
import { CashPickupDisputeDetailPage } from './CashPickupDisputeDetailPage';

const authState = {
  currentUser: {
    uid: 'sa-1',
    role: 'super_admin',
    authSource: 'firebase',
    businessId: undefined as string | undefined,
  } as {
    uid: string;
    role: string;
    authSource: string;
    businessId?: string;
  } | null,
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => authState,
}));

const listDisputes = vi.fn();
const getCounts = vi.fn();
const getDispute = vi.fn();
const getHistory = vi.fn();
const getEscalation = vi.fn();
const listEvidence = vi.fn();
const listActivity = vi.fn();
const listEvents = vi.fn();
const listAudit = vi.fn();
const listConversation = vi.fn();
const submitNote = vi.fn();
const registerEvidence = vi.fn();
const recordFinding = vi.fn();
const updateState = vi.fn();
const resolveDispute = vi.fn();
const reauthorize = vi.fn();
const getEvidenceContent = vi.fn();

vi.mock('../services/cashPickupDisputeService', () => ({
  listCashPickupDisputes: (...args: unknown[]) => listDisputes(...args),
  getCashPickupDisputeCounts: (...args: unknown[]) => getCounts(...args),
  getCashPickupDispute: (...args: unknown[]) => getDispute(...args),
  getCashPickupDisputeHistory: (...args: unknown[]) => getHistory(...args),
  getCashPickupDisputeEscalation: (...args: unknown[]) => getEscalation(...args),
  listCashPickupDisputeEvidence: (...args: unknown[]) => listEvidence(...args),
  listCashPickupDisputeActivity: (...args: unknown[]) => listActivity(...args),
  listCashPickupDisputeEvents: (...args: unknown[]) => listEvents(...args),
  listCashPickupDisputeAudit: (...args: unknown[]) => listAudit(...args),
  listCashPickupDisputeConversation: (...args: unknown[]) => listConversation(...args),
  submitCashPickupDisputeNote: (...args: unknown[]) => submitNote(...args),
  registerCashPickupDisputeEvidence: (...args: unknown[]) => registerEvidence(...args),
  recordCashPickupDisputeFinding: (...args: unknown[]) => recordFinding(...args),
  updateCashPickupDisputeInvestigationState: (...args: unknown[]) => updateState(...args),
  resolveCashPickupDispute: (...args: unknown[]) => resolveDispute(...args),
  reauthorizeCashPickupCashExchange: (...args: unknown[]) => reauthorize(...args),
  getCashPickupDisputeEvidenceContent: (...args: unknown[]) => getEvidenceContent(...args),
  fileToBase64: async () => '/9j/4AAQ',
}));

const dispute = {
  disputeId: 'dsp_customer-p4-1_request-p4-1_e1',
  publicRequestReference: 'TB-REQ-1001',
  requestId: 'request-p4-1',
  customerId: 'customer-p4-1',
  responsibleAgentId: 'agent-1',
  responsibleAgentName: 'Chanda Mwila',
  businessId: 'TB-BIZ-000001',
  businessName: 'Cairo Road Exchange',
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  boothId: 'TB-BTH-000001',
  boothName: 'Booth 1',
  serviceLocation: 'Cairo Road Booth 1',
  transactionType: 'withdrawal',
  providerCode: 'MTN-ZM',
  providerName: 'MTN',
  principalAmountNgwee: 250000,
  reservationFeeNgwee: 1500,
  originalIssueCategory: 'cash_not_received',
  originalIssueReason: 'Customer reported cash was not received.',
  reportingParty: 'customer',
  openedAtIso: '2026-12-27T08:00:00.000Z',
  escalationDeadlineAtIso: '2026-12-28T08:00:00.000Z',
  investigationState: 'open',
  escalated: false,
  financialRestrictionRemaining: true,
  physicalCashUncertain: true,
  electronicPaymentUncertain: false,
  cashReauthorizationEligible: false,
  transactionCompleted: false,
  paymentLockStatus: 'reported',
  cashRecoveryState: 'pending_verification',
  exchangeAttemptId: 'csh_p4_ok',
  latestFindingCategory: null,
  resolutionOutcome: null,
  revision: 3,
};

const countsComplete = {
  total: 4,
  open: 1,
  underInvestigation: 1,
  awaitingEvidence: 0,
  pendingResolution: 1,
  resolved: 1,
  escalated: 1,
  restricted: 2,
  deposit: 1,
  withdrawal: 3,
  countsComplete: true,
  historicalUnprojectedRemaining: false,
  overlappingCategoriesAreNotSummed: true,
};

function renderQueue(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={path} element={<CashPickupDisputesQueuePage />} />
      </Routes>
    </MemoryRouter>
  );
}

function renderDetail(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/operations/transaction-verification/:customerId/:requestId/:disputeId"
          element={<CashPickupDisputeDetailPage />}
        />
        <Route
          path="/business-owner/operations/transaction-verification/:customerId/:requestId/:disputeId"
          element={<CashPickupDisputeDetailPage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  authState.currentUser = {
    uid: 'sa-1',
    role: 'super_admin',
    authSource: 'firebase',
  };
  listDisputes.mockReset();
  getCounts.mockReset();
  getDispute.mockReset();
  getHistory.mockReset();
  getEscalation.mockReset();
  listEvidence.mockReset();
  listActivity.mockReset();
  listEvents.mockReset();
  listAudit.mockReset();
  listConversation.mockReset();
  submitNote.mockReset();
  registerEvidence.mockReset();
  recordFinding.mockReset();
  updateState.mockReset();
  resolveDispute.mockReset();
  reauthorize.mockReset();
  getEvidenceContent.mockReset();
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }) as unknown as typeof window.matchMedia;
  listDisputes.mockResolvedValue({
    disputes: [dispute],
    nextPageToken: null,
    historicalDiscoveryComplete: true,
  });
  getCounts.mockResolvedValue(countsComplete);
  getDispute.mockResolvedValue({
    ...dispute,
    paymentInitiatedAtIso: '2026-12-27T07:00:00.000Z',
    paymentReportedAtIso: '2026-12-27T07:10:00.000Z',
    agentElectronicReceiptAckAtIso: null,
    agentPhysicalCashReceiptAckAtIso: null,
    agentPhysicalCashHandoverAckAtIso: null,
    customerPhysicalCashReceiptAckAtIso: null,
    customerElectronicReceiptAckAtIso: null,
    pendingVerificationState: 'open',
    previousAttempts: [],
    resolutionActorRole: null,
    resolutionAtIso: null,
    reauthorizationId: null,
    timeZoneHint: 'Africa/Lusaka',
  });
  getHistory.mockResolvedValue({
    disputeId: dispute.disputeId,
    notes: [
      {
        id: 'note_phase5_01',
        noteId: 'note_phase5_01',
        authorUid: 'sa-1',
        authorRole: 'superAdmin',
        recordedAtIso: '2026-12-27T09:00:00.000Z',
        content: 'Reviewed the assigned request.',
        correctionOf: null,
      },
    ],
    findings: [
      {
        id: 'fnd_p4_cccc',
        findingId: 'fnd_p4_cccc',
        category: 'cash_exchange_did_not_occur',
        explanation: 'Cash was not handed over.',
        evidenceIds: [],
        exchangeAttemptId: 'csh_p4_ok',
        actorUid: 'owner-1',
        actorRole: 'businessOwner',
        recordedAtIso: '2026-12-27T10:00:00.000Z',
        revision: 3,
      },
    ],
    evidence: [],
    resolution: null,
    reauthorization: null,
  });
  getEscalation.mockResolvedValue({
    disputeId: dispute.disputeId,
    openedAtIso: dispute.openedAtIso,
    escalationDeadlineAtIso: dispute.escalationDeadlineAtIso,
    escalated: true,
    escalatedAtIso: '2026-12-28T08:05:00.000Z',
    investigationState: 'under_investigation',
    reservationFeeMoved: false,
  });
  listEvidence.mockResolvedValue({ items: [], nextPageToken: null });
  listActivity.mockResolvedValue({ items: [], nextPageToken: null });
  listEvents.mockResolvedValue({ events: [], nextPageToken: null });
  listAudit.mockResolvedValue({
    events: [
      {
        id: 'evt-1',
        eventId: 'evt-1',
        eventType: 'pending_verification_opened',
        actorUid: 'customer-p4-1',
        actorRole: 'customer',
        recordedAtIso: dispute.openedAtIso,
        previousState: null,
        resultingState: 'open',
        exchangeAttemptId: 'csh_p4_ok',
        reason: null,
      },
    ],
    nextPageToken: null,
  });
  listConversation.mockResolvedValue({
    messages: [
      {
        messageId: 'msg-1',
        requestId: 'request-p4-1',
        senderRole: 'customer',
        text: 'I did not receive the cash.',
        createdAt: '2026-12-27T07:40:00.000Z',
      },
    ],
    nextPageToken: null,
  });
});

afterEach(() => {
  cleanup();
});

describe('Phase 5 dispute navigation and access', () => {
  it('adds Transaction Verification & Disputes for all three administrative roles', () => {
    for (const role of ['super_admin', 'business_owner', 'business_admin'] as const) {
      const labels = getNavigationConfigForRole(role, false, 'firebase').flatMap(
        (group) => group.items.map((item) => item.label)
      );
      expect(labels).toContain('Transaction Verification & Disputes');
    }
  });

  it('does not add administrative dispute routes to the Executive portal', () => {
    const appSource = readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
    const executiveBlock = appSource.slice(appSource.indexOf('Executive tablet portal'));
    expect(executiveBlock.includes('transaction-verification')).toBe(false);
    expect(appSource.includes('path="/executive/assignments"')).toBe(true);
    const executiveLabels = getNavigationConfigForRole(
      'executive',
      false,
      'firebase'
    ).flatMap((group) => group.items.map((item) => item.label));
    expect(executiveLabels).not.toContain('Transaction Verification & Disputes');
    expect(executiveLabels).toContain('Field Assignments');
  });
});

describe('Phase 5 dispute dashboard and queue', () => {
  it('loads Super Admin counts and queue without refund controls', async () => {
    renderQueue('/super-admin/operations/transaction-verification');
    expect(await screen.findByText('Total Disputes')).toBeTruthy();
    expect(screen.getByText('TB-REQ-1001')).toBeTruthy();
    expect(screen.getAllByText('Financially Restricted').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'View Dispute' })).toBeTruthy();
    expect(screen.getByText('Actions')).toBeTruthy();
    expect(screen.getByRole('table').className).toContain('min-w-[1480px]');
    expect(screen.queryByText(/refund/i)).toBeNull();
    expect(listDisputes).toHaveBeenCalled();
    expect(getCounts).toHaveBeenCalled();
  });

  it('does not present incomplete historical totals as complete', async () => {
    getCounts.mockResolvedValue({
      ...countsComplete,
      total: 2,
      countsComplete: false,
      historicalUnprojectedRemaining: true,
    });
    renderQueue('/super-admin/operations/transaction-verification');
    expect(
      await screen.findByText(/Historical dispute totals are incomplete/)
    ).toBeTruthy();
    expect(screen.getAllByText('*').length).toBeGreaterThan(0);
  });

  it('does not show fabricated zero totals when count retrieval fails', async () => {
    getCounts.mockRejectedValue({
      kind: 'network',
      message: 'The service is unavailable. Try again shortly.',
    });
    renderQueue('/super-admin/operations/transaction-verification');
    expect(
      await screen.findByText('The service is unavailable. Try again shortly.')
    ).toBeTruthy();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('hides the Business filter for Business Owner and Business Admin', async () => {
    authState.currentUser = {
      uid: 'owner-1',
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    renderQueue('/business-owner/operations/transaction-verification');
    expect(await screen.findByText('TB-REQ-1001')).toBeTruthy();
    expect(screen.queryByLabelText('Business')).toBeNull();
    expect(listDisputes.mock.calls[0][1]).toEqual({ includeBusinessFilter: false });

    cleanup();
    authState.currentUser = {
      uid: 'ba-1',
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    renderQueue('/business-owner/operations/transaction-verification');
    expect(await screen.findByText('TB-REQ-1001')).toBeTruthy();
    expect(screen.queryByLabelText('Business')).toBeNull();
  });

  it('continues after an empty historical discovery page', async () => {
    listDisputes
      .mockResolvedValueOnce({
        disputes: [],
        nextPageToken: 'hist-1',
        historicalDiscoveryComplete: false,
      })
      .mockResolvedValueOnce({
        disputes: [dispute],
        nextPageToken: null,
        historicalDiscoveryComplete: true,
      });
    renderQueue('/super-admin/operations/transaction-verification');
    expect(await screen.findByText('TB-REQ-1001')).toBeTruthy();
    expect(listDisputes).toHaveBeenCalledTimes(2);
  });

  it('shows an empty queue without inventing disputes', async () => {
    listDisputes.mockResolvedValue({
      disputes: [],
      nextPageToken: null,
      historicalDiscoveryComplete: true,
    });
    renderQueue('/super-admin/operations/transaction-verification');
    expect(await screen.findByText('No disputes are available.')).toBeTruthy();
    expect(screen.queryByText('No disputes match the current filters.')).toBeNull();
  });

  it('applies server-side reference search', async () => {
    renderQueue('/super-admin/operations/transaction-verification');
    await screen.findByText('TB-REQ-1001');
    fireEvent.change(screen.getByLabelText('Public request reference'), {
      target: { value: 'TB-REQ-1001' },
    });
    fireEvent.click(screen.getByText('Apply Filters'));
    await waitFor(() => {
      expect(listDisputes.mock.calls.at(-1)?.[0].publicRequestReference).toBe(
        'TB-REQ-1001'
      );
    });
  });
});

describe('Phase 5 investigation, resolution and reauthorization', () => {
  const detailPath =
    '/super-admin/operations/transaction-verification/customer-p4-1/request-p4-1/dsp_customer-p4-1_request-p4-1_e1';

  it('shows distinct administrative and financial statuses', async () => {
    renderDetail(detailPath);
    expect(await screen.findByText('Administrative status')).toBeTruthy();
    expect(screen.getByText('Financial transaction')).toBeTruthy();
    expect(screen.getByText('Not completed')).toBeTruthy();
    expect(screen.queryByText(/refund/i)).toBeNull();
    expect(screen.queryByText('under_investigation')).toBeNull();
  });

  it('lets Business Owner and Business Admin open investigation details', async () => {
    authState.currentUser = {
      uid: 'owner-1',
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    renderDetail(
      '/business-owner/operations/transaction-verification/customer-p4-1/request-p4-1/dsp_customer-p4-1_request-p4-1_e1'
    );
    expect(await screen.findByText('customer-p4-1')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    expect(await screen.findByText('Reviewed the assigned request.')).toBeTruthy();
    expect(screen.getByText('Record finding')).toBeTruthy();
    expect(screen.getByText('Review final resolution')).toBeTruthy();
  });

  it('shows a read-only conversation without send controls', async () => {
    renderDetail(detailPath);
    await screen.findByText('Administrative status');
    fireEvent.click(screen.getByRole('tab', { name: 'Conversation' }));
    expect(await screen.findByText('I did not receive the cash.')).toBeTruthy();
    expect(screen.queryByText('Send')).toBeNull();
  });

  it('records Business Admin final resolution through the supported callable', async () => {
    authState.currentUser = {
      uid: 'ba-1',
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    resolveDispute.mockResolvedValue({
      created: true,
      disputeId: dispute.disputeId,
      investigationState: 'resolved',
      resolutionOutcome: 'physical_exchange_not_occurred_reauth_required',
      financialRestrictionRemaining: true,
      financiallySettled: false,
      nextPermittedAction: 'separately_authorize_cash_reauthorization',
      walletModified: false,
      reservationFeeCaptured: false,
      reservationFeeReleased: false,
      cashInstructionGranted: false,
    });
    renderDetail(
      '/business-owner/operations/transaction-verification/customer-p4-1/request-p4-1/dsp_customer-p4-1_request-p4-1_e1'
    );
    await screen.findByText('Administrative status');
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    fireEvent.change(await screen.findByLabelText('Finding'), {
      target: { value: 'fnd_p4_cccc' },
    });
    fireEvent.change(screen.getByLabelText('Outcome'), {
      target: {
        value: 'physical_exchange_not_occurred_reauth_required',
      },
    });
    fireEvent.change(screen.getByLabelText('Resolution reason'), {
      target: { value: 'Confirmed cash did not occur.' },
    });
    fireEvent.click(screen.getByText('Review final resolution'));
    fireEvent.click(await screen.findByText('Record resolution'));
    await waitFor(() => expect(resolveDispute).toHaveBeenCalled());
    expect(resolveDispute.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        customerId: 'customer-p4-1',
        requestId: 'request-p4-1',
        disputeId: dispute.disputeId,
        findingId: 'fnd_p4_cccc',
        expectedRevision: 3,
      })
    );
  });

  it('shows cash reauthorization separately after an eligible resolution', async () => {
    getDispute.mockResolvedValue({
      ...dispute,
      investigationState: 'resolved',
      resolutionOutcome: 'physical_exchange_not_occurred_reauth_required',
      cashReauthorizationEligible: true,
      latestFindingCategory: 'cash_exchange_did_not_occur',
      paymentInitiatedAtIso: null,
      paymentReportedAtIso: null,
      agentElectronicReceiptAckAtIso: null,
      agentPhysicalCashReceiptAckAtIso: null,
      agentPhysicalCashHandoverAckAtIso: null,
      customerPhysicalCashReceiptAckAtIso: null,
      customerElectronicReceiptAckAtIso: null,
      pendingVerificationState: 'cleared_to_complete',
      previousAttempts: [],
      resolutionActorRole: 'businessOwner',
      resolutionAtIso: '2026-12-27T11:00:00.000Z',
      reauthorizationId: null,
      timeZoneHint: 'Africa/Lusaka',
    });
    getHistory.mockResolvedValue({
      disputeId: dispute.disputeId,
      notes: [],
      findings: [
        {
          id: 'fnd_p4_cccc',
          findingId: 'fnd_p4_cccc',
          category: 'cash_exchange_did_not_occur',
          explanation: 'Cash was not handed over.',
          evidenceIds: [],
          exchangeAttemptId: 'csh_p4_ok',
          actorUid: 'owner-1',
          actorRole: 'businessOwner',
          recordedAtIso: '2026-12-27T10:00:00.000Z',
          revision: 4,
        },
      ],
      evidence: [],
      resolution: {
        outcome: 'physical_exchange_not_occurred_reauth_required',
        actorUid: 'owner-1',
        actorRole: 'businessOwner',
        recordedAtIso: '2026-12-27T11:00:00.000Z',
        reason: 'Confirmed cash did not occur.',
      },
      reauthorization: null,
    });
    reauthorize.mockResolvedValue({
      created: true,
      reauthorizationId: 'reauth_1',
      cashWindowOpened: false,
      physicalInstructionGranted: false,
      assignedAgentMustOpenWindow: true,
    });
    authState.currentUser = {
      uid: 'owner-1',
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    renderDetail(
      '/business-owner/operations/transaction-verification/customer-p4-1/request-p4-1/dsp_customer-p4-1_request-p4-1_e1'
    );
    await screen.findByText('Administrative status');
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    expect(
      await screen.findByText('Separate cash reauthorization')
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Reauthorization reason'), {
      target: { value: 'Authorize one new exchange opportunity.' },
    });
    fireEvent.click(screen.getByText('Review cash reauthorization'));
    fireEvent.click(
      await screen.findByText('Authorize one exchange opportunity')
    );
    await waitFor(() => expect(reauthorize).toHaveBeenCalled());
    expect(reauthorize.mock.calls[0][0].exchangeAttemptId).toBe('csh_p4_ok');
  });

  it('rejects invalid evidence before calling the backend', async () => {
    renderDetail(detailPath);
    await screen.findByText('Administrative status');
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    const input = (await screen.findByLabelText('Select file')) as HTMLInputElement;
    const bad = new File(['gif'], 'shot.gif', { type: 'image/gif' });
    fireEvent.change(input, { target: { files: [bad] } });
    expect(
      await screen.findByText('Supported files are JPEG, PNG, WEBP and PDF.')
    ).toBeTruthy();
    expect(registerEvidence).not.toHaveBeenCalled();
  });

  it('shows a permission error without exposing technical details', async () => {
    getDispute.mockRejectedValue({
      kind: 'permission_denied',
      message: 'You do not have permission to view or act on this dispute.',
    });
    renderDetail(detailPath);
    expect(
      await screen.findByText(
        'You do not have permission to view or act on this dispute.'
      )
    ).toBeTruthy();
  });

  it('does not include refund, reversal or forced completion actions', async () => {
    renderDetail(detailPath);
    await screen.findByText('Administrative status');
    expect(screen.queryByRole('button', { name: /refund/i })).toBeNull();
    expect(screen.queryByText(/force complete/i)).toBeNull();
    expect(screen.queryByText(/wallet adjustment/i)).toBeNull();
  });

  it('lets Super Admin and Business Owner record final resolution', async () => {
    resolveDispute.mockResolvedValue({
      created: true,
      disputeId: dispute.disputeId,
      investigationState: 'resolved',
      resolutionOutcome: 'uncertainty_remains_investigation_required',
      financialRestrictionRemaining: true,
      financiallySettled: false,
      nextPermittedAction: 'continue_investigation',
      walletModified: false,
      reservationFeeCaptured: false,
      reservationFeeReleased: false,
      cashInstructionGranted: false,
    });
    renderDetail(detailPath);
    await screen.findByText('Administrative status');
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    fireEvent.change(await screen.findByLabelText('Finding'), {
      target: { value: 'fnd_p4_cccc' },
    });
    fireEvent.change(screen.getByLabelText('Outcome'), {
      target: { value: 'uncertainty_remains_investigation_required' },
    });
    fireEvent.change(screen.getByLabelText('Resolution reason'), {
      target: { value: 'Payment uncertainty remains.' },
    });
    fireEvent.click(screen.getByText('Review final resolution'));
    fireEvent.click(await screen.findByText('Record resolution'));
    await waitFor(() => expect(resolveDispute).toHaveBeenCalledTimes(1));

    cleanup();
    resolveDispute.mockClear();
    authState.currentUser = {
      uid: 'owner-1',
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    renderDetail(
      '/business-owner/operations/transaction-verification/customer-p4-1/request-p4-1/dsp_customer-p4-1_request-p4-1_e1'
    );
    await screen.findByText('Administrative status');
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    fireEvent.change(await screen.findByLabelText('Finding'), {
      target: { value: 'fnd_p4_cccc' },
    });
    fireEvent.change(screen.getByLabelText('Outcome'), {
      target: { value: 'uncertainty_remains_investigation_required' },
    });
    fireEvent.change(screen.getByLabelText('Resolution reason'), {
      target: { value: 'Payment uncertainty remains.' },
    });
    fireEvent.click(screen.getByText('Review final resolution'));
    fireEvent.click(await screen.findByText('Record resolution'));
    await waitFor(() => expect(resolveDispute).toHaveBeenCalledTimes(1));
  });

  it('refreshes after a stale revision and does not resubmit the earlier decision', async () => {
    resolveDispute.mockRejectedValue({
      kind: 'conflict',
      message: 'This dispute changed. Review the latest details before submitting again.',
    });
    renderDetail(detailPath);
    await screen.findByText('Administrative status');
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    fireEvent.change(await screen.findByLabelText('Finding'), {
      target: { value: 'fnd_p4_cccc' },
    });
    fireEvent.change(screen.getByLabelText('Outcome'), {
      target: { value: 'uncertainty_remains_investigation_required' },
    });
    fireEvent.change(screen.getByLabelText('Resolution reason'), {
      target: { value: 'Payment uncertainty remains.' },
    });
    fireEvent.click(screen.getByText('Review final resolution'));
    fireEvent.click(await screen.findByText('Record resolution'));
    expect(
      await screen.findByText(
        /This dispute changed. Review the latest details before submitting again./
      )
    ).toBeTruthy();
    expect(resolveDispute).toHaveBeenCalledTimes(1);
    expect(getDispute.mock.calls.length).toBeGreaterThan(1);
  });

  it('does not submit a reviewed resolution after the dispute revision changes', async () => {
    renderDetail(detailPath);
    await screen.findByText('Administrative status');
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    fireEvent.change(await screen.findByLabelText('Finding'), {
      target: { value: 'fnd_p4_cccc' },
    });
    fireEvent.change(screen.getByLabelText('Outcome'), {
      target: { value: 'uncertainty_remains_investigation_required' },
    });
    fireEvent.change(screen.getByLabelText('Resolution reason'), {
      target: { value: 'Payment uncertainty remains.' },
    });
    fireEvent.click(screen.getByText('Review final resolution'));
    getDispute.mockResolvedValue({
      ...dispute,
      revision: 4,
      paymentInitiatedAtIso: '2026-12-27T07:00:00.000Z',
      paymentReportedAtIso: '2026-12-27T07:10:00.000Z',
      agentElectronicReceiptAckAtIso: null,
      agentPhysicalCashReceiptAckAtIso: null,
      agentPhysicalCashHandoverAckAtIso: null,
      customerPhysicalCashReceiptAckAtIso: null,
      customerElectronicReceiptAckAtIso: null,
      pendingVerificationState: 'open',
      previousAttempts: [],
      resolutionActorRole: null,
      resolutionAtIso: null,
      reauthorizationId: null,
      timeZoneHint: 'Africa/Lusaka',
    });
    fireEvent.click(await screen.findByText('Record resolution'));
    expect(
      await screen.findByText(
        /This dispute changed. Review the latest details before submitting again./
      )
    ).toBeTruthy();
    expect(resolveDispute).not.toHaveBeenCalled();
  });

  it('submits an investigation note with a stable client identity', async () => {
    submitNote.mockResolvedValue({
      created: true,
      noteId: 'note_phase5_01',
      disputeId: dispute.disputeId,
      investigationState: 'under_investigation',
    });
    renderDetail(detailPath);
    await screen.findByText('Administrative status');
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    fireEvent.change(await screen.findByLabelText('Add investigation note'), {
      target: { value: 'Reviewed the assigned request.' },
    });
    fireEvent.click(screen.getByText('Submit note'));
    await waitFor(() => expect(submitNote).toHaveBeenCalled());
    expect(submitNote.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        customerId: 'customer-p4-1',
        requestId: 'request-p4-1',
        disputeId: dispute.disputeId,
        note: 'Reviewed the assigned request.',
      })
    );
    expect(submitNote.mock.calls[0][0].clientNoteId).toMatch(
      /^[A-Za-z0-9_-]{8,128}$/
    );
  });

  it('rejects an oversized evidence file before calling the backend', async () => {
    renderDetail(detailPath);
    await screen.findByText('Administrative status');
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    const input = (await screen.findByLabelText('Select file')) as HTMLInputElement;
    const oversized = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'shot.jpg', {
      type: 'image/jpeg',
    });
    fireEvent.change(input, { target: { files: [oversized] } });
    expect(await screen.findByText(/2 MiB/)).toBeTruthy();
    expect(registerEvidence).not.toHaveBeenCalled();
  });

  it('hides cash reauthorization for an ineligible dispute', async () => {
    renderDetail(detailPath);
    await screen.findByText('Administrative status');
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    expect(screen.queryByText('Separate cash reauthorization')).toBeNull();
  });

  it('lets Super Admin and Business Admin authorize an eligible cash exchange', async () => {
    const eligible = {
      ...dispute,
      investigationState: 'resolved',
      resolutionOutcome: 'physical_exchange_not_occurred_reauth_required',
      cashReauthorizationEligible: true,
      latestFindingCategory: 'cash_exchange_did_not_occur',
      paymentInitiatedAtIso: null,
      paymentReportedAtIso: null,
      agentElectronicReceiptAckAtIso: null,
      agentPhysicalCashReceiptAckAtIso: null,
      agentPhysicalCashHandoverAckAtIso: null,
      customerPhysicalCashReceiptAckAtIso: null,
      customerElectronicReceiptAckAtIso: null,
      pendingVerificationState: 'cleared_to_complete',
      previousAttempts: [],
      resolutionActorRole: 'superAdmin',
      resolutionAtIso: '2026-12-27T11:00:00.000Z',
      reauthorizationId: null,
      timeZoneHint: 'Africa/Lusaka',
    };
    getDispute.mockResolvedValue(eligible);
    getHistory.mockResolvedValue({
      disputeId: dispute.disputeId,
      notes: [],
      findings: [
        {
          id: 'fnd_p4_cccc',
          findingId: 'fnd_p4_cccc',
          category: 'cash_exchange_did_not_occur',
          explanation: 'Cash was not handed over.',
          evidenceIds: [],
          exchangeAttemptId: 'csh_p4_ok',
          actorUid: 'sa-1',
          actorRole: 'superAdmin',
          recordedAtIso: '2026-12-27T10:00:00.000Z',
          revision: 4,
        },
      ],
      evidence: [],
      resolution: {
        outcome: 'physical_exchange_not_occurred_reauth_required',
        actorUid: 'sa-1',
        actorRole: 'superAdmin',
        recordedAtIso: '2026-12-27T11:00:00.000Z',
        reason: 'Confirmed cash did not occur.',
      },
      reauthorization: null,
    });
    reauthorize.mockResolvedValue({
      created: true,
      reauthorizationId: 'reauth_1',
      cashWindowOpened: false,
      physicalInstructionGranted: false,
      assignedAgentMustOpenWindow: true,
    });
    renderDetail(detailPath);
    await screen.findByText('Administrative status');
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    fireEvent.change(await screen.findByLabelText('Reauthorization reason'), {
      target: { value: 'Authorize one new exchange opportunity.' },
    });
    fireEvent.click(screen.getByText('Review cash reauthorization'));
    fireEvent.click(await screen.findByText('Authorize one exchange opportunity'));
    await waitFor(() => expect(reauthorize).toHaveBeenCalledTimes(1));

    cleanup();
    reauthorize.mockClear();
    authState.currentUser = {
      uid: 'ba-1',
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    renderDetail(
      '/business-owner/operations/transaction-verification/customer-p4-1/request-p4-1/dsp_customer-p4-1_request-p4-1_e1'
    );
    await screen.findByText('Administrative status');
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    fireEvent.change(await screen.findByLabelText('Reauthorization reason'), {
      target: { value: 'Authorize one new exchange opportunity.' },
    });
    fireEvent.click(screen.getByText('Review cash reauthorization'));
    fireEvent.click(await screen.findByText('Authorize one exchange opportunity'));
    await waitFor(() => expect(reauthorize).toHaveBeenCalledTimes(1));
  });
});

describe('Phase 5 pagination and identity safety', () => {
  it('does not treat an empty historical page as the end of records', async () => {
    listDisputes.mockResolvedValue({
      disputes: [],
      nextPageToken: 'hist-continue',
      historicalDiscoveryComplete: false,
    });
    renderQueue('/super-admin/operations/transaction-verification');
    expect(
      await screen.findByText('Historical dispute discovery is still in progress.')
    ).toBeTruthy();
    expect(screen.getByText('Continue discovery')).toBeTruthy();
  });

  it('shows an invalid dispute identity without calling the backend', async () => {
    renderDetail(
      '/super-admin/operations/transaction-verification/bad/bad/bad'
    );
    expect(await screen.findByText('The dispute identity is invalid.')).toBeTruthy();
    expect(getDispute).not.toHaveBeenCalled();
  });
});
