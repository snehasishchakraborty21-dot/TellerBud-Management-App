import type {
  EndOfDayDeclarationDetail,
  EndOfDayDeclarationError,
  EndOfDayDeclarationErrorKind,
  EndOfDayDeclarationHistoryItem,
  EndOfDayDeclarationStatus,
  EndOfDayDeclarationView,
  EndOfDayFlagReasonCode,
  EndOfDayReviewRequest,
  GetEndOfDayDeclarationResponse,
  ListEndOfDayDeclarationsResponse,
  ReviewEndOfDayDeclarationResponse,
} from '../types/endOfDayDeclaration';
import {
  END_OF_DAY_DECLARATION_ID_PATTERN,
  END_OF_DAY_DECLARATION_RECORD_KIND,
  END_OF_DAY_DECLARATION_STATUS_ACKNOWLEDGED,
  END_OF_DAY_DECLARATION_STATUS_EXCEPTION,
  END_OF_DAY_DECLARATION_STATUS_SUBMITTED,
  END_OF_DAY_DECLARATION_TIME_ZONE,
  END_OF_DAY_FLAG_REASON_CODES,
  END_OF_DAY_IDEMPOTENCY_KEY_PATTERN,
  END_OF_DAY_NOTE_MAX_LENGTH,
  END_OF_DAY_REVIEW_ACKNOWLEDGE,
  END_OF_DAY_REVIEW_FLAG,
} from '../types/endOfDayDeclaration';
import type { EndOfDayDeclarationPresence } from '../types/endOfDayDeclarationPresence';
import {
  END_OF_DAY_DECLARATION_STATE_NOT_APPLICABLE,
  END_OF_DAY_DECLARATION_STATE_REQUIRED,
} from '../types/endOfDayDeclarationPresence';
import {
  AGENT_PUBLIC_ID_PATTERN,
  AGENT_WORK_SHIFT_ID_PATTERN,
  OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN,
} from '../types/businessOwnerAgentWorkShift';

export const END_OF_DAY_REVISION_CONFLICT_MESSAGE =
  'The declaration was updated. Retry with the current revision.';

export const END_OF_DAY_DECLARATION_NOT_FOUND_MESSAGE =
  'Cash declaration was not found.';

export const LIVE_EOD_DECLARATION_LIST_NOTICE =
  'Only submitted declarations are listed. A shift without a count is not added here.';

export const LIVE_EOD_DECLARATION_REVIEW_NOTICE =
  'Acknowledging a declared count does not reconcile it. Expected cash is not established.';

const PRESENCE_LABELS: Record<
  EndOfDayDeclarationPresence['declarationState'],
  string
> = {
  [END_OF_DAY_DECLARATION_STATE_NOT_APPLICABLE]: 'Not applicable',
  [END_OF_DAY_DECLARATION_STATE_REQUIRED]: 'Declaration required',
  submitted: 'Submitted',
  acknowledged: 'Acknowledged',
  exception: 'Exception',
};

const STATUS_LABELS: Record<EndOfDayDeclarationStatus, string> = {
  [END_OF_DAY_DECLARATION_STATUS_SUBMITTED]: 'Submitted',
  [END_OF_DAY_DECLARATION_STATUS_ACKNOWLEDGED]: 'Acknowledged',
  [END_OF_DAY_DECLARATION_STATUS_EXCEPTION]: 'Exception',
};

const FLAG_REASON_LABELS: Record<EndOfDayFlagReasonCode, string> = {
  count_disputed: 'Count disputed',
  count_incomplete: 'Count incomplete',
  other: 'Other',
};

const DOCUMENT_STATES = new Set<EndOfDayDeclarationPresence['declarationState']>([
  'submitted',
  'acknowledged',
  'exception',
]);

const listeners = new Set<() => void>();

export function notifyEndOfDayDeclarationsChanged(): void {
  listeners.forEach((listener) => listener());
}

