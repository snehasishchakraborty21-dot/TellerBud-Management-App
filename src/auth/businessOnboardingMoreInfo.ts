import {
  MAX_MORE_INFO_REASON_LENGTH,
  MIN_MORE_INFO_REASON_LENGTH,
  type BusinessOnboardingMoreInfoError,
  type BusinessOnboardingMoreInfoErrorKind,
  type RequestBusinessOnboardingMoreInfoResponse,
} from '../types/businessOnboardingMoreInfo';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Trims and validates reason length (1–2000). */
export function normalizeMoreInfoRequestReason(reason: string): string {
  const trimmed = reason.trim();
  if (trimmed.length < MIN_MORE_INFO_REASON_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message:
        'Please provide specific details or documents required from the applicant.',
    } satisfies BusinessOnboardingMoreInfoError;
  }
  if (trimmed.length > MAX_MORE_INFO_REASON_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: `Reason must be at most ${MAX_MORE_INFO_REASON_LENGTH} characters.`,
    } satisfies BusinessOnboardingMoreInfoError;
  }
  return trimmed;
}

export function parseRequestBusinessOnboardingMoreInfoResponse(
  data: unknown
): RequestBusinessOnboardingMoreInfoResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty more-info response from onboarding service.',
    } satisfies BusinessOnboardingMoreInfoError;
  }

  const applicationId = asTrimmedString(root.applicationId);
  const status = asTrimmedString(root.status);
  const moreInfoRequestReason = asTrimmedString(root.moreInfoRequestReason);
  const created =
    typeof root.created === 'boolean'
      ? root.created
      : String(root.created).toLowerCase() === 'true';

  if (
    !applicationId ||
    status !== 'More Information Required' ||
    !moreInfoRequestReason
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'More-info response was missing required fields.',
    } satisfies BusinessOnboardingMoreInfoError;
  }

  return {
    applicationId,
    status: 'More Information Required',
    moreInfoRequestReason,
    created,
  };
}

export function businessOnboardingMoreInfoErrorMessage(
  kind: BusinessOnboardingMoreInfoErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin before requesting more information.';
    case 'permission':
      return 'This account is not authorised to request more information.';
    case 'not_found':
      return 'Onboarding application not found.';
    case 'failed_precondition':
      return 'This application cannot receive a more-info request in its current status.';
    case 'invalid_argument':
      return 'Enter a reason between 1 and 2000 characters.';
    case 'service_unavailable':
      return 'More-info request is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to request more information right now. Please try again.';
  }
}

export function mapBusinessOnboardingMoreInfoError(
  err: unknown
): BusinessOnboardingMoreInfoError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOnboardingMoreInfoError).message === 'string'
  ) {
    return err as BusinessOnboardingMoreInfoError;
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
      message: businessOnboardingMoreInfoErrorMessage('unauthenticated'),
    };
  }
  if (normalized === 'permission-denied') {
    return {
      kind: 'permission',
      code: normalized,
      message: businessOnboardingMoreInfoErrorMessage('permission'),
    };
  }
  if (normalized === 'not-found') {
    return {
      kind: 'not_found',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingMoreInfoErrorMessage('not_found'),
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingMoreInfoErrorMessage('failed_precondition'),
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingMoreInfoErrorMessage('invalid_argument'),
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
      message: businessOnboardingMoreInfoErrorMessage('service_unavailable'),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message:
      messageFromServer || businessOnboardingMoreInfoErrorMessage('unknown'),
  };
}
