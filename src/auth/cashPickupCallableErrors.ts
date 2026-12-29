import type {
  CashPickupCallableError,
  CashPickupCallableErrorKind,
} from '../types/cashPickupProviderConfiguration';

function readCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    return String((err as { code?: string }).code || '').replace(/^functions\//, '');
  }
  return '';
}

function readMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message?: string }).message || '');
  }
  return '';
}

function readReason(err: unknown): string | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const details = (err as { details?: unknown }).details;
  if (details && typeof details === 'object' && 'reason' in details) {
    const reason = (details as { reason?: unknown }).reason;
    return typeof reason === 'string' ? reason : undefined;
  }
  if ('reason' in err && typeof (err as { reason?: unknown }).reason === 'string') {
    return (err as { reason: string }).reason;
  }
  return undefined;
}

export function mapCashPickupCallableError(
  err: unknown,
  fallback: string
): CashPickupCallableError {
  if (err && typeof err === 'object' && 'kind' in err && 'message' in err) {
    return err as CashPickupCallableError;
  }
  const code = readCode(err);
  const raw = readMessage(err);
  const reason = readReason(err);
  const haystack = `${code} ${raw} ${reason ?? ''}`.toLowerCase();

  const mapped = (
    kind: CashPickupCallableErrorKind,
    message: string
  ): CashPickupCallableError => ({ kind, message, code: code || undefined, reason });

  if (code === 'unauthenticated' || /unauthenticated|session expired|sign in/i.test(raw)) {
    return mapped('unauthenticated', 'Your session has expired. Sign in again.');
  }
  if (code === 'permission-denied' || /permission/i.test(raw)) {
    return mapped('permission_denied', 'You do not have permission to perform this action.');
  }
  if (code === 'not-found' || reason === 'not-found') {
    return mapped('not_found', 'The requested record is unavailable.');
  }
  if (
    reason === 'configuration_version_conflict' ||
    reason === 'account_version_conflict' ||
    code === 'aborted'
  ) {
    return mapped(
      'conflict',
      'This record was updated by someone else. Reload the latest version before trying again.'
    );
  }
  if (reason === 'provider_not_approved') {
    return mapped('failed_precondition', 'This provider is not approved for the Business.');
  }
  if (reason === 'provider_execution_method_required') {
    return mapped(
      'failed_precondition',
      'At least one Customer or Agent execution method is required.'
    );
  }
  if (reason === 'receiving_account_suspended') {
    return mapped(
      'failed_precondition',
      'This receiving number is suspended and cannot be replaced.'
    );
  }
  if (reason === 'provider_configuration_unavailable') {
    return mapped(
      'failed_precondition',
      'Provider execution configuration is unavailable.'
    );
  }
  if (reason === 'destination_type_unsupported' || reason === 'identifier_type_unavailable') {
    return mapped(
      'failed_precondition',
      'New receiving destinations must be a Booth mobile number.'
    );
  }
  if (reason === 'destination_invalid') {
    return mapped('invalid_argument', 'Enter a valid Zambia mobile number.');
  }
  if (reason === 'mobile_number_support_unconfirmed') {
    return mapped(
      'failed_precondition',
      'Confirm mobile-number transaction support before approval or activation.'
    );
  }
  if (reason === 'customer_dialler_procedure_unavailable') {
    return mapped(
      'failed_precondition',
      'Complete and confirm a supported Customer payment procedure before approval or activation.'
    );
  }
  if (reason === 'identifier_bounds_incompatible') {
    return mapped(
      'failed_precondition',
      'The receiving mobile number format is outside the configured identifier length limits.'
    );
  }
  if (code === 'invalid-argument') {
    if (/zambia|mobile|destinationvalue|identifier/i.test(raw)) {
      return mapped('invalid_argument', 'Enter a valid Zambia mobile number.');
    }
    if (/reason is required/i.test(raw)) {
      return mapped('invalid_argument', 'A review reason is required.');
    }
    if (/ussd/i.test(raw)) {
      return mapped(
        'invalid_argument',
        'An officially confirmed USSD template is required for the selected dialler method.'
      );
    }
    if (/manual in-app ussd/i.test(raw)) {
      return mapped(
        'invalid_argument',
        'Manual In-App USSD requires official confirmation and confirmed mobile-number support.'
      );
    }
    return mapped('invalid_argument', 'Check the entered information and try again.');
  }
  if (code === 'failed-precondition') {
    if (/official confirmation/i.test(raw)) {
      return mapped(
        'failed_precondition',
        'Official confirmation is required before approval.'
      );
    }
    if (/approved configuration/i.test(raw)) {
      return mapped(
        'failed_precondition',
        'Only an approved configuration can be activated.'
      );
    }
    if (/mobile number/i.test(raw)) {
      return mapped(
        'failed_precondition',
        'Only a pending Zambia mobile number can be approved.'
      );
    }
    if (/execution method/i.test(raw)) {
      return mapped(
        'failed_precondition',
        'At least one Customer or Agent execution method is required.'
      );
    }
    if (/suspended receiving account/i.test(raw)) {
      return mapped(
        'failed_precondition',
        'This receiving number is suspended and cannot be replaced.'
      );
    }
    return mapped('failed_precondition', 'This action is not allowed for the current status.');
  }
  if (
    code === 'unavailable' ||
    code === 'internal' ||
    /failed to fetch|network|unavailable/i.test(haystack)
  ) {
    return mapped(
      code === 'unavailable' || /failed to fetch|network/i.test(haystack)
        ? 'network'
        : 'service_unavailable',
      'The service is unavailable. Try again shortly.'
    );
  }
  return mapped('unknown', fallback);
}
