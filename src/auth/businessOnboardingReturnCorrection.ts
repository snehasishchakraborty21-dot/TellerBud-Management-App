import {
  MAX_CORRECTION_NOTES_LENGTH,
  MIN_CORRECTION_NOTES_LENGTH,
  type BusinessOnboardingReturnCorrectionError,
  type BusinessOnboardingReturnCorrectionErrorKind,
  type ReturnBusinessOnboardingForCorrectionResponse,
} from '../types/businessOnboardingReturnCorrection';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Trims and validates correction notes length (1–2000). */
export function normalizeCorrectionNotes(reason: string): string {
  const trimmed = reason.trim();
  if (trimmed.length < MIN_CORRECTION_NOTES_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message:
        'Please provide specific correction instructions for the Executive.',
    } satisfies BusinessOnboardingReturnCorrectionError;
  }
  if (trimmed.length > MAX_CORRECTION_NOTES_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: `Correction notes must be at most ${MAX_CORRECTION_NOTES_LENGTH} characters.`,
    } satisfies BusinessOnboardingReturnCorrectionError;
  }
  return trimmed;
}

export function parseReturnBusinessOnboardingForCorrectionResponse(
  data: unknown
): ReturnBusinessOnboardingForCorrectionResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty return-for-correction response from onboarding service.',
    } satisfies BusinessOnboardingReturnCorrectionError;
  }

  const applicationId = asTrimmedString(root.applicationId);
  const status = asTrimmedString(root.status);
  const correctionNotes = asTrimmedString(root.correctionNotes);
  const returnedAt = asTrimmedString(root.returnedAt);
  const returnedByAdminId = asTrimmedString(root.returnedByAdminId);
  const created =
    typeof root.created === 'boolean'
      ? root.created
      : String(root.created).toLowerCase() === 'true';

  if (
    !applicationId ||
    status !== 'Returned for Correction' ||
    !correctionNotes ||
    !returnedAt ||
    !returnedByAdminId
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Return-for-correction response was missing required fields.',
    } satisfies BusinessOnboardingReturnCorrectionError;
  }

  return {
    applicationId,
    status: 'Returned for Correction',
    correctionNotes,
    returnedAt,
    returnedByAdminId,
    created,
  };
}

export function businessOnboardingReturnCorrectionErrorMessage(
  kind: BusinessOnboardingReturnCorrectionErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin before returning an application for correction.';
    case 'permission':
      return 'This account is not authorised to return applications for correction.';
    case 'not_found':
      return 'Onboarding application not found.';
    case 'failed_precondition':
      return 'This application can no longer be returned for correction in its current status. Refresh, then try again if still allowed.';
    case 'aborted':
      return 'A conflicting return for correction was already recorded. Refresh the application before trying again.';
    case 'invalid_argument':
      return 'Enter correction notes between 1 and 2000 characters.';
    case 'service_unavailable':
      return 'Return for correction is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to return this application for correction right now. Please try again.';
  }
}

export function mapBusinessOnboardingReturnCorrectionError(
  err: unknown
): BusinessOnboardingReturnCorrectionError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOnboardingReturnCorrectionError).message ===
      'string'
  ) {
    return err as BusinessOnboardingReturnCorrectionError;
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
      message: businessOnboardingReturnCorrectionErrorMessage('unauthenticated'),
    };
  }
  if (normalized === 'permission-denied') {
    return {
      kind: 'permission',
      code: normalized,
      message: businessOnboardingReturnCorrectionErrorMessage('permission'),
    };
  }
  if (normalized === 'not-found') {
    return {
      kind: 'not_found',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingReturnCorrectionErrorMessage('not_found'),
    };
  }
  if (normalized === 'aborted') {
    return {
      kind: 'aborted',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingReturnCorrectionErrorMessage('aborted'),
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingReturnCorrectionErrorMessage('failed_precondition'),
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingReturnCorrectionErrorMessage('invalid_argument'),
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
      message: businessOnboardingReturnCorrectionErrorMessage(
        'service_unavailable'
      ),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message:
      messageFromServer ||
      businessOnboardingReturnCorrectionErrorMessage('unknown'),
  };
}