export function subscribeEndOfDayDeclarationsChanged(
  listener: () => void
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function endOfDayDeclarationStatusLabel(
  status: EndOfDayDeclarationStatus
): string {
  return STATUS_LABELS[status];
}

export function endOfDayFlagReasonLabel(code: EndOfDayFlagReasonCode): string {
  return FLAG_REASON_LABELS[code];
}

export function formatEndOfDayDeclaredCount(declaredCash: string): string {
  return `ZMW ${declaredCash}`;
}

export function isUncertainEndOfDayReviewError(
  error: EndOfDayDeclarationError
): boolean {
  return error.kind === 'service_unavailable' || error.kind === 'unknown';
}

export function isEndOfDayRevisionConflict(
  error: EndOfDayDeclarationError
): boolean {
  return (
    error.kind === 'failed_precondition' &&
    error.message.includes('Retry with the current revision')
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNullableString(value: unknown): string | null {
  const trimmed = asTrimmedString(value);
  return trimmed === '' ? null : trimmed;
}

function isDeclarationStatus(value: string): value is EndOfDayDeclarationStatus {
  return (
    value === END_OF_DAY_DECLARATION_STATUS_SUBMITTED ||
    value === END_OF_DAY_DECLARATION_STATUS_ACKNOWLEDGED ||
    value === END_OF_DAY_DECLARATION_STATUS_EXCEPTION
  );
}

function isFlagReason(value: string): value is EndOfDayFlagReasonCode {
  return (END_OF_DAY_FLAG_REASON_CODES as readonly string[]).includes(value);
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function unavailableMoneyStaysNull(root: Record<string, unknown>): boolean {
  return (
    root.expectedCashState === 'not_established' &&
    root.expectedCashNgwee === null &&
    root.varianceNgwee === null &&
    root.formulaId === null &&
    root.formulaVersion === null &&
    root.ledgerFrozen === false
  );
}

/**
 * Reads the server presence overlay. Missing fields stay missing.
 * Unknown or inconsistent values are dropped instead of relabeled.
 */
export function readEndOfDayDeclarationPresence(
  root: Record<string, unknown>
): EndOfDayDeclarationPresence | null {
  const stateMissing =
    root.declarationState === undefined || root.declarationState === null;
  const labelMissing =
    root.declarationStateLabel === undefined ||
    root.declarationStateLabel === null;
  const idMissing =
    root.activeDeclarationId === undefined || root.activeDeclarationId === null;
  if (stateMissing && labelMissing && idMissing) return null;

  const state = asTrimmedString(root.declarationState);
  if (
    state !== END_OF_DAY_DECLARATION_STATE_NOT_APPLICABLE &&
    state !== END_OF_DAY_DECLARATION_STATE_REQUIRED &&
    state !== 'submitted' &&
    state !== 'acknowledged' &&
    state !== 'exception'
  ) {
    return null;
  }
  const label =
    PRESENCE_LABELS[state as EndOfDayDeclarationPresence['declarationState']];
  if (!labelMissing && asTrimmedString(root.declarationStateLabel) !== label) {
    return null;
  }

  let activeDeclarationId: string | null = null;
  if (!idMissing) {
    activeDeclarationId = asTrimmedString(root.activeDeclarationId);
    if (!END_OF_DAY_DECLARATION_ID_PATTERN.test(activeDeclarationId)) {
      return null;
    }
  }
  const documented = DOCUMENT_STATES.has(
    state as EndOfDayDeclarationPresence['declarationState']
  );
  if (documented && activeDeclarationId === null) return null;
  if (!documented && activeDeclarationId !== null) return null;

  return {
    declarationState: state as EndOfDayDeclarationPresence['declarationState'],
    declarationStateLabel: label,
    activeDeclarationId,
  };
}

export function declarationPresenceHasDocument(
  presence: EndOfDayDeclarationPresence | null | undefined
): boolean {
  return Boolean(
    presence &&
      presence.activeDeclarationId &&
      DOCUMENT_STATES.has(presence.declarationState)
  );
}

function parseHistoryItem(value: unknown): EndOfDayDeclarationHistoryItem | null {
  const root = asRecord(value);
  if (!root) return null;
  const declarationId = asTrimmedString(root.declarationId);
  if (!END_OF_DAY_DECLARATION_ID_PATTERN.test(declarationId)) return null;
  const status = asTrimmedString(root.status);
  if (!isDeclarationStatus(status)) return null;
  if (!isPositiveInteger(root.revision)) return null;
  const declaredCash = asTrimmedString(root.declaredCash);
  if (!/^\d+\.\d{2}$/.test(declaredCash)) return null;
  const submittedAt = asTrimmedString(root.submittedAt);
  if (!submittedAt) return null;
  const reviewActionRaw = root.reviewAction;
  let reviewAction: EndOfDayDeclarationHistoryItem['reviewAction'] = null;
  if (reviewActionRaw !== null) {
    const action = asTrimmedString(reviewActionRaw);
    if (
      action !== END_OF_DAY_REVIEW_ACKNOWLEDGE &&
      action !== END_OF_DAY_REVIEW_FLAG
    ) {
      return null;
    }
    reviewAction = action;
  }
  const flagRaw = root.flagReasonCode;
  let flagReasonCode: EndOfDayFlagReasonCode | null = null;
  if (flagRaw !== null) {
    const code = asTrimmedString(flagRaw);
    if (!isFlagReason(code)) return null;
    flagReasonCode = code;
  }
  const supersedes = root.supersedesDeclarationId;
  let supersedesDeclarationId: string | null = null;
  if (supersedes !== null) {
    supersedesDeclarationId = asTrimmedString(supersedes);
    if (!END_OF_DAY_DECLARATION_ID_PATTERN.test(supersedesDeclarationId)) {
      return null;
    }
  }
  return {
    declarationId,
    revision: root.revision,
    status,
    declaredCash,
    submittedAt,
    reviewedAt: readNullableString(root.reviewedAt),
    reviewAction,
    flagReasonCode,
    reviewNote: readNullableString(root.reviewNote),
    supersedesDeclarationId,
    amendmentReason: readNullableString(root.amendmentReason),
  };
}

export function parseEndOfDayDeclarationView(
  value: unknown
): EndOfDayDeclarationView | null {
  const root = asRecord(value);
  if (!root) return null;
  const declarationId = asTrimmedString(root.declarationId);
  if (!END_OF_DAY_DECLARATION_ID_PATTERN.test(declarationId)) return null;
  if (asTrimmedString(root.recordKind) !== END_OF_DAY_DECLARATION_RECORD_KIND) {
    return null;
  }
  const shiftId = asTrimmedString(root.shiftId);
  if (!AGENT_WORK_SHIFT_ID_PATTERN.test(shiftId)) return null;
  const businessDate = asTrimmedString(root.businessDate);
  if (!OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN.test(businessDate)) return null;
  if (asTrimmedString(root.timeZone) !== END_OF_DAY_DECLARATION_TIME_ZONE) {
    return null;
  }
  const publicAgentId = asTrimmedString(root.publicAgentId);
  if (!AGENT_PUBLIC_ID_PATTERN.test(publicAgentId)) return null;
  const storeId = asTrimmedString(root.storeId);
  const boothId = asTrimmedString(root.boothId);
  if (!storeId || !boothId) return null;
  const startedAt = asTrimmedString(root.startedAt);
  const endedAt = asTrimmedString(root.endedAt);
  const declaredAt = asTrimmedString(root.declaredAt);
  const submittedAt = asTrimmedString(root.submittedAt);
  const declaredByPublicId = asTrimmedString(root.declaredByPublicId);
  if (
    !startedAt ||
    !endedAt ||
    !declaredAt ||
    !submittedAt ||
    !AGENT_PUBLIC_ID_PATTERN.test(declaredByPublicId)
  ) {
    return null;
  }
  if (root.declaredByRole !== 'agent' || root.currency !== 'ZMW') return null;
  if (!unavailableMoneyStaysNull(root)) return null;
  if (!isNonNegativeInteger(root.declaredCashNgwee)) return null;
  const declaredCash = asTrimmedString(root.declaredCash);
  if (!/^\d+\.\d{2}$/.test(declaredCash)) return null;
  const status = asTrimmedString(root.status);
  if (!isDeclarationStatus(status)) return null;
  if (!isPositiveInteger(root.revision)) return null;
  if (!isNonNegativeInteger(root.correctionCount)) return null;

  const reviewActionRaw = root.reviewAction;
  let reviewAction: EndOfDayDeclarationView['reviewAction'] = null;
  if (reviewActionRaw !== null) {
    const action = asTrimmedString(reviewActionRaw);
    if (
      action !== END_OF_DAY_REVIEW_ACKNOWLEDGE &&
      action !== END_OF_DAY_REVIEW_FLAG
    ) {
      return null;
    }
    reviewAction = action;
  }
  const flagRaw = root.flagReasonCode;
  let flagReasonCode: EndOfDayFlagReasonCode | null = null;
  if (flagRaw !== null) {
    const code = asTrimmedString(flagRaw);
    if (!isFlagReason(code)) return null;
    flagReasonCode = code;
  }
  const reviewedByRoleRaw = root.reviewedByRole;
  let reviewedByRole: EndOfDayDeclarationView['reviewedByRole'] = null;
  if (reviewedByRoleRaw !== null) {
    const role = asTrimmedString(reviewedByRoleRaw);
    if (role !== 'business_owner' && role !== 'business_admin') return null;
    reviewedByRole = role;
  }
  const supersedes = root.supersedesDeclarationId;
  let supersedesDeclarationId: string | null = null;
  if (supersedes !== null) {
    supersedesDeclarationId = asTrimmedString(supersedes);
    if (!END_OF_DAY_DECLARATION_ID_PATTERN.test(supersedesDeclarationId)) {
      return null;
    }
  }

  return {
    declarationId,
    recordKind: END_OF_DAY_DECLARATION_RECORD_KIND,
    shiftId,
    businessDate,
    timeZone: END_OF_DAY_DECLARATION_TIME_ZONE,
    publicAgentId,
    agentDisplayName: readNullableString(root.agentDisplayName),
    storeId,
    boothId,
    storeName: readNullableString(root.storeName),
    boothName: readNullableString(root.boothName),
    servicePointName: readNullableString(root.servicePointName),
    startedAt,
    endedAt,
    declaredCash,
    declaredAt,
    declaredByPublicId,
    submittedAt,
    status,
    revision: root.revision,
    correctionCount: root.correctionCount,
    reviewAction,
    flagReasonCode,
    reviewNote: readNullableString(root.reviewNote),
    reviewedAt: readNullableString(root.reviewedAt),
    reviewedByRole,
    reviewedByPublicId: readNullableString(root.reviewedByPublicId),
    supersedesDeclarationId,
    amendmentReason: readNullableString(root.amendmentReason),
  };
}

export function parseListEndOfDayDeclarationsResponse(
  data: unknown
): ListEndOfDayDeclarationsResponse {
  const root = asRecord(data);
  const businessDate = asTrimmedString(root?.businessDate);
  if (
    !root ||
    !Array.isArray(root.declarations) ||
    !OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN.test(businessDate) ||
    asTrimmedString(root.timeZone) !== END_OF_DAY_DECLARATION_TIME_ZONE
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listEndOfDayDeclarations response.',
    } satisfies EndOfDayDeclarationError;
  }
  const declarations: EndOfDayDeclarationView[] = [];
  for (const item of root.declarations) {
    const mapped = parseEndOfDayDeclarationView(item);
    if (!mapped) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid listEndOfDayDeclarations response.',
      } satisfies EndOfDayDeclarationError;
    }
    declarations.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return {
    businessDate,
    timeZone: END_OF_DAY_DECLARATION_TIME_ZONE,
    declarations,
    nextPageToken,
  };
}

export function parseGetEndOfDayDeclarationResponse(
  data: unknown
): GetEndOfDayDeclarationResponse {
  const root = asRecord(data);
  const view = parseEndOfDayDeclarationView(root?.declaration);
  const detailRoot = asRecord(root?.declaration);
  if (!view || !detailRoot || !Array.isArray(detailRoot.history)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getEndOfDayDeclaration response.',
    } satisfies EndOfDayDeclarationError;
  }
  const history: EndOfDayDeclarationHistoryItem[] = [];
  for (const item of detailRoot.history) {
    const mapped = parseHistoryItem(item);
    if (!mapped) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid getEndOfDayDeclaration response.',
      } satisfies EndOfDayDeclarationError;
    }
    history.push(mapped);
  }
  const declaration: EndOfDayDeclarationDetail = { ...view, history };
  return { declaration };
}

