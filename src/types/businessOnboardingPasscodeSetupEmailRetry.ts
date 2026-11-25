import type { ActivatePasscodeSetupDeliverySummary } from './businessOnboardingActivation';

export type { ActivatePasscodeSetupDeliverySummary };

/**
 * Response from us-central1 `retryBusinessOwnerPasscodeSetupEmail`.
 * Delivery outcome is independent of Business / application status.
 */
export interface RetryBusinessOwnerPasscodeSetupEmailResponse {
  applicationId: string;
  businessId: string;
  businessOwnerId: string;
  passcodeSetupDelivery: ActivatePasscodeSetupDeliverySummary;
}

export type BusinessOnboardingPasscodeSetupEmailRetryErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOnboardingPasscodeSetupEmailRetryError {
  kind: BusinessOnboardingPasscodeSetupEmailRetryErrorKind;
  message: string;
  code?: string;
}

/** Saved delivery statuses that may offer Admin retry (backend decides eligibility). */
export const PASSCODE_SETUP_EMAIL_RETRY_OFFER_STATUSES = [
  'failed',
  'pending',
] as const;

export type PasscodeSetupEmailRetryOfferStatus =
  (typeof PASSCODE_SETUP_EMAIL_RETRY_OFFER_STATUSES)[number];

export function isPasscodeSetupEmailRetryOfferStatus(
  status: string | null | undefined
): status is PasscodeSetupEmailRetryOfferStatus {
  return (
    typeof status === 'string' &&
    (PASSCODE_SETUP_EMAIL_RETRY_OFFER_STATUSES as readonly string[]).includes(
      status
    )
  );
}
