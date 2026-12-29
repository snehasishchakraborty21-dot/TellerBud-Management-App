import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { CashPickupConfirmDialog } from '../components/cash-pickup/CashPickupConfirmDialog';
import { ProviderLogo } from '../components/cash-pickup/ProviderLogo';
import {
  administrativeRoleLabel,
  auditEventTypeLabel,
  canShowCashReauthorization,
  cashRecoveryStateLabel,
  createDisputeClientId,
  disputePortalBasePath,
  displayOrDash,
  eligibleFindingCategories,
  eligibleResolutionOutcomes,
  escalationStatusLabel,
  evidenceStatusLabel,
  financialRestrictionLabel,
  findingCategoryLabel,
  findingRequiresExchangeAttempt,
  formatDisputeAmountNgwee,
  formatDisputeTime,
  auditReasonLabel,
  investigationStateLabel,
  isMutableInvestigationState,
  issueReasonLabel,
  DISPUTE_IDENTITY_MISMATCH_MESSAGE,
  disputeIdentityMismatchError,
  mapDisputeCallableError,
  outcomeRequiresExchangeAttempt,
  returnedDisputeIdentityMatches,
  parseDisputeIdentityParams,
  paymentLockStatusLabel,
  pendingVerificationLabel,
  remainingRestrictionAfterOutcome,
  reportingPartyLabel,
  resolutionOutcomeLabel,
  sanitizeEvidenceFileName,
  transactionTypeLabel,
  validateEvidenceFile,
  validateNoteText,
  validateReasonText,
} from '../auth/cashPickupDisputes';
import {
  fileToBase64,
  getCashPickupDispute,
  getCashPickupDisputeEscalation,
  getCashPickupDisputeEvidenceContent,
  getCashPickupDisputeHistory,
  listCashPickupDisputeActivity,
  listCashPickupDisputeAudit,
  listCashPickupDisputeConversation,
  listCashPickupDisputeEvents,
  listCashPickupDisputeEvidence,
  reauthorizeCashPickupCashExchange,
  recordCashPickupDisputeFinding,
  registerCashPickupDisputeEvidence,
  resolveCashPickupDispute,
  submitCashPickupDisputeNote,
  updateCashPickupDisputeInvestigationState,
} from '../services/cashPickupDisputeService';
import type {
  CashPickupDisputeActivityItem,
  CashPickupDisputeAuditEvent,
  CashPickupDisputeConversationMessage,
  CashPickupDisputeDetail,
  CashPickupDisputeEscalation,
  CashPickupDisputeEvidenceItem,
  CashPickupDisputeHistory,
  DisputeMutableInvestigationState,
  DisputeResolutionOutcome,
} from '../types/cashPickupDisputes';
import {
  DISPUTE_MUTABLE_INVESTIGATION_STATES,
  DISPUTE_NOTE_MAX,
  DISPUTE_REASON_MAX,
} from '../types/cashPickupDisputes';

const TABS = [
  { id: 'summary', label: 'Dispute Summary' },
  { id: 'transaction', label: 'Transaction' },
  { id: 'customer', label: 'Customer' },
  { id: 'agent', label: 'Responsible Agent' },
  { id: 'financial', label: 'Financial Execution' },
  { id: 'investigation', label: 'Investigation' },
  { id: 'conversation', label: 'Conversation' },
  { id: 'escalation', label: 'Escalation' },
  { id: 'audit', label: 'Audit History' },
] as const;

type TabId = (typeof TABS)[number]['id'];

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-gray-100 bg-gray-50/60 p-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{label}</p>
      <div className="mt-1 break-words text-xs font-semibold text-[#102025]">{children}</div>
    </div>
  );
}

function ackLabel(value: string | null): string {
  return value ? formatDisputeTime(value) : 'Not recorded';
}

