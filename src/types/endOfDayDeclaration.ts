/**
 * End-of-day cash declaration reads and reviews.
 * Owner: listBusinessOwnerEndOfDayDeclarations,
 * getBusinessOwnerEndOfDayDeclaration,
 * reviewBusinessOwnerEndOfDayDeclaration.
 * Business Admin uses the matching Business Admin callables.
 * All are us-central1. businessId, Agent identity, and role are session-owned.
 * A count is never reconciled or balanced here. Expected cash stays unavailable.
 */

import type { EndOfDayDeclarationPresence } from './endOfDayDeclarationPresence';

export type { EndOfDayDeclarationPresence };

export const END_OF_DAY_DECLARATION_RECORD_KIND =
  'agent_cash_declaration' as const;

export const END_OF_DAY_DECLARATION_TIME_ZONE = 'Africa/Lusaka' as const;

export const END_OF_DAY_DECLARATION_STATUS_SUBMITTED = 'submitted' as const;
export const END_OF_DAY_DECLARATION_STATUS_ACKNOWLEDGED =
  'acknowledged' as const;
export const END_OF_DAY_DECLARATION_STATUS_EXCEPTION = 'exception' as const;

export type EndOfDayDeclarationStatus =
  | typeof END_OF_DAY_DECLARATION_STATUS_SUBMITTED
  | typeof END_OF_DAY_DECLARATION_STATUS_ACKNOWLEDGED
  | typeof END_OF_DAY_DECLARATION_STATUS_EXCEPTION;

export const END_OF_DAY_REVIEW_ACKNOWLEDGE = 'acknowledge' as const;
export const END_OF_DAY_REVIEW_FLAG = 'flag_exception' as const;

export type EndOfDayReviewAction =
  | typeof END_OF_DAY_REVIEW_ACKNOWLEDGE
  | typeof END_OF_DAY_REVIEW_FLAG;

export const END_OF_DAY_FLAG_REASON_COUNT_DISPUTED = 'count_disputed' as const;
export const END_OF_DAY_FLAG_REASON_COUNT_INCOMPLETE =
  'count_incomplete' as const;
export const END_OF_DAY_FLAG_REASON_OTHER = 'other' as const;

export const END_OF_DAY_FLAG_REASON_CODES = [
  END_OF_DAY_FLAG_REASON_COUNT_DISPUTED,
  END_OF_DAY_FLAG_REASON_COUNT_INCOMPLETE,
  END_OF_DAY_FLAG_REASON_OTHER,
] as const;

export type EndOfDayFlagReasonCode =
  (typeof END_OF_DAY_FLAG_REASON_CODES)[number];

export const END_OF_DAY_DECLARATION_ID_PATTERN = /^TB-EOD-\d{6,10}$/;
export const END_OF_DAY_NOTE_MAX_LENGTH = 500;
export const END_OF_DAY_IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

export const DEFAULT_END_OF_DAY_DECLARATION_PAGE_SIZE = 20;
export const MAX_END_OF_DAY_DECLARATION_PAGE_SIZE = 50;

export interface EndOfDayDeclarationHistoryItem {
  declarationId: string;
  revision: number;
  status: EndOfDayDeclarationStatus;
  declaredCash: string;
  submittedAt: string;
  reviewedAt: string | null;
  reviewAction: EndOfDayReviewAction | null;
  flagReasonCode: EndOfDayFlagReasonCode | null;
  reviewNote: string | null;
  supersedesDeclarationId: string | null;
  amendmentReason: string | null;
}

export interface EndOfDayDeclarationView {
  declarationId: string;
  recordKind: typeof END_OF_DAY_DECLARATION_RECORD_KIND;
  shiftId: string;
  businessDate: string;
  timeZone: typeof END_OF_DAY_DECLARATION_TIME_ZONE;
  publicAgentId: string;
  agentDisplayName: string | null;
  storeId: string;
  boothId: string;
  storeName: string | null;
  boothName: string | null;
  servicePointName: string | null;
  startedAt: string;
  endedAt: string;
  declaredCash: string;
  declaredAt: string;
  declaredByPublicId: string;
  submittedAt: string;
  status: EndOfDayDeclarationStatus;
  revision: number;
  correctionCount: number;
  reviewAction: EndOfDayReviewAction | null;
  flagReasonCode: EndOfDayFlagReasonCode | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  reviewedByRole: 'business_owner' | 'business_admin' | null;
  reviewedByPublicId: string | null;
  supersedesDeclarationId: string | null;
  amendmentReason: string | null;
}

export interface EndOfDayDeclarationDetail extends EndOfDayDeclarationView {
  history: EndOfDayDeclarationHistoryItem[];
}

export interface ListEndOfDayDeclarationsInput {
  businessDate: string;
  publicAgentId?: string | null;
  status?: EndOfDayDeclarationStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export interface ListEndOfDayDeclarationsResponse {
  businessDate: string;
  timeZone: typeof END_OF_DAY_DECLARATION_TIME_ZONE;
  declarations: EndOfDayDeclarationView[];
  nextPageToken: string | null;
}

export interface GetEndOfDayDeclarationResponse {
  declaration: EndOfDayDeclarationDetail;
}

export type EndOfDayReviewRequest =
  | {
      shiftId: string;
      action: typeof END_OF_DAY_REVIEW_ACKNOWLEDGE;
      expectedRevision: number;
      idempotencyKey: string;
    }
  | {
      shiftId: string;
      action: typeof END_OF_DAY_REVIEW_FLAG;
      expectedRevision: number;
      idempotencyKey: string;
      reasonCode: EndOfDayFlagReasonCode;
      note: string;
    };

export interface ReviewEndOfDayDeclarationResponse {
  created: boolean;
  declaration: EndOfDayDeclarationView;
}

export type EndOfDayDeclarationErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'already_exists'
  | 'service_unavailable'
  | 'unknown';

export interface EndOfDayDeclarationError {
  kind: EndOfDayDeclarationErrorKind;
  message: string;
  code?: string;
}
