import { formatZMW } from '../utils/formatters';
import { formatZambiaOperationalTime } from '../utils/zambiaDateTime';
import type {
  DisputeCallableError,
  DisputeFindingCategory,
  DisputeInvestigationState,
  DisputeMutableInvestigationState,
  DisputeResolutionOutcome,
  DisputeTransactionType,
  CashPickupDisputeDetail,
  CashPickupDisputeListItem,
} from '../types/cashPickupDisputes';
import {
  DISPUTE_CLIENT_ID_PATTERN,
  DISPUTE_CUSTOMER_ID_PATTERN,
  DISPUTE_EVIDENCE_CONTENT_TYPES,
  DISPUTE_EVIDENCE_FILE_NAME_PATTERN,
  DISPUTE_EVIDENCE_MAX_BYTES,
  DISPUTE_FINDING_CATEGORIES,
  DISPUTE_ID_PATTERN,
  DISPUTE_INVESTIGATION_STATES,
  DISPUTE_MUTABLE_INVESTIGATION_STATES,
  DISPUTE_NOTE_MAX,
  DISPUTE_REASON_MAX,
  DISPUTE_REQUEST_ID_PATTERN,
  DISPUTE_RESOLUTION_OUTCOMES,
  PHYSICAL_FINDING_CATEGORIES,
  PHYSICAL_RESOLUTION_OUTCOMES,
} from '../types/cashPickupDisputes';

const SENSITIVE_TEXT = /(otp|passcode|password|ussd|\bpin\b|secret|token)/i;

export function disputePortalBasePath(role: string | null | undefined): string {
  if (role === 'super_admin') {
    return '/super-admin/operations/transaction-verification';
  }
  return '/business-owner/operations/transaction-verification';
}

export function disputeDetailPath(
  role: string | null | undefined,
  customerId: string,
  requestId: string,
  disputeId: string
): string {
  return `${disputePortalBasePath(role)}/${encodeURIComponent(customerId)}/${encodeURIComponent(requestId)}/${encodeURIComponent(disputeId)}`;
}

export function investigationStateLabel(
  value: string | null | undefined
): string {
  switch (value) {
    case 'open':
      return 'Open';
    case 'under_investigation':
      return 'Under Investigation';
    case 'awaiting_evidence':
      return 'Awaiting Evidence';
    case 'pending_resolution':
      return 'Pending Resolution';
    case 'resolved':
      return 'Resolved';
    default:
      return 'Status unavailable';
  }
}

export function findingCategoryLabel(value: string | null | undefined): string {
  switch (value) {
    case 'cash_already_handed_over':
      return 'Cash already handed over';
    case 'cash_already_received':
      return 'Cash already received';
    case 'cash_exchange_did_not_occur':
      return 'Physical cash exchange did not occur';
    case 'electronic_payment_confirmed':
      return 'Electronic payment reviewed';
    case 'electronic_payment_unsuccessful':
      return 'Electronic payment unsuccessful';
    case 'payment_outcome_uncertain':
      return 'Payment outcome uncertain';
    case 'payment_not_located':
      return 'Payment not located';
    case 'incorrect_payment_amount':
      return 'Incorrect payment amount';
    case 'partial_payment':
      return 'Partial payment';
    case 'excess_payment':
      return 'Excess payment';
    case 'duplicate_payment_concern':
      return 'Duplicate payment concern';
    case 'incorrect_receiving_account':
      return 'Incorrect receiving account';
    case 'incorrect_provider':
      return 'Incorrect provider';
    case 'provider_transaction_failure':
      return 'Provider transaction failure';
    case 'customer_acknowledgement_outstanding':
      return 'Customer acknowledgement outstanding';
    case 'agent_acknowledgement_outstanding':
      return 'Agent acknowledgement outstanding';
    case 'additional_evidence_required':
      return 'Additional evidence required';
    case 'other_documented_finding':
      return 'Other documented finding';
    default:
      return value ? 'Recorded finding' : '—';
  }
}

