import { parseActivatePasscodeSetupDeliverySummary } from './businessOnboardingActivation';
import type {
  BusinessOnboardingPasscodeSetupEmailRetryError,
  BusinessOnboardingPasscodeSetupEmailRetryErrorKind,
  RetryBusinessOwnerPasscodeSetupEmailResponse,
} from '../types/businessOnboardingPasscodeSetupEmailRetry';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function businessOnboardingPasscodeSetupEmailRetryErrorMessage(
  kind: BusinessOnboardingPasscodeSetupEmailRetryErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin before retrying the setup email.';
    case 'permission':
      return 'This account is not authorised to retry passcode setup emails.';
    case 'not_found':
      return 'Onboarding application not found.';
    case 'failed_precondition':
      return 'Passcode setup email cannot be retried for the current delivery state.';
    case 'invalid_argument':
      return 'Invalid setup email retry request.';
    case 'service_unavailable':
      return 'Setup email retry is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to retry the passcode setup email right now. Please try again.';
  }
}

export function parseRetryBusinessOwnerPasscodeSetupEmailResponse(
  data: unknown
): RetryBusinessOwnerPasscodeSetupEmailResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty setup email retry response from onboarding service.',
    } satisfies BusinessOnboardingPasscodeSetupEmailRetryError;
  }

  const applicationId = asTrimmedString(root.applicationId);
  const businessId = asTrimmedString(root.businessId);
  const businessOwnerId = asTrimmedString(root.businessOwnerId);
  if (!applicationId || !businessId || !businessOwnerId) {
    throw {
      kind: 'service_unavailable',
      message: 'Setup email retry response was missing required identifiers.',
    } satisfies BusinessOnboardingPasscodeSetupEmailRetryError;
  }

  return {
    applicationId,
    businessId,
    businessOwnerId,
    passcodeSetupDelivery: parseActivatePasscodeSetupDeliverySummary(
      root.passcodeSetupDelivery
    ),
  };
}

export function mapBusinessOnboardingPasscodeSetupEmailRetryError(
  err: unknown
): BusinessOnboardingPasscodeSetupEmailRetryError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOnboardingPasscodeSetupEmailRetryError).message ===
      'string'
  ) {
    return err as BusinessOnboardingPasscodeSetupEmailRetryError;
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
      message: businessOnboardingPasscodeSetupEmailRetryErrorMessage(
        'unauthenticated'
      ),
    };
  }
  if (normalized === 'permission-denied') {
    return {
      kind: 'permission',
      code: normalized,
      message: businessOnboardingPasscodeSetupEmailRetryErrorMessage('permission'),
    };
  }
  if (normalized === 'not-found') {
    return {
      kind: 'not_found',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingPasscodeSetupEmailRetryErrorMessage('not_found'),
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingPasscodeSetupEmailRetryErrorMessage(
          'failed_precondition'
        ),
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingPasscodeSetupEmailRetryErrorMessage(
          'invalid_argument'
        ),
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
      message: businessOnboardingPasscodeSetupEmailRetryErrorMessage(
        'service_unavailable'
      ),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message:
      messageFromServer ||
      businessOnboardingPasscodeSetupEmailRetryErrorMessage('unknown'),
  };
}
