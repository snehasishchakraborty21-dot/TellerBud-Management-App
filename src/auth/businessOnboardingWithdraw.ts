import {
  MAX_WITHDRAWAL_REASON_LENGTH,
  MIN_WITHDRAWAL_REASON_LENGTH,
  type BusinessOnboardingWithdrawError,
  type BusinessOnboardingWithdrawErrorKind,
  type WithdrawBusinessOnboardingApplicationResponse,
} from '../types/businessOnboardingWithdraw';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Trims and validates reason length (1–2000). */
export function normalizeWithdrawalReason(reason: string): string {
  const trimmed = reason.trim();
  if (trimmed.length < MIN_WITHDRAWAL_REASON_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: 'Please provide a withdrawal reason.',
    } satisfies BusinessOnboardingWithdrawError;
  }
  if (trimmed.length > MAX_WITHDRAWAL_REASON_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: `Reason must be at most ${MAX_WITHDRAWAL_REASON_LENGTH} characters.`,
    } satisfies BusinessOnboardingWithdrawError;
  }
  return trimmed;
}

/**
 * Strict parse of `withdrawBusinessOnboardingApplication` success payload.
 * Required keys only: applicationId, status=Withdrawn, withdrawalReason, created.
 */
export function parseWithdrawBusinessOnboardingApplicationResponse(
  data: unknown
): WithdrawBusinessOnboardingApplicationResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'ambiguous',
      message: 'Empty withdraw response from onboarding service.',
    } satisfies BusinessOnboardingWithdrawError;
  }

  const applicationId = asTrimmedString(root.applicationId);
  const status = asTrimmedString(root.status);
  const withdrawalReason = asTrimmedString(root.withdrawalReason);
  const created =
    typeof root.created === 'boolean'
      ? root.created
      : String(root.created).toLowerCase() === 'true';

  if (!applicationId || status !== 'Withdrawn' || !withdrawalReason) {
    throw {
      kind: 'ambiguous',
      message: 'Withdraw response was missing required fields.',
    } satisfies BusinessOnboardingWithdrawError;
  }

  return {
    applicationId,
    status: 'Withdrawn',
    withdrawalReason,
    created,
  };
}

export function businessOnboardingWithdrawErrorMessage(
  kind: BusinessOnboardingWithdrawErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin before withdrawing an application.';
    case 'permission':
      return 'This account is not authorised to withdraw applications.';
    case 'not_found':
      return 'Onboarding application not found.';
    case 'failed_precondition':
      return 'This application can no longer be withdrawn in its current status. Refresh, then try again if still allowed.';
    case 'aborted':
      return 'A conflicting withdrawal was already recorded. Refresh the application before trying again.';
    case 'invalid_argument':
      return 'Enter a withdrawal reason between 1 and 2000 characters.';
    case 'ambiguous':
      return 'Withdrawal result is unclear. Refresh the application before retrying — do not withdraw again until status is confirmed.';
    case 'service_unavailable':
      return 'Withdrawal is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to withdraw this application right now. Please try again.';
  }
}

export function mapBusinessOnboardingWithdrawError(
  err: unknown
): BusinessOnboardingWithdrawError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOnboardingWithdrawError).message === 'string'
  ) {
    return err as BusinessOnboardingWithdrawError;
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
      message: businessOnboardingWithdrawErrorMessage('unauthenticated'),
    };
  }
  if (normalized === 'permission-denied') {
    return {
      kind: 'permission',
      code: normalized,
      message: businessOnboardingWithdrawErrorMessage('permission'),
    };
  }
  if (normalized === 'not-found') {
    return {
      kind: 'not_found',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingWithdrawErrorMessage('not_found'),
    };
  }
  if (normalized === 'aborted') {
    return {
      kind: 'aborted',
      code: normalized,
      message:
        messageFromServer || businessOnboardingWithdrawErrorMessage('aborted'),
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingWithdrawErrorMessage('failed_precondition'),
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingWithdrawErrorMessage('invalid_argument'),
    };
  }
  // Network / timeout / internal — may have written; force reread before retry.
  if (
    normalized === 'unavailable' ||
    normalized === 'internal' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'resource-exhausted' ||
    !normalized
  ) {
    return {
      kind: 'ambiguous',
      code: normalized || code || undefined,
      message: businessOnboardingWithdrawErrorMessage('ambiguous'),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message:
      messageFromServer || businessOnboardingWithdrawErrorMessage('unknown'),
  };
}
