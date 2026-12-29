import { httpsCallable } from 'firebase/functions';
import {
  disputeIdentityMismatchError,
  mapDisputeCallableError,
  returnedDisputeIdentityMatches,
} from '../auth/cashPickupDisputes';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  CashPickupDisputeActivityItem,
  CashPickupDisputeAuditEvent,
  CashPickupDisputeConversationMessage,
  CashPickupDisputeCounts,
  CashPickupDisputeDetail,
  CashPickupDisputeEscalation,
  CashPickupDisputeEvidenceContent,
  CashPickupDisputeEvidenceItem,
  CashPickupDisputeFinding,
  CashPickupDisputeHistory,
  CashPickupDisputeIdentity,
  CashPickupDisputeListFilters,
  CashPickupDisputeListItem,
  CashPickupDisputeListResponse,
  CashPickupDisputeNote,
  DisputeCallableError,
  RecordDisputeFindingResult,
  ReauthorizeCashExchangeResult,
  RegisterDisputeEvidenceResult,
  ResolveDisputeResult,
  SubmitDisputeNoteResult,
  UpdateDisputeInvestigationStateResult,
} from '../types/cashPickupDisputes';
import {
  DISPUTE_PAGE_SIZE_DEFAULT,
  DISPUTE_PAGE_SIZE_MAX,
} from '../types/cashPickupDisputes';

async function invokeCallable(name: string, payload: unknown): Promise<unknown> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message: 'Dispute records are unavailable.',
    } satisfies DisputeCallableError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Your session has expired. Sign in again.',
    } satisfies DisputeCallableError;
  }
  const callable = httpsCallable(getFirebaseFunctions(), name);
  const result = await callable(payload);
  return result.data;
}

function asObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function readNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function readBoolean(value: unknown): boolean {
  return value === true;
}

function clampPageSize(pageSize: number | undefined): number {
  if (typeof pageSize !== 'number' || !Number.isFinite(pageSize)) {
    return DISPUTE_PAGE_SIZE_DEFAULT;
  }
  return Math.min(DISPUTE_PAGE_SIZE_MAX, Math.max(1, Math.trunc(pageSize)));
}

function optionalString(value: string | null | undefined): string | undefined {
  const text = (value || '').trim();
  return text ? text : undefined;
}

function parseListItem(value: unknown): CashPickupDisputeListItem | null {
  const row = asObject(value);
  if (!row) return null;
  const disputeId = readString(row.disputeId);
  const requestId = readString(row.requestId);
  const customerId = readString(row.customerId);
  const transactionType = row.transactionType;
  const investigationState = row.investigationState;
  if (
    !disputeId ||
    !requestId ||
    !customerId ||
    (transactionType !== 'deposit' && transactionType !== 'withdrawal') ||
    typeof investigationState !== 'string'
  ) {
    return null;
  }
  return {
    disputeId,
    publicRequestReference: readString(row.publicRequestReference),
    requestId,
    customerId,
    originalIssueOperationId: readString(row.originalIssueOperationId),
    pendingEpisodeRef: readString(row.pendingEpisodeRef) || '',
    pendingEpisodeCount: readNumber(row.pendingEpisodeCount) ?? 0,
    responsibleAgentId: readString(row.responsibleAgentId),
    responsibleAgentName: readString(row.responsibleAgentName),
    businessId: readString(row.businessId),
    businessName: readString(row.businessName),
    storeId: readString(row.storeId),
    storeName: readString(row.storeName),
    boothId: readString(row.boothId),
    boothName: readString(row.boothName),
    serviceLocation: readString(row.serviceLocation),
    transactionType,
    providerCode: readString(row.providerCode),
    providerName: readString(row.providerName),
    principalAmountNgwee: readNumber(row.principalAmountNgwee) ?? 0,
    reservationFeeNgwee: readNumber(row.reservationFeeNgwee),
    originalIssueCategory: readString(row.originalIssueCategory),
    originalIssueReason: readString(row.originalIssueReason) || '',
    reportingParty: readString(row.reportingParty) || '',
    openedAtIso: readString(row.openedAtIso) || '',
    escalationDeadlineAtIso: readString(row.escalationDeadlineAtIso) || '',
    investigationState: investigationState as CashPickupDisputeListItem['investigationState'],
    escalated: readBoolean(row.escalated),
    escalatedAtIso: readString(row.escalatedAtIso),
    financialRestrictionRemaining: readBoolean(row.financialRestrictionRemaining),
    physicalCashUncertain: readBoolean(row.physicalCashUncertain),
    electronicPaymentUncertain: readBoolean(row.electronicPaymentUncertain),
    cashReauthorizationEligible: readBoolean(row.cashReauthorizationEligible),
    transactionCompleted: readBoolean(row.transactionCompleted),
    paymentLockStatus: readString(row.paymentLockStatus),
    cashRecoveryState: readString(row.cashRecoveryState),
    exchangeAttemptId: readString(row.exchangeAttemptId),
    latestFindingCategory: readString(row.latestFindingCategory),
    latestFindingId: readString(row.latestFindingId),
    resolutionOutcome: (readString(row.resolutionOutcome) as CashPickupDisputeListItem['resolutionOutcome']) ?? null,
    resolutionActorUid: readString(row.resolutionActorUid),
    resolutionActorRole: readString(row.resolutionActorRole),
    resolutionAtIso: readString(row.resolutionAtIso),
    resolutionReason: readString(row.resolutionReason),
    resolutionIdempotencyKey: readString(row.resolutionIdempotencyKey),
    reauthorizationId: readString(row.reauthorizationId),
    reauthorizationConsumed: readBoolean(row.reauthorizationConsumed),
    reauthorizationIdempotencyKey: readString(row.reauthorizationIdempotencyKey),
    reauthorizationActorUid: readString(row.reauthorizationActorUid),
    revision: readNumber(row.revision) ?? 0,
    historicalProjection: readBoolean(row.historicalProjection),
    escalationClosed: readBoolean(row.escalationClosed),
    resolutionPayloadHash: readString(row.resolutionPayloadHash),
  };
}

