/** Min/max length for trimmed `reason` on `returnBusinessOnboardingForCorrection`. */
export const MIN_CORRECTION_NOTES_LENGTH = 1;
export const MAX_CORRECTION_NOTES_LENGTH = 2000;

/** Request body for us-central1 `returnBusinessOnboardingForCorrection`. */
export interface ReturnBusinessOnboardingForCorrectionRequest {
  applicationId: string;
  reason: string;
}

/** Successful response from `returnBusinessOnboardingForCorrection`. */
export interface ReturnBusinessOnboardingForCorrectionResponse {
  applicationId: string;
  status: 'Returned for Correction';
  correctionNotes: string;
  returnedAt: string;
  returnedByAdminId: string;
  /** True when this call wrote the return; false when the same notes were already saved. */
  created: boolean;
}

export type BusinessOnboardingReturnCorrectionErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'aborted'
  | 'invalid_argument'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOnboardingReturnCorrectionError {
  kind: BusinessOnboardingReturnCorrectionErrorKind;
  message: string;
  code?: string;
}
