/** Appointment payload from `getBusinessOnboardingExecutiveAssignment`. */
export interface BusinessOnboardingExecutiveAppointment {
  executiveId: string;
  executiveName: string;
  scheduledOnboardingDate: string;
  assignedAt: string;
  /** Includes Scheduled | Pending Reschedule | Completed | … */
  status: string;
  appointmentNotes?: string;
}

/**
 * Allowlisted website submission snapshot from
 * `getBusinessOnboardingExecutiveAssignment` (read-only Step 1 prefill).
 */
export interface BusinessOnboardingExecutiveWebsiteSummary {
  ownerFullName: string | null;
  businessName: string | null;
  email: string | null;
  phone: string | null;
  operatingCities: string[];
  cityLocations: Record<string, string>;
  numberOfAgents: number | null;
  selectedProviders: string[];
  submittedAt: string | null;
  additionalInformation: string | null;
}

/** Response from us-central1 `getBusinessOnboardingExecutiveAssignment`. */
export interface GetBusinessOnboardingExecutiveAssignmentResponse {
  applicationId: string;
  /** Application status, e.g. Returned for Correction / Submitted for Activation. */
  status: string;
  appointment: BusinessOnboardingExecutiveAppointment;
  /**
   * Top-level Admin correction notes when status is Returned for Correction;
   * otherwise null. Missing or blank API values normalize to null.
   */
  correctionNotes: string | null;
  /** Allocated TB-BIZ id after approval; null when missing. */
  businessId: string | null;
  /** Allocated TB-BOO id after approval; null when missing. */
  businessOwnerId: string | null;
  /** Website submission snapshot for tablet prefill (never invents values). */
  websiteData: BusinessOnboardingExecutiveWebsiteSummary;
}

/** Default / max page sizes for `listMyBusinessOnboardingAssignments`. */
export const DEFAULT_MY_ASSIGNMENTS_PAGE_SIZE = 20;
export const MAX_MY_ASSIGNMENTS_PAGE_SIZE = 50;

/** One row from `listMyBusinessOnboardingAssignments`. */
export interface MyBusinessOnboardingAssignmentListItem {
  applicationId: string;
  status: string;
  businessId: string | null;
  businessName: string | null;
  scheduledOnboardingDate: string;
  appointmentStatus: string;
  assignedAt: string;
}

/** Response from us-central1 `listMyBusinessOnboardingAssignments`. */
export interface ListMyBusinessOnboardingAssignmentsResponse {
  assignments: MyBusinessOnboardingAssignmentListItem[];
  nextPageToken: string | null;
}

/** Response from us-central1 `getBusinessOnboardingDraft`. */
export interface GetBusinessOnboardingDraftResponse {
  applicationId: string;
  revision: number;
  savedAt: string | null;
  /** Editable text fields only — no evidence images. */
  draft: Record<string, unknown>;
}

/** Request for `saveBusinessOnboardingDraft`. */
export interface SaveBusinessOnboardingDraftRequest {
  applicationId: string;
  expectedRevision: number;
  draftPatch: Record<string, unknown>;
}

/** Response from `saveBusinessOnboardingDraft`. */
export interface SaveBusinessOnboardingDraftResponse {
  applicationId: string;
  revision: number;
  savedAt: string;
}

/** Response from `submitBusinessOnboardingForActivation`. */
export interface SubmitBusinessOnboardingForActivationResponse {
  applicationId: string;
  status: 'Submitted for Activation';
  submittedAt: string;
  created: boolean;
}

export type BusinessOnboardingExecutiveErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'aborted'
  | 'invalid_argument'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOnboardingExecutiveError {
  kind: BusinessOnboardingExecutiveErrorKind;
  message: string;
  code?: string;
}
