/** Administrative Cash Pickup dispute contracts (Phase 4.1 callables). */

export const DISPUTE_INVESTIGATION_STATES = [
  'open',
  'under_investigation',
  'awaiting_evidence',
  'pending_resolution',
  'resolved',
] as const;

export type DisputeInvestigationState =
  (typeof DISPUTE_INVESTIGATION_STATES)[number];

export const DISPUTE_MUTABLE_INVESTIGATION_STATES = [
  'open',
  'under_investigation',
  'awaiting_evidence',
  'pending_resolution',
] as const;

export type DisputeMutableInvestigationState =
  (typeof DISPUTE_MUTABLE_INVESTIGATION_STATES)[number];

export const DISPUTE_FINDING_CATEGORIES = [
  'cash_already_handed_over',
  'cash_already_received',
  'cash_exchange_did_not_occur',
  'electronic_payment_confirmed',
  'electronic_payment_unsuccessful',
  'payment_outcome_uncertain',
  'payment_not_located',
  'incorrect_payment_amount',
  'partial_payment',
  'excess_payment',
  'duplicate_payment_concern',
  'incorrect_receiving_account',
  'incorrect_provider',
  'provider_transaction_failure',
  'customer_acknowledgement_outstanding',
  'agent_acknowledgement_outstanding',
  'additional_evidence_required',
  'other_documented_finding',
] as const;

export type DisputeFindingCategory =
  (typeof DISPUTE_FINDING_CATEGORIES)[number];

export const DISPUTE_RESOLUTION_OUTCOMES = [
  'resolved_no_remaining_restriction',
  'physical_exchange_occurred_ack_required',
  'physical_exchange_not_occurred_reauth_required',
  'payment_evidence_reviewed_ack_required',
  'uncertainty_remains_investigation_required',
  'payment_discrepancy_progression_restricted',
] as const;

export type DisputeResolutionOutcome =
  (typeof DISPUTE_RESOLUTION_OUTCOMES)[number];

export const PHYSICAL_FINDING_CATEGORIES: readonly DisputeFindingCategory[] = [
  'cash_already_handed_over',
  'cash_already_received',
  'cash_exchange_did_not_occur',
];

export const PHYSICAL_RESOLUTION_OUTCOMES: readonly DisputeResolutionOutcome[] = [
  'physical_exchange_occurred_ack_required',
  'physical_exchange_not_occurred_reauth_required',
];

export const DISPUTE_EVIDENCE_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export type DisputeEvidenceContentType =
  (typeof DISPUTE_EVIDENCE_CONTENT_TYPES)[number];

export const DISPUTE_PAGE_SIZE_DEFAULT = 20;
export const DISPUTE_PAGE_SIZE_MAX = 50;
export const DISPUTE_NOTE_MAX = 2000;
export const DISPUTE_REASON_MAX = 500;
export const DISPUTE_EVIDENCE_MAX_BYTES = 2 * 1024 * 1024;
export const DISPUTE_CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;
export const DISPUTE_ID_PATTERN = /^dsp_[A-Za-z0-9_-]{6,200}$/;
export const DISPUTE_CUSTOMER_ID_PATTERN = /^[A-Za-z0-9_-]{6,128}$/;
export const DISPUTE_REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{6,128}$/;
export const DISPUTE_EVIDENCE_FILE_NAME_PATTERN = /^[A-Za-z0-9._-]{1,80}$/;

export type DisputeTransactionType = 'deposit' | 'withdrawal';