export function resolutionOutcomeLabel(
  value: string | null | undefined
): string {
  switch (value) {
    case 'resolved_no_remaining_restriction':
      return 'Resolved with no remaining financial restriction';
    case 'physical_exchange_occurred_ack_required':
      return 'Physical exchange occurred; acknowledgement still required';
    case 'physical_exchange_not_occurred_reauth_required':
      return 'Physical exchange did not occur; separate cash reauthorization required';
    case 'payment_evidence_reviewed_ack_required':
      return 'Payment evidence reviewed; acknowledgement still required';
    case 'uncertainty_remains_investigation_required':
      return 'Uncertainty remains; continue investigation';
    case 'payment_discrepancy_progression_restricted':
      return 'Payment discrepancy; financial progression remains restricted';
    default:
      return value ? 'Recorded resolution' : '—';
  }
}

export function transactionTypeLabel(
  value: string | null | undefined
): string {
  if (value === 'deposit') return 'Deposit';
  if (value === 'withdrawal') return 'Withdrawal';
  return 'Transaction type unavailable';
}

export function reportingPartyLabel(value: string | null | undefined): string {
  if (value === 'customer') return 'Customer';
  if (value === 'agent') return 'Agent';
  if (value === 'system') return 'System';
  return value ? 'Reporting party recorded' : '—';
}

export function administrativeRoleLabel(
  value: string | null | undefined
): string {
  if (value === 'superAdmin' || value === 'super_admin') return 'Super Admin';
  if (value === 'businessOwner' || value === 'business_owner') {
    return 'Business Owner';
  }
  if (value === 'business_admin' || value === 'businessAdmin') {
    return 'Business Admin';
  }
  if (value === 'customer') return 'Customer';
  if (value === 'agent') return 'Agent';
  return value ? 'Authorized actor' : '—';
}

export function financialRestrictionLabel(remaining: boolean): string {
  return remaining ? 'Financially Restricted' : 'No remaining financial restriction';
}

export function escalationStatusLabel(input: {
  escalated: boolean;
  escalationDeadlineAtIso: string | null | undefined;
  nowMs?: number;
}): string {
  if (input.escalated) return 'Escalated';
  if (isDeadlinePassed(input.escalationDeadlineAtIso, input.nowMs)) {
    return 'Deadline passed — escalation not yet confirmed';
  }
  return 'Not escalated';
}

export function cashRecoveryStateLabel(value: string | null | undefined): string {
  switch (value) {
    case 'not_started':
      return 'Cash exchange not started';
    case 'window_open':
      return 'Cash exchange window open';
    case 'outcome_uncertain':
      return 'Cash exchange outcome uncertain';
    case 'acknowledged':
      return 'Physical cash acknowledged';
    case 'pending_verification':
      return 'Pending verification';
    case 'administrative_finding':
      return 'Administrative finding recorded';
    case 'reauthorization_required':
      return 'Cash reauthorization required';
    case 'reauthorization_granted':
      return 'Cash reauthorization granted';
    case 'completed':
      return 'Cash recovery completed';
    default:
      return value ? 'Cash status recorded' : '—';
  }
}

export function paymentLockStatusLabel(value: string | null | undefined): string {
  if (!value) return 'No payment lock';
  if (value === 'uncertain') return 'Payment outcome uncertain';
  if (value === 'reported') return 'Payment reported';
  if (value === 'locked') return 'Payment locked';
  return 'Payment lock recorded';
}

export function pendingVerificationLabel(value: string | null | undefined): string {
  if (value === 'open') return 'Pending verification open';
  if (value === 'cleared_to_complete') return 'Pending verification cleared';
  return value ? 'Verification state recorded' : '—';
}

