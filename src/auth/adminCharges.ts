import type {
  AdminChargeAmountState,
  AdminChargeBusinessState,
  AdminChargeCaptureState,
  AdminChargeCurrencyState,
  AdminChargeDetail,
  AdminChargeFeeBreakdown,
  AdminChargeHoldState,
  AdminChargeListItem,
  AdminChargeOutcome,
  AdminChargeReleaseState,
  AdminChargeRequestStatus,
  AdminChargesDimensions,
  AdminChargesError,
  AdminChargesErrorKind,
  GetAdminChargeResponse,
  ListAdminChargesResponse,
} from '../types/adminCharges';
import {
  ADMIN_CHARGE_AMOUNT_STATES,
  ADMIN_CHARGE_BUSINESS_STATES,
  ADMIN_CHARGE_CAPTURE_STATES,
  ADMIN_CHARGE_CURRENCY_STATES,
  ADMIN_CHARGE_HOLD_STATES,
  ADMIN_CHARGE_OUTCOMES,
  ADMIN_CHARGE_RELEASE_STATES,
  ADMIN_CHARGE_REQUEST_STATUSES,
  ADMIN_CHARGES_CONTRACT,
} from '../types/adminCharges';

const ZMW_AMOUNT = /^(?:0|[1-9]\d*)\.\d{2}$/;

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

function invalid(message: string): AdminChargesError {
  return { kind: 'invalid_argument', message };
}

function isZmwAmount(value: unknown): value is string {
  return typeof value === 'string' && ZMW_AMOUNT.test(value);
}

function readEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: string
): T {
  const raw = asTrimmedString(value);
  if (!(allowed as readonly string[]).includes(raw)) {
    throw invalid(`Invalid ${field}.`);
  }
  return raw as T;
}

export function adminChargesErrorMessage(kind: AdminChargesErrorKind): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to view Reservation Charges.';
    case 'permission':
      return 'This account is not authorised to view Reservation Charges.';
    case 'not_found':
      return 'Charge was not found.';
    case 'invalid_argument':
      return 'Invalid Reservation Charge request.';
    case 'failed_precondition':
      return 'Reservation Charges cannot be loaded in the current state.';
    case 'service_unavailable':
      return 'Reservation Charges are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Reservation Charges right now.';
  }
}