export interface CashPickupDisputeListItem {
  disputeId: string;
  publicRequestReference: string | null;
  requestId: string;
  customerId: string;
  originalIssueOperationId: string | null;
  pendingEpisodeRef: string;
  pendingEpisodeCount: number;
  responsibleAgentId: string | null;
  responsibleAgentName: string | null;
  businessId: string | null;
  businessName: string | null;
  storeId: string | null;
  storeName: string | null;
  boothId: string | null;
  boothName: string | null;
  serviceLocation: string | null;
  transactionType: DisputeTransactionType;
  providerCode: string | null;
  providerName: string | null;
  principalAmountNgwee: number;
  reservationFeeNgwee: number | null;
  originalIssueCategory: string | null;
  originalIssueReason: string;
  reportingParty: string;
  openedAtIso: string;
  escalationDeadlineAtIso: string;
  investigationState: DisputeInvestigationState;
  escalated: boolean;
  escalatedAtIso: string | null;
  financialRestrictionRemaining: boolean;
  physicalCashUncertain: boolean;
  electronicPaymentUncertain: boolean;
  cashReauthorizationEligible: boolean;
  transactionCompleted: boolean;
  paymentLockStatus: string | null;
  cashRecoveryState: string | null;
  exchangeAttemptId: string | null;
  latestFindingCategory: string | null;
  latestFindingId: string | null;
  resolutionOutcome: DisputeResolutionOutcome | null;
  resolutionActorUid: string | null;
  resolutionActorRole: string | null;
  resolutionAtIso: string | null;
  resolutionReason: string | null;
  resolutionIdempotencyKey: string | null;
  reauthorizationId: string | null;
  reauthorizationConsumed: boolean;
  reauthorizationIdempotencyKey: string | null;
  reauthorizationActorUid: string | null;
  revision: number;
  historicalProjection: boolean;
  escalationClosed: boolean;
  resolutionPayloadHash: string | null;
}

export interface CashPickupDisputeAttemptSnapshot {
  attemptId: string;
  attemptSequence: number;
  kind: string;
  state: string;
  windowOpenedAtIso: string | null;
  acknowledgedAtIso: string | null;
  reauthorizationId: string | null;
}

export interface CashPickupDisputeDetail {
  publicRequestReference: string | null;
  disputeId: string;
  requestId: string;
  customerId: string;
  responsibleAgentId: string | null;
  responsibleAgentName: string | null;
  businessId: string | null;
  businessName: string | null;
  storeId: string | null;
  storeName: string | null;
  boothId: string | null;
  boothName: string | null;
  serviceLocation: string | null;
  transactionType: DisputeTransactionType;
  providerCode: string | null;
  providerName: string | null;
  principalAmountNgwee: number;
  reservationFeeNgwee: number | null;
  openedAtIso: string;
  originalIssueReason: string;
  reportingParty: string;
  paymentLockStatus: string | null;
  paymentInitiatedAtIso: string | null;
  paymentReportedAtIso: string | null;
  agentElectronicReceiptAckAtIso: string | null;
  agentPhysicalCashReceiptAckAtIso: string | null;
  agentPhysicalCashHandoverAckAtIso: string | null;
  customerPhysicalCashReceiptAckAtIso: string | null;
  customerElectronicReceiptAckAtIso: string | null;
  pendingVerificationState: string | null;
  cashRecoveryState: string | null;
  exchangeAttemptId: string | null;
  previousAttempts: CashPickupDisputeAttemptSnapshot[];
  investigationState: DisputeInvestigationState;
  financialRestrictionRemaining: boolean;
  physicalCashUncertain: boolean;
  electronicPaymentUncertain: boolean;
  cashReauthorizationEligible: boolean;
  transactionCompleted: boolean;
  latestFindingCategory: string | null;
  resolutionOutcome: DisputeResolutionOutcome | null;
  resolutionActorRole: string | null;
  resolutionAtIso: string | null;
  reauthorizationId: string | null;
  escalated: boolean;
  escalationDeadlineAtIso: string;
  revision: number;
  timeZoneHint: string;
}

export interface CashPickupDisputeCounts {
  total: number;
  open: number;
  underInvestigation: number;
  awaitingEvidence: number;
  pendingResolution: number;
  resolved: number;
  escalated: number;
  restricted: number;
  deposit: number;
  withdrawal: number;
  countsComplete: boolean;
  historicalUnprojectedRemaining: boolean;
  overlappingCategoriesAreNotSummed: boolean;
}

export interface CashPickupDisputeListFilters {
  pageSize?: number;
  pageToken?: string | null;
  investigationState?: DisputeInvestigationState | null;
  escalated?: boolean | null;
  transactionType?: DisputeTransactionType | null;
  providerCode?: string | null;
  responsibleAgentId?: string | null;
  businessId?: string | null;
  storeId?: string | null;
  boothId?: string | null;
  publicRequestReference?: string | null;
  disputeId?: string | null;
  openedFromIso?: string | null;
  openedToIso?: string | null;
}

export interface CashPickupDisputeListResponse {
  disputes: CashPickupDisputeListItem[];
  nextPageToken: string | null;
  historicalDiscoveryComplete: boolean;
}

export interface CashPickupDisputeIdentity {
  customerId: string;
  requestId: string;
  disputeId?: string | null;
}