export function nextPermittedActionLabel(value: string | null | undefined): string {
  switch (value) {
    case 'await_individual_completion_if_otherwise_eligible':
      return 'Await individual completion if otherwise eligible';
    case 'await_required_customer_or_agent_acknowledgement':
      return 'Await required Customer or Agent acknowledgement';
    case 'separately_authorize_cash_reauthorization':
      return 'Separately authorize another eligible cash exchange';
    case 'await_authoritative_payment_acknowledgement':
      return 'Await authoritative payment acknowledgement';
    case 'continue_investigation':
      return 'Continue investigation';
    case 'retain_financial_restriction_and_investigate':
      return 'Retain the financial restriction and continue investigation';
    default:
      return value ? 'Follow the recorded next action' : '—';
  }
}

export function evidenceStatusLabel(value: string | null | undefined): string {
  if (value === 'available') return 'Available';
  if (value === 'incomplete') return 'Incomplete';
  return value ? 'Evidence status recorded' : '—';
}

const SNAKE_CASE_TOKEN = /^[a-z0-9]+(?:_[a-z0-9]+)+$/;

export function issueReasonLabel(value: string | null | undefined): string {
  const text = (value || '').trim();
  if (!text) return '—';
  switch (text) {
    case 'cash_not_received':
      return 'Cash was not received';
    case 'cash_not_handed_over':
      return 'Cash was not handed over';
    case 'payment_not_received':
      return 'Payment was not received';
    case 'payment_not_located':
      return 'Payment was not located';
    case 'incorrect_payment_amount':
      return 'Incorrect payment amount';
    case 'incorrect_receiving_account':
      return 'Incorrect receiving account';
    case 'incorrect_provider':
      return 'Incorrect provider';
    default:
      return SNAKE_CASE_TOKEN.test(text) ? 'Recorded issue' : text;
  }
}

export function auditReasonLabel(value: string | null | undefined): string {
  const text = (value || '').trim();
  if (!text) return '';
  switch (text) {
    case 'investigation_access':
      return 'Investigation access';
    case 'conversation_review':
      return 'Conversation review';
    case 'dispute_escalated_after_24_hours':
      return 'Escalated after the 24-hour deadline';
    default:
      return SNAKE_CASE_TOKEN.test(text) ? 'Recorded administrative reason' : text;
  }
}

export function auditEventTypeLabel(value: string | null | undefined): string {
  switch (value) {
    case 'window_opened':
      return 'Cash exchange window opened';
    case 'customer_instruction_consumed':
      return 'Customer instruction consumed';
    case 'agent_instruction_consumed':
      return 'Agent instruction consumed';
    case 'physical_cash_acknowledged':
      return 'Physical cash acknowledged';
    case 'exchange_outcome_uncertain':
      return 'Cash exchange outcome uncertain';
    case 'pending_verification_opened':
      return 'Dispute opened';
    case 'pending_verification_resolved':
      return 'Administrative resolution recorded';
    case 'administrative_finding':
      return 'Investigation finding recorded';
    case 'cash_reauthorization_granted':
      return 'Cash reauthorization granted';
    case 'cash_reauthorization_consumed':
      return 'Cash reauthorization consumed';
    case 'exchange_attempt_preserved':
      return 'Previous cash exchange attempt preserved';
    case 'historical_recovery_classified':
      return 'Historical recovery classified';
    case 'recovery_completed':
      return 'Recovery completed';
    case 'administrative_investigation_access':
      return 'Investigation accessed';
    case 'administrative_investigation_note':
      return 'Investigation note recorded';
    case 'administrative_evidence_submitted':
      return 'Supporting evidence submitted';
    case 'administrative_lifecycle_changed':
      return 'Investigation status changed';
    case 'administrative_escalation':
      return 'Dispute escalated';
    case 'investigation_note':
      return 'Investigation note';
    default:
      return value ? 'Recorded event' : '—';
  }
}

export function formatDisputeAmountNgwee(
  ngwee: number | null | undefined
): string {
  if (typeof ngwee !== 'number' || !Number.isFinite(ngwee)) return '—';
  return formatZMW(ngwee / 100);
}

export function formatDisputeTime(value: string | null | undefined): string {
  return formatZambiaOperationalTime(value);
}

