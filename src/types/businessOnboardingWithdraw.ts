/**
 * Contract for us-central1 `withdrawBusinessOnboardingApplication`.
 * Request allowlist: applicationId | reason only.
 */

/** Min/max length for trimmed `reason` (matches backend MAX_WITHDRAWAL_REASON). */
export const MIN_WITHDRAWAL_REASON_LENGTH = 1;
export const MAX_WITHDRAWAL_REASON_LENGTH = 2000;

/**
 * Backend WITHDRAWABLE_ONBOARDING_STATUSES — Super Admin may withdraw only
 * from these pre-activation statuses.
 */
export const WITHDRAWABLE_ONBOARDING_STATUSES = [
  'Approved – Onboarding Pending',
  'Onboarding in Progress',
  'Returned for Correction',
  'Submitted for Activation',
] as const;

export type WithdrawableOnboardingStatus =
  (typeof WITHDRAWABLE_ONBOARDING_STATUSES)[number];

export function isWithdrawableOnboardingStatus(
  status: string
): status is WithdrawableOnboardingStatus {
  return (WITHDRAWABLE_ONBOARDING_STATUSES as readonly string[]).includes(
    status
  );
}

/** Request body for us-central1 `withdrawBusinessOnboardingApplication`. */
export interface WithdrawBusinessOnboardingApplicationRequest {
  applicationId: string;
  reason: string;
}

/** Successful response from `withdrawBusinessOnboardingApplication`. */
export interface WithdrawBusinessOnboardingApplicationResponse {
  applicationId: string;
  status: 'Withdrawn';
  withdrawalReason: string;
  /** True when this call wrote the withdrawal; false on identical retry. */
  created: boolean;
}

export type BusinessOnboardingWithdrawErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'aborted'
  | 'invalid_argument'
  | 'ambiguous'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOnboardingWithdrawError {
  kind: BusinessOnboardingWithdrawErrorKind;
  message: string;
  code?: string;
}
