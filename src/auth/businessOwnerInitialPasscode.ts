import type {
  BusinessOwnerInitialPasscodeError,
  BusinessOwnerInitialPasscodeErrorKind,
  IssueBusinessOwnerInitialPasscodeRequest,
  IssueBusinessOwnerInitialPasscodeResponse,
  OwnerInitialPasscodeAdminHandoff,
  OwnerInitialPasscodeAuthLinkOutcome,
} from '../types/businessOwnerInitialPasscode';
import {
  OWNER_INITIAL_PASSCODE_AUDIT_ACTION,
  OWNER_INITIAL_PASSCODE_PATTERN,
  OWNER_PUBLIC_ID_PATTERN,
} from '../types/businessOwnerInitialPasscode';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

const AUTH_LINK_OUTCOMES = new Set<OwnerInitialPasscodeAuthLinkOutcome>([
  'linked',
  'already_linked',
  'pending_retry',
  'conflict',
]);

export function isOwnerInitialPasscodeDigits(value: string): boolean {
  return OWNER_INITIAL_PASSCODE_PATTERN.test(value);
}

/**
 * Client-side allowlist validation mirroring backend
 * parseIssueBusinessOwnerInitialPasscodeData. Does not retain passcode.
 */
export function buildIssueBusinessOwnerInitialPasscodePayload(input: {
  businessOwnerId: string;
  passcode: string;
  confirmPasscode: string;
}): IssueBusinessOwnerInitialPasscodeRequest {
  const businessOwnerId = input.businessOwnerId.trim();
  if (!OWNER_PUBLIC_ID_PATTERN.test(businessOwnerId)) {
    throw {
      kind: 'invalid_argument',
      message: 'businessOwnerId must be a canonical Owner ID (TB-BOO-######).',
    } satisfies BusinessOwnerInitialPasscodeError;
  }
  if (!isOwnerInitialPasscodeDigits(input.passcode)) {
    throw {
      kind: 'invalid_argument',
      message: 'passcode must be a six-digit Owner portal passcode.',
    } satisfies BusinessOwnerInitialPasscodeError;
  }
  if (input.confirmPasscode !== input.passcode) {
    throw {
      kind: 'invalid_argument',
      message: 'Enter matching six-digit passcodes.',
    } satisfies BusinessOwnerInitialPasscodeError;
  }
  return {
    businessOwnerId,
    passcode: input.passcode,
    confirmPasscode: input.confirmPasscode,
  };
}

function parseAdminHandoff(
  value: unknown
): OwnerInitialPasscodeAdminHandoff {
  const root = asRecord(value);
  const method = asTrimmedString(root?.method);
  const instruction = asTrimmedString(root?.instruction);
  if (method !== 'admin_typed_out_of_band' || !instruction) {
    throw {
      kind: 'service_unavailable',
      message: 'Issuance response was missing admin handoff instructions.',
    } satisfies BusinessOwnerInitialPasscodeError;
  }
  return { method: 'admin_typed_out_of_band', instruction };
}

function parseAuthLinkOutcome(
  value: unknown
): OwnerInitialPasscodeAuthLinkOutcome {
  const raw = asTrimmedString(value);
  if (AUTH_LINK_OUTCOMES.has(raw as OwnerInitialPasscodeAuthLinkOutcome)) {
    return raw as OwnerInitialPasscodeAuthLinkOutcome;
  }
  return 'pending_retry';
}

/** Parses issueBusinessOwnerInitialPasscode success — rejects any passcode field. */
export function parseIssueBusinessOwnerInitialPasscodeResponse(
  data: unknown
): IssueBusinessOwnerInitialPasscodeResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty initial passcode issuance response.',
    } satisfies BusinessOwnerInitialPasscodeError;
  }

  // Hard stop: server must never return plaintext credentials.
  for (const key of Object.keys(root)) {
    if (
      key === 'passcode' ||
      key === 'confirmPasscode' ||
      key === 'hash' ||
      key === 'salt'
    ) {
      throw {
        kind: 'service_unavailable',
        message: 'Issuance response included protected credential fields.',
      } satisfies BusinessOwnerInitialPasscodeError;
    }
  }

  const businessOwnerId = asTrimmedString(root.businessOwnerId);
  const businessId = asTrimmedString(root.businessId);
  const email = asTrimmedString(root.email).toLowerCase();
  const ownerStatus = asTrimmedString(root.ownerStatus);
  const passcodeIssued = root.passcodeIssued === true;
  const alreadyIssued = root.alreadyIssued === true;

  if (
    !OWNER_PUBLIC_ID_PATTERN.test(businessOwnerId) ||
    !businessId ||
    !email ||
    !ownerStatus
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Issuance response was missing required fields.',
    } satisfies BusinessOwnerInitialPasscodeError;
  }

  return {
    businessOwnerId,
    businessId,
    email,
    passcodeIssued,
    alreadyIssued,
    ownerStatus,
    authLinkOutcome: parseAuthLinkOutcome(root.authLinkOutcome),
    adminHandoff: parseAdminHandoff(root.adminHandoff),
  };
}

/** True when application audit trail records a prior Admin initial issuance. */
export function applicationHasOwnerInitialPasscodeAudit(
  auditLogs: Array<{ action?: string | null }> | null | undefined
): boolean {
  if (!Array.isArray(auditLogs)) return false;
  return auditLogs.some(
    (entry) =>
      asTrimmedString(entry?.action) === OWNER_INITIAL_PASSCODE_AUDIT_ACTION
  );
}

export function businessOwnerInitialPasscodeErrorMessage(
  kind: BusinessOwnerInitialPasscodeErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin before issuing a passcode.';
    case 'permission':
      return 'This account is not authorised to issue Owner passcodes.';
    case 'not_found':
      return 'Business Owner not found.';
    case 'failed_precondition':
      return 'Owner is not ready for initial passcode issuance.';
    case 'invalid_argument':
      return 'Enter a valid Owner ID and matching six-digit passcodes.';
    case 'already_exists':
      return 'Initial passcode was already issued. Refresh status without rotating.';
    case 'ambiguous':
      return 'Issuance result is uncertain. Refresh authoritative status before another action — do not rotate blindly.';
    case 'service_unavailable':
      return 'Passcode issuance is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to issue the Owner passcode right now. Please try again.';
  }
}

export function mapBusinessOwnerInitialPasscodeError(
  err: unknown
): BusinessOwnerInitialPasscodeError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerInitialPasscodeError).message === 'string'
  ) {
    return err as BusinessOwnerInitialPasscodeError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const normalized = code.replace(/^functions\//, '');
  const serverMessage =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '').trim()
      : '';

  const withServer = (
    kind: BusinessOwnerInitialPasscodeErrorKind
  ): BusinessOwnerInitialPasscodeError => ({
    kind,
    code: normalized || code || undefined,
    message:
      serverMessage &&
      !/^firebase:/i.test(serverMessage) &&
      !/functions\//i.test(serverMessage)
        ? serverMessage
        : businessOwnerInitialPasscodeErrorMessage(kind),
  });

  if (normalized === 'unauthenticated') return withServer('unauthenticated');
  if (normalized === 'permission-denied') return withServer('permission');
  if (normalized === 'not-found') return withServer('not_found');
  if (normalized === 'failed-precondition') {
    return withServer('failed_precondition');
  }
  if (normalized === 'invalid-argument') return withServer('invalid_argument');
  if (normalized === 'already-exists') return withServer('already_exists');
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'aborted' ||
    normalized === 'internal'
  ) {
    return withServer(
      normalized === 'internal' ? 'ambiguous' : 'ambiguous'
    );
  }

  return withServer('unknown');
}