export function mapAdminChargesError(err: unknown): AdminChargesError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminChargesError).message === 'string'
  ) {
    return err as AdminChargesError;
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
      message: adminChargesErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminChargesErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: adminChargesErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        adminChargesErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: adminChargesErrorMessage('failed_precondition'),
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
      message: adminChargesErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: adminChargesErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function readStoredAmount(
  state: AdminChargeAmountState,
  value: unknown
): string | null {
  if (state !== 'stored') return null;
  return isZmwAmount(value) ? value : null;
}

function readCaptureAmount(
  state: AdminChargeCaptureState,
  value: unknown
): string | null {
  if (state !== 'stored') return null;
  return isZmwAmount(value) ? value : null;
}

function readReleaseAmount(
  state: AdminChargeReleaseState,
  value: unknown
): string | null {
  if (state !== 'stored') return null;
  return isZmwAmount(value) ? value : null;
}

function parseAmountState(value: unknown, field: string): AdminChargeAmountState {
  return readEnum(value, ADMIN_CHARGE_AMOUNT_STATES, field);
}

function parseChargeListItem(value: unknown): AdminChargeListItem {
  const root = asRecord(value);
  if (!root) throw invalid('Invalid Reservation Charge row.');
  const chargeId = asTrimmedString(root.chargeId);
  if (!chargeId) throw invalid('Invalid chargeId.');
  if (root.chargeType !== 'reservation_fee') {
    throw invalid('Invalid chargeType.');
  }
  if (root.service !== 'cashPickup') {
    throw invalid('Invalid service.');
  }

  const reservationFeeState = parseAmountState(
    root.reservationFeeState,
    'reservationFeeState'
  );
  const principalAmountState = parseAmountState(
    root.principalAmountState,
    'principalAmountState'
  );
  const holdAmountState = parseAmountState(
    root.holdAmountState,
    'holdAmountState'
  );
  const capturedAmountState = readEnum(
    root.capturedAmountState,
    ADMIN_CHARGE_CAPTURE_STATES,
    'capturedAmountState'
  );
  const releasedAmountState = readEnum(
    root.releasedAmountState,
    ADMIN_CHARGE_RELEASE_STATES,
    'releasedAmountState'
  );
  const currencyState = readEnum(
    root.currencyState,
    ADMIN_CHARGE_CURRENCY_STATES,
    'currencyState'
  );
  const agentVisibleShareState = parseAmountState(
    root.agentVisibleShareState,
    'agentVisibleShareState'
  );

  const reservationFee = readStoredAmount(
    reservationFeeState,
    root.reservationFee
  );
  const capturedAmount = readCaptureAmount(
    capturedAmountState,
    root.capturedAmount
  );
  const releasedAmount = readReleaseAmount(
    releasedAmountState,
    root.releasedAmount
  );

  return {
    chargeId,
    chargeType: 'reservation_fee',
    service: 'cashPickup',
    currency: currencyState === 'stored' && root.currency === 'ZMW' ? 'ZMW' : null,
    currencyState:
      currencyState === 'stored' && root.currency === 'ZMW'
        ? 'stored'
        : 'missing',
    reservationFee,
    reservationFeeState:
      reservationFeeState === 'stored' && reservationFee === null
        ? 'missing'
        : reservationFeeState,
    principalAmount: readStoredAmount(principalAmountState, root.principalAmount),
    principalAmountState:
      principalAmountState === 'stored' &&
      !isZmwAmount(root.principalAmount)
        ? 'missing'
        : principalAmountState,
    principalAmountNote: asTrimmedString(root.principalAmountNote),
    requestStatus: readEnum(
      root.requestStatus,
      ADMIN_CHARGE_REQUEST_STATUSES,
      'requestStatus'
    ),
    holdState: readEnum(root.holdState, ADMIN_CHARGE_HOLD_STATES, 'holdState'),
    holdAmount: readStoredAmount(holdAmountState, root.holdAmount),
    holdAmountState:
      holdAmountState === 'stored' && !isZmwAmount(root.holdAmount)
        ? 'missing'
        : holdAmountState,
    chargeOutcome: readEnum(
      root.chargeOutcome,
      ADMIN_CHARGE_OUTCOMES,
      'chargeOutcome'
    ),
    chargeOutcomeNote: asTrimmedString(root.chargeOutcomeNote),
    capturedAmount,
    capturedAmountState:
      capturedAmountState === 'stored' && capturedAmount === null
        ? 'missing'
        : capturedAmountState,
    releasedAmount,
    releasedAmountState:
      releasedAmountState === 'stored' && releasedAmount === null
        ? 'missing'
        : releasedAmountState,
    customerId: readNullableString(root.customerId),
    businessId: readNullableString(root.businessId),
    businessName: readNullableString(root.businessName),
    businessState: readEnum(
      root.businessState,
      ADMIN_CHARGE_BUSINESS_STATES,
      'businessState'
    ),
    agreedAt: readNullableString(root.agreedAt),
    capturedAt: readNullableString(root.capturedAt),
    releasedAt: readNullableString(root.releasedAt),
    businessDate: null,
    agentVisibleShare: readStoredAmount(
      agentVisibleShareState,
      root.agentVisibleShare
    ),
    agentVisibleShareState:
      agentVisibleShareState === 'stored' &&
      !isZmwAmount(root.agentVisibleShare)
        ? 'missing'
        : agentVisibleShareState,
    agentVisibleShareNote: asTrimmedString(root.agentVisibleShareNote),
  };
}

function parseFeeBreakdown(value: unknown): AdminChargeFeeBreakdown | null {
  const root = asRecord(value);
  if (!root) return null;
  if (
    !isZmwAmount(root.percentageComponent) ||
    !isZmwAmount(root.timeComponent) ||
    !isZmwAmount(root.flatComponent) ||
    !isZmwAmount(root.totalReservationFee)
  ) {
    return null;
  }
  return {
    percentageComponent: root.percentageComponent,
    timeComponent: root.timeComponent,
    flatComponent: root.flatComponent,
    totalReservationFee: root.totalReservationFee,
    agentVisibleShare: isZmwAmount(root.agentVisibleShare)
      ? root.agentVisibleShare
      : null,
  };
}

function parseChargeDetail(value: unknown): AdminChargeDetail {
  const listItem = parseChargeListItem(value);
  const root = asRecord(value);
  if (!root) throw invalid('Invalid Reservation Charge detail.');
  const feeBreakdownState = parseAmountState(
    root.feeBreakdownState,
    'feeBreakdownState'
  );
  const feeBreakdown =
    feeBreakdownState === 'stored' ? parseFeeBreakdown(root.feeBreakdown) : null;
  const transactionType =
    root.transactionType === 'deposit' ||
    root.transactionType === 'withdrawal' ||
    root.transactionType === 'purchase'
      ? root.transactionType
      : null;
  return {
    ...listItem,
    transactionType,
    feeBreakdown,
    feeBreakdownState:
      feeBreakdownState === 'stored' && feeBreakdown === null
        ? 'missing'
        : feeBreakdownState,
  };
}

function parseUnavailable(
  value: unknown,
  field: string
): { status: 'unavailable'; reason: string } {
  const root = asRecord(value);
  if (!root || root.status !== 'unavailable') {
    throw invalid(`Invalid ${field}.`);
  }
  return { status: 'unavailable', reason: asTrimmedString(root.reason) };
}

function parseNotApplicable(
  value: unknown,
  field: string
): { status: 'not_applicable'; reason: string } {
  const root = asRecord(value);
  if (!root || root.status !== 'not_applicable') {
    throw invalid(`Invalid ${field}.`);
  }
  return { status: 'not_applicable', reason: asTrimmedString(root.reason) };
}

function parseDimensions(value: unknown): AdminChargesDimensions {
  const root = asRecord(value);
  if (!root) throw invalid('Invalid Reservation Charge dimensions.');
  const reservation = asRecord(root.reservationCharges);
  if (!reservation || reservation.status !== 'available') {
    throw invalid('Invalid reservationCharges dimension.');
  }
  return {
    reservationCharges: {
      status: 'available',
      source: asTrimmedString(reservation.source),
      reason: asTrimmedString(reservation.reason),
    },
    platformRevenue: parseUnavailable(root.platformRevenue, 'platformRevenue'),
    tellerBudCharges: parseUnavailable(
      root.tellerBudCharges,
      'tellerBudCharges'
    ),
    businessRevenue: parseUnavailable(root.businessRevenue, 'businessRevenue'),
    commissions: parseUnavailable(root.commissions, 'commissions'),
    settlements: parseUnavailable(root.settlements, 'settlements'),
    payouts: parseUnavailable(root.payouts, 'payouts'),
    walkInFees: parseNotApplicable(root.walkInFees, 'walkInFees'),
    cashPickupTransactionFees: parseNotApplicable(
      root.cashPickupTransactionFees,
      'cashPickupTransactionFees'
    ),
    postCaptureRefunds: parseUnavailable(
      root.postCaptureRefunds,
      'postCaptureRefunds'
    ),
    kpiTotals: parseUnavailable(root.kpiTotals, 'kpiTotals'),
    businessDate: parseUnavailable(root.businessDate, 'businessDate'),
  };
}

function requireContract(value: unknown): typeof ADMIN_CHARGES_CONTRACT {
  if (value !== ADMIN_CHARGES_CONTRACT) {
    throw invalid('Invalid Reservation Charge contract.');
  }
  return ADMIN_CHARGES_CONTRACT;
}

export function parseListAdminChargesResponse(
  data: unknown
): ListAdminChargesResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.charges)) {
    throw invalid('Invalid listAdminCharges response.');
  }
  const nextRaw = root.nextPageToken;
  const nextPageToken =
    nextRaw === null || nextRaw === undefined
      ? null
      : typeof nextRaw === 'string' && nextRaw.trim() !== ''
        ? nextRaw.trim()
        : null;
  return {
    contract: requireContract(root.contract),
    charges: root.charges.map((row) => parseChargeListItem(row)),
    nextPageToken,
    dimensions: parseDimensions(root.dimensions),
  };
}