export function parseReviewEndOfDayDeclarationResponse(
  data: unknown
): ReviewEndOfDayDeclarationResponse {
  const root = asRecord(data);
  const declaration = parseEndOfDayDeclarationView(root?.declaration);
  if (!root || typeof root.created !== 'boolean' || !declaration) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid reviewEndOfDayDeclaration response.',
    } satisfies EndOfDayDeclarationError;
  }
  return { created: root.created, declaration };
}

export function endOfDayDeclarationErrorMessage(
  kind: EndOfDayDeclarationErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner or Business Admin to review cash declarations.';
    case 'permission':
      return 'This account cannot review this cash declaration.';
    case 'not_found':
      return END_OF_DAY_DECLARATION_NOT_FOUND_MESSAGE;
    case 'invalid_argument':
      return 'Invalid cash declaration request.';
    case 'failed_precondition':
      return 'The cash declaration could not be reviewed in its current state.';
    case 'already_exists':
      return 'That review request was already used with a different payload.';
    case 'service_unavailable':
      return 'Cash declarations are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load cash declarations right now. Please try again.';
  }
}

export function mapEndOfDayDeclarationError(
  err: unknown
): EndOfDayDeclarationError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as EndOfDayDeclarationError).message === 'string' &&
    typeof (err as EndOfDayDeclarationError).kind === 'string'
  ) {
    return err as EndOfDayDeclarationError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const messageFromServer =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';
  const normalized = code.replace(/^functions\//, '');
  const serverMessage = messageFromServer.trim();

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: endOfDayDeclarationErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: serverMessage || endOfDayDeclarationErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found') {
    return {
      kind: 'not_found',
      message: endOfDayDeclarationErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message: serverMessage || endOfDayDeclarationErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message:
        serverMessage || endOfDayDeclarationErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'already-exists') {
    return {
      kind: 'already_exists',
      message: serverMessage || endOfDayDeclarationErrorMessage('already_exists'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'aborted' ||
    normalized === 'cancelled' ||
    normalized === 'internal' ||
    /network|unavailable|failed to fetch/i.test(messageFromServer)
  ) {
    return {
      kind: 'service_unavailable',
      message: endOfDayDeclarationErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: endOfDayDeclarationErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function allocateEndOfDayReviewIdempotencyKey(): string {
  const key = globalThis.crypto.randomUUID();
  if (!END_OF_DAY_IDEMPOTENCY_KEY_PATTERN.test(key)) {
    throw {
      kind: 'invalid_argument',
      message: 'idempotencyKey must be 8-128 URL-safe characters.',
    } satisfies EndOfDayDeclarationError;
  }
  return key;
}

export function createEndOfDayReviewRequest(input: {
  shiftId: string;
  action: EndOfDayReviewRequest['action'];
  expectedRevision: number;
  idempotencyKey?: string;
  reasonCode?: string | null;
  note?: string | null;
}): EndOfDayReviewRequest {
  const shiftId = input.shiftId.trim();
  if (!AGENT_WORK_SHIFT_ID_PATTERN.test(shiftId)) {
    throw {
      kind: 'invalid_argument',
      message: 'shiftId is invalid.',
    } satisfies EndOfDayDeclarationError;
  }
  if (!isPositiveInteger(input.expectedRevision)) {
    throw {
      kind: 'invalid_argument',
      message: 'expectedRevision must be a positive safe integer.',
    } satisfies EndOfDayDeclarationError;
  }
  const idempotencyKey = (
    input.idempotencyKey ?? allocateEndOfDayReviewIdempotencyKey()
  ).trim();
  if (!END_OF_DAY_IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey)) {
    throw {
      kind: 'invalid_argument',
      message: 'idempotencyKey must be 8-128 URL-safe characters.',
    } satisfies EndOfDayDeclarationError;
  }
  if (input.action === END_OF_DAY_REVIEW_ACKNOWLEDGE) {
    if (input.reasonCode !== undefined && input.reasonCode !== null) {
      throw {
        kind: 'invalid_argument',
        message: 'Unexpected reviewEndOfDayDeclaration fields are not allowed.',
      } satisfies EndOfDayDeclarationError;
    }
    return {
      shiftId,
      action: END_OF_DAY_REVIEW_ACKNOWLEDGE,
      expectedRevision: input.expectedRevision,
      idempotencyKey,
    };
  }
  if (input.action !== END_OF_DAY_REVIEW_FLAG) {
    throw {
      kind: 'invalid_argument',
      message: 'action must be acknowledge or flag_exception.',
    } satisfies EndOfDayDeclarationError;
  }
  const reasonCode = asTrimmedString(input.reasonCode);
  if (!isFlagReason(reasonCode)) {
    throw {
      kind: 'invalid_argument',
      message: 'reasonCode must be count_disputed, count_incomplete, or other.',
    } satisfies EndOfDayDeclarationError;
  }
  const note = typeof input.note === 'string' ? input.note.trim() : '';
  if (!note) {
    throw {
      kind: 'invalid_argument',
      message: 'note is required.',
    } satisfies EndOfDayDeclarationError;
  }
  if (note.length > END_OF_DAY_NOTE_MAX_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: `note must be at most ${END_OF_DAY_NOTE_MAX_LENGTH} characters.`,
    } satisfies EndOfDayDeclarationError;
  }
  return {
    shiftId,
    action: END_OF_DAY_REVIEW_FLAG,
    expectedRevision: input.expectedRevision,
    idempotencyKey,
    reasonCode,
    note,
  };
}
