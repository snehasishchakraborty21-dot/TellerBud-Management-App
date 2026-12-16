import type {
  AdminReservationFeeStatus,
  AdminServiceModeCatalogSource,
  AdminServiceModeCode,
  AdminServiceModeDefinitionSource,
  AdminServiceModeDetails,
  AdminServiceModeInitiatorRole,
  AdminServiceModeListItem,
  AdminServiceModeOutcomeKind,
  AdminServiceModeRequestOrTransactionTypes,
  AdminServiceModeReservationFee,
  AdminServiceModeReservationFeeSummary,
  AdminServiceModeScheduling,
  AdminServiceModesError,
  AdminServiceModesErrorKind,
  GetAdminServiceModeResponse,
  ListAdminServiceModesResponse,
} from '../types/adminServiceModes';
import {
  ADMIN_RESERVATION_FEE_STATUSES,
  ADMIN_SERVICE_MODE_CATALOG_SOURCE,
  ADMIN_SERVICE_MODE_CODES,
  ADMIN_SERVICE_MODE_DEFINITION_SOURCE,
  ADMIN_SERVICE_MODE_INITIATOR_ROLES,
  ADMIN_SERVICE_MODE_OUTCOME_KINDS,
  ADMIN_SERVICE_MODE_SCHEDULINGS,
} from '../types/adminServiceModes';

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

function readRequiredBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: `Invalid Admin Service Mode field: ${field}.`,
    } satisfies AdminServiceModesError;
  }
  return value;
}

function readNullableNumber(value: unknown, field: string): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw {
      kind: 'invalid_argument',
      message: `Invalid Admin Service Mode field: ${field}.`,
    } satisfies AdminServiceModesError;
  }
  return value;
}

export function adminServiceModesErrorMessage(
  kind: AdminServiceModesErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to view Service Modes.';
    case 'permission':
      return 'This account is not authorised to view Service Modes.';
    case 'not_found':
      return 'Service mode not found.';
    case 'invalid_argument':
      return 'Invalid Service Modes request.';
    case 'failed_precondition':
      return 'Service Modes cannot be loaded in the current state.';
    case 'service_unavailable':
      return 'Service Modes are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Service Modes right now.';
  }
}

export function mapAdminServiceModesError(
  err: unknown
): AdminServiceModesError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminServiceModesError).message === 'string'
  ) {
    return err as AdminServiceModesError;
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
      message: adminServiceModesErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminServiceModesErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: adminServiceModesErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        adminServiceModesErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: adminServiceModesErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    /network|unavailable/i.test(messageFromServer)
  ) {
    return {
      kind: 'service_unavailable',
      message: adminServiceModesErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: adminServiceModesErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function readServiceCode(value: unknown): AdminServiceModeCode {
  const raw = asTrimmedString(value);
  if (!(ADMIN_SERVICE_MODE_CODES as readonly string[]).includes(raw)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Service Mode serviceCode.',
    } satisfies AdminServiceModesError;
  }
  return raw as AdminServiceModeCode;
}

function readCatalogSource(value: unknown): AdminServiceModeCatalogSource {
  const raw = asTrimmedString(value);
  if (raw !== ADMIN_SERVICE_MODE_CATALOG_SOURCE) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Service Mode catalogSource.',
    } satisfies AdminServiceModesError;
  }
  return ADMIN_SERVICE_MODE_CATALOG_SOURCE;
}

function readDefinitionSource(
  value: unknown
): AdminServiceModeDefinitionSource {
  const raw = asTrimmedString(value);
  if (raw !== ADMIN_SERVICE_MODE_DEFINITION_SOURCE) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Service Mode modeDefinitionSource.',
    } satisfies AdminServiceModesError;
  }
  return ADMIN_SERVICE_MODE_DEFINITION_SOURCE;
}

function readOutcomeKind(value: unknown): AdminServiceModeOutcomeKind {
  const raw = asTrimmedString(value);
  if (!(ADMIN_SERVICE_MODE_OUTCOME_KINDS as readonly string[]).includes(raw)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Service Mode outcomeKind.',
    } satisfies AdminServiceModesError;
  }
  return raw as AdminServiceModeOutcomeKind;
}

function readScheduling(value: unknown): AdminServiceModeScheduling {
  const raw = asTrimmedString(value);
  if (!(ADMIN_SERVICE_MODE_SCHEDULINGS as readonly string[]).includes(raw)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Service Mode scheduling.',
    } satisfies AdminServiceModesError;
  }
  return raw as AdminServiceModeScheduling;
}

function readFeeStatus(value: unknown): AdminReservationFeeStatus {
  const raw = asTrimmedString(value);
  if (!(ADMIN_RESERVATION_FEE_STATUSES as readonly string[]).includes(raw)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Service Mode reservationFee status.',
    } satisfies AdminServiceModesError;
  }
  return raw as AdminReservationFeeStatus;
}

