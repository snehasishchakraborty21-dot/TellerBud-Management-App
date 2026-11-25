import type {
  ApproveBusinessOnboardingApplicationResponse,
  BusinessOnboardingApproveError,
  BusinessOnboardingApproveErrorKind,
} from '../types/businessOnboardingApprove';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function parseApproveBusinessOnboardingApplicationResponse(
  data: unknown
): ApproveBusinessOnboardingApplicationResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty approval response from onboarding service.',
    } satisfies BusinessOnboardingApproveError;
  }

  const applicationId = asTrimmedString(root.applicationId);
  const status = asTrimmedString(root.status);
  const businessId = asTrimmedString(root.businessId);
  const businessOwnerId = asTrimmedString(root.businessOwnerId);
  const approvedByAdminId = asTrimmedString(root.approvedByAdminId);
  const created =
    typeof root.created === 'boolean'
      ? root.created
      : String(root.created).toLowerCase() === 'true';

  if (
    !applicationId ||
    status !== 'Approved – Onboarding Pending' ||
    !businessId ||
    !businessOwnerId ||
    !approvedByAdminId
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Approval response was missing required fields.',
    } satisfies BusinessOnboardingApproveError;
  }

  return {
    applicationId,
    status: 'Approved – Onboarding Pending',
    businessId,
    businessOwnerId,
    approvedByAdminId,
    created,
  };
}

export function businessOnboardingApproveErrorMessage(
  kind: BusinessOnboardingApproveErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin before approving an application.';
    case 'permission':
      return 'This account is not authorised to approve onboarding applications.';
    case 'not_found':
      return 'Onboarding application not found.';
    case 'failed_precondition':
      return 'This application cannot be approved in its current status.';
    case 'invalid_argument':
      return 'Invalid approval request.';
    case 'service_unavailable':
      return 'Approval is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to approve this application right now. Please try again.';
  }
}

export function mapBusinessOnboardingApproveError(
  err: unknown
): BusinessOnboardingApproveError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOnboardingApproveError).message === 'string'
  ) {
    return err as BusinessOnboardingApproveError;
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
      message: businessOnboardingApproveErrorMessage('unauthenticated'),
    };
  }
  if (normalized === 'permission-denied') {
    return {
      kind: 'permission',
      code: normalized,
      message: businessOnboardingApproveErrorMessage('permission'),
    };
  }
  if (normalized === 'not-found') {
    return {
      kind: 'not_found',
      code: normalized,
      message:
        messageFromServer || businessOnboardingApproveErrorMessage('not_found'),
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingApproveErrorMessage('failed_precondition'),
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingApproveErrorMessage('invalid_argument'),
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
      message: businessOnboardingApproveErrorMessage('service_unavailable'),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message:
      messageFromServer || businessOnboardingApproveErrorMessage('unknown'),
  };
}
