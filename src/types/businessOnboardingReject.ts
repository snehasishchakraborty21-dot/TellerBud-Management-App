/** Min/max length for trimmed `reason` on `rejectBusinessOnboardingApplication`. */
export const MIN_REJECTION_REASON_LENGTH = 1;
export const MAX_REJECTION_REASON_LENGTH = 2000;

/** Request body for us-central1 `rejectBusinessOnboardingApplication`. */
export interface RejectBusinessOnboardingApplicationRequest {
  applicationId: string;
  reason: string;
}

/** Successful response from `rejectBusinessOnboardingApplication`. */
export interface RejectBusinessOnboardingApplicationResponse {
  applicationId: string;
  status: 'Rejected';
  rejectionReason: string;
  /** True when this call wrote the rejection; false on identical retry. */
  created: boolean;
}

export type BusinessOnboardingRejectErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'aborted'
  | 'invalid_argument'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOnboardingRejectError {
  kind: BusinessOnboardingRejectErrorKind;
  message: string;
  code?: string;
}