function readInitiatorRoles(value: unknown): AdminServiceModeInitiatorRole[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Service Mode initiatorRoles.',
    } satisfies AdminServiceModesError;
  }
  return value.map((item) => {
    const raw = asTrimmedString(item);
    if (
      !(ADMIN_SERVICE_MODE_INITIATOR_ROLES as readonly string[]).includes(raw)
    ) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid Admin Service Mode initiatorRoles entry.',
      } satisfies AdminServiceModesError;
    }
    return raw as AdminServiceModeInitiatorRole;
  });
}

function readRequestOrTransactionTypes(
  value: unknown
): AdminServiceModeRequestOrTransactionTypes {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid requestOrTransactionTypes.',
    } satisfies AdminServiceModesError;
  }
  const statusRaw = asTrimmedString(root.status);
  if (statusRaw !== 'defined' && statusRaw !== 'unavailable') {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid requestOrTransactionTypes.status.',
    } satisfies AdminServiceModesError;
  }
  let values: string[] | null = null;
  if (root.values !== null && root.values !== undefined) {
    if (!Array.isArray(root.values)) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid requestOrTransactionTypes.values.',
      } satisfies AdminServiceModesError;
    }
    values = root.values.map((item) => {
      const raw = asTrimmedString(item);
      if (!raw) {
        throw {
          kind: 'invalid_argument',
          message: 'Invalid requestOrTransactionTypes.values entry.',
        } satisfies AdminServiceModesError;
      }
      return raw;
    });
  }
  const reason = readNullableString(root.reason);
  if (statusRaw === 'unavailable' && !reason) {
    throw {
      kind: 'invalid_argument',
      message: 'requestOrTransactionTypes unavailable requires a reason.',
    } satisfies AdminServiceModesError;
  }
  return { status: statusRaw, values, reason };
}

function readReservationFeeSummary(
  value: unknown
): AdminServiceModeReservationFeeSummary {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid reservationFee summary.',
    } satisfies AdminServiceModesError;
  }
  const status = readFeeStatus(root.status);
  const source = asTrimmedString(root.source);
  if (!source) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid reservationFee.source.',
    } satisfies AdminServiceModesError;
  }
  const reason = readNullableString(root.reason);
  if (status !== 'configured' && !reason) {
    throw {
      kind: 'invalid_argument',
      message: 'reservationFee requires a reason when not configured.',
    } satisfies AdminServiceModesError;
  }
  return { status, source, reason };
}

/**
 * Strict 22Y allowlist parser for list rows. Never invents TB-SVC ids,
 * Active/Inactive, Cash Delivery, or fee rate numbers.
 */
export function parseAdminServiceModeListItem(
  value: unknown
): AdminServiceModeListItem {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Service Mode payload.',
    } satisfies AdminServiceModesError;
  }

  const serviceCode = readServiceCode(root.serviceCode);
  const displayName = asTrimmedString(root.displayName);
  if (!displayName) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Service Mode displayName.',
    } satisfies AdminServiceModesError;
  }

  const outcomeNotes = asTrimmedString(root.outcomeNotes);
  const durableIdentifiers = asTrimmedString(root.durableIdentifiers);
  if (!outcomeNotes || !durableIdentifiers) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Service Mode outcomeNotes/durableIdentifiers.',
    } satisfies AdminServiceModesError;
  }

  return {
    serviceCode,
    displayName,
    catalogSource: readCatalogSource(root.catalogSource),
    modeDefinitionSource: readDefinitionSource(root.modeDefinitionSource),
    initiatorRoles: readInitiatorRoles(root.initiatorRoles),
    customerCanInitiate: readRequiredBoolean(
      root.customerCanInitiate,
      'customerCanInitiate'
    ),
    agentCanInitiate: readRequiredBoolean(
      root.agentCanInitiate,
      'agentCanInitiate'
    ),
    businessOwnerParticipates: readRequiredBoolean(
      root.businessOwnerParticipates,
      'businessOwnerParticipates'
    ),
    scheduling: readScheduling(root.scheduling),
    requestOrTransactionTypes: readRequestOrTransactionTypes(
      root.requestOrTransactionTypes
    ),
    outcomeKind: readOutcomeKind(root.outcomeKind),
    outcomeNotes,
    reservationFee: readReservationFeeSummary(root.reservationFee),
    durableIdentifiers,
  };
}

export function parseListAdminServiceModesResponse(
  data: unknown
): ListAdminServiceModesResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.serviceModes)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listAdminServiceModes response.',
    } satisfies AdminServiceModesError;
  }
  const nextRaw = root.nextPageToken;
  const nextPageToken =
    nextRaw === null || nextRaw === undefined
      ? null
      : typeof nextRaw === 'string' && nextRaw.trim() !== ''
        ? nextRaw.trim()
        : null;

  return {
    serviceModes: root.serviceModes.map((row) =>
      parseAdminServiceModeListItem(row)
    ),
    nextPageToken,
  };
}