export function isDeadlinePassed(
  deadlineIso: string | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!deadlineIso) return false;
  const ms = Date.parse(deadlineIso);
  return Number.isFinite(ms) && ms < nowMs;
}

export function createDisputeClientId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  const id = `${prefix}_${raw}`.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 128);
  return id.length >= 8 ? id : `${prefix}_fallback01`;
}

export function isClientIdentity(value: string): boolean {
  return DISPUTE_CLIENT_ID_PATTERN.test(value);
}

export const DISPUTE_IDENTITY_MISMATCH_MESSAGE =
  'This dispute is unavailable or has changed. Return to the dispute queue and select it again.';

export function disputeIdentityMismatchError(): DisputeCallableError {
  return {
    kind: 'not_found',
    message: DISPUTE_IDENTITY_MISMATCH_MESSAGE,
    reason: 'dispute_identity_mismatch',
  };
}

export function returnedDisputeIdentityMatches(
  requested: {
    customerId?: string | null;
    requestId?: string | null;
    disputeId?: string | null;
  },
  returned: {
    customerId?: string | null;
    requestId?: string | null;
    disputeId?: string | null;
  }
): boolean {
  if (
    requested.disputeId &&
    returned.disputeId &&
    requested.disputeId !== returned.disputeId
  ) {
    return false;
  }
  if (
    requested.customerId &&
    returned.customerId &&
    requested.customerId !== returned.customerId
  ) {
    return false;
  }
  if (
    requested.requestId &&
    returned.requestId &&
    requested.requestId !== returned.requestId
  ) {
    return false;
  }
  return true;
}

export function parseDisputeIdentityParams(input: {
  customerId?: string;
  requestId?: string;
  disputeId?: string;
}): { customerId: string; requestId: string; disputeId: string } | null {
  const customerId = (input.customerId || '').trim();
  const requestId = (input.requestId || '').trim();
  const disputeId = (input.disputeId || '').trim();
  if (
    !DISPUTE_CUSTOMER_ID_PATTERN.test(customerId) ||
    !DISPUTE_REQUEST_ID_PATTERN.test(requestId) ||
    !DISPUTE_ID_PATTERN.test(disputeId)
  ) {
    return null;
  }
  return { customerId, requestId, disputeId };
}

export function validateInvestigationText(
  value: string,
  maxLength: number,
  fieldLabel: string
): string | null {
  const text = value.trim();
  if (!text) return `${fieldLabel} is required.`;
  if (text.length > maxLength) {
    return `${fieldLabel} must be ${maxLength} characters or fewer.`;
  }
  if (SENSITIVE_TEXT.test(text)) {
    return `${fieldLabel} must not contain credentials.`;
  }
  return null;
}

export function validateNoteText(value: string): string | null {
  return validateInvestigationText(value, DISPUTE_NOTE_MAX, 'Note');
}

export function validateReasonText(value: string, fieldLabel = 'Reason'): string | null {
  return validateInvestigationText(value, DISPUTE_REASON_MAX, fieldLabel);
}

export function isMutableInvestigationState(
  value: string
): value is DisputeMutableInvestigationState {
  return (DISPUTE_MUTABLE_INVESTIGATION_STATES as readonly string[]).includes(
    value
  );
}

export function isInvestigationState(
  value: string
): value is DisputeInvestigationState {
  return (DISPUTE_INVESTIGATION_STATES as readonly string[]).includes(value);
}

export function isFindingCategory(
  value: string
): value is DisputeFindingCategory {
  return (DISPUTE_FINDING_CATEGORIES as readonly string[]).includes(value);
}

export function isResolutionOutcome(
  value: string
): value is DisputeResolutionOutcome {
  return (DISPUTE_RESOLUTION_OUTCOMES as readonly string[]).includes(value);
}

