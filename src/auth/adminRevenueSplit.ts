import type {
  AdminCashPickupFeeRateContext,
  AdminCashPickupFeeShare,
  AdminCashPickupFeeShareSemantic,
  AdminPlatformBusinessOwnerSplit,
  AdminRevenueSplitApplicableService,
  AdminRevenueSplitConfigSource,
  AdminRevenueSplitCurrency,
  AdminRevenueSplitDimensionStatus,
  AdminRevenueSplitError,
  AdminRevenueSplitErrorKind,
  AdminRevenueSplitSettings,
  AdminRevenueSplitUnavailableDimension,
  GetAdminRevenueSplitSettingsResponse,
} from '../types/adminRevenueSplit';
import {
  ADMIN_CASH_PICKUP_FEE_SHARE_SEMANTIC,
  ADMIN_REVENUE_SPLIT_APPLICABLE_SERVICE,
  ADMIN_REVENUE_SPLIT_CONFIG_SOURCE,
  ADMIN_REVENUE_SPLIT_CURRENCY,
  ADMIN_REVENUE_SPLIT_DIMENSION_STATUSES,
} from '../types/adminRevenueSplit';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNullableString(value: unknown): string | null {
  const trimmed = asTrimmedString(value);
  return trimmed === '' ? null : trimmed;
}

function readRequiredString(value: unknown, field: string): string {
  const trimmed = asTrimmedString(value);
  if (!trimmed) {
    throw {
      kind: 'invalid_argument',
      message: `Invalid Admin Revenue Split field: ${field}.`,
    } satisfies AdminRevenueSplitError;
  }
  return trimmed;
}

function readNullableNumber(value: unknown, field: string): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw {
      kind: 'invalid_argument',
      message: `Invalid Admin Revenue Split field: ${field}.`,
    } satisfies AdminRevenueSplitError;
  }
  return value;
}

function readDimensionStatus(
  value: unknown,
  field: string
): AdminRevenueSplitDimensionStatus {
  if (
    typeof value !== 'string' ||
    !(ADMIN_REVENUE_SPLIT_DIMENSION_STATUSES as readonly string[]).includes(
      value
    )
  ) {
    throw {
      kind: 'invalid_argument',
      message: `Invalid Admin Revenue Split field: ${field}.`,
    } satisfies AdminRevenueSplitError;
  }
  return value as AdminRevenueSplitDimensionStatus;
}

export function adminRevenueSplitErrorMessage(
  kind: AdminRevenueSplitErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to view Cash Pickup fee configuration.';
    case 'permission':
      return 'This account is not authorised to view Cash Pickup fee configuration.';
    case 'invalid_argument':
      return 'Invalid Cash Pickup fee configuration request.';
    case 'failed_precondition':
      return 'Cash Pickup fee configuration cannot be loaded in the current state.';
    case 'service_unavailable':
      return 'Cash Pickup fee configuration is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Cash Pickup fee configuration right now.';
  }
}