function parseAttempt(value: unknown) {
  const row = asObject(value);
  if (!row || !readString(row.attemptId)) return null;
  return {
    attemptId: readString(row.attemptId) as string,
    attemptSequence: readNumber(row.attemptSequence) ?? 0,
    kind: readString(row.kind) || '',
    state: readString(row.state) || '',
    windowOpenedAtIso: readString(row.windowOpenedAtIso),
    acknowledgedAtIso: readString(row.acknowledgedAtIso),
    reauthorizationId: readString(row.reauthorizationId),
  };
}

function parseDetail(value: unknown): CashPickupDisputeDetail | null {
  const row = asObject(value);
  if (!row) return null;
  const disputeId = readString(row.disputeId);
  const requestId = readString(row.requestId);
  const customerId = readString(row.customerId);
  const transactionType = row.transactionType;
  const investigationState = row.investigationState;
  if (
    !disputeId ||
    !requestId ||
    !customerId ||
    (transactionType !== 'deposit' && transactionType !== 'withdrawal') ||
    typeof investigationState !== 'string'
  ) {
    return null;
  }
  const attempts = Array.isArray(row.previousAttempts)
    ? row.previousAttempts.map(parseAttempt).filter((item) => item !== null)
    : [];
  return {
    publicRequestReference: readString(row.publicRequestReference),
    disputeId,
    requestId,
    customerId,
    responsibleAgentId: readString(row.responsibleAgentId),
    responsibleAgentName: readString(row.responsibleAgentName),
    businessId: readString(row.businessId),
    businessName: readString(row.businessName),
    storeId: readString(row.storeId),
    storeName: readString(row.storeName),
    boothId: readString(row.boothId),
    boothName: readString(row.boothName),
    serviceLocation: readString(row.serviceLocation),
    transactionType,
    providerCode: readString(row.providerCode),
    providerName: readString(row.providerName),
    principalAmountNgwee: readNumber(row.principalAmountNgwee) ?? 0,
    reservationFeeNgwee: readNumber(row.reservationFeeNgwee),
    openedAtIso: readString(row.openedAtIso) || '',
    originalIssueReason: readString(row.originalIssueReason) || '',
    reportingParty: readString(row.reportingParty) || '',
    paymentLockStatus: readString(row.paymentLockStatus),
    paymentInitiatedAtIso: readString(row.paymentInitiatedAtIso),
    paymentReportedAtIso: readString(row.paymentReportedAtIso),
    agentElectronicReceiptAckAtIso: readString(row.agentElectronicReceiptAckAtIso),
    agentPhysicalCashReceiptAckAtIso: readString(row.agentPhysicalCashReceiptAckAtIso),
    agentPhysicalCashHandoverAckAtIso: readString(row.agentPhysicalCashHandoverAckAtIso),
    customerPhysicalCashReceiptAckAtIso: readString(row.customerPhysicalCashReceiptAckAtIso),
    customerElectronicReceiptAckAtIso: readString(row.customerElectronicReceiptAckAtIso),
    pendingVerificationState: readString(row.pendingVerificationState),
    cashRecoveryState: readString(row.cashRecoveryState),
    exchangeAttemptId: readString(row.exchangeAttemptId),
    previousAttempts: attempts,
    investigationState: investigationState as CashPickupDisputeDetail['investigationState'],
    financialRestrictionRemaining: readBoolean(row.financialRestrictionRemaining),
    physicalCashUncertain: readBoolean(row.physicalCashUncertain),
    electronicPaymentUncertain: readBoolean(row.electronicPaymentUncertain),
    cashReauthorizationEligible: readBoolean(row.cashReauthorizationEligible),
    transactionCompleted: readBoolean(row.transactionCompleted),
    latestFindingCategory: readString(row.latestFindingCategory),
    resolutionOutcome: (readString(row.resolutionOutcome) as CashPickupDisputeDetail['resolutionOutcome']) ?? null,
    resolutionActorRole: readString(row.resolutionActorRole),
    resolutionAtIso: readString(row.resolutionAtIso),
    reauthorizationId: readString(row.reauthorizationId),
    escalated: readBoolean(row.escalated),
    escalationDeadlineAtIso: readString(row.escalationDeadlineAtIso) || '',
    revision: readNumber(row.revision) ?? 0,
    timeZoneHint: readString(row.timeZoneHint) || 'Africa/Lusaka',
  };
}

