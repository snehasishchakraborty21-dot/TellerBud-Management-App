import type { EndOfDayDeclarationPresence } from './endOfDayDeclarationPresence';

/**
 * Business Owner Agent attendance work-shift DTOs
 * (listBusinessOwnerAgentWorkShifts / getBusinessOwnerAgentWorkShift).
 *
 * Backend statuses are snake_case. completed_shift means Attendance ended —
 * not cash reconciled or verified on-site presence. No money fields.
 */

export const AGENT_WORK_SHIFT_STATUS_OPEN = 'open_shift' as const;
export const AGENT_WORK_SHIFT_STATUS_COMPLETED = 'completed_shift' as const;

export type AgentWorkShiftStatus =
  | typeof AGENT_WORK_SHIFT_STATUS_OPEN
  | typeof AGENT_WORK_SHIFT_STATUS_COMPLETED;

export const AGENT_WORK_SHIFT_ATTENDANCE_KIND =
  'agent_attendance_shift' as const;

export const AGENT_WORK_SHIFT_TIME_ZONE = 'Africa/Lusaka' as const;

/** Owner-facing labels from Step 19H. */
export const OWNER_WORK_SHIFT_STATUS_LABEL_OPEN = 'Attendance open';
export const OWNER_WORK_SHIFT_STATUS_LABEL_COMPLETED = 'Attendance ended';

export const OWNER_WORK_SHIFT_STATUS_DESCRIPTION_OPEN =
  'Agent-started attendance shift. Duration while open is wall-clock only; ' +
  'not verified on-site presence. No cash or float declaration.';

export const OWNER_WORK_SHIFT_STATUS_DESCRIPTION_COMPLETED =
  'Attendance ended by the Agent. Duration is wall-clock elapsed time ' +
  'between server start and end only — not verified on-site presence, ' +
  'cash reconciliation, or provider verification.';

export const AGENT_WORK_SHIFT_ID_PATTERN = /^TB-SHF-\d{6,10}$/;
export const AGENT_PUBLIC_ID_PATTERN = /^TB-AGT-\d{6}$/;
export const OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const DEFAULT_OWNER_WORK_SHIFT_PAGE_SIZE = 20;
export const MAX_OWNER_WORK_SHIFT_PAGE_SIZE = 50;

export interface BusinessOwnerAgentWorkShiftView {
  shiftId: string;
  status: AgentWorkShiftStatus;
  attendanceKind: typeof AGENT_WORK_SHIFT_ATTENDANCE_KIND;
  statusLabel: string;
  statusDescription: string;
  businessId: string;
  /** Saved Africa/Lusaka civil date at Start (YYYY-MM-DD). */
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
  /** Wall-clock ms when completed; null while open. Not verified presence. */
  durationMs: number | null;
  /** Server overlay. Null when the attendance response does not include it. */
  declarationPresence: EndOfDayDeclarationPresence | null;
}

export interface ListBusinessOwnerAgentWorkShiftsResponse {
  shifts: BusinessOwnerAgentWorkShiftView[];
  nextPageToken: string | null;
}

export interface GetBusinessOwnerAgentWorkShiftResponse {
  shift: BusinessOwnerAgentWorkShiftView;
}

export interface ListBusinessOwnerAgentWorkShiftsInput {
  businessDate?: string | null;
  agentPublicId?: string | null;
  status?: AgentWorkShiftStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessOwnerAgentWorkShiftErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerAgentWorkShiftError {
  kind: BusinessOwnerAgentWorkShiftErrorKind;
  message: string;
  code?: string;
}

/** Live Attendance KPI counts (complete only after walking all pages). */
export interface LiveAttendanceShiftMetrics {
  totalShifts: number;
  attendanceOpen: number;
  attendanceEnded: number;
}
