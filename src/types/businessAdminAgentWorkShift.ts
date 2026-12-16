/**
 * Business Admin Agent attendance work-shift DTOs
 * (listBusinessAdminAgentWorkShifts / getBusinessAdminAgentWorkShift).
 *
 * Wire shape mirrors Owner Step 19I. BA service/authorization stay separate.
 * completed_shift means Attendance ended — not cash reconciled.
 */

export type {
  AgentWorkShiftStatus,
  LiveAttendanceShiftMetrics,
} from './businessOwnerAgentWorkShift';

export {
  AGENT_PUBLIC_ID_PATTERN,
  AGENT_WORK_SHIFT_ATTENDANCE_KIND,
  AGENT_WORK_SHIFT_ID_PATTERN,
  AGENT_WORK_SHIFT_STATUS_COMPLETED,
  AGENT_WORK_SHIFT_STATUS_OPEN,
  AGENT_WORK_SHIFT_TIME_ZONE,
  DEFAULT_OWNER_WORK_SHIFT_PAGE_SIZE as DEFAULT_BA_WORK_SHIFT_PAGE_SIZE,
  MAX_OWNER_WORK_SHIFT_PAGE_SIZE as MAX_BA_WORK_SHIFT_PAGE_SIZE,
  OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN as BA_WORK_SHIFT_BUSINESS_DATE_PATTERN,
  OWNER_WORK_SHIFT_STATUS_DESCRIPTION_COMPLETED as BA_WORK_SHIFT_STATUS_DESCRIPTION_COMPLETED,
  OWNER_WORK_SHIFT_STATUS_DESCRIPTION_OPEN as BA_WORK_SHIFT_STATUS_DESCRIPTION_OPEN,
  OWNER_WORK_SHIFT_STATUS_LABEL_COMPLETED as BA_WORK_SHIFT_STATUS_LABEL_COMPLETED,
  OWNER_WORK_SHIFT_STATUS_LABEL_OPEN as BA_WORK_SHIFT_STATUS_LABEL_OPEN,
} from './businessOwnerAgentWorkShift';

import type {
  BusinessOwnerAgentWorkShiftView,
  GetBusinessOwnerAgentWorkShiftResponse,
  ListBusinessOwnerAgentWorkShiftsResponse,
} from './businessOwnerAgentWorkShift';
import type { AgentWorkShiftStatus } from './businessOwnerAgentWorkShift';

/** Same allowlisted roster fields as Owner work-shift view. */
export type BusinessAdminAgentWorkShiftView = BusinessOwnerAgentWorkShiftView;

export type ListBusinessAdminAgentWorkShiftsResponse =
  ListBusinessOwnerAgentWorkShiftsResponse;

export type GetBusinessAdminAgentWorkShiftResponse =
  GetBusinessOwnerAgentWorkShiftResponse;

export interface ListBusinessAdminAgentWorkShiftsInput {
  businessDate?: string | null;
  agentPublicId?: string | null;
  status?: AgentWorkShiftStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessAdminAgentWorkShiftErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminAgentWorkShiftError {
  kind: BusinessAdminAgentWorkShiftErrorKind;
  message: string;
  code?: string;
}
