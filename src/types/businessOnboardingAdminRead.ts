import type { OnboardingApplicationStatus } from './businessOnboarding';

export const DEFAULT_ONBOARDING_APPLICATIONS_PAGE_SIZE = 20;
export const MAX_ONBOARDING_APPLICATIONS_PAGE_SIZE = 50;

/** Website submission fields from list/get (nullable). */
export interface BusinessOnboardingWebsiteSummary {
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

export interface BusinessOnboardingExecutiveAssignmentSummary {
  executiveId: string;
  executiveName: string;
  assignedAt: string | null;
  scheduledOnboardingDate: string | null;
  appointmentNotes: string | null;
  status: string;
}

/**
 * Saved passcode-setup email delivery from Owner handoff (no tokens/links).
 * Independent of Business / application status. May be null when unset.
 */
export interface BusinessOnboardingPasscodeSetupDeliverySummary {
  deliveryStatus: string | null;
  recipientEmail: string | null;
  deliverySentAt: string | null;
  deliveryFailedAt: string | null;
  deliveryUncertainAt: string | null;
  tokenExpiresAt: string | null;
}

/** Shared allowlisted application row for list + detail. */
export interface BusinessOnboardingApplicationSummary {
  applicationId: string;
  status: OnboardingApplicationStatus | string;
  businessId: string | null;
  businessOwnerId: string | null;
  websiteData: BusinessOnboardingWebsiteSummary;
  executiveAssignment: BusinessOnboardingExecutiveAssignmentSummary | null;
  adminReviewNotes: string | null;
  moreInfoRequestReason: string | null;
  rejectionReason: string | null;
  approvedAt: string | null;
  approvedByAdminId: string | null;
  withdrawalReason: string | null;
  withdrawnAt: string | null;
  withdrawnByAdminId: string | null;
  correctionNotes: string | null;
  returnedAt: string | null;
  returnedByAdminId: string | null;
  submittedAtIso: string | null;
  submittedByExecutiveId: string | null;
  activatedAt: string | null;
  activatedByAdminId: string | null;
  activationEmailRecipient: string | null;
  updatedAt: string | null;
  passcodeSetupDelivery: BusinessOnboardingPasscodeSetupDeliverySummary | null;
}

export interface BusinessOnboardingStatusHistoryEntry {
  status: string;
  timestamp: string | null;
  changedBy: string | null;
  reason: string | null;
}

export interface BusinessOnboardingAuditLogEntry {
  id: string | null;
  action: string | null;
  previousStatus: string | null;
  newStatus: string | null;
  actorId: string | null;
  timestamp: string | null;
  notes: string | null;
}

export interface BusinessOnboardingApplicationDetail
  extends BusinessOnboardingApplicationSummary {
  statusHistory: BusinessOnboardingStatusHistoryEntry[];
  auditLogs: BusinessOnboardingAuditLogEntry[];
}

export interface ListBusinessOnboardingApplicationsRequest {
  pageSize?: number;
  pageToken?: string;
  /** Exact backend status, or `ALL` / omit for unfiltered. */
  status?: string;
}

export interface ListBusinessOnboardingApplicationsResponse {
  applications: BusinessOnboardingApplicationSummary[];
  nextPageToken: string | null;
}

export interface GetBusinessOnboardingApplicationResponse {
  application: BusinessOnboardingApplicationDetail;
}

export type BusinessOnboardingAdminReadErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOnboardingAdminReadError {
  kind: BusinessOnboardingAdminReadErrorKind;
  message: string;
  code?: string;
}