function parseCounts(value: unknown): CashPickupDisputeCounts | null {
  const row = asObject(value);
  if (!row) return null;
  const required = [
    'total',
    'open',
    'underInvestigation',
    'awaitingEvidence',
    'pendingResolution',
    'resolved',
    'escalated',
    'restricted',
  ] as const;
  for (const key of required) {
    if (typeof row[key] !== 'number') return null;
  }
  return {
    total: row.total as number,
    open: row.open as number,
    underInvestigation: row.underInvestigation as number,
    awaitingEvidence: row.awaitingEvidence as number,
    pendingResolution: row.pendingResolution as number,
    resolved: row.resolved as number,
    escalated: row.escalated as number,
    restricted: row.restricted as number,
    deposit: typeof row.deposit === 'number' ? row.deposit : 0,
    withdrawal: typeof row.withdrawal === 'number' ? row.withdrawal : 0,
    countsComplete: row.countsComplete === true,
    historicalUnprojectedRemaining: row.historicalUnprojectedRemaining === true,
    overlappingCategoriesAreNotSummed: row.overlappingCategoriesAreNotSummed !== false,
  };
}

function identityPayload(identity: CashPickupDisputeIdentity): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    customerId: identity.customerId,
    requestId: identity.requestId,
  };
  if (identity.disputeId) payload.disputeId = identity.disputeId;
  return payload;
}

function listPayload(
  filters: CashPickupDisputeListFilters,
  includeBusinessFilter: boolean
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    pageSize: clampPageSize(filters.pageSize),
  };
  if (filters.pageToken) payload.pageToken = filters.pageToken;
  if (filters.investigationState) payload.investigationState = filters.investigationState;
  if (typeof filters.escalated === 'boolean') payload.escalated = filters.escalated;
  if (filters.transactionType) payload.transactionType = filters.transactionType;
  const providerCode = optionalString(filters.providerCode);
  if (providerCode) payload.providerCode = providerCode;
  const responsibleAgentId = optionalString(filters.responsibleAgentId);
  if (responsibleAgentId) payload.responsibleAgentId = responsibleAgentId;
  if (includeBusinessFilter) {
    const businessId = optionalString(filters.businessId);
    if (businessId) payload.businessId = businessId;
  }
  const storeId = optionalString(filters.storeId);
  if (storeId) payload.storeId = storeId;
  const boothId = optionalString(filters.boothId);
  if (boothId) payload.boothId = boothId;
  const publicRequestReference = optionalString(filters.publicRequestReference);
  if (publicRequestReference) payload.publicRequestReference = publicRequestReference;
  const disputeId = optionalString(filters.disputeId);
  if (disputeId) payload.disputeId = disputeId;
  const openedFromIso = optionalString(filters.openedFromIso);
  if (openedFromIso) payload.openedFromIso = openedFromIso;
  const openedToIso = optionalString(filters.openedToIso);
  if (openedToIso) payload.openedToIso = openedToIso;
  return payload;
}

