import type {
  BusinessOwnerPasscodeSetupError,
  BusinessOwnerPasscodeSetupErrorKind,
  CompleteBusinessOwnerPasscodeSetupResponse,
} from '../types/businessOwnerPasscodeSetup';

/** Approved Owner Portal passcode: exactly six digits. */
export const OWNER_PORTAL_PASSCODE_PATTERN = /^\d{6}$/;

export const SETUP_LINK_INVALID_MESSAGE =
  'This setup link is invalid or has expired.';

export const PASSCODE_MISMATCH_MESSAGE =
  'Enter matching six-digit passcodes.';

export const PASSCODE_FORMAT_MESSAGE =
  'Passcode must be exactly six digits.';

export const AUTH_LINKING_PENDING_MESSAGE =
  'Your passcode was saved. Account setup is still being completed. You can close this page — do not reuse this link. Sign in once you receive confirmation that setup is finished.';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function isExactSixDigitPasscode(value: string): boolean {
  return OWNER_PORTAL_PASSCODE_PATTERN.test(value);
}

/**
 * Client-side validation before calling the callable.
 * Does not log or return the passcode values.
 */
export function validatePasscodeSetupForm(input: {
  token: string;
  passcode: string;
  confirmPasscode: string;
}): { ok: true } | { ok: false; message: string } {
  if (!input.token.trim()) {
    return { ok: false, message: SETUP_LINK_INVALID_MESSAGE };
  }
  if (!isExactSixDigitPasscode(input.passcode)) {
    return { ok: false, message: PASSCODE_FORMAT_MESSAGE };
  }
  if (!isExactSixDigitPasscode(input.confirmPasscode)) {
    return { ok: false, message: PASSCODE_FORMAT_MESSAGE };
  }
  if (input.passcode !== input.confirmPasscode) {
    return { ok: false, message: PASSCODE_MISMATCH_MESSAGE };
  }
  return { ok: true };
}

/**
 * Parses the callable success payload.
 * Distinguishing field for Auth linking: `ownerStatus`.
 */
export function parseCompleteBusinessOwnerPasscodeSetupResponse(
  data: unknown
): CompleteBusinessOwnerPasscodeSetupResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message:
        'Passcode setup is temporarily unavailable. Please try again shortly.',
    } satisfies BusinessOwnerPasscodeSetupError;
  }

  const businessOwnerId = asTrimmedString(root.businessOwnerId);
  const businessId = asTrimmedString(root.businessId);
  const setupCompletedAt = asTrimmedString(root.setupCompletedAt);
  const ownerStatus = asTrimmedString(root.ownerStatus);
  const passcodeSaved = root.passcodeSaved === true;

  if (
    !businessOwnerId ||
    !businessId ||
    !setupCompletedAt ||
    !passcodeSaved ||
    (ownerStatus !== 'active' && ownerStatus !== 'pending_passcode_setup')
  ) {
    throw {
      kind: 'service_unavailable',
      message:
        'Passcode setup response was incomplete. Please try again shortly.',
    } satisfies BusinessOwnerPasscodeSetupError;
  }

  return {
    businessOwnerId,
    businessId,
    passcodeSaved: true,
    setupCompletedAt,
    ownerStatus,
  };
}

export function businessOwnerPasscodeSetupErrorMessage(
  kind: BusinessOwnerPasscodeSetupErrorKind
): string {
  switch (kind) {
    case 'invalid_link':
      return SETUP_LINK_INVALID_MESSAGE;
    case 'validation':
      return PASSCODE_FORMAT_MESSAGE;
    case 'service_unavailable':
      return 'Passcode setup is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to complete passcode setup right now. Please try again.';
  }
}

/**
 * Maps Firebase callable failures for the Set Passcode page.
 * Never includes token or passcode material.
 */
export function mapBusinessOwnerPasscodeSetupError(
  err: unknown
): BusinessOwnerPasscodeSetupError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerPasscodeSetupError).message === 'string'
  ) {
    return err as BusinessOwnerPasscodeSetupError;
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

  if (
    normalized === 'not-found' ||
    /invalid or has expired/i.test(messageFromServer)
  ) {
    return {
      kind: 'invalid_link',
      code: normalized || code,
      message: SETUP_LINK_INVALID_MESSAGE,
    };
  }

  if (normalized === 'invalid-argument') {
    if (/matching six-digit/i.test(messageFromServer)) {
      return {
        kind: 'validation',
        code: normalized,
        message: PASSCODE_MISMATCH_MESSAGE,
      };
    }
    if (/six digits/i.test(messageFromServer)) {
      return {
        kind: 'validation',
        code: normalized,
        message: PASSCODE_FORMAT_MESSAGE,
      };
    }
    return {
      kind: 'validation',
      code: normalized,
      message: messageFromServer || PASSCODE_FORMAT_MESSAGE,
    };
  }

  if (
    normalized === 'failed-precondition' ||
    normalized === 'unavailable' ||
    normalized === 'internal' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'resource-exhausted'
  ) {
    return {
      kind: 'service_unavailable',
      code: normalized || code,
      message: businessOwnerPasscodeSetupErrorMessage('service_unavailable'),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message: businessOwnerPasscodeSetupErrorMessage('unknown'),
  };
}

/** True when Auth linking succeeded and Owner may sign in. */
export function isAuthLinkingComplete(
  response: CompleteBusinessOwnerPasscodeSetupResponse
): boolean {
  return response.passcodeSaved === true && response.ownerStatus === 'active';
}

/**
 * Passcode saved but Auth linking still pending — link is consumed;
 * do not allow another submit.
 */
export function isAuthLinkingPending(
  response: CompleteBusinessOwnerPasscodeSetupResponse
): boolean {
  return (
    response.passcodeSaved === true &&
    response.ownerStatus === 'pending_passcode_setup'
  );
}