export function parseAdminServiceModeReservationFee(
  value: unknown
): AdminServiceModeReservationFee {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid reservationFeeDetails.',
    } satisfies AdminServiceModesError;
  }
  const status = readFeeStatus(root.status);
  const source = asTrimmedString(root.source);
  if (!source) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid reservationFeeDetails.source.',
    } satisfies AdminServiceModesError;
  }
  const reason = readNullableString(root.reason);
  if (status !== 'configured' && !reason) {
    throw {
      kind: 'invalid_argument',
      message:
        'reservationFeeDetails requires a reason when not configured.',
    } satisfies AdminServiceModesError;
  }

  let currency: 'ZMW' | null = null;
  if (root.currency !== null && root.currency !== undefined) {
    const c = asTrimmedString(root.currency);
    if (c !== 'ZMW') {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid reservationFeeDetails.currency.',
      } satisfies AdminServiceModesError;
    }
    currency = 'ZMW';
  }

  const percentageRatePercent = readNullableNumber(
    root.percentageRatePercent,
    'percentageRatePercent'
  );
  const timeRatePerMinuteZmw = readNullableNumber(
    root.timeRatePerMinuteZmw,
    'timeRatePerMinuteZmw'
  );
  const flatComponentZmw = readNullableNumber(
    root.flatComponentZmw,
    'flatComponentZmw'
  );
  const agentVisibleSharePercent = readNullableNumber(
    root.agentVisibleSharePercent,
    'agentVisibleSharePercent'
  );

  if (status === 'unavailable' || status === 'not_applicable') {
    if (
      currency !== null ||
      percentageRatePercent !== null ||
      timeRatePerMinuteZmw !== null ||
      flatComponentZmw !== null ||
      agentVisibleSharePercent !== null
    ) {
      throw {
        kind: 'invalid_argument',
        message:
          'Non-configured reservationFeeDetails must not invent rate values.',
      } satisfies AdminServiceModesError;
    }
  }

  if (status === 'configured') {
    if (
      currency !== 'ZMW' ||
      percentageRatePercent === null ||
      timeRatePerMinuteZmw === null ||
      flatComponentZmw === null ||
      agentVisibleSharePercent === null
    ) {
      throw {
        kind: 'invalid_argument',
        message: 'Configured reservationFeeDetails requires live rate fields.',
      } satisfies AdminServiceModesError;
    }
  }

  return {
    status,
    source,
    reason,
    currency,
    percentageRatePercent,
    timeRatePerMinuteZmw,
    flatComponentZmw,
    agentVisibleSharePercent,
    formulaSummary: readNullableString(root.formulaSummary),
    walletHoldRule: readNullableString(root.walletHoldRule),
  };
}

export function parseAdminServiceModeDetails(
  value: unknown
): AdminServiceModeDetails {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Service Mode details payload.',
    } satisfies AdminServiceModesError;
  }
  const listItem = parseAdminServiceModeListItem(root);
  if (!Array.isArray(root.primaryModules)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Service Mode primaryModules.',
    } satisfies AdminServiceModesError;
  }
  const primaryModules = root.primaryModules.map((item) => {
    const raw = asTrimmedString(item);
    if (!raw) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid Admin Service Mode primaryModules entry.',
      } satisfies AdminServiceModesError;
    }
    return raw;
  });
  const reservationFeeDetails = parseAdminServiceModeReservationFee(
    root.reservationFeeDetails
  );
  if (listItem.reservationFee.status !== reservationFeeDetails.status) {
    throw {
      kind: 'invalid_argument',
      message:
        'reservationFee.status must match reservationFeeDetails.status.',
    } satisfies AdminServiceModesError;
  }
  return {
    ...listItem,
    primaryModules,
    reservationFeeDetails,
  };
}

export function parseGetAdminServiceModeResponse(
  data: unknown
): GetAdminServiceModeResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminServiceMode response.',
    } satisfies AdminServiceModesError;
  }
  return { serviceMode: parseAdminServiceModeDetails(root.serviceMode) };
}

export function adminServiceModeOutcomeLabel(
  kind: AdminServiceModeOutcomeKind
): string {
  switch (kind) {
    case 'request_requiring_completion':
      return 'Request requiring completion';
    case 'recorded_agent_assertion':
      return 'Recorded Agent assertion';
    case 'liquidity_request_with_receipts':
      return 'Liquidity request with receipts';
  }
}

export function adminServiceModeSchedulingLabel(
  scheduling: AdminServiceModeScheduling
): string {
  switch (scheduling) {
    case 'now_or_later':
      return 'Now or later';
    case 'immediate':
      return 'Immediate';
    case 'owner_review_then_fulfil':
      return 'Owner review then fulfil';
  }
}

export function adminReservationFeeStatusLabel(
  status: AdminReservationFeeStatus
): string {
  switch (status) {
    case 'configured':
      return 'Configured';
    case 'not_applicable':
      return 'Not applicable';
    case 'unavailable':
      return 'Unavailable';
  }
}
