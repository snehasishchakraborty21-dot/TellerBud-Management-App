/**
 * Approved scheduling timezone for Owner onboarding appointments.
 * Africa/Lusaka is permanently UTC+02:00 (no DST).
 */
export const ONBOARDING_APPOINTMENT_TIME_ZONE = 'Africa/Lusaka' as const;
export const ONBOARDING_APPOINTMENT_UTC_OFFSET = '+02:00' as const;

/** Request body for us-central1 `assignBusinessOnboardingExecutive`. */
export interface AssignBusinessOnboardingExecutiveRequest {
  applicationId: string;
  /** Canonical roster id (TB-EMP-######). Name is resolved server-side. */
  executiveId: string;
  /** Instant with explicit offset, e.g. 2026-11-22T10:30:00+02:00 */
  scheduledOnboardingDate: string;
  appointmentNotes?: string;
}

export interface ExecutiveAssignmentRecord {
  executiveId: string;
  executiveName: string;
  assignedAt: string;
  scheduledOnboardingDate: string;
  appointmentNotes?: string;
  status: 'Scheduled';
}

/** Successful response from `assignBusinessOnboardingExecutive`. */
export interface AssignBusinessOnboardingExecutiveResponse {
  applicationId: string;
  status: 'Onboarding in Progress';
  executiveAssignment: ExecutiveAssignmentRecord;
  /** True when this call wrote the assignment; false on matching idempotent retry. */
  created: boolean;
}

/** Default / max page sizes for `listBusinessOnboardingExecutives`. */
export const DEFAULT_ONBOARDING_EXECUTIVES_PAGE_SIZE = 20;
export const MAX_ONBOARDING_EXECUTIVES_PAGE_SIZE = 50;

/** Request body for us-central1 `listBusinessOnboardingExecutives`. */
export interface ListBusinessOnboardingExecutivesRequest {
  pageSize?: number;
  pageToken?: string;
}

/** Active Executive option for the Assign dialog picker. */
export interface ActiveExecutiveRosterOption {
  executiveId: string;
  name: string;
}

/** Successful response from `listBusinessOnboardingExecutives`. */
export interface ListBusinessOnboardingExecutivesResponse {
  executives: ActiveExecutiveRosterOption[];
  nextPageToken: string | null;
}

export type BusinessOnboardingAssignErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'aborted'
  | 'invalid_argument'
  | 'service_unavailable'
  | 'roster_unavailable'
  | 'unknown';

export interface BusinessOnboardingAssignError {
  kind: BusinessOnboardingAssignErrorKind;
  message: string;
  code?: string;
}