export function CashPickupDisputeDetailPage() {
  const { currentUser } = useAuth();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const identity = useMemo(
    () => parseDisputeIdentityParams(params),
    [params.customerId, params.requestId, params.disputeId]
  );
  const role = currentUser?.role ?? null;
  const sessionKey = `${currentUser?.uid || ''}|${role || ''}|${currentUser?.businessId || ''}`;
  const queuePath = `${disputePortalBasePath(role)}${
    searchParams.get('from') ? `?${searchParams.get('from')}` : ''
  }`;

  const [tab, setTab] = useState<TabId>('summary');
  const [detail, setDetail] = useState<CashPickupDisputeDetail | null>(null);
  const [history, setHistory] = useState<CashPickupDisputeHistory | null>(null);
  const [escalation, setEscalation] = useState<CashPickupDisputeEscalation | null>(null);
  const [evidence, setEvidence] = useState<CashPickupDisputeEvidenceItem[]>([]);
  const [activity, setActivity] = useState<CashPickupDisputeActivityItem[]>([]);
  const [events, setEvents] = useState<CashPickupDisputeAuditEvent[]>([]);
  const [audit, setAudit] = useState<CashPickupDisputeAuditEvent[]>([]);
  const [messages, setMessages] = useState<CashPickupDisputeConversationMessage[]>([]);
  const [conversationToken, setConversationToken] = useState<string | null>(null);
  const [auditToken, setAuditToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const [noteText, setNoteText] = useState('');
  const [correctionOf, setCorrectionOf] = useState<string | null>(null);
  const [noteClientId, setNoteClientId] = useState(() => createDisputeClientId('note'));
  const [findingCategory, setFindingCategory] = useState('');
  const [findingExplanation, setFindingExplanation] = useState('');
  const [findingEvidenceIds, setFindingEvidenceIds] = useState<string[]>([]);
  const [findingClientId, setFindingClientId] = useState(() =>
    createDisputeClientId('fnd')
  );
  const [nextState, setNextState] = useState<DisputeMutableInvestigationState>(
    'under_investigation'
  );
  const [stateReason, setStateReason] = useState('');
  const [selectedFindingId, setSelectedFindingId] = useState('');
  const [outcome, setOutcome] = useState<DisputeResolutionOutcome | ''>('');
  const [resolutionReason, setResolutionReason] = useState('');
  const [resolutionKey, setResolutionKey] = useState(() =>
    createDisputeClientId('res')
  );
  const [reauthReason, setReauthReason] = useState('');
  const [reauthKey, setReauthKey] = useState(() => createDisputeClientId('reauth'));
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [evidenceClientId, setEvidenceClientId] = useState(() =>
    createDisputeClientId('evd')
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMeta, setPreviewMeta] = useState<{
    fileName: string;
    contentType: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<'resolve' | 'reauth' | null>(null);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);

  const clearPreview = useCallback(() => {
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    setPreviewMeta(null);
  }, []);

  const loadAll = useCallback(async () => {
    if (!identity) {
      setError('The dispute identity is invalid.');
      setLoading(false);
      return;
    }
    requestIdRef.current += 1;
    const generation = requestIdRef.current;
    setLoading(true);
    setError(null);
    setDetail(null);
    setHistory(null);
    setEscalation(null);
    setEvidence([]);
    setActivity([]);
    setEvents([]);
    setAudit([]);
    setMessages([]);
    setConversationToken(null);
    setAuditToken(null);
    setConfirm(null);
    setConflictMessage(null);
    setNotice(null);
    clearPreview();
    try {
      const [
        detailResult,
        historyResult,
        escalationResult,
        evidenceResult,
        activityResult,
        eventsResult,
        auditResult,
        conversationResult,
      ] = await Promise.all([
        getCashPickupDispute(identity),
        getCashPickupDisputeHistory(identity),
        getCashPickupDisputeEscalation(identity),
        listCashPickupDisputeEvidence(identity, { pageSize: 50 }),
        listCashPickupDisputeActivity(identity, { pageSize: 50 }),
        listCashPickupDisputeEvents(identity, { pageSize: 50 }),
        listCashPickupDisputeAudit(identity, { pageSize: 50 }),
        listCashPickupDisputeConversation(identity, { pageSize: 50 }),
      ]);
      if (generation !== requestIdRef.current) return;
      if (
        !returnedDisputeIdentityMatches(identity, detailResult) ||
        !returnedDisputeIdentityMatches(identity, historyResult) ||
        !returnedDisputeIdentityMatches(identity, escalationResult)
      ) {
        throw disputeIdentityMismatchError();
      }
      setDetail(detailResult);
      setHistory(historyResult);
      setEscalation(escalationResult);
      setEvidence(evidenceResult.items);
      setActivity(activityResult.items);
      setEvents(eventsResult.events);
      setAudit(auditResult.events);
      setAuditToken(auditResult.nextPageToken);
      setMessages(conversationResult.messages);
      setConversationToken(conversationResult.nextPageToken);
      if (historyResult.findings[0]) {
        setSelectedFindingId(historyResult.findings[0].findingId);
      }
    } catch (err) {
      if (generation !== requestIdRef.current) return;
      setDetail(null);
      setHistory(null);
      setEscalation(null);
      setEvidence([]);
      setActivity([]);
      setEvents([]);
      setAudit([]);
      setMessages([]);
      setConversationToken(null);
      setAuditToken(null);
      setConfirm(null);
      setConflictMessage(null);
      setNotice(null);
      clearPreview();
      const mapped = mapDisputeCallableError(
        err,
        'The dispute details could not be loaded.'
      );
      setError(
        mapped.reason === 'dispute_identity_mismatch'
          ? DISPUTE_IDENTITY_MISMATCH_MESSAGE
          : mapped.message
      );
    } finally {
      if (generation === requestIdRef.current) setLoading(false);
    }
  }, [identity]);

  useEffect(() => {
    void loadAll();
    return () => {
      requestIdRef.current += 1;
      clearPreview();
    };
  }, [loadAll, sessionKey, clearPreview]);

  useEffect(() => {
    if (!previewUrl) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') clearPreview();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewUrl, clearPreview]);

  const selectedFinding = history?.findings.find(
    (item) => item.findingId === selectedFindingId
  );
  const eligibleOutcomes = useMemo(() => {
    if (!detail) return [];
    return eligibleResolutionOutcomes({
      findingCategory: selectedFinding?.category,
      financialRestrictionRemaining: detail.financialRestrictionRemaining,
      physicalCashUncertain: detail.physicalCashUncertain,
      electronicPaymentUncertain: detail.electronicPaymentUncertain,
    });
  }, [detail, selectedFinding]);

  const clearSensitiveDisputeState = () => {
    setDetail(null);
    setHistory(null);
    setEscalation(null);
    setEvidence([]);
    setActivity([]);
    setEvents([]);
    setAudit([]);
    setMessages([]);
    setConversationToken(null);
    setAuditToken(null);
    setConfirm(null);
    setConflictMessage(null);
    setNotice(null);
    clearPreview();
  };

  const handleMutationError = async (err: unknown) => {
    const mapped = mapDisputeCallableError(err, 'The action could not be completed.');
    if (mapped.reason === 'dispute_identity_mismatch') {
      clearSensitiveDisputeState();
      setError(DISPUTE_IDENTITY_MISMATCH_MESSAGE);
      return;
    }
    if (mapped.kind === 'unauthenticated' || mapped.kind === 'permission_denied') {
      clearSensitiveDisputeState();
      setError(mapped.message);
      return;
    }
    if (mapped.kind === 'conflict') {
      await loadAll();
      setConflictMessage(mapped.message);
      return;
    }
    setNotice(mapped.message);
  };

  const loadedIdentityMatches = () =>
    Boolean(identity && detail && returnedDisputeIdentityMatches(identity, detail));

  const submitNote = async () => {
    if (!identity || !detail || saving || !loadedIdentityMatches()) return;
    const invalid = validateNoteText(noteText);
    if (invalid) {
      setNotice(invalid);
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await submitCashPickupDisputeNote({
        ...identity,
        note: noteText.trim(),
        clientNoteId: noteClientId,
        correctionOf,
        expectedRevision: detail.revision,
      });
      setNoteText('');
      setCorrectionOf(null);
      setNoteClientId(createDisputeClientId('note'));
      await loadAll();
    } catch (err) {
      await handleMutationError(err);
    } finally {
      setSaving(false);
    }
  };

  const submitEvidence = async () => {
    if (!identity || !file || saving || !loadedIdentityMatches()) return;
    const invalid = validateEvidenceFile(file);
    if (invalid) {
      setFileError(invalid);
      return;
    }
    const fileName = sanitizeEvidenceFileName(file.name);
    if (!fileName) {
      setFileError('The file name is not supported.');
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const contentBase64 = await fileToBase64(file);
      const result = await registerCashPickupDisputeEvidence({
        ...identity,
        fileName,
        contentType: file.type,
        contentBase64,
        clientEvidenceId: evidenceClientId,
      });
      if (result.status !== 'available') {
        setNotice('Evidence was registered but is not yet available.');
      }
      setFile(null);
      setEvidenceClientId(createDisputeClientId('evd'));
      await loadAll();
    } catch (err) {
      await handleMutationError(err);
    } finally {
      setSaving(false);
    }
  };

  const previewEvidence = async (item: CashPickupDisputeEvidenceItem) => {
    if (!identity || !loadedIdentityMatches()) return;
    const generation = requestIdRef.current;
    if (item.status !== 'available') {
      setNotice('This evidence is not available for review.');
      return;
    }
    try {
      const content = await getCashPickupDisputeEvidenceContent(
        identity,
        item.evidenceId
      );
      if (generation !== requestIdRef.current) return;
      if (!content.contentBase64 || content.status !== 'available') {
        setNotice('This evidence is not available for review.');
        return;
      }
      clearPreview();
      const binary = atob(content.contentBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], {
        type: content.contentType || 'application/octet-stream',
      });
      setPreviewUrl(URL.createObjectURL(blob));
      setPreviewMeta({
        fileName: content.fileName || item.fileName || 'Evidence',
        contentType: content.contentType || '',
      });
    } catch (err) {
      if (generation !== requestIdRef.current) return;
      await handleMutationError(err);
    }
  };

  const submitFinding = async () => {
    if (!identity || !detail || saving || !loadedIdentityMatches()) return;
    const invalid = validateReasonText(findingExplanation, 'Explanation');
    if (invalid) {
      setNotice(invalid);
      return;
    }
    if (!findingCategory) {
      setNotice('Select a finding category.');
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await recordCashPickupDisputeFinding({
        ...identity,
        category: findingCategory,
        explanation: findingExplanation.trim(),
        clientFindingId: findingClientId,
        evidenceIds: findingEvidenceIds,
        exchangeAttemptId: findingRequiresExchangeAttempt(
          findingCategory,
          detail.exchangeAttemptId
        )
          ? detail.exchangeAttemptId
          : undefined,
        expectedRevision: detail.revision,
      });
      setFindingExplanation('');
      setFindingClientId(createDisputeClientId('fnd'));
      await loadAll();
    } catch (err) {
      await handleMutationError(err);
    } finally {
      setSaving(false);
    }
  };

  const submitState = async () => {
    if (!identity || !detail || saving || !loadedIdentityMatches()) return;
    const invalid = validateReasonText(stateReason);
    if (invalid) {
      setNotice(invalid);
      return;
    }
    if (!isMutableInvestigationState(nextState)) {
      setNotice('Select a supported investigation status.');
      return;
    }
    setSaving(true);
    try {
      await updateCashPickupDisputeInvestigationState({
        ...identity,
        investigationState: nextState,
        reason: stateReason.trim(),
        expectedRevision: detail.revision,
      });
      setStateReason('');
      await loadAll();
    } catch (err) {
      await handleMutationError(err);
    } finally {
      setSaving(false);
    }
  };

  const confirmResolve = async () => {
    if (!identity || !detail || saving || !loadedIdentityMatches()) return;
    const invalid = validateReasonText(resolutionReason);
    if (invalid || !selectedFindingId || !outcome) {
      setNotice(invalid || 'Select a finding and a resolution outcome.');
      return;
    }
    setSaving(true);
    try {
      const reviewedRevision = detail.revision;
      const fresh = await getCashPickupDispute(identity);
      if (!returnedDisputeIdentityMatches(identity, fresh)) {
        throw disputeIdentityMismatchError();
      }
      if (fresh.revision !== reviewedRevision) {
        setDetail(fresh);
        setConfirm(null);
        setConflictMessage(
          'This dispute changed. Review the latest details before submitting again.'
        );
        return;
      }
      setDetail(fresh);
      await resolveCashPickupDispute({
        ...identity,
        findingId: selectedFindingId,
        outcome,
        reason: resolutionReason.trim(),
        idempotencyKey: resolutionKey,
        expectedRevision: reviewedRevision,
        exchangeAttemptId: outcomeRequiresExchangeAttempt(
          outcome,
          fresh.exchangeAttemptId
        )
          ? fresh.exchangeAttemptId
          : undefined,
      });
      setConfirm(null);
      setResolutionReason('');
      setResolutionKey(createDisputeClientId('res'));
      await loadAll();
    } catch (err) {
      setConfirm(null);
      await handleMutationError(err);
    } finally {
      setSaving(false);
    }
  };

  const confirmReauth = async () => {
    if (
      !identity ||
      !detail ||
      !detail.exchangeAttemptId ||
      saving ||
      !loadedIdentityMatches()
    ) {
      return;
    }
    const invalid = validateReasonText(reauthReason);
    if (invalid) {
      setNotice(invalid);
      return;
    }
    setSaving(true);
    try {
      const reviewedRevision = detail.revision;
      const reviewedAttemptId = detail.exchangeAttemptId;
      const fresh = await getCashPickupDispute(identity);
      if (!returnedDisputeIdentityMatches(identity, fresh)) {
        throw disputeIdentityMismatchError();
      }
      if (
        fresh.revision !== reviewedRevision ||
        fresh.exchangeAttemptId !== reviewedAttemptId
      ) {
        setDetail(fresh);
        setConfirm(null);
        setConflictMessage(
          'This dispute changed. Review the latest details before submitting again.'
        );
        return;
      }
      setDetail(fresh);
      if (!fresh.exchangeAttemptId) {
        setNotice('The current cash exchange attempt is unavailable.');
        return;
      }
      await reauthorizeCashPickupCashExchange({
        ...identity,
        reason: reauthReason.trim(),
        idempotencyKey: reauthKey,
        expectedRevision: reviewedRevision,
        exchangeAttemptId: fresh.exchangeAttemptId,
      });
      setConfirm(null);
      setReauthReason('');
      setReauthKey(createDisputeClientId('reauth'));
      await loadAll();
    } catch (err) {
      setConfirm(null);
      await handleMutationError(err);
    } finally {
      setSaving(false);
    }
  };

  const loadMoreConversation = async () => {
    if (!identity || !conversationToken || !loadedIdentityMatches()) return;
    const generation = requestIdRef.current;
    try {
      const page = await listCashPickupDisputeConversation(identity, {
        pageSize: 50,
        pageToken: conversationToken,
      });
      if (generation !== requestIdRef.current) return;
      setMessages((prev) => [...prev, ...page.messages]);
      setConversationToken(page.nextPageToken);
    } catch (err) {
      if (generation !== requestIdRef.current) return;
      await handleMutationError(err);
    }
  };

  const loadMoreAudit = async () => {
    if (!identity || !auditToken || !loadedIdentityMatches()) return;
    const generation = requestIdRef.current;
    try {
      const page = await listCashPickupDisputeAudit(identity, {
        pageSize: 50,
        pageToken: auditToken,
      });
      if (generation !== requestIdRef.current) return;
      setAudit((prev) => [...prev, ...page.events]);
      setAuditToken(page.nextPageToken);
    } catch (err) {
      if (generation !== requestIdRef.current) return;
      await handleMutationError(err);
    }
  };

  if (!identity) {
    return (
      <div className="m-4 rounded-2xl border border-gray-100 bg-white p-6 text-sm text-gray-600 sm:m-6">
        The dispute identity is invalid.{' '}
        <Link className="font-semibold text-[#0D93AA]" to={queuePath}>
          Back to Dispute Queue
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <p className="p-4 text-xs font-medium text-gray-500 sm:p-6">Loading dispute…</p>
    );
  }

  if (error || !detail) {
    return (
      <div className="m-4 space-y-3 rounded-2xl border border-gray-100 bg-white p-6 sm:m-6">
        <p className="text-sm text-red-700">{error || 'The dispute is unavailable.'}</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadAll()}
            className="rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white"
          >
            Refresh
          </button>
          <Link className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold" to={queuePath}>
            Back to Dispute Queue
          </Link>
          {error === 'Your session has expired. Sign in again.' ? (
            <Link className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold" to="/login">
              Sign in again
            </Link>
          ) : null}
        </div>
      </div>
    );
  }

  const resolved = detail.investigationState === 'resolved';

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link className="text-xs font-semibold text-[#0D93AA]" to={queuePath}>
          Back to dispute queue
        </Link>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold"
        >
          Refresh
        </button>
      </div>

      <div>
        <h1 className="break-words text-lg font-bold leading-snug text-[#102025]">
          Dispute details
        </h1>
        <p className="mt-1 break-all text-xs font-semibold text-gray-600">
          {displayOrDash(detail.publicRequestReference)}
        </p>
        <p className="break-all text-xs text-gray-500">{detail.disputeId}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Fact label="Administrative status">
          {investigationStateLabel(detail.investigationState)}
        </Fact>
        <Fact label="Financial recovery">
          {financialRestrictionLabel(detail.financialRestrictionRemaining)}
        </Fact>
        <Fact label="Physical cash">
          {cashRecoveryStateLabel(detail.cashRecoveryState)}
        </Fact>
        <Fact label="Electronic payment">
          {paymentLockStatusLabel(detail.paymentLockStatus)}
        </Fact>
        <Fact label="Escalation">
          {escalationStatusLabel({
            escalated: detail.escalated,
            escalationDeadlineAtIso: detail.escalationDeadlineAtIso,
          })}
        </Fact>
        <Fact label="Financial transaction">
          {detail.transactionCompleted ? 'Completed' : 'Not completed'}
        </Fact>
      </div>

      {detail.investigationState === 'resolved' &&
      detail.financialRestrictionRemaining ? (
        <p className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
          Administrative resolution is recorded. The financial transaction is not
          completed and a financial restriction remains.
        </p>
      ) : null}

      {conflictMessage ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          {conflictMessage}
        </div>
      ) : null}

      {notice ? (
        <p className="rounded-xl border border-red-100 bg-red-50 p-3 text-xs text-red-700">
          {notice}
        </p>
      ) : null}

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Dispute sections">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold ${
              tab === item.id
                ? 'bg-[#0D93AA] text-white'
                : 'border border-gray-200 bg-white text-[#102025]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'summary' ? (
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 xl:grid-cols-3">
          <Fact label="Dispute reference">{detail.disputeId}</Fact>
          <Fact label="Public request reference">
            {displayOrDash(detail.publicRequestReference)}
          </Fact>
          <Fact label="Customer ID">{detail.customerId}</Fact>
          <Fact label="Original issue category">
            {issueReasonLabel(detail.originalIssueReason)}
          </Fact>
          <Fact label="Original issue reason">{issueReasonLabel(detail.originalIssueReason)}</Fact>
          <Fact label="Reporting party">{reportingPartyLabel(detail.reportingParty)}</Fact>
          <Fact label="Opened">{formatDisputeTime(detail.openedAtIso)}</Fact>
          <Fact label="Escalation deadline">
            {formatDisputeTime(detail.escalationDeadlineAtIso)}
          </Fact>
          <Fact label="Current administrative status">
            {investigationStateLabel(detail.investigationState)}
          </Fact>
          <Fact label="Current financial restrictions">
            {financialRestrictionLabel(detail.financialRestrictionRemaining)}
          </Fact>
          <Fact label="Revision">{detail.revision}</Fact>
        </div>
      ) : null}

      {tab === 'transaction' ? (
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 xl:grid-cols-3">
          <Fact label="Service type">{transactionTypeLabel(detail.transactionType)}</Fact>
          <Fact label="Cash Pickup service">Cash Pickup</Fact>
          <Fact label="Provider">
            <span className="inline-flex items-center gap-2">
              {detail.providerCode ? (
                <ProviderLogo
                  vendorCode={detail.providerCode}
                  vendorName={detail.providerName || undefined}
                />
              ) : null}
              {displayOrDash(detail.providerName)}
            </span>
          </Fact>
          <Fact label="Transaction amount">
            {formatDisputeAmountNgwee(detail.principalAmountNgwee)}
          </Fact>
          <Fact label="Reservation Fee">
            {formatDisputeAmountNgwee(detail.reservationFeeNgwee)}
          </Fact>
          <Fact label="Service location">{displayOrDash(detail.serviceLocation)}</Fact>
          <Fact label="Opened">{formatDisputeTime(detail.openedAtIso)}</Fact>
          <Fact label="Current transaction status">
            {detail.transactionCompleted ? 'Completed' : 'Not completed'}
          </Fact>
          <Fact label="Pending verification">
            {pendingVerificationLabel(detail.pendingVerificationState)}
          </Fact>
        </div>
      ) : null}

      {tab === 'customer' ? (
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          <Fact label="Customer ID">{detail.customerId}</Fact>
          <Fact label="Request ID">{detail.requestId}</Fact>
        </div>
      ) : null}

      {tab === 'agent' ? (
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 xl:grid-cols-3">
          <Fact label="Agent name">{displayOrDash(detail.responsibleAgentName)}</Fact>
          <Fact label="Agent ID">{displayOrDash(detail.responsibleAgentId)}</Fact>
          <Fact label="Business">{displayOrDash(detail.businessName)}</Fact>
          <Fact label="Store">{displayOrDash(detail.storeName)}</Fact>
          <Fact label="Booth">{displayOrDash(detail.boothName)}</Fact>
          <Fact label="Service location">{displayOrDash(detail.serviceLocation)}</Fact>
        </div>
      ) : null}

      {tab === 'financial' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 xl:grid-cols-3">
            <Fact label="Payment initiation">
              {ackLabel(detail.paymentInitiatedAtIso)}
            </Fact>
            <Fact label="Payment submission">{ackLabel(detail.paymentReportedAtIso)}</Fact>
            <Fact label="Agent electronic receipt">
              {ackLabel(detail.agentElectronicReceiptAckAtIso)}
            </Fact>
            <Fact label="Customer electronic receipt">
              {ackLabel(detail.customerElectronicReceiptAckAtIso)}
            </Fact>
            <Fact label="Agent physical cash receipt">
              {ackLabel(detail.agentPhysicalCashReceiptAckAtIso)}
            </Fact>
            <Fact label="Agent physical cash handover">
              {ackLabel(detail.agentPhysicalCashHandoverAckAtIso)}
            </Fact>
            <Fact label="Customer physical cash acknowledgement">
              {ackLabel(detail.customerPhysicalCashReceiptAckAtIso)}
            </Fact>
            <Fact label="Payment lock">
              {paymentLockStatusLabel(detail.paymentLockStatus)}
            </Fact>
            <Fact label="Current cash exchange attempt">
              {displayOrDash(detail.exchangeAttemptId)}
            </Fact>
            <Fact label="Current recovery state">
              {cashRecoveryStateLabel(detail.cashRecoveryState)}
            </Fact>
            <Fact label="Physical cash uncertainty">
              {detail.physicalCashUncertain ? 'Uncertain' : 'Not uncertain'}
            </Fact>
            <Fact label="Electronic payment uncertainty">
              {detail.electronicPaymentUncertain ? 'Uncertain' : 'Not uncertain'}
            </Fact>
          </div>
          {detail.previousAttempts.length > 0 ? (
            <div className="rounded-2xl border border-gray-100 bg-white p-4">
              <h2 className="text-sm font-bold text-[#102025]">
                Previous cash exchange attempts
              </h2>
              <ul className="mt-2 space-y-2 text-xs text-gray-600">
                {detail.previousAttempts.map((attempt) => (
                  <li key={attempt.attemptId}>
                    {attempt.attemptId} · {cashRecoveryStateLabel(attempt.state)} ·{' '}
                    {formatDisputeTime(attempt.windowOpenedAtIso)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === 'investigation' ? (
        <div className="space-y-4">
          <section className="rounded-2xl border border-gray-100 bg-white p-4">
            <h2 className="text-sm font-bold text-[#102025]">Investigation notes</h2>
            <ul className="mt-3 space-y-3">
              {(history?.notes ?? []).map((note) => (
                <li key={note.id} className="rounded-xl border border-gray-100 p-3 text-xs">
                  <p className="font-semibold text-[#102025]">
                    {administrativeRoleLabel(note.authorRole)} ·{' '}
                    {formatDisputeTime(note.recordedAtIso)}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-gray-700">{note.content}</p>
                  {note.correctionOf ? (
                    <p className="mt-1 text-gray-500">
                      Correction of {note.correctionOf}
                    </p>
                  ) : (
                    <button
                      type="button"
                      className="mt-2 font-semibold text-[#0D93AA]"
                      onClick={() => setCorrectionOf(note.noteId)}
                    >
                      Add correction
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <label className="mt-3 block text-xs font-semibold text-[#102025]">
              {correctionOf ? `Correction of ${correctionOf}` : 'Add investigation note'}
              <textarea
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                rows={4}
                maxLength={DISPUTE_NOTE_MAX}
                value={noteText}
                onChange={(event) => setNoteText(event.target.value)}
              />
            </label>
            <p className="mt-1 text-[11px] text-gray-500">
              {noteText.trim().length}/{DISPUTE_NOTE_MAX}
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={() => void submitNote()}
              className="mt-2 rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              Submit note
            </button>
          </section>

          <section className="rounded-2xl border border-gray-100 bg-white p-4">
            <h2 className="text-sm font-bold text-[#102025]">Supporting evidence</h2>
            <ul className="mt-3 space-y-2 text-xs">
              {evidence.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-100 p-3"
                >
                  <div>
                    <p className="font-semibold text-[#102025]">
                      {displayOrDash(item.fileName)}
                    </p>
                    <p className="text-gray-500">
                      {administrativeRoleLabel(item.uploaderRole)} ·{' '}
                      {formatDisputeTime(item.recordedAtIso)} ·{' '}
                      {evidenceStatusLabel(item.status)}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="font-semibold text-[#0D93AA]"
                    onClick={() => void previewEvidence(item)}
                  >
                    Review
                  </button>
                </li>
              ))}
            </ul>
            <label className="mt-3 block text-xs font-semibold text-[#102025]">
              Select file
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                className="mt-1 block w-full text-xs"
                onChange={(event) => {
                  const next = event.target.files?.[0] ?? null;
                  setFile(next);
                  setFileError(next ? validateEvidenceFile(next) : null);
                }}
              />
            </label>
            {file ? (
              <p className="mt-2 text-xs text-gray-600">
                {file.name} · {file.type || 'Unknown type'} · {file.size} bytes
              </p>
            ) : null}
            {fileError ? <p className="mt-1 text-xs text-red-700">{fileError}</p> : null}
            <button
              type="button"
              disabled={saving || !file || Boolean(fileError)}
              onClick={() => void submitEvidence()}
              className="mt-2 rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              Upload evidence
            </button>
          </section>

          <section className="rounded-2xl border border-gray-100 bg-white p-4">
            <h2 className="text-sm font-bold text-[#102025]">Investigation findings</h2>
            <ul className="mt-3 space-y-2 text-xs">
              {(history?.findings ?? []).map((finding) => (
                <li key={finding.id} className="rounded-xl border border-gray-100 p-3">
                  <p className="font-semibold text-[#102025]">
                    {findingCategoryLabel(finding.category)}
                  </p>
                  <p className="mt-1 text-gray-700">{finding.explanation}</p>
                  <p className="mt-1 text-gray-500">
                    {administrativeRoleLabel(finding.actorRole)} ·{' '}
                    {formatDisputeTime(finding.recordedAtIso)}
                  </p>
                </li>
              ))}
            </ul>
            {!resolved ? (
              <>
                <label className="mt-3 block text-xs font-semibold text-[#102025]">
                  Finding category
                  <select
                    className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                    value={findingCategory}
                    onChange={(event) => setFindingCategory(event.target.value)}
                  >
                    <option value="">Select a finding</option>
                    {eligibleFindingCategories(detail.transactionType).map((category) => (
                      <option key={category} value={category}>
                        {findingCategoryLabel(category)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="mt-3 block text-xs font-semibold text-[#102025]">
                  Explanation
                  <textarea
                    className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                    rows={3}
                    maxLength={DISPUTE_REASON_MAX}
                    value={findingExplanation}
                    onChange={(event) => setFindingExplanation(event.target.value)}
                  />
                </label>
                <p className="mt-1 text-[11px] text-gray-500">
                  {findingExplanation.trim().length}/{DISPUTE_REASON_MAX}
                </p>
                {evidence.length > 0 ? (
                  <fieldset className="mt-3 text-xs">
                    <legend className="font-semibold text-[#102025]">
                      Related supporting evidence
                    </legend>
                    {evidence.map((item) => (
                      <label key={item.evidenceId} className="mt-1 flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={findingEvidenceIds.includes(item.evidenceId)}
                          onChange={(event) =>
                            setFindingEvidenceIds((prev) =>
                              event.target.checked
                                ? [...prev, item.evidenceId]
                                : prev.filter((id) => id !== item.evidenceId)
                            )
                          }
                        />
                        {displayOrDash(item.fileName)}
                      </label>
                    ))}
                  </fieldset>
                ) : null}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void submitFinding()}
                  className="mt-2 rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Record finding
                </button>
              </>
            ) : null}
          </section>

          {!resolved ? (
            <section className="rounded-2xl border border-gray-100 bg-white p-4">
              <h2 className="text-sm font-bold text-[#102025]">
                Investigation status
              </h2>
              <label className="mt-3 block text-xs font-semibold text-[#102025]">
                Status
                <select
                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                  value={nextState}
                  onChange={(event) =>
                    setNextState(event.target.value as DisputeMutableInvestigationState)
                  }
                >
                  {DISPUTE_MUTABLE_INVESTIGATION_STATES.map((state) => (
                    <option key={state} value={state}>
                      {investigationStateLabel(state)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="mt-3 block text-xs font-semibold text-[#102025]">
                Status change reason
                <textarea
                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                  rows={3}
                  maxLength={DISPUTE_REASON_MAX}
                  value={stateReason}
                  onChange={(event) => setStateReason(event.target.value)}
                />
              </label>
              <button
                type="button"
                disabled={saving}
                onClick={() => void submitState()}
                className="mt-2 rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                Update investigation status
              </button>
            </section>
          ) : null}

          <section className="rounded-2xl border border-gray-100 bg-white p-4">
            <h2 className="text-sm font-bold text-[#102025]">Final dispute resolution</h2>
            {history?.resolution ? (
              <div className="mt-3 space-y-1 text-xs text-gray-700">
                <p>{resolutionOutcomeLabel(history.resolution.outcome)}</p>
                <p>{displayOrDash(history.resolution.reason)}</p>
                <p>
                  {administrativeRoleLabel(history.resolution.actorRole)} ·{' '}
                  {formatDisputeTime(history.resolution.recordedAtIso)}
                </p>
                {detail.financialRestrictionRemaining ? (
                  <p className="font-semibold text-amber-900">
                    Financial restriction remains. The financial transaction is not
                    completed.
                  </p>
                ) : null}
              </div>
            ) : (
              <>
                <label className="mt-3 block text-xs font-semibold text-[#102025]">
                  Finding
                  <select
                    className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                    value={selectedFindingId}
                    onChange={(event) => setSelectedFindingId(event.target.value)}
                  >
                    <option value="">Select a recorded finding</option>
                    {(history?.findings ?? []).map((finding) => (
                      <option key={finding.findingId} value={finding.findingId}>
                        {findingCategoryLabel(finding.category)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="mt-3 block text-xs font-semibold text-[#102025]">
                  Outcome
                  <select
                    className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                    value={outcome}
                    onChange={(event) =>
                      setOutcome(event.target.value as DisputeResolutionOutcome | '')
                    }
                  >
                    <option value="">Select an outcome</option>
                    {eligibleOutcomes.map((item) => (
                      <option key={item} value={item}>
                        {resolutionOutcomeLabel(item)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="mt-3 block text-xs font-semibold text-[#102025]">
                  Resolution reason
                  <textarea
                    className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                    rows={3}
                    maxLength={DISPUTE_REASON_MAX}
                    value={resolutionReason}
                    onChange={(event) => setResolutionReason(event.target.value)}
                  />
                </label>
                {outcome ? (
                  <p className="mt-2 text-xs font-semibold text-amber-900">
                    {remainingRestrictionAfterOutcome(outcome)
                      ? 'A financial restriction will remain after this resolution.'
                      : 'This outcome is available only when no financial uncertainty remains.'}{' '}
                    Recording a resolution does not complete the financial transaction.
                  </p>
                ) : null}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    const invalid = validateReasonText(resolutionReason);
                    if (invalid || !selectedFindingId || !outcome) {
                      setNotice(invalid || 'Select a finding and a resolution outcome.');
                      return;
                    }
                    setNotice(null);
                    setConfirm('resolve');
                  }}
                  className="mt-2 rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Review final resolution
                </button>
              </>
            )}
          </section>

          {canShowCashReauthorization(detail) ? (
            <section className="rounded-2xl border border-gray-100 bg-white p-4">
              <h2 className="text-sm font-bold text-[#102025]">
                Separate cash reauthorization
              </h2>
              <p className="mt-2 text-xs text-gray-600">
                This authorization permits one new eligible exchange opportunity. Cash
                has not been exchanged. The assigned Agent must still open the new
                physical exchange window, and the Customer must still follow the
                protected handover instruction flow.
              </p>
              <label className="mt-3 block text-xs font-semibold text-[#102025]">
                Reauthorization reason
                <textarea
                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                  rows={3}
                  maxLength={DISPUTE_REASON_MAX}
                  value={reauthReason}
                  onChange={(event) => setReauthReason(event.target.value)}
                />
              </label>
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirm('reauth')}
                className="mt-2 rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                Review cash reauthorization
              </button>
            </section>
          ) : null}

          {history?.reauthorization ? (
            <p className="text-xs text-gray-600">
              Cash reauthorization {history.reauthorization.reauthorizationId}{' '}
              {history.reauthorization.consumed ? 'has been consumed' : 'is recorded'}.
            </p>
          ) : null}
        </div>
      ) : null}

      {tab === 'conversation' ? (
        <div className="space-y-3 rounded-2xl border border-gray-100 bg-white p-4">
          {messages.length === 0 ? (
            <p className="text-xs text-gray-500">No conversation messages are available.</p>
          ) : (
            messages.map((message) => (
              <div
                key={message.messageId}
                className={`max-w-xl rounded-xl p-3 text-xs ${
                  message.senderRole === 'customer'
                    ? 'bg-gray-50'
                    : 'ml-auto bg-[#0D93AA]/10'
                }`}
              >
                <p className="font-semibold text-[#102025]">
                  {message.senderRole === 'customer' ? 'Customer' : 'Agent'} ·{' '}
                  {formatDisputeTime(message.createdAt)}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-gray-700">{message.text}</p>
              </div>
            ))
          )}
          {conversationToken ? (
            <button
              type="button"
              onClick={() => void loadMoreConversation()}
              className="text-xs font-semibold text-[#0D93AA]"
            >
              Load older messages
            </button>
          ) : null}
        </div>
      ) : null}

      {tab === 'escalation' ? (
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 xl:grid-cols-3">
          <Fact label="Original opening time">
            {formatDisputeTime(escalation?.openedAtIso || detail.openedAtIso)}
          </Fact>
          <Fact label="Escalation deadline">
            {formatDisputeTime(
              escalation?.escalationDeadlineAtIso || detail.escalationDeadlineAtIso
            )}
          </Fact>
          <Fact label="Escalation status">
            {escalationStatusLabel({
              escalated: escalation?.escalated ?? detail.escalated,
              escalationDeadlineAtIso:
                escalation?.escalationDeadlineAtIso || detail.escalationDeadlineAtIso,
            })}
          </Fact>
          <Fact label="Actual escalation timestamp">
            {formatDisputeTime(escalation?.escalatedAtIso)}
          </Fact>
          <Fact label="Current financial restriction">
            {financialRestrictionLabel(detail.financialRestrictionRemaining)}
          </Fact>
          <Fact label="Current investigation status">
            {investigationStateLabel(
              escalation?.investigationState || detail.investigationState
            )}
          </Fact>
        </div>
      ) : null}

      {tab === 'audit' ? (
        <div className="space-y-4">
          <section className="rounded-2xl border border-gray-100 bg-white p-4">
            <h2 className="text-sm font-bold text-[#102025]">Administrative activity</h2>
            <ul className="mt-2 space-y-2 text-xs text-gray-700">
              {activity.map((item) => (
                <li key={item.id} className="break-words">
                  {auditEventTypeLabel(item.type)}
                  {item.actorUid ? ` · ${item.actorUid}` : ''} ·{' '}
                  {formatDisputeTime(item.recordedAtIso)}
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-2xl border border-gray-100 bg-white p-4">
            <h2 className="text-sm font-bold text-[#102025]">Transaction event timeline</h2>
            <ul className="mt-2 space-y-2 text-xs text-gray-700">
              {events.map((item) => (
                <li key={item.id} className="break-words">
                  {auditEventTypeLabel(item.eventType)} ·{' '}
                  {administrativeRoleLabel(item.actorRole)} ·{' '}
                  {formatDisputeTime(item.recordedAtIso)}
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-2xl border border-gray-100 bg-white p-4">
            <h2 className="text-sm font-bold text-[#102025]">Permanent audit history</h2>
            <ul className="mt-2 space-y-2 text-xs text-gray-700">
              {audit.map((item) => (
                <li key={item.id} className="break-words">
                  {auditEventTypeLabel(item.eventType)} ·{' '}
                  {administrativeRoleLabel(item.actorRole)} ·{' '}
                  {formatDisputeTime(item.recordedAtIso)}
                  {item.reason ? ` · ${auditReasonLabel(item.reason)}` : ''}
                </li>
              ))}
            </ul>
            {auditToken ? (
              <button
                type="button"
                onClick={() => void loadMoreAudit()}
                className="mt-2 text-xs font-semibold text-[#0D93AA]"
              >
                Load older history
              </button>
            ) : null}
          </section>
        </div>
      ) : null}

      {confirm === 'resolve' && detail ? (
        <CashPickupConfirmDialog
          title="Confirm final dispute resolution"
          confirmLabel="Record resolution"
          details={[
            { label: 'Dispute reference', value: detail.disputeId },
            {
              label: 'Public request reference',
              value: displayOrDash(detail.publicRequestReference),
            },
            { label: 'Transaction type', value: transactionTypeLabel(detail.transactionType) },
            {
              label: 'Amount',
              value: formatDisputeAmountNgwee(detail.principalAmountNgwee),
            },
            {
              label: 'Responsible Agent',
              value: displayOrDash(detail.responsibleAgentName),
            },
            {
              label: 'Finding',
              value: findingCategoryLabel(selectedFinding?.category),
            },
            { label: 'Outcome', value: resolutionOutcomeLabel(outcome) },
            { label: 'Reason', value: resolutionReason.trim() },
            {
              label: 'Financial restriction after resolution',
              value: remainingRestrictionAfterOutcome(
                (outcome || 'uncertainty_remains_investigation_required') as DisputeResolutionOutcome
              )
                ? 'Restriction remains'
                : 'No remaining restriction only if financial uncertainty is cleared',
            },
          ]}
          guidance="This records an administrative resolution. It does not complete the financial transaction, move wallet balances, capture or release a Reservation Fee, or start a cash exchange."
          saving={saving}
          conflictMessage={conflictMessage}
          onCancel={() => {
            setConfirm(null);
            setConflictMessage(null);
          }}
          onConfirm={() => void confirmResolve()}
          onReload={() => {
            setConflictMessage(null);
            void loadAll();
          }}
        />
      ) : null}

      {confirm === 'reauth' && detail ? (
        <CashPickupConfirmDialog
          title="Confirm cash reauthorization"
          confirmLabel="Authorize one exchange opportunity"
          details={[
            { label: 'Dispute reference', value: detail.disputeId },
            {
              label: 'Public request reference',
              value: displayOrDash(detail.publicRequestReference),
            },
            {
              label: 'Amount',
              value: formatDisputeAmountNgwee(detail.principalAmountNgwee),
            },
            { label: 'Transaction type', value: transactionTypeLabel(detail.transactionType) },
            {
              label: 'Responsible Agent',
              value: displayOrDash(detail.responsibleAgentName),
            },
            {
              label: 'Previous exchange attempt',
              value: displayOrDash(detail.exchangeAttemptId),
            },
            {
              label: 'Recorded finding',
              value: findingCategoryLabel(detail.latestFindingCategory),
            },
            { label: 'Reason', value: reauthReason.trim() },
          ]}
          guidance="This authorization permits one new eligible exchange opportunity. Cash has not already been exchanged."
          saving={saving}
          conflictMessage={conflictMessage}
          onCancel={() => {
            setConfirm(null);
            setConflictMessage(null);
          }}
          onConfirm={() => void confirmReauth()}
          onReload={() => {
            setConflictMessage(null);
            void loadAll();
          }}
        />
      ) : null}

      {previewUrl && previewMeta ? (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="evidence-preview-title"
        >
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-lg">
            <div className="flex items-start justify-between gap-3 border-b border-gray-100 p-4">
              <p id="evidence-preview-title" className="break-all text-sm font-bold text-[#102025]">
                {previewMeta.fileName}
              </p>
              <button
                type="button"
                className="shrink-0 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold"
                onClick={clearPreview}
              >
                Close preview
              </button>
            </div>
            <div className="overflow-auto p-4">
              {previewMeta.contentType.startsWith('image/') ? (
                <img
                  src={previewUrl}
                  alt={previewMeta.fileName}
                  className="mx-auto max-h-[70vh] max-w-full rounded-lg"
                />
              ) : (
                <iframe
                  title={previewMeta.fileName}
                  src={previewUrl}
                  className="h-[70vh] w-full rounded-lg border"
                />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