function parseNote(value: unknown): CashPickupDisputeNote | null {
  const row = asObject(value);
  if (!row) return null;
  const id = readString(row.id) || readString(row.noteId);
  const content = typeof row.content === 'string' ? row.content : null;
  if (!id || content === null) return null;
  return {
    id,
    noteId: readString(row.noteId) || id,
    authorUid: readString(row.authorUid),
    authorRole: readString(row.authorRole),
    recordedAtIso: readString(row.recordedAtIso),
    content,
    correctionOf: readString(row.correctionOf),
  };
}

function parseFinding(value: unknown): CashPickupDisputeFinding | null {
  const row = asObject(value);
  if (!row) return null;
  const id = readString(row.id) || readString(row.findingId);
  const category = readString(row.category);
  if (!id || !category) return null;
  return {
    id,
    findingId: readString(row.findingId) || id,
    category,
    explanation: typeof row.explanation === 'string' ? row.explanation : '',
    evidenceIds: Array.isArray(row.evidenceIds)
      ? row.evidenceIds.filter((item): item is string => typeof item === 'string')
      : [],
    exchangeAttemptId: readString(row.exchangeAttemptId),
    actorUid: readString(row.actorUid),
    actorRole: readString(row.actorRole),
    recordedAtIso: readString(row.recordedAtIso),
    revision: readNumber(row.revision),
  };
}

function parseEvidenceItem(value: unknown): CashPickupDisputeEvidenceItem | null {
  const row = asObject(value);
  if (!row) return null;
  const id = readString(row.id) || readString(row.evidenceId);
  if (!id) return null;
  return {
    id,
    evidenceId: readString(row.evidenceId) || id,
    fileName: readString(row.fileName),
    contentType: readString(row.contentType),
    byteSize: readNumber(row.byteSize),
    sha256: readString(row.sha256),
    status: readString(row.status),
    uploaderUid: readString(row.uploaderUid),
    uploaderRole: readString(row.uploaderRole),
    recordedAtIso: readString(row.recordedAtIso),
    verifiedAtIso: readString(row.verifiedAtIso),
    interruptedAtIso: readString(row.interruptedAtIso),
  };
}

function parseAuditEvent(value: unknown): CashPickupDisputeAuditEvent | null {
  const row = asObject(value);
  if (!row) return null;
  const id = readString(row.id) || readString(row.eventId);
  if (!id) return null;
  return {
    id,
    eventId: readString(row.eventId),
    eventType: readString(row.eventType),
    actorUid: readString(row.actorUid),
    actorRole: readString(row.actorRole),
    recordedAtIso: readString(row.recordedAtIso),
    previousState: readString(row.previousState),
    resultingState: readString(row.resultingState),
    exchangeAttemptId: readString(row.exchangeAttemptId),
    reason: readString(row.reason),
  };
}

function parseActivity(value: unknown): CashPickupDisputeActivityItem | null {
  const row = asObject(value);
  if (!row) return null;
  const id = readString(row.id) || readString(row.activityId);
  if (!id) return null;
  return {
    id,
    activityId: readString(row.activityId),
    type: readString(row.type),
    recordedAtIso: readString(row.recordedAtIso),
    actorUid: readString(row.actorUid),
  };
}

function parseConversation(
  value: unknown
): CashPickupDisputeConversationMessage | null {
  const row = asObject(value);
  if (!row) return null;
  const messageId = readString(row.messageId);
  const text = typeof row.text === 'string' ? row.text : null;
  const senderRole = row.senderRole;
  const createdAt = readString(row.createdAt);
  if (
    !messageId ||
    text === null ||
    (senderRole !== 'customer' && senderRole !== 'agent') ||
    !createdAt
  ) {
    return null;
  }
  return {
    messageId,
    requestId: readString(row.requestId),
    senderRole,
    text,
    createdAt,
  };
}

async function callMapped<T>(
  name: string,
  payload: unknown,
  parse: (data: unknown) => T | null,
  fallback: string
): Promise<T> {
  try {
    const data = await invokeCallable(name, payload);
    const parsed = parse(data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: fallback,
      } satisfies DisputeCallableError;
    }
    return parsed;
  } catch (err) {
    throw mapDisputeCallableError(err, fallback);
  }
}

function identityFieldsFrom(value: unknown): {
  customerId: string | null;
  requestId: string | null;
  disputeId: string | null;
} {
  const row = asObject(value);
  return {
    customerId: row ? readString(row.customerId) : null,
    requestId: row ? readString(row.requestId) : null,
    disputeId: row ? readString(row.disputeId) : null,
  };
}