export function eligibleFindingCategories(
  transactionType: DisputeTransactionType | string | null | undefined
): DisputeFindingCategory[] {
  return DISPUTE_FINDING_CATEGORIES.filter((category) => {
    if (transactionType === 'deposit' && category === 'cash_already_handed_over') {
      return false;
    }
    if (transactionType === 'withdrawal' && category === 'cash_already_received') {
      return false;
    }
    return true;
  });
}

export function findingRequiresExchangeAttempt(
  category: string,
  exchangeAttemptId: string | null | undefined
): boolean {
  return (
    (PHYSICAL_FINDING_CATEGORIES as readonly string[]).includes(category) &&
    Boolean(exchangeAttemptId)
  );
}

export function outcomeRequiresExchangeAttempt(
  outcome: string,
  exchangeAttemptId: string | null | undefined
): boolean {
  return (
    (PHYSICAL_RESOLUTION_OUTCOMES as readonly string[]).includes(outcome) &&
    Boolean(exchangeAttemptId)
  );
}

export function eligibleResolutionOutcomes(input: {
  findingCategory: string | null | undefined;
  financialRestrictionRemaining: boolean;
  physicalCashUncertain: boolean;
  electronicPaymentUncertain: boolean;
}): DisputeResolutionOutcome[] {
  const outcomes: DisputeResolutionOutcome[] = [];
  for (const outcome of DISPUTE_RESOLUTION_OUTCOMES) {
    if (
      outcome === 'physical_exchange_not_occurred_reauth_required' &&
      input.findingCategory !== 'cash_exchange_did_not_occur'
    ) {
      continue;
    }
    if (
      outcome === 'resolved_no_remaining_restriction' &&
      (input.physicalCashUncertain || input.electronicPaymentUncertain)
    ) {
      continue;
    }
    outcomes.push(outcome);
  }
  return outcomes;
}

export function remainingRestrictionAfterOutcome(
  outcome: DisputeResolutionOutcome
): boolean {
  return outcome !== 'resolved_no_remaining_restriction';
}

export function canShowCashReauthorization(
  detail: Pick<
    CashPickupDisputeDetail,
    | 'investigationState'
    | 'resolutionOutcome'
    | 'cashReauthorizationEligible'
    | 'reauthorizationId'
    | 'exchangeAttemptId'
  >
): boolean {
  return (
    detail.investigationState === 'resolved' &&
    detail.resolutionOutcome ===
      'physical_exchange_not_occurred_reauth_required' &&
    detail.cashReauthorizationEligible === true &&
    Boolean(detail.exchangeAttemptId)
  );
}

export function sanitizeEvidenceFileName(fileName: string): string | null {
  const trimmed = fileName.trim().replace(/\\/g, '/');
  const base = trimmed.split('/').pop() ?? '';
  if (!DISPUTE_EVIDENCE_FILE_NAME_PATTERN.test(base)) return null;
  return base;
}

export function validateEvidenceFile(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  if (!sanitizeEvidenceFileName(file.name)) {
    return 'Use a file name with letters, numbers, dots, hyphens or underscores only.';
  }
  if (
    !(DISPUTE_EVIDENCE_CONTENT_TYPES as readonly string[]).includes(file.type)
  ) {
    return 'Supported files are JPEG, PNG, WEBP and PDF.';
  }
  if (file.size <= 0 || file.size > DISPUTE_EVIDENCE_MAX_BYTES) {
    return 'Each evidence file must be 2 MiB or smaller.';
  }
  return null;
}