export function parseGetAdminChargeResponse(
  data: unknown,
  expectedChargeId: string
): GetAdminChargeResponse {
  const root = asRecord(data);
  if (!root) throw invalid('Invalid getAdminCharge response.');
  const charge = parseChargeDetail(root.charge);
  if (charge.chargeId !== expectedChargeId) {
    throw invalid('Invalid getAdminCharge chargeId.');
  }
  return {
    contract: requireContract(root.contract),
    charge,
    dimensions: parseDimensions(root.dimensions),
  };
}

export function formatAdminChargeZmw(amount: string): string {
  return `ZMW ${amount}`;
}

export function formatAdminChargeTimestamp(value: string | null): string {
  if (!value) return '—';
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return value;
  return new Date(ms).toISOString().replace('T', ' ').replace('.000Z', ' UTC');
}

export function adminChargeRequestStatusLabel(
  status: AdminChargeRequestStatus
): string {
  switch (status) {
    case 'awaiting_agent':
      return 'Awaiting agent';
    case 'agent_assigned':
      return 'Agent assigned';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    case 'expired':
      return 'Expired';
  }
}

export function adminChargeHoldStateLabel(state: AdminChargeHoldState): string {
  switch (state) {
    case 'held':
      return 'Held';
    case 'settled':
      return 'Settled';
    case 'released':
      return 'Released';
    default:
      return 'Unknown';
  }
}

export function adminChargeOutcomeLabel(outcome: AdminChargeOutcome): string {
  switch (outcome) {
    case 'held':
      return 'Held';
    case 'captured':
      return 'Captured';
    case 'released':
      return 'Released';
    default:
      return 'Unknown';
  }
}

export function adminChargeBusinessLabel(item: {
  businessState: AdminChargeBusinessState;
  businessId: string | null;
  businessName: string | null;
}): string {
  if (item.businessState === 'assigned') {
    const name = item.businessName || 'Assigned business';
    return item.businessId ? `${name} (${item.businessId})` : name;
  }
  if (item.businessState === 'assigned_business_unknown') {
    return 'Assigned business unknown';
  }
  return 'Unassigned';
}

export function adminChargeStoredAmountLabel(
  state: AdminChargeAmountState,
  amount: string | null
): string {
  if (state === 'stored' && amount) return formatAdminChargeZmw(amount);
  return 'Missing';
}

export function adminChargeCaptureLabel(
  state: AdminChargeCaptureState,
  amount: string | null
): string {
  if (state === 'stored' && amount) return formatAdminChargeZmw(amount);
  if (state === 'not_captured') return 'Not captured';
  return 'Missing receipt';
}

export function adminChargeReleaseLabel(
  state: AdminChargeReleaseState,
  amount: string | null
): string {
  if (state === 'stored' && amount) return formatAdminChargeZmw(amount);
  if (state === 'not_released') return 'Not released';
  return 'Missing receipt';
}