function assertDisputeResponseIdentity(
  identity: CashPickupDisputeIdentity,
  data: unknown
): void {
  const row = asObject(data);
  if (!row) return;
  if (!returnedDisputeIdentityMatches(identity, identityFieldsFrom(row))) {
    throw disputeIdentityMismatchError();
  }
  for (const key of ['items', 'events', 'messages', 'notes', 'findings', 'evidence']) {
    const collection = row[key];
    if (!Array.isArray(collection)) continue;
    for (const item of collection) {
      if (!returnedDisputeIdentityMatches(identity, identityFieldsFrom(item))) {
        throw disputeIdentityMismatchError();
      }
    }
  }
}

async function callMappedIdentity<T>(
  name: string,
  identity: CashPickupDisputeIdentity,
  payload: unknown,
  parse: (data: unknown) => T | null,
  fallback: string
): Promise<T> {
  try {
    const data = await invokeCallable(name, payload);
    assertDisputeResponseIdentity(identity, data);
    const parsed = parse(data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: fallback,
      } satisfies DisputeCallableError;
    }
    if (
      parsed &&
      typeof parsed === 'object' &&
      !returnedDisputeIdentityMatches(identity, identityFieldsFrom(parsed))
    ) {
      throw disputeIdentityMismatchError();
    }
    return parsed;
  } catch (err) {
    throw mapDisputeCallableError(err, fallback);
  }
}

export async function listCashPickupDisputes(
  filters: CashPickupDisputeListFilters = {},
  options?: { includeBusinessFilter?: boolean }
): Promise<CashPickupDisputeListResponse> {
  return callMapped(
    'listCashPickupDisputes',
    listPayload(filters, options?.includeBusinessFilter === true),
    (data) => {
      const row = asObject(data);
      if (!row || !Array.isArray(row.disputes)) return null;
      return {
        disputes: row.disputes
          .map(parseListItem)
          .filter((item): item is CashPickupDisputeListItem => item !== null),
        nextPageToken: readString(row.nextPageToken),
        historicalDiscoveryComplete: row.historicalDiscoveryComplete === true,
      };
    },
    'The dispute queue could not be loaded.'
  );
}

export async function getCashPickupDisputeCounts(
  filters: CashPickupDisputeListFilters = {},
  options?: { includeBusinessFilter?: boolean }
): Promise<CashPickupDisputeCounts> {
  return callMapped(
    'getCashPickupDisputeCounts',
    listPayload(filters, options?.includeBusinessFilter === true),
    parseCounts,
    'Dispute counts could not be loaded.'
  );
}

export async function getCashPickupDispute(
  identity: CashPickupDisputeIdentity
): Promise<CashPickupDisputeDetail> {
  return callMappedIdentity(
    'getCashPickupDispute',
    identity,
    identityPayload(identity),
    parseDetail,
    'The dispute details could not be loaded.'
  );
}

export async function getCashPickupDisputeHistory(
  identity: CashPickupDisputeIdentity
): Promise<CashPickupDisputeHistory> {
  return callMappedIdentity(
    'getCashPickupDisputeHistory',
    identity,
    identityPayload(identity),
    (data) => {
      const row = asObject(data);
      if (!row || !readString(row.disputeId)) return null;
      const resolution = asObject(row.resolution);
      const reauthorization = asObject(row.reauthorization);
      return {
        disputeId: readString(row.disputeId) as string,
        notes: Array.isArray(row.notes)
          ? row.notes.map(parseNote).filter((item): item is CashPickupDisputeNote => item !== null)
          : [],
        findings: Array.isArray(row.findings)
          ? row.findings
              .map(parseFinding)
              .filter((item): item is CashPickupDisputeFinding => item !== null)
          : [],
        evidence: Array.isArray(row.evidence)
          ? row.evidence
              .map(parseEvidenceItem)
              .filter((item): item is CashPickupDisputeEvidenceItem => item !== null)
          : [],
        resolution: resolution
          ? {
              outcome: readString(resolution.outcome) as CashPickupDisputeHistory['resolution'] extends infer R
                ? R extends { outcome: infer O }
                  ? O
                  : never
                : never,
              actorUid: readString(resolution.actorUid),
              actorRole: readString(resolution.actorRole),
              recordedAtIso: readString(resolution.recordedAtIso),
              reason: readString(resolution.reason),
            }
          : null,
        reauthorization: reauthorization
          ? {
              reauthorizationId: readString(reauthorization.reauthorizationId) || '',
              consumed: reauthorization.consumed === true,
            }
          : null,
      };
    },
    'Investigation history could not be loaded.'
  );
}

