/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { CashPickupDisputesQueuePage } from './CashPickupDisputesQueuePage';
import { CashPickupDisputeDetailPage } from './CashPickupDisputeDetailPage';
import { CashPickupConfirmDialog } from '../components/cash-pickup/CashPickupConfirmDialog';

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

const otherDispute = {
  ...dispute,
  disputeId: 'dsp_customer-p4-2_request-p4-2_e1',
  publicRequestReference: 'TB-REQ-2002',
  requestId: 'request-p4-2',
  customerId: 'customer-p4-2',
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

function detailPayload(source: typeof dispute) {
  return {
    ...source,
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
  };
}

function historyPayload(source: typeof dispute) {
  return {
    disputeId: source.disputeId,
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
        revision: 3,
      },
    ],
    evidence: [],
    resolution: null,
    reauthorization: null,
  };
}

function renderQueue(path: string) {
  const pathname = path.split('?')[0];
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={pathname} element={<CashPickupDisputesQueuePage />} />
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
          path="/super-admin/operations/transaction-verification"
          element={<CashPickupDisputesQueuePage />}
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
  getDispute.mockImplementation(async (identity: { disputeId: string }) =>
    identity.disputeId === otherDispute.disputeId
      ? detailPayload(otherDispute)
      : detailPayload(dispute)
  );
  getHistory.mockImplementation(async (identity: { disputeId: string }) =>
    historyPayload(
      identity.disputeId === otherDispute.disputeId ? otherDispute : dispute
    )
  );
  getEscalation.mockImplementation(async (identity: { disputeId: string }) => ({
    disputeId: identity.disputeId,
    openedAtIso: dispute.openedAtIso,
    escalationDeadlineAtIso: dispute.escalationDeadlineAtIso,
    escalated: false,
    escalatedAtIso: null,
    investigationState: 'open',
    reservationFeeMoved: false,
  }));
  listEvidence.mockResolvedValue({ items: [], nextPageToken: null });
  listActivity.mockResolvedValue({ items: [], nextPageToken: null });
  listEvents.mockResolvedValue({ events: [], nextPageToken: null });
  listAudit.mockResolvedValue({ events: [], nextPageToken: null });
  listConversation.mockResolvedValue({ messages: [], nextPageToken: null });
});

afterEach(() => {
  cleanup();
});

describe('Phase 5.1C queue network and empty states', () => {
  it('does not show a successful empty queue after a network failure', async () => {
    listDisputes.mockRejectedValue({
      kind: 'network',
      message: 'The service is unavailable. Try again shortly.',
    });
    renderQueue('/super-admin/operations/transaction-verification');
    expect(
      await screen.findByText('The service is unavailable. Try again shortly.')
    ).toBeTruthy();
    expect(screen.queryByText('No disputes match the current filters.')).toBeNull();
    expect(screen.queryByText('No disputes are available.')).toBeNull();
    expect(screen.getByText('Retry')).toBeTruthy();
  });

  it('shows a filtered empty result only after a successful response', async () => {
    listDisputes.mockResolvedValue({
      disputes: [],
      nextPageToken: null,
      historicalDiscoveryComplete: true,
    });
    renderQueue(
      '/super-admin/operations/transaction-verification?investigationState=open'
    );
    expect(
      await screen.findByText('No disputes match the current filters.')
    ).toBeTruthy();
  });

  it('shows complete authoritative totals without an incomplete-history warning', async () => {
    renderQueue('/super-admin/operations/transaction-verification');
    expect(await screen.findByText('Total Disputes')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.queryByText(/Historical dispute totals are incomplete/)).toBeNull();
  });

  it('does not treat an empty continuation page as a final empty queue', async () => {
    listDisputes.mockResolvedValue({
      disputes: [],
      nextPageToken: 'hist-continue',
      historicalDiscoveryComplete: false,
    });
    renderQueue('/super-admin/operations/transaction-verification');
    expect(
      await screen.findByText('Historical dispute discovery is still in progress.')
    ).toBeTruthy();
    expect(screen.queryByText('No disputes are available.')).toBeNull();
    expect(screen.getByText('Continue discovery')).toBeTruthy();
  });

  it('clears queue records after session expiry', async () => {
    listDisputes.mockRejectedValue({
      kind: 'unauthenticated',
      message: 'Your session has expired. Sign in again.',
    });
    renderQueue('/super-admin/operations/transaction-verification');
    expect(
      await screen.findByText('Your session has expired. Sign in again.')
    ).toBeTruthy();
    expect(screen.queryByText('TB-REQ-1001')).toBeNull();
    expect(screen.queryByText('No disputes are available.')).toBeNull();
  });
});