export interface CashPickupDisputeNote {
  id: string;
  noteId: string;
  authorUid: string | null;
  authorRole: string | null;
  recordedAtIso: string | null;
  content: string;
  correctionOf: string | null;
}

export interface CashPickupDisputeFinding {
  id: string;
  findingId: string;
  category: string;
  explanation: string;
  evidenceIds: string[];
  exchangeAttemptId: string | null;
  actorUid: string | null;
  actorRole: string | null;
  recordedAtIso: string | null;
  revision: number | null;
}

export interface CashPickupDisputeEvidenceItem {
  id: string;
  evidenceId: string;
  fileName: string | null;
  contentType: string | null;
  byteSize: number | null;
  sha256: string | null;
  status: string | null;
  uploaderUid: string | null;
  uploaderRole: string | null;
  recordedAtIso: string | null;
  verifiedAtIso: string | null;
  interruptedAtIso: string | null;
}

export interface CashPickupDisputeHistory {
  disputeId: string;
  notes: CashPickupDisputeNote[];
  findings: CashPickupDisputeFinding[];
  evidence: CashPickupDisputeEvidenceItem[];
  resolution: {
    outcome: DisputeResolutionOutcome;
    actorUid: string | null;
    actorRole: string | null;
    recordedAtIso: string | null;
    reason: string | null;
  } | null;
  reauthorization: {
    reauthorizationId: string;
    consumed: boolean;
  } | null;
}

export interface CashPickupDisputeEscalation {
  disputeId: string;
  openedAtIso: string;
  escalationDeadlineAtIso: string;
  escalated: boolean;
  escalatedAtIso: string | null;
  investigationState: DisputeInvestigationState;
  reservationFeeMoved: false;
}

export interface CashPickupDisputeConversationMessage {
  messageId: string;
  requestId: string | null;
  senderRole: 'customer' | 'agent';
  text: string;
  createdAt: string;
}

export interface CashPickupDisputeAuditEvent {
  id: string;
  eventId: string | null;
  eventType: string | null;
  actorUid: string | null;
  actorRole: string | null;
  recordedAtIso: string | null;
  previousState: string | null;
  resultingState: string | null;
  exchangeAttemptId: string | null;
  reason: string | null;
}

export interface CashPickupDisputeActivityItem {
  id: string;
  activityId: string | null;
  type: string | null;
  recordedAtIso: string | null;
  actorUid: string | null;
}

export interface CashPickupDisputeEvidenceContent {
  evidenceId: string;
  disputeId: string;
  fileName: string | null;
  contentType: string | null;
  byteSize: number | null;
  sha256: string | null;
  status: string | null;
  contentBase64: string | null;
  publicDownloadUrl: null;
}

export interface SubmitDisputeNoteResult {
  created: boolean;
  noteId: string;
  disputeId: string;
  investigationState?: DisputeInvestigationState;
}

export interface RegisterDisputeEvidenceResult {
  created: boolean;
  evidenceId: string;
  status: string;
  publicDownloadUrl: null;
}

export interface RecordDisputeFindingResult {
  created: boolean;
  findingId: string;
  category: string;
  cashInstructionGranted: false;
}

export interface UpdateDisputeInvestigationStateResult {
  disputeId: string;
  investigationState: DisputeInvestigationState;
  financialRestrictionRemaining: boolean;
}

export interface ResolveDisputeResult {
  created: boolean;
  disputeId: string;
  investigationState: 'resolved';
  resolutionOutcome: DisputeResolutionOutcome;
  financialRestrictionRemaining: boolean;
  financiallySettled: boolean;
  pendingVerificationState: string | null;
  nextPermittedAction: string;
  walletModified: false;
  reservationFeeCaptured: false;
  reservationFeeReleased: false;
  cashInstructionGranted: false;
}

export interface ReauthorizeCashExchangeResult {
  created: boolean;
  reauthorizationId: string;
  cashWindowOpened: false;
  physicalInstructionGranted: false;
  assignedAgentMustOpenWindow?: boolean;
}

export type DisputeCallableErrorKind =
  | 'unauthenticated'
  | 'permission_denied'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'conflict'
  | 'service_unavailable'
  | 'network'
  | 'unknown';

export interface DisputeCallableError {
  kind: DisputeCallableErrorKind;
  message: string;
  code?: string;
  reason?: string;
}