export function mapDisputeCallableError(
  err: unknown,
  fallback: string
): DisputeCallableError {
  if (err && typeof err === 'object' && 'kind' in err && 'message' in err) {
    return err as DisputeCallableError;
  }
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '').replace(/^functions\//, '')
      : '';
  const raw =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';
  const details =
    err && typeof err === 'object' && 'details' in err
      ? (err as { details?: unknown }).details
      : undefined;
  const reason =
    details && typeof details === 'object' && 'reason' in details
      ? String((details as { reason?: unknown }).reason || '')
      : err && typeof err === 'object' && 'reason' in err
        ? String((err as { reason?: unknown }).reason || '')
        : '';

  const mapped = (
    kind: DisputeCallableError['kind'],
    message: string
  ): DisputeCallableError => ({
    kind,
    message,
    code: code || undefined,
    reason: reason || undefined,
  });

  if (reason === 'dispute_identity_mismatch') {
    return disputeIdentityMismatchError();
  }
  if (code === 'unauthenticated' || /sign-in is required|session has expired/i.test(raw)) {
    return mapped('unauthenticated', 'Your session has expired. Sign in again.');
  }
  if (code === 'permission-denied') {
    return mapped(
      'permission_denied',
      'You do not have permission to view or act on this dispute.'
    );
  }
  if (code === 'not-found') {
    return mapped('not_found', 'The requested dispute is unavailable.');
  }
  if (reason === 'invalid_cursor') {
    return mapped(
      'invalid_argument',
      'The dispute list could not continue from that page. Reload the queue.'
    );
  }
  if (reason === 'stale_dispute_revision' || reason === 'stale_dispute_episode') {
    return mapped(
      'conflict',
      'This dispute changed. Review the latest details before submitting again.'
    );
  }
  if (reason === 'resolution_conflict') {
    return mapped(
      'conflict',
      'A final resolution is already recorded for this dispute. Review the latest details.'
    );
  }
  if (reason === 'reauthorization_conflict') {
    return mapped(
      'conflict',
      'A cash reauthorization grant already exists. Review the latest details.'
    );
  }
  if (reason === 'idempotency_conflict') {
    return mapped(
      'conflict',
      'This action identity was already used with different details. Review the latest record.'
    );
  }
  if (reason === 'stale_exchange_attempt' || reason === 'exchange_attempt_required') {
    return mapped(
      'failed_precondition',
      'The current cash exchange attempt must be reviewed before this action.'
    );
  }
  if (reason === 'phase4_resolution_required') {
    return mapped(
      'failed_precondition',
      'This dispute must be resolved from Transaction Verification & Disputes.'
    );
  }
  if (reason === 'reauthorization_consumed') {
    return mapped(
      'failed_precondition',
      'The previous cash reauthorization has already been used.'
    );
  }
  if (reason === 'reauthorization_not_eligible') {
    return mapped(
      'failed_precondition',
      'Cash reauthorization is not available for the current dispute state.'
    );
  }
  if (reason === 'financial_restriction_remaining') {
    return mapped(
      'failed_precondition',
      'Financial uncertainty remains and cannot be marked settled.'
    );
  }
  if (reason === 'invalid_file_type' || reason === 'invalid_file_size') {
    return mapped('invalid_argument', 'The selected evidence file is not supported.');
  }
  if (code === 'aborted' || code === 'already-exists') {
    return mapped(
      'conflict',
      'This dispute changed. Review the latest details before submitting again.'
    );
  }
  if (code === 'invalid-argument') {
    return mapped('invalid_argument', 'Check the entered information and try again.');
  }
  if (code === 'failed-precondition') {
    if (/count aggregation is unavailable/i.test(raw)) {
      return mapped(
        'failed_precondition',
        'Dispute counts are temporarily unavailable.'
      );
    }
    return mapped(
      'failed_precondition',
      'This action is not allowed for the current dispute state.'
    );
  }
  if (
    code === 'unavailable' ||
    code === 'internal' ||
    /failed to fetch|network|unavailable/i.test(`${code} ${raw}`)
  ) {
    return mapped(
      code === 'unavailable' || /failed to fetch|network/i.test(raw)
        ? 'network'
        : 'service_unavailable',
      'The service is unavailable. Try again shortly.'
    );
  }
  return mapped('unknown', fallback);
}

export function displayOrDash(value: string | null | undefined): string {
  const text = (value || '').trim();
  return text || '—';
}

export function listIssueCategory(
  item: Pick<CashPickupDisputeListItem, 'originalIssueCategory'>
): string {
  return issueReasonLabel(item.originalIssueCategory);
}