export function mapAdminRevenueSplitError(
  err: unknown
): AdminRevenueSplitError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminRevenueSplitError).message === 'string'
  ) {
    return err as AdminRevenueSplitError;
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

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: adminRevenueSplitErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminRevenueSplitErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        adminRevenueSplitErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'failed-precondition' ||
    normalized === 'failed_precondition'
  ) {
    return {
      kind: 'failed_precondition',
      message:
        messageFromServer.trim() ||
        adminRevenueSplitErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'resource-exhausted'
  ) {
    return {
      kind: 'service_unavailable',
      message: adminRevenueSplitErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message:
      messageFromServer.trim() || adminRevenueSplitErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function parseFeeRateContext(
  value: unknown
): AdminCashPickupFeeRateContext {
  const row = asRecord(value);
  if (!row) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Revenue Split field: feeRateContext.',
    } satisfies AdminRevenueSplitError;
  }
  return {
    percentageRatePercent: readNullableNumber(
      row.percentageRatePercent,
      'feeRateContext.percentageRatePercent'
    ),
    timeRatePerMinuteZmw: readNullableNumber(
      row.timeRatePerMinuteZmw,
      'feeRateContext.timeRatePerMinuteZmw'
    ),
    flatComponentZmw: readNullableNumber(
      row.flatComponentZmw,
      'feeRateContext.flatComponentZmw'
    ),
  };
}

function parseCashPickupFeeShare(value: unknown): AdminCashPickupFeeShare {
  const row = asRecord(value);
  if (!row) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Revenue Split field: cashPickupFeeShare.',
    } satisfies AdminRevenueSplitError;
  }

  const status = readDimensionStatus(row.status, 'cashPickupFeeShare.status');
  const semantic = asTrimmedString(row.semantic);
  if (semantic !== ADMIN_CASH_PICKUP_FEE_SHARE_SEMANTIC) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Revenue Split field: cashPickupFeeShare.semantic.',
    } satisfies AdminRevenueSplitError;
  }

  const agentVisibleSharePercent = readNullableNumber(
    row.agentVisibleSharePercent,
    'cashPickupFeeShare.agentVisibleSharePercent'
  );
  if (status === 'configured' && agentVisibleSharePercent === null) {
    throw {
      kind: 'invalid_argument',
      message:
        'Invalid Admin Revenue Split field: cashPickupFeeShare.agentVisibleSharePercent.',
    } satisfies AdminRevenueSplitError;
  }
  if (status === 'unavailable' && agentVisibleSharePercent !== null) {
    throw {
      kind: 'invalid_argument',
      message:
        'Unavailable cashPickupFeeShare must not invent agentVisibleSharePercent.',
    } satisfies AdminRevenueSplitError;
  }

  return {
    status,
    reason: readNullableString(row.reason),
    agentVisibleSharePercent,
    semantic: semantic as AdminCashPickupFeeShareSemantic,
    notes: readRequiredString(row.notes, 'cashPickupFeeShare.notes'),
    feeRateContext: parseFeeRateContext(row.feeRateContext),
    formulaSummary: readNullableString(row.formulaSummary),
  };
}

function parseUnavailableDimension(
  value: unknown,
  field: string
): AdminRevenueSplitUnavailableDimension {
  const row = asRecord(value);
  if (!row) {
    throw {
      kind: 'invalid_argument',
      message: `Invalid Admin Revenue Split field: ${field}.`,
    } satisfies AdminRevenueSplitError;
  }
  if (row.status !== 'unavailable') {
    throw {
      kind: 'invalid_argument',
      message: `Invalid Admin Revenue Split field: ${field}.status.`,
    } satisfies AdminRevenueSplitError;
  }
  return {
    status: 'unavailable',
    reason: readRequiredString(row.reason, `${field}.reason`),
  };
}

function parsePlatformBusinessOwnerSplit(
  value: unknown
): AdminPlatformBusinessOwnerSplit {
  const base = parseUnavailableDimension(value, 'platformBusinessOwnerSplit');
  const row = asRecord(value)!;
  if (
    row.tellerBudSharePercent !== null &&
    row.tellerBudSharePercent !== undefined
  ) {
    throw {
      kind: 'invalid_argument',
      message:
        'Invalid Admin Revenue Split field: platformBusinessOwnerSplit.tellerBudSharePercent.',
    } satisfies AdminRevenueSplitError;
  }
  if (
    row.businessOwnerSharePercent !== null &&
    row.businessOwnerSharePercent !== undefined
  ) {
    throw {
      kind: 'invalid_argument',
      message:
        'Invalid Admin Revenue Split field: platformBusinessOwnerSplit.businessOwnerSharePercent.',
    } satisfies AdminRevenueSplitError;
  }
  return {
    ...base,
    tellerBudSharePercent: null,
    businessOwnerSharePercent: null,
  };
}

