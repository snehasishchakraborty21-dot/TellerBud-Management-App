import type {
  ActivateBusinessOnboardingApplicationResponse,
  ActivatePasscodeSetupDeliverySummary,
  BusinessOnboardingActivationError,
  BusinessOnboardingActivationErrorKind,
} from '../types/businessOnboardingActivation';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Parses the shared passcode-setup delivery summary (activate + retry). */
export function parseActivatePasscodeSetupDeliverySummary(
  value: unknown
): ActivatePasscodeSetupDeliverySummary {
  const raw = asRecord(value);
  if (!raw) {
    throw {
      kind: 'service_unavailable',
      message: 'Activation response was missing passcode setup delivery details.',
    } satisfies BusinessOnboardingActivationError;
  }

  const outcome = asTrimmedString(raw.outcome);
  const recipientEmail = asTrimmedString(raw.recipientEmail);
  const message = asTrimmedString(raw.message) || undefined;
  const expiresAt = asTrimmedString(raw.expiresAt);
  const sentAt = asTrimmedString(raw.sentAt);

  switch (outcome) {
    case 'sent':
      if (!recipientEmail || !expiresAt || !sentAt) {
        throw incompleteDeliveryError();
      }
      return { outcome, recipientEmail, expiresAt, sentAt };
    case 'already_sent':
      if (!recipientEmail) throw incompleteDeliveryError();
      return {
        outcome,
        recipientEmail,
        expiresAt: expiresAt || null,
        sentAt: sentAt || null,
      };
    case 'failed':
      return { outcome, recipientEmail, message };
    case 'uncertain':
      if (!recipientEmail) throw incompleteDeliveryError();
      return {
        outcome,
        recipientEmail,
        expiresAt: expiresAt || null,
        message,
      };
    case 'skipped_existing_token': {
      const deliveryStatus = asTrimmedString(raw.deliveryStatus);
      if (!recipientEmail || !expiresAt || !deliveryStatus) {
        throw incompleteDeliveryError();
      }
      return { outcome, recipientEmail, expiresAt, deliveryStatus };
    }
    case 'pending_unconfigured':
      return {
        outcome,
        message:
          message ||
          'Passcode setup email delivery is not configured yet.',
      };
    case 'skipped_admin_initial_passcode':
      return {
        outcome,
        message:
          message ||
          'Owner sign-in uses Admin-issued initial passcode. Passcode-setup email delivery was not attempted.',
      };
    default:
      throw incompleteDeliveryError();
  }
}

function incompleteDeliveryError(): BusinessOnboardingActivationError {
  return {
    kind: 'service_unavailable',
    message: 'Activation response had an incomplete passcode setup delivery outcome.',
  };
}

/**
 * Parses the activateBusinessOnboardingApplication success payload.
 */
export function parseActivateBusinessOnboardingApplicationResponse(
  data: unknown
): ActivateBusinessOnboardingApplicationResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty activation response from onboarding service.',
    } satisfies BusinessOnboardingActivationError;
  }

  const applicationId = asTrimmedString(root.applicationId);
  const businessId = asTrimmedString(root.businessId);
  const businessOwnerId = asTrimmedString(root.businessOwnerId);
  const status = asTrimmedString(root.status);
  const activatedAt = asTrimmedString(root.activatedAt);
  const created =
    typeof root.created === 'boolean'
      ? root.created
      : String(root.created).toLowerCase() === 'true';

  if (
    !applicationId ||
    !businessId ||
    !businessOwnerId ||
    status !== 'Active' ||
    !activatedAt
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Activation response was missing required fields.',
    } satisfies BusinessOnboardingActivationError;
  }

  return {
    applicationId,
    businessId,
    businessOwnerId,
    status: 'Active',
    activatedAt,
    created,
    passcodeSetupDelivery: parseActivatePasscodeSetupDeliverySummary(
      root.passcodeSetupDelivery
    ),
  };
}

/** Admin-facing copy for the separate setup-email delivery outcome. */
export function passcodeSetupDeliveryOutcomeMessage(
  delivery: ActivatePasscodeSetupDeliverySummary
): string {
  switch (delivery.outcome) {
    case 'sent':
      return `Passcode setup email sent to ${delivery.recipientEmail}.`;
    case 'already_sent':
      return `Passcode setup email was already sent to ${delivery.recipientEmail}.`;
    case 'failed':
      return delivery.message
        ? `Passcode setup email failed: ${delivery.message}`
        : 'Passcode setup email failed to send.';
    case 'uncertain':
      return delivery.message
        ? `Passcode setup email status is uncertain: ${delivery.message}`
        : 'Passcode setup email status is uncertain.';
    case 'skipped_existing_token':
      return `Passcode setup email skipped — an existing setup token is already ${delivery.deliveryStatus}.`;
    case 'pending_unconfigured':
      return (
        delivery.message ||
        'Business is active, but passcode setup email delivery is still pending (not configured).'
      );
    case 'skipped_admin_initial_passcode':
      return (
        delivery.message ||
        'Owner sign-in uses Admin-issued initial passcode. Issue the Owner initial passcode next — email setup was not attempted.'
      );
    default:
      return 'Passcode setup email status is unknown.';
  }
}

export function businessOnboardingActivationErrorMessage(
  kind: BusinessOnboardingActivationErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin before activating a business.';
    case 'permission':
      return 'This account is not authorised to activate businesses.';
    case 'not_found':
      return 'Onboarding application not found.';
    case 'failed_precondition':
      return 'This application is not ready for activation.';
    case 'invalid_argument':
      return 'Invalid activation request.';
    case 'service_unavailable':
      return 'Activation is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to activate this business right now. Please try again.';
  }
}

export function mapBusinessOnboardingActivationError(
  err: unknown
): BusinessOnboardingActivationError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOnboardingActivationError).message === 'string'
  ) {
    return err as BusinessOnboardingActivationError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const messageFromServer =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';
  const normalized = code.replace(/^functions\//, '');

  if (normalized === 'unauthenticated') {
    return {
      kind: 'unauthenticated',
      code: normalized,
      message: businessOnboardingActivationErrorMessage('unauthenticated'),
    };
  }
  if (normalized === 'permission-denied') {
    return {
      kind: 'permission',
      code: normalized,
      message: businessOnboardingActivationErrorMessage('permission'),
    };
  }
  if (normalized === 'not-found') {
    return {
      kind: 'not_found',
      code: normalized,
      message: messageFromServer || businessOnboardingActivationErrorMessage('not_found'),
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingActivationErrorMessage('failed_precondition'),
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingActivationErrorMessage('invalid_argument'),
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'internal' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'resource-exhausted'
  ) {
    return {
      kind: 'service_unavailable',
      code: normalized,
      message: businessOnboardingActivationErrorMessage('service_unavailable'),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message:
      messageFromServer || businessOnboardingActivationErrorMessage('unknown'),
  };
}
