/** Min/max length for trimmed `reason` on `requestBusinessOnboardingMoreInfo`. */
export const MIN_MORE_INFO_REASON_LENGTH = 1;
export const MAX_MORE_INFO_REASON_LENGTH = 2000;

/** Request body for us-central1 `requestBusinessOnboardingMoreInfo`. */
export interface RequestBusinessOnboardingMoreInfoRequest {
  applicationId: string;
  reason: string;
}

/** Successful response from `requestBusinessOnboardingMoreInfo`. */
export interface RequestBusinessOnboardingMoreInfoResponse {
  applicationId: string;
  status: 'More Information Required';
  moreInfoRequestReason: string;
  /** True when this call wrote the transition; false when the same reason was already saved. */
  created: boolean;
}

export type BusinessOnboardingMoreInfoErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOnboardingMoreInfoError {
  kind: BusinessOnboardingMoreInfoErrorKind;
  message: string;
  code?: string;
}