export function parseAdminRevenueSplitSettings(
  value: unknown
): AdminRevenueSplitSettings {
  const row = asRecord(value);
  if (!row) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminRevenueSplitSettings response.',
    } satisfies AdminRevenueSplitError;
  }

  const configSource = asTrimmedString(row.configSource);
  if (configSource !== ADMIN_REVENUE_SPLIT_CONFIG_SOURCE) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Revenue Split field: configSource.',
    } satisfies AdminRevenueSplitError;
  }

  const configStatus = readDimensionStatus(row.configStatus, 'configStatus');
  const currencyRaw = row.currency;
  let currency: AdminRevenueSplitCurrency | null = null;
  if (currencyRaw !== null && currencyRaw !== undefined) {
    if (currencyRaw !== ADMIN_REVENUE_SPLIT_CURRENCY) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid Admin Revenue Split field: currency.',
      } satisfies AdminRevenueSplitError;
    }
    currency = ADMIN_REVENUE_SPLIT_CURRENCY;
  }

  const applicableRaw = row.applicableService;
  let applicableService: AdminRevenueSplitApplicableService | null = null;
  if (applicableRaw !== null && applicableRaw !== undefined) {
    if (applicableRaw !== ADMIN_REVENUE_SPLIT_APPLICABLE_SERVICE) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid Admin Revenue Split field: applicableService.',
      } satisfies AdminRevenueSplitError;
    }
    applicableService = ADMIN_REVENUE_SPLIT_APPLICABLE_SERVICE;
  }

  if (configStatus === 'configured') {
    if (currency === null || applicableService === null) {
      throw {
        kind: 'invalid_argument',
        message:
          'Configured revenue split must include currency and applicableService.',
      } satisfies AdminRevenueSplitError;
    }
  } else {
    if (currency !== null || applicableService !== null) {
      throw {
        kind: 'invalid_argument',
        message:
          'Unavailable revenue split must not invent currency or applicableService.',
      } satisfies AdminRevenueSplitError;
    }
  }

  // Drop invented prototype write/history fields if present.
  const {
    configSource: _cs,
    configStatus: _st,
    configReason: _cr,
    currency: _cur,
    applicableService: _as,
    cashPickupFeeShare: _fee,
    platformBusinessOwnerSplit: _plat,
    versionHistory: _vh,
    scheduledChanges: _sc,
    ledgerPayoutSettlement: _lp,
    businessWalletFeeCredit: _bw,
    ...rest
  } = row;
  void _cs;
  void _st;
  void _cr;
  void _cur;
  void _as;
  void _fee;
  void _plat;
  void _vh;
  void _sc;
  void _lp;
  void _bw;
  if (Object.keys(rest).length > 0) {
    // Allowlist: ignore unknown keys by omitting them from the parsed result.
  }

  return {
    configSource: configSource as AdminRevenueSplitConfigSource,
    configStatus,
    configReason: readNullableString(row.configReason),
    currency,
    applicableService,
    cashPickupFeeShare: parseCashPickupFeeShare(row.cashPickupFeeShare),
    platformBusinessOwnerSplit: parsePlatformBusinessOwnerSplit(
      row.platformBusinessOwnerSplit
    ),
    versionHistory: parseUnavailableDimension(
      row.versionHistory,
      'versionHistory'
    ),
    scheduledChanges: parseUnavailableDimension(
      row.scheduledChanges,
      'scheduledChanges'
    ),
    ledgerPayoutSettlement: parseUnavailableDimension(
      row.ledgerPayoutSettlement,
      'ledgerPayoutSettlement'
    ),
    businessWalletFeeCredit: parseUnavailableDimension(
      row.businessWalletFeeCredit,
      'businessWalletFeeCredit'
    ),
  };
}

export function parseGetAdminRevenueSplitSettingsResponse(
  value: unknown
): GetAdminRevenueSplitSettingsResponse {
  const row = asRecord(value);
  if (!row) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminRevenueSplitSettings response.',
    } satisfies AdminRevenueSplitError;
  }
  return {
    revenueSplit: parseAdminRevenueSplitSettings(row.revenueSplit),
  };
}

export function cashPickupFeeShareSemanticLabel(
  semantic: AdminCashPickupFeeShareSemantic
): string {
  if (semantic === 'display_only_share_of_reservation_fee') {
    return 'Display-only share of reservation fee';
  }
  return semantic;
}

export function formatConfiguredRate(
  value: number | null,
  suffix = ''
): string {
  if (value === null || value === undefined) return 'Unavailable';
  return `${value}${suffix}`;
}