export async function getCashPickupDisputeEscalation(
  identity: CashPickupDisputeIdentity
): Promise<CashPickupDisputeEscalation> {
  return callMappedIdentity(
    'getCashPickupDisputeEscalation',
    identity,
    identityPayload(identity),
    (data) => {
      const row = asObject(data);
      if (!row || !readString(row.disputeId) || typeof row.investigationState !== 'string') {
        return null;
      }
      return {
        disputeId: readString(row.disputeId) as string,
        openedAtIso: readString(row.openedAtIso) || '',
        escalationDeadlineAtIso: readString(row.escalationDeadlineAtIso) || '',
        escalated: row.escalated === true,
        escalatedAtIso: readString(row.escalatedAtIso),
        investigationState: row.investigationState as CashPickupDisputeEscalation['investigationState'],
        reservationFeeMoved: false,
      };
    },
    'Escalation status could not be loaded.'
  );
}

export async function listCashPickupDisputeActivity(
  identity: CashPickupDisputeIdentity,
  page?: { pageSize?: number; pageToken?: string | null }
): Promise<{ items: CashPickupDisputeActivityItem[]; nextPageToken: string | null }> {
  return callMappedIdentity(
    'listCashPickupDisputeActivity',
    identity,
    {
      ...identityPayload(identity),
      pageSize: clampPageSize(page?.pageSize),
      ...(page?.pageToken ? { pageToken: page.pageToken } : {}),
    },
    (data) => {
      const row = asObject(data);
      if (!row || !Array.isArray(row.items)) return null;
      return {
        items: row.items
          .map(parseActivity)
          .filter((item): item is CashPickupDisputeActivityItem => item !== null),
        nextPageToken: readString(row.nextPageToken),
      };
    },
    'Investigation activity could not be loaded.'
  );
}

export async function listCashPickupDisputeEvidence(
  identity: CashPickupDisputeIdentity,
  page?: { pageSize?: number; pageToken?: string | null }
): Promise<{ items: CashPickupDisputeEvidenceItem[]; nextPageToken: string | null }> {
  return callMappedIdentity(
    'listCashPickupDisputeEvidence',
    identity,
    {
      ...identityPayload(identity),
      pageSize: clampPageSize(page?.pageSize),
      ...(page?.pageToken ? { pageToken: page.pageToken } : {}),
    },
    (data) => {
      const row = asObject(data);
      if (!row || !Array.isArray(row.items)) return null;
      return {
        items: row.items
          .map(parseEvidenceItem)
          .filter((item): item is CashPickupDisputeEvidenceItem => item !== null),
        nextPageToken: readString(row.nextPageToken),
      };
    },
    'Supporting evidence could not be loaded.'
  );
}

export async function listCashPickupDisputeEvents(
  identity: CashPickupDisputeIdentity,
  page?: { pageSize?: number; pageToken?: string | null }
): Promise<{ events: CashPickupDisputeAuditEvent[]; nextPageToken: string | null }> {
  return listAuditLike('listCashPickupDisputeEvents', identity, page);
}

export async function listCashPickupDisputeAudit(
  identity: CashPickupDisputeIdentity,
  page?: { pageSize?: number; pageToken?: string | null }
): Promise<{ events: CashPickupDisputeAuditEvent[]; nextPageToken: string | null }> {
  return listAuditLike('listCashPickupDisputeAudit', identity, page);
}

async function listAuditLike(
  name: 'listCashPickupDisputeEvents' | 'listCashPickupDisputeAudit',
  identity: CashPickupDisputeIdentity,
  page?: { pageSize?: number; pageToken?: string | null }
): Promise<{ events: CashPickupDisputeAuditEvent[]; nextPageToken: string | null }> {
  return callMappedIdentity(
    name,
    identity,
    {
      ...identityPayload(identity),
      pageSize: clampPageSize(page?.pageSize),
      ...(page?.pageToken ? { pageToken: page.pageToken } : {}),
    },
    (data) => {
      const row = asObject(data);
      if (!row || !Array.isArray(row.events)) return null;
      return {
        events: row.events
          .map(parseAuditEvent)
          .filter((item): item is CashPickupDisputeAuditEvent => item !== null),
        nextPageToken: readString(row.nextPageToken),
      };
    },
    'Audit history could not be loaded.'
  );
}

