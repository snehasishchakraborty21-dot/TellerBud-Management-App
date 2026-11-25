/** Successful response from us-central1 `approveBusinessOnboardingApplication`. */
export interface ApproveBusinessOnboardingApplicationResponse {
  applicationId: string;
  /** Exact backend status after approval. */
  status: 'Approved – Onboarding Pending';
  businessId: string;
  businessOwnerId: string;
  approvedByAdminId: string;
  /** True when this call performed approval; false on idempotent retry. */
  created: boolean;
}

export type BusinessOnboardingApproveErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOnboardingApproveError {
  kind: BusinessOnboardingApproveErrorKind;
  message: string;
  code?: string;
}
