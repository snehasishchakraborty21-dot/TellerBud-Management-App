import {
  MAX_REJECTION_REASON_LENGTH,
  MIN_REJECTION_REASON_LENGTH,
  type BusinessOnboardingRejectError,
  type BusinessOnboardingRejectErrorKind,
  type RejectBusinessOnboardingApplicationResponse,
} from '../types/businessOnboardingReject';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Trims and validates reason length (1–2000). */
export function normalizeRejectionReason(reason: string): string {
  const trimmed = reason.trim();
  if (trimmed.length < MIN_REJECTION_REASON_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: 'Please provide a specific rejection justification.',
    } satisfies BusinessOnboardingRejectError;
  }
  if (trimmed.length > MAX_REJECTION_REASON_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: `Reason must be at most ${MAX_REJECTION_REASON_LENGTH} characters.`,
    } satisfies BusinessOnboardingRejectError;
  }
  return trimmed;
}

export function parseRejectBusinessOnboardingApplicationResponse(
  data: unknown
): RejectBusinessOnboardingApplicationResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty reject response from onboarding service.',
    } satisfies BusinessOnboardingRejectError;
  }

  const applicationId = asTrimmedString(root.applicationId);
  const status = asTrimmedString(root.status);
  const rejectionReason = asTrimmedString(root.rejectionReason);
  const created =
    typeof root.created === 'boolean'
      ? root.created
      : String(root.created).toLowerCase() === 'true';

  if (!applicationId || status !== 'Rejected' || !rejectionReason) {
    throw {
      kind: 'service_unavailable',
      message: 'Reject response was missing required fields.',
    } satisfies BusinessOnboardingRejectError;
  }

  return {
    applicationId,
    status: 'Rejected',
    rejectionReason,
    created,
  };
}

export function businessOnboardingRejectErrorMessage(
  kind: BusinessOnboardingRejectErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin before rejecting an application.';
    case 'permission':
      return 'This account is not authorised to reject applications.';
    case 'not_found':
      return 'Onboarding application not found.';
    case 'failed_precondition':
      return 'This application can no longer be rejected in its current status. Refresh, then try again if still allowed.';
    case 'aborted':
      return 'A conflicting rejection was already recorded. Refresh the application before trying again.';
    case 'invalid_argument':
      return 'Enter a rejection reason between 1 and 2000 characters.';
    case 'service_unavailable':
      return 'Rejection is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to reject this application right now. Please try again.';
  }
}

export function mapBusinessOnboardingRejectError(
  err: unknown
): BusinessOnboardingRejectError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOnboardingRejectError).message === 'string'
  ) {
    return err as BusinessOnboardingRejectError;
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
      message: businessOnboardingRejectErrorMessage('unauthenticated'),
    };
  }
  if (normalized === 'permission-denied') {
    return {
      kind: 'permission',
      code: normalized,
      message: businessOnboardingRejectErrorMessage('permission'),
    };
  }
  if (normalized === 'not-found') {
    return {
      kind: 'not_found',
      code: normalized,
      message:
        messageFromServer || businessOnboardingRejectErrorMessage('not_found'),
    };
  }
  if (normalized === 'aborted') {
    return {
      kind: 'aborted',
      code: normalized,
      message:
        messageFromServer || businessOnboardingRejectErrorMessage('aborted'),
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingRejectErrorMessage('failed_precondition'),
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingRejectErrorMessage('invalid_argument'),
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
      message: businessOnboardingRejectErrorMessage('service_unavailable'),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message:
      messageFromServer || businessOnboardingRejectErrorMessage('unknown'),
  };
}