export async function listCashPickupDisputeConversation(
  identity: CashPickupDisputeIdentity,
  page?: { pageSize?: number; pageToken?: string | null }
): Promise<{
  messages: CashPickupDisputeConversationMessage[];
  nextPageToken: string | null;
}> {
  return callMappedIdentity(
    'listCashPickupDisputeConversation',
    identity,
    {
      ...identityPayload(identity),
      pageSize: clampPageSize(page?.pageSize),
      ...(page?.pageToken ? { pageToken: page.pageToken } : {}),
    },
    (data) => {
      const row = asObject(data);
      if (!row || !Array.isArray(row.messages)) return null;
      return {
        messages: row.messages
          .map(parseConversation)
          .filter((item): item is CashPickupDisputeConversationMessage => item !== null),
        nextPageToken: readString(row.nextPageToken),
      };
    },
    'The transaction conversation could not be loaded.'
  );
}

export async function getCashPickupDisputeEvidenceContent(
  identity: CashPickupDisputeIdentity,
  evidenceId: string
): Promise<CashPickupDisputeEvidenceContent> {
  return callMappedIdentity(
    'getCashPickupDisputeEvidenceContent',
    identity,
    { ...identityPayload(identity), evidenceId },
    (data) => {
      const row = asObject(data);
      if (!row || !readString(row.evidenceId) || !readString(row.disputeId)) return null;
      return {
        evidenceId: readString(row.evidenceId) as string,
        disputeId: readString(row.disputeId) as string,
        fileName: readString(row.fileName),
        contentType: readString(row.contentType),
        byteSize: readNumber(row.byteSize),
        sha256: readString(row.sha256),
        status: readString(row.status),
        contentBase64: typeof row.contentBase64 === 'string' ? row.contentBase64 : null,
        publicDownloadUrl: null,
      };
    },
    'Evidence content could not be loaded.'
  );
}

export async function submitCashPickupDisputeNote(input: {
  customerId: string;
  requestId: string;
  disputeId: string;
  note: string;
  clientNoteId: string;
  correctionOf?: string | null;
  expectedRevision?: number;
}): Promise<SubmitDisputeNoteResult> {
  const payload: Record<string, unknown> = {
    customerId: input.customerId,
    requestId: input.requestId,
    disputeId: input.disputeId,
    note: input.note,
    clientNoteId: input.clientNoteId,
  };
  if (input.correctionOf) payload.correctionOf = input.correctionOf;
  if (typeof input.expectedRevision === 'number') {
    payload.expectedRevision = input.expectedRevision;
  }
  return callMappedIdentity(
    'submitCashPickupDisputeNote',
    input,
    payload,
    (data) => {
      const row = asObject(data);
      if (!row || !readString(row.noteId) || !readString(row.disputeId)) return null;
      return {
        created: row.created === true,
        noteId: readString(row.noteId) as string,
        disputeId: readString(row.disputeId) as string,
        investigationState:
          typeof row.investigationState === 'string'
            ? (row.investigationState as SubmitDisputeNoteResult['investigationState'])
            : undefined,
      };
    },
    'The investigation note could not be submitted.'
  );
}

export async function registerCashPickupDisputeEvidence(input: {
  customerId: string;
  requestId: string;
  disputeId: string;
  fileName: string;
  contentType: string;
  contentBase64: string;
  clientEvidenceId: string;
}): Promise<RegisterDisputeEvidenceResult> {
  return callMappedIdentity(
    'registerCashPickupDisputeEvidence',
    input,
    {
      customerId: input.customerId,
      requestId: input.requestId,
      disputeId: input.disputeId,
      fileName: input.fileName,
      contentType: input.contentType,
      contentBase64: input.contentBase64,
      clientEvidenceId: input.clientEvidenceId,
    },
    (data) => {
      const row = asObject(data);
      if (!row || !readString(row.evidenceId) || typeof row.status !== 'string') {
        return null;
      }
      return {
        created: row.created === true,
        evidenceId: readString(row.evidenceId) as string,
        status: row.status,
        publicDownloadUrl: null,
      };
    },
    'Supporting evidence could not be submitted.'
  );
}

export async function recordCashPickupDisputeFinding(input: {
  customerId: string;
  requestId: string;
  disputeId: string;
  category: string;
  explanation: string;
  clientFindingId: string;
  evidenceIds?: string[];
  exchangeAttemptId?: string | null;
  expectedRevision?: number;
}): Promise<RecordDisputeFindingResult> {
  const payload: Record<string, unknown> = {
    customerId: input.customerId,
    requestId: input.requestId,
    disputeId: input.disputeId,
    category: input.category,
    explanation: input.explanation,
    clientFindingId: input.clientFindingId,
  };
  if (input.evidenceIds) payload.evidenceIds = input.evidenceIds;
  if (input.exchangeAttemptId) payload.exchangeAttemptId = input.exchangeAttemptId;
  if (typeof input.expectedRevision === 'number') {
    payload.expectedRevision = input.expectedRevision;
  }
  return callMappedIdentity(
    'recordCashPickupDisputeFinding',
    input,
    payload,
    (data) => {
      const row = asObject(data);
      if (!row || !readString(row.findingId) || !readString(row.category)) return null;
      return {
        created: row.created === true,
        findingId: readString(row.findingId) as string,
        category: readString(row.category) as string,
        cashInstructionGranted: false,
      };
    },
    'The investigation finding could not be recorded.'
  );
}

