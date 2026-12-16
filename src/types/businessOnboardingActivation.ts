/**
 * Delivery summary from `activateBusinessOnboardingApplication`.
 * Activation succeeds independently of this outcome.
 */
export type ActivatePasscodeSetupDeliverySummary =
  | {
      outcome: 'sent';
      recipientEmail: string;
      expiresAt: string;
      sentAt: string;
    }
  | {
      outcome: 'already_sent';
      recipientEmail: string;
      expiresAt: string | null;
      sentAt: string | null;
    }
  | {
      outcome: 'failed';
      recipientEmail: string;
      message?: string;
    }
  | {
      outcome: 'uncertain';
      recipientEmail: string;
      expiresAt: string | null;
      message?: string;
    }
  | {
      outcome: 'skipped_existing_token';
      recipientEmail: string;
      expiresAt: string;
      deliveryStatus: string;
    }
  | {
      outcome: 'pending_unconfigured';
      message: string;
    }
  | {
      /** Step 23V+: activation skips SMTP; Admin issues initial passcode next. */
      outcome: 'skipped_admin_initial_passcode';
      message: string;
    };

/** Successful activation receipt from us-central1. */
export interface ActivateBusinessOnboardingApplicationResponse {
  applicationId: string;
  businessId: string;
  businessOwnerId: string;
  status: 'Active';
  activatedAt: string;
  /** True when this call performed activation; false on idempotent retry. */
  created: boolean;
  passcodeSetupDelivery: ActivatePasscodeSetupDeliverySummary;
}

export type BusinessOnboardingActivationErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOnboardingActivationError {
  kind: BusinessOnboardingActivationErrorKind;
  message: string;
  code?: string;
}
