import type { EndOfDayDeclarationPresence } from './endOfDayDeclarationPresence';
import type { AgentWorkShiftStatus } from './businessOwnerAgentWorkShift';
import { AGENT_WORK_SHIFT_TIME_ZONE } from './businessOwnerAgentWorkShift';

/**
 * Business Admin read-only End-of-Day closures.
 * listBusinessAdminEndOfDayClosures / getBusinessAdminEndOfDayClosure
 * in us-central1. These rows are agent attendance shifts, not cash
 * declarations. businessId is never sent; the session owns it.
 */

export type {
  AgentWorkShiftStatus,
} from './businessOwnerAgentWorkShift';

export {
  AGENT_PUBLIC_ID_PATTERN,
  AGENT_WORK_SHIFT_ID_PATTERN,
  AGENT_WORK_SHIFT_STATUS_COMPLETED,
  AGENT_WORK_SHIFT_STATUS_OPEN,
  AGENT_WORK_SHIFT_TIME_ZONE,
  DEFAULT_OWNER_WORK_SHIFT_PAGE_SIZE as DEFAULT_BA_END_OF_DAY_PAGE_SIZE,
  MAX_OWNER_WORK_SHIFT_PAGE_SIZE as MAX_BA_END_OF_DAY_PAGE_SIZE,
  OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN as BA_END_OF_DAY_BUSINESS_DATE_PATTERN,
  OWNER_WORK_SHIFT_STATUS_LABEL_COMPLETED as BA_END_OF_DAY_STATUS_LABEL_COMPLETED,
  OWNER_WORK_SHIFT_STATUS_LABEL_OPEN as BA_END_OF_DAY_STATUS_LABEL_OPEN,
} from './businessOwnerAgentWorkShift';

export const BA_END_OF_DAY_RECORD_KIND = 'agent_attendance_shift' as const;

export interface BusinessAdminEndOfDayClosureView {
  closureId: string;
  recordKind: typeof BA_END_OF_DAY_RECORD_KIND;
  attendanceStatus: AgentWorkShiftStatus;
  statusLabel: string;
  businessId: string;
  businessDate: string;
  timeZone: typeof AGENT_WORK_SHIFT_TIME_ZONE;
  publicAgentId: string;
  agentDisplayName: string | null;
  storeId: string;
  boothId: string;
  storeName: string | null;
  boothName: string | null;
  servicePointName: string | null;
  startedAt: string;
  endedAt: string | null;
  durationMs: number | null;
  /** Server overlay. Null when the closure response does not include it. */
  declarationPresence: EndOfDayDeclarationPresence | null;
}

export interface ListBusinessAdminEndOfDayClosuresInput {
  businessDate: string;
  agentPublicId?: string | null;
  attendanceStatus?: AgentWorkShiftStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export interface ListBusinessAdminEndOfDayClosuresResponse {
  businessDate: string;
  timeZone: typeof AGENT_WORK_SHIFT_TIME_ZONE;
  closures: BusinessAdminEndOfDayClosureView[];
  nextPageToken: string | null;
}

export interface GetBusinessAdminEndOfDayClosureResponse {
  closure: BusinessAdminEndOfDayClosureView;
}

export type BusinessAdminEndOfDayErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminEndOfDayError {
  kind: BusinessAdminEndOfDayErrorKind;
  message: string;
  code?: string;
}