describe('Phase 5.1C dispute identity protection', () => {
  const matchingPath =
    '/super-admin/operations/transaction-verification/customer-p4-1/request-p4-1/dsp_customer-p4-1_request-p4-1_e1';
  const missingEpisodePath =
    '/super-admin/operations/transaction-verification/customer-p4-1/request-p4-1/dsp_customer-p4-1_request-p4-1_e9';

  it('displays a matching dispute identity', async () => {
    renderDetail(matchingPath);
    expect(await screen.findByText('Administrative status')).toBeTruthy();
    expect(screen.getAllByText(dispute.disputeId).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('tab', { name: 'Investigation' }));
    expect(await screen.findByText('Submit note')).toBeTruthy();
  });

  it('does not display another episode returned for a nonexistent identity', async () => {
    getDispute.mockResolvedValue(detailPayload(dispute));
    getHistory.mockResolvedValue(historyPayload(dispute));
    renderDetail(missingEpisodePath);
    expect(
      await screen.findByText(
        'This dispute is unavailable or has changed. Return to the dispute queue and select it again.'
      )
    ).toBeTruthy();
    expect(screen.queryByText(dispute.disputeId)).toBeNull();
    expect(screen.queryByText('Submit note')).toBeNull();
    expect(screen.queryByText('Review final resolution')).toBeNull();
    expect(screen.queryByText('Review cash reauthorization')).toBeNull();
    expect(screen.queryByText('Record finding')).toBeNull();
    expect(screen.getByText('Refresh')).toBeTruthy();
    expect(screen.getByText('Back to Dispute Queue')).toBeTruthy();
  });

  it('blocks a different request identity', async () => {
    getDispute.mockResolvedValue({
      ...detailPayload(dispute),
      requestId: 'request-other',
    });
    renderDetail(matchingPath);
    expect(
      await screen.findByText(
        'This dispute is unavailable or has changed. Return to the dispute queue and select it again.'
      )
    ).toBeTruthy();
    expect(screen.queryByText('Administrative status')).toBeNull();
  });

  it('blocks a different customer identity', async () => {
    getDispute.mockResolvedValue({
      ...detailPayload(dispute),
      customerId: 'customer-other',
    });
    renderDetail(matchingPath);
    expect(
      await screen.findByText(
        'This dispute is unavailable or has changed. Return to the dispute queue and select it again.'
      )
    ).toBeTruthy();
    expect(screen.queryByText('TB-REQ-1001')).toBeNull();
  });

  it('recovers through authorized queue navigation after a mismatch', async () => {
    getDispute.mockResolvedValue(detailPayload(dispute));
    getHistory.mockResolvedValue(historyPayload(dispute));
    renderDetail(missingEpisodePath);
    fireEvent.click(await screen.findByText('Back to Dispute Queue'));
    expect(await screen.findByText('Transaction Verification & Disputes')).toBeTruthy();
    expect(await screen.findByText('TB-REQ-1001')).toBeTruthy();
  });

  it('shows the latest dispute after rapid switching', async () => {
    function Switcher() {
      const navigate = useNavigate();
      return (
        <>
          <button
            type="button"
            onClick={() =>
              navigate(
                '/super-admin/operations/transaction-verification/customer-p4-2/request-p4-2/dsp_customer-p4-2_request-p4-2_e1'
              )
            }
          >
            Open second dispute
          </button>
          <button
            type="button"
            onClick={() =>
              navigate(
                '/super-admin/operations/transaction-verification/customer-p4-1/request-p4-1/dsp_customer-p4-1_request-p4-1_e1'
              )
            }
          >
            Open first dispute
          </button>
        </>
      );
    }

    render(
      <MemoryRouter initialEntries={[matchingPath]}>
        <Switcher />
        <Routes>
          <Route
            path="/super-admin/operations/transaction-verification/:customerId/:requestId/:disputeId"
            element={<CashPickupDisputeDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect((await screen.findAllByText('TB-REQ-1001')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText('Open second dispute'));
    fireEvent.click(screen.getByText('Open first dispute'));
    expect((await screen.findAllByText('TB-REQ-1001')).length).toBeGreaterThan(0);
    expect(screen.queryByText('TB-REQ-2002')).toBeNull();
  });

  it('keeps the later dispute when an older response arrives late', async () => {
    let resolveFirst: ((value: unknown) => void) | undefined;
    getDispute.mockImplementation((identity: { disputeId: string }) => {
      if (identity.disputeId === dispute.disputeId) {
        return new Promise((resolve) => {
          resolveFirst = resolve;
        });
      }
      return Promise.resolve(detailPayload(otherDispute));
    });

    function Switcher() {
      const navigate = useNavigate();
      return (
        <button
          type="button"
          onClick={() =>
            navigate(
              '/super-admin/operations/transaction-verification/customer-p4-2/request-p4-2/dsp_customer-p4-2_request-p4-2_e1'
            )
          }
        >
          Open later dispute
        </button>
      );
    }

    render(
      <MemoryRouter initialEntries={[matchingPath]}>
        <Switcher />
        <Routes>
          <Route
            path="/super-admin/operations/transaction-verification/:customerId/:requestId/:disputeId"
            element={<CashPickupDisputeDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByText('Open later dispute'));
    expect((await screen.findAllByText('TB-REQ-2002')).length).toBeGreaterThan(0);
    resolveFirst?.(detailPayload(dispute));
    await waitFor(() => {
      expect(screen.getAllByText('TB-REQ-2002').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('TB-REQ-1001')).toBeNull();
  });

  it('does not keep mutation controls after a simulated session expiry', async () => {
    getDispute.mockRejectedValue({
      kind: 'unauthenticated',
      message: 'Your session has expired. Sign in again.',
    });
    renderDetail(matchingPath);
    expect(
      await screen.findByText('Your session has expired. Sign in again.')
    ).toBeTruthy();
    expect(screen.queryByText('Submit note')).toBeNull();
    expect(screen.getByText('Sign in again')).toBeTruthy();
    expect(screen.getByText('Back to Dispute Queue')).toBeTruthy();
  });
});

describe('Phase 5.1C confirmation dialogue', () => {
  it('closes with Escape and keeps confirm actions reachable', async () => {
    const onCancel = vi.fn();
    render(
      <CashPickupConfirmDialog
        title="Confirm final dispute resolution"
        confirmLabel="Record resolution"
        details={[{ label: 'Dispute reference', value: dispute.disputeId }]}
        saving={false}
        onCancel={onCancel}
        onConfirm={() => undefined}
      />
    );
    expect(screen.getByRole('dialog', { name: 'Confirm final dispute resolution' })).toBeTruthy();
    expect(screen.getByText('Record resolution')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalled();
  });
});
