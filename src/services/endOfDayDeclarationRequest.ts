import type {
  EndOfDayDeclarationError,
  EndOfDayDeclarationStatus,
  EndOfDayReviewRequest,
  ListEndOfDayDeclarationsInput,
} from '../types/endOfDayDeclaration';
import {
  DEFAULT_END_OF_DAY_DECLARATION_PAGE_SIZE,
  END_OF_DAY_DECLARATION_STATUS_ACKNOWLEDGED,
  END_OF_DAY_DECLARATION_STATUS_EXCEPTION,
  END_OF_DAY_DECLARATION_STATUS_SUBMITTED,
  END_OF_DAY_REVIEW_ACKNOWLEDGE,
  MAX_END_OF_DAY_DECLARATION_PAGE_SIZE,
} from '../types/endOfDayDeclaration';
import {
  AGENT_PUBLIC_ID_PATTERN,
  AGENT_WORK_SHIFT_ID_PATTERN,
  OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN,
} from '../types/businessOwnerAgentWorkShift';

const FORBIDDEN_KEYS = [
  'businessId',
  'agentId',
  'role',
  'authUid',
  'declaredByRole',
  'reviewedByRole',
] as const;

function invalid(message: string): EndOfDayDeclarationError {
  return { kind: 'invalid_argument', message };
}

export function isAfricaLusakaCivilDate(value: string): boolean {
  if (!OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

function assertNoForbiddenKeys(payload: Record<string, unknown>): void {
  for (const key of FORBIDDEN_KEYS) {
    if (key in payload) {
      throw invalid('Unexpected declaration fields are not allowed.');
    }
  }
}

export function buildListEndOfDayDeclarationsPayload(
  input: ListEndOfDayDeclarationsInput
): Record<string, unknown> {
  const businessDate = input.businessDate.trim();
  if (!isAfricaLusakaCivilDate(businessDate)) {
    throw invalid('businessDate must be a valid Africa/Lusaka calendar date.');
  }
  const payload: Record<string, unknown> = {
    businessDate,
    pageSize: Math.min(
      Math.max(input.pageSize ?? DEFAULT_END_OF_DAY_DECLARATION_PAGE_SIZE, 1),
      MAX_END_OF_DAY_DECLARATION_PAGE_SIZE
    ),
  };
  const publicAgentId = input.publicAgentId?.trim() ?? '';
  if (publicAgentId) {
    if (!AGENT_PUBLIC_ID_PATTERN.test(publicAgentId)) {
      throw invalid('publicAgentId must be a TB-AGT-###### id.');
    }
    payload.publicAgentId = publicAgentId;
  }
  if (input.status) {
    if (
      input.status !== END_OF_DAY_DECLARATION_STATUS_SUBMITTED &&
      input.status !== END_OF_DAY_DECLARATION_STATUS_ACKNOWLEDGED &&
      input.status !== END_OF_DAY_DECLARATION_STATUS_EXCEPTION
    ) {
      throw invalid('status is invalid.');
    }
    payload.status = input.status satisfies EndOfDayDeclarationStatus;
  }
  const pageToken = input.pageToken?.trim() ?? '';
  if (pageToken) payload.pageToken = pageToken;
  assertNoForbiddenKeys(payload);
  return payload;
}

export function buildGetEndOfDayDeclarationPayload(
  shiftId: string
): { shiftId: string } {
  const id = shiftId.trim();
  if (!AGENT_WORK_SHIFT_ID_PATTERN.test(id)) {
    throw invalid('shiftId is invalid.');
  }
  return { shiftId: id };
}

export function buildReviewEndOfDayDeclarationPayload(
  request: EndOfDayReviewRequest
): Record<string, unknown> {
  const shiftId = request.shiftId.trim();
  if (!AGENT_WORK_SHIFT_ID_PATTERN.test(shiftId)) {
    throw invalid('shiftId is invalid.');
  }
  if (
    !Number.isSafeInteger(request.expectedRevision) ||
    request.expectedRevision < 1
  ) {
    throw invalid('expectedRevision must be a positive safe integer.');
  }
  const payload: Record<string, unknown> = {
    shiftId,
    action: request.action,
    expectedRevision: request.expectedRevision,
    idempotencyKey: request.idempotencyKey,
  };
  if (request.action === END_OF_DAY_REVIEW_ACKNOWLEDGE) {
    assertNoForbiddenKeys(payload);
    return payload;
  }
  payload.reasonCode = request.reasonCode;
  payload.note = request.note;
  assertNoForbiddenKeys(payload);
  return payload;
}