export async function updateCashPickupDisputeInvestigationState(input: {
  customerId: string;
  requestId: string;
  disputeId: string;
  investigationState: string;
  reason: string;
  expectedRevision?: number;
}): Promise<UpdateDisputeInvestigationStateResult> {
  const payload: Record<string, unknown> = {
    customerId: input.customerId,
    requestId: input.requestId,
    disputeId: input.disputeId,
    investigationState: input.investigationState,
    reason: input.reason,
  };
  if (typeof input.expectedRevision === 'number') {
    payload.expectedRevision = input.expectedRevision;
  }
  return callMappedIdentity(
    'updateCashPickupDisputeInvestigationState',
    input,
    payload,
    (data) => {
      const row = asObject(data);
      if (!row || !readString(row.disputeId) || typeof row.investigationState !== 'string') {
        return null;
      }
      return {
        disputeId: readString(row.disputeId) as string,
        investigationState:
          row.investigationState as UpdateDisputeInvestigationStateResult['investigationState'],
        financialRestrictionRemaining: row.financialRestrictionRemaining === true,
      };
    },
    'The investigation status could not be updated.'
  );
}

export async function resolveCashPickupDispute(input: {
  customerId: string;
  requestId: string;
  disputeId: string;
  findingId: string;
  outcome: string;
  reason: string;
  idempotencyKey: string;
  expectedRevision: number;
  exchangeAttemptId?: string | null;
}): Promise<ResolveDisputeResult> {
  const payload: Record<string, unknown> = {
    customerId: input.customerId,
    requestId: input.requestId,
    disputeId: input.disputeId,
    findingId: input.findingId,
    outcome: input.outcome,
    reason: input.reason,
    idempotencyKey: input.idempotencyKey,
    expectedRevision: input.expectedRevision,
  };
  if (input.exchangeAttemptId) payload.exchangeAttemptId = input.exchangeAttemptId;
  return callMappedIdentity(
    'resolveCashPickupDispute',
    input,
    payload,
    (data) => {
      const row = asObject(data);
      if (
        !row ||
        !readString(row.disputeId) ||
        typeof row.resolutionOutcome !== 'string' ||
        row.investigationState !== 'resolved'
      ) {
        return null;
      }
      return {
        created: row.created === true,
        disputeId: readString(row.disputeId) as string,
        investigationState: 'resolved',
        resolutionOutcome: row.resolutionOutcome as ResolveDisputeResult['resolutionOutcome'],
        financialRestrictionRemaining: row.financialRestrictionRemaining === true,
        financiallySettled: row.financiallySettled === true,
        pendingVerificationState: readString(row.pendingVerificationState),
        nextPermittedAction: readString(row.nextPermittedAction) || 'continue_investigation',
        walletModified: false,
        reservationFeeCaptured: false,
        reservationFeeReleased: false,
        cashInstructionGranted: false,
      };
    },
    'The dispute resolution could not be recorded.'
  );
}

export async function reauthorizeCashPickupCashExchange(input: {
  customerId: string;
  requestId: string;
  disputeId: string;
  reason: string;
  idempotencyKey: string;
  expectedRevision: number;
  exchangeAttemptId: string;
}): Promise<ReauthorizeCashExchangeResult> {
  return callMappedIdentity(
    'reauthorizeCashPickupCashExchange',
    input,
    {
      customerId: input.customerId,
      requestId: input.requestId,
      disputeId: input.disputeId,
      reason: input.reason,
      idempotencyKey: input.idempotencyKey,
      expectedRevision: input.expectedRevision,
      exchangeAttemptId: input.exchangeAttemptId,
    },
    (data) => {
      const row = asObject(data);
      if (!row || !readString(row.reauthorizationId)) return null;
      return {
        created: row.created === true,
        reauthorizationId: readString(row.reauthorizationId) as string,
        cashWindowOpened: false,
        physicalInstructionGranted: false,
        assignedAgentMustOpenWindow:
          row.assignedAgentMustOpenWindow === true ? true : undefined,
      };
    },
    'Cash reauthorization could not be granted.'
  );
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
