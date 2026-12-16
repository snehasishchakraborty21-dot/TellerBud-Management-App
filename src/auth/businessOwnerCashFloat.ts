import type { CashFloatRequest, CashFloatStatus } from '../types/admin';
import type {
  BusinessOwnerCashFloatError,
  BusinessOwnerCashFloatErrorKind,
  DecideBusinessOwnerCashFloatRequestResponse,
  GetBusinessOwnerCashFloatRequestResponse,
  ListBusinessOwnerCashFloatRequestsResponse,
  OwnerCashFloatAgentReceiptView,
  OwnerCashFloatFulfilmentMethod,
  OwnerCashFloatOwnerFulfilmentView,
  OwnerCashFloatRequestListItem,
  OwnerCashFloatRequestStatus,
  OwnerCashFloatRequestType,
  ReportBusinessOwnerCashFloatFulfilmentResponse,
} from '../types/businessOwnerCashFloat';
import {
  OWNER_CASH_FLOAT_FULFILMENT_METHOD_CASH,
  OWNER_CASH_FLOAT_FULFILMENT_METHOD_FLOAT,
  OWNER_CASH_FLOAT_MANUAL_REFERENCE_MAX_LENGTH,
  OWNER_CASH_FLOAT_REJECTION_REASON_MAX_LENGTH,
  OWNER_CASH_FLOAT_REJECTION_REASON_MIN_LENGTH,
  OWNER_CASH_FLOAT_REQUEST_ID_PATTERN,
  OWNER_CASH_FLOAT_STATUS_APPROVED,
  OWNER_CASH_FLOAT_STATUS_COMPLETED,
  OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED,
  OWNER_CASH_FLOAT_STATUS_PENDING_REVIEW,
  OWNER_CASH_FLOAT_STATUS_REJECTED,
} from '../types/businessOwnerCashFloat';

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

function readPositiveSafeInt(value: unknown): number | null {
  if (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value > 0
  ) {
    return value;
  }
  return null;
}

function isOwnerStatus(value: string): value is OwnerCashFloatRequestStatus {
  return (
    value === OWNER_CASH_FLOAT_STATUS_PENDING_REVIEW ||
    value === OWNER_CASH_FLOAT_STATUS_APPROVED ||
    value === OWNER_CASH_FLOAT_STATUS_REJECTED ||
    value === OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED ||
    value === OWNER_CASH_FLOAT_STATUS_COMPLETED
  );
}

function isOwnerRequestType(value: string): value is OwnerCashFloatRequestType {
  return value === 'cash' || value === 'float';
}

function isFulfilmentMethod(
  value: string
): value is OwnerCashFloatFulfilmentMethod {
  return (
    value === OWNER_CASH_FLOAT_FULFILMENT_METHOD_CASH ||
    value === OWNER_CASH_FLOAT_FULFILMENT_METHOD_FLOAT
  );
}

export function businessOwnerCashFloatErrorMessage(
  kind: BusinessOwnerCashFloatErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to review Cash / Float requests.';
    case 'permission':
      return 'This account is not authorised to review Cash / Float requests.';
    case 'not_found':
      return 'Cash / Float request was not found for this Business Owner.';
    case 'invalid_argument':
      return 'Invalid Cash / Float request.';
    case 'conflicting_decision':
      return 'This request already has a conflicting Owner decision. Refresh to see the current status.';
    case 'conflicting_fulfilment':
      return 'A conflicting Owner fulfilment already exists. Refresh to see the current status.';
    case 'not_pending_review':
      return 'Only a pending review request can be decided. Refresh to see the current status.';
    case 'not_approved':
      return 'Only an approved request can report Owner fulfilment. Refresh to see the current status.';
    case 'already_completed':
      return 'This request is already completed. Refresh to see the current status.';
    case 'failed_precondition':
      return 'This Cash / Float request cannot be updated in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Cash / Float requests are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to update Cash / Float requests right now. Please try again.';
  }
}

/**
 * Client-side rejection reason check (trim, then 1–2000 chars).
 * Returns null when valid.
 */
export function validateOwnerCashFloatRejectionReason(
  reason: string
): string | null {
  if (typeof reason !== 'string') {
    return 'Please provide a reason for rejecting this request.';
  }
  const trimmed = reason.trim();
  if (trimmed.length < OWNER_CASH_FLOAT_REJECTION_REASON_MIN_LENGTH) {
    return 'Please provide a reason for rejecting this request.';
  }
  if (trimmed.length > OWNER_CASH_FLOAT_REJECTION_REASON_MAX_LENGTH) {
    return `Rejection reason must be at most ${OWNER_CASH_FLOAT_REJECTION_REASON_MAX_LENGTH} characters.`;
  }
  return null;
}

/**
 * Optional manual reference: empty → null; otherwise trim and max 128 chars.
 * Returns { value } when valid, or { error }.
 */
export function validateOwnerCashFloatManualReference(
  manualReference: string | null | undefined
): { value: string | null } | { error: string } {
  if (manualReference === null || manualReference === undefined) {
    return { value: null };
  }
  if (typeof manualReference !== 'string') {
    return { error: 'Manual reference must be text.' };
  }
  const trimmed = manualReference.trim();
  if (trimmed === '') return { value: null };
  if (trimmed.length > OWNER_CASH_FLOAT_MANUAL_REFERENCE_MAX_LENGTH) {
    return {
      error: `Manual reference must be at most ${OWNER_CASH_FLOAT_MANUAL_REFERENCE_MAX_LENGTH} characters.`,
    };
  }
  return { value: trimmed };
}

/** Report Fulfilment is only offered for approved live Owner requests. */
export function canReportOwnerCashFloatFulfilment(
  status: OwnerCashFloatRequestStatus | CashFloatStatus | null | undefined
): boolean {
  return status === OWNER_CASH_FLOAT_STATUS_APPROVED || status === 'Approved';
}

export function mapOwnerFulfilmentMethodToLabel(
  method: OwnerCashFloatFulfilmentMethod
): string {
  return method === OWNER_CASH_FLOAT_FULFILMENT_METHOD_CASH
    ? 'Physical Cash Handover'
    : 'Manual Float Transfer';
}

export function mapOwnerStatusToUiStatus(
  status: OwnerCashFloatRequestStatus
): CashFloatStatus {
  switch (status) {
    case OWNER_CASH_FLOAT_STATUS_PENDING_REVIEW:
      return 'Pending Review';
    case OWNER_CASH_FLOAT_STATUS_APPROVED:
      return 'Approved';
    case OWNER_CASH_FLOAT_STATUS_REJECTED:
      return 'Rejected';
    case OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED:
      return 'Fulfilment Reported';
    case OWNER_CASH_FLOAT_STATUS_COMPLETED:
      return 'Completed';
  }
}

export function mapUiStatusToOwnerStatus(
  status: CashFloatStatus
): OwnerCashFloatRequestStatus | null {
  switch (status) {
    case 'Pending Review':
      return OWNER_CASH_FLOAT_STATUS_PENDING_REVIEW;
    case 'Approved':
      return OWNER_CASH_FLOAT_STATUS_APPROVED;
    case 'Rejected':
      return OWNER_CASH_FLOAT_STATUS_REJECTED;
    case 'Fulfilment Reported':
      return OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED;
    case 'Completed':
      return OWNER_CASH_FLOAT_STATUS_COMPLETED;
    default:
      return null;
  }
}

/** Parse amount ZMW string ("12.50") to a number for existing UI formatters. */
export function parseOwnerAmountToNumber(amount: string): number {
  const trimmed = amount.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return 0;
  }
  const [intPart, fracPart = ''] = trimmed.split('.');
  const cents =
    Number.parseInt(intPart, 10) * 100 +
    Number.parseInt(fracPart.padEnd(2, '0').slice(0, 2) || '0', 10);
  return cents / 100;
}

/**
 * Map a live Owner list/detail row into the existing CashFloatRequest UI shape.
 * businessNameFallback is used because the callable row omits businessName.
 */
export function mapOwnerCashFloatToUiRequest(
  item: OwnerCashFloatRequestListItem,
  businessNameFallback = ''
): CashFloatRequest {
  const uiStatus = mapOwnerStatusToUiStatus(item.status);
  const history = [
    {
      id: `${item.requestId}-submitted`,
      status: 'Request Submitted',
      actor: item.agentDisplayName || item.createdByPublicAgentId,
      timestamp: item.createdAt,
    },
  ];
  if (
    item.decidedAt &&
    (item.status === OWNER_CASH_FLOAT_STATUS_APPROVED ||
      item.status === OWNER_CASH_FLOAT_STATUS_REJECTED ||
      item.status === OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED ||
      item.status === OWNER_CASH_FLOAT_STATUS_COMPLETED)
  ) {
    history.push({
      id: `${item.requestId}-decided`,
      status:
        item.status === OWNER_CASH_FLOAT_STATUS_REJECTED
          ? 'Rejected'
          : 'Approved',
      actor: item.decidedByOwnerId || 'Business Owner',
      timestamp: item.decidedAt,
      ...(item.rejectionReason
        ? { reason: item.rejectionReason }
        : {}),
    });
  }
  if (item.ownerFulfilment) {
    history.push({
      id: `${item.requestId}-owner-fulfilment`,
      status:
        item.status === OWNER_CASH_FLOAT_STATUS_COMPLETED
          ? 'Owner Fulfilment Reported'
          : 'Fulfilment Reported — Awaiting Agent Confirmation',
      actor: item.ownerFulfilment.reportedByOwnerId || 'Business Owner',
      // Same server instant as ActionPanel / ManualFulfilmentCard (fulfilledAt).
      timestamp: item.ownerFulfilment.reportedAt,
      ...(item.ownerFulfilment.manualReference
        ? { manualReference: item.ownerFulfilment.manualReference }
        : {}),
    });
  }
  if (item.agentReceipt) {
    history.push({
      id: `${item.requestId}-agent-receipt`,
      status: 'Completed — Agent Confirmed Receipt of Full Amount',
      actor: item.agentReceipt.confirmedByPublicAgentId || 'Agent',
      timestamp: item.agentReceipt.confirmedAt,
    });
  }

  const fulfilment = item.ownerFulfilment;
  const receipt = item.agentReceipt;

  return {
    id: item.requestId,
    reference: item.requestId,
    agentName: item.agentDisplayName || item.createdByPublicAgentId,
    agentId: item.createdByPublicAgentId,
    agentPhone: '',
    agentAccountStatus: 'Active',
    businessName: businessNameFallback || item.businessId,
    businessAccountStatus: 'Active',
    requestedFrom: 'Business Owner',
    requestType: item.requestType === 'cash' ? 'Cash' : 'Float',
    amount: parseOwnerAmountToNumber(item.amount),
    requestedAt: item.createdAt,
    status: uiStatus,
    rejectionReason: item.rejectionReason ?? undefined,
    vendorName: item.vendorName ?? undefined,
    vendorCode: item.vendorCode ?? undefined,
    fulfilmentMethod: fulfilment
      ? mapOwnerFulfilmentMethodToLabel(fulfilment.method)
      : undefined,
    fulfilledAmount: fulfilment
      ? parseOwnerAmountToNumber(fulfilment.amount)
      : undefined,
    manualReference: fulfilment?.manualReference ?? undefined,
    fulfilledAt: fulfilment?.reportedAt,
    agentReceiptConfirmedAt: receipt?.confirmedAt,
    agentReceiptConfirmedByPublicAgentId:
      receipt?.confirmedByPublicAgentId || undefined,
    notes: [
      item.storeName || item.storeId,
      item.boothName || item.boothId,
      item.servicePointName,
      item.vendorName,
    ]
      .filter(Boolean)
      .join(' · ') || undefined,
    history,
  };
}

function parseOwnerFulfilmentView(
  value: unknown
): OwnerCashFloatOwnerFulfilmentView | null {
  const root = asRecord(value);
  if (!root || root.deliveredFullAmount !== true) return null;
  const amountNgwee = readPositiveSafeInt(root.amountNgwee);
  const amount = asTrimmedString(root.amount);
  const currency = asTrimmedString(root.currency);
  const requestTypeRaw = asTrimmedString(root.requestType);
  const methodRaw = asTrimmedString(root.method);
  const reportedAt = asTrimmedString(root.reportedAt);
  const reportedByOwnerId = asTrimmedString(root.reportedByOwnerId);
  if (
    amountNgwee === null ||
    !amount ||
    currency !== 'ZMW' ||
    !isOwnerRequestType(requestTypeRaw) ||
    !isFulfilmentMethod(methodRaw) ||
    !reportedAt ||
    !reportedByOwnerId
  ) {
    return null;
  }
  const vendorTypeRaw = readNullableString(root.vendorType);
  return {
    deliveredFullAmount: true,
    amountNgwee,
    amount,
    currency: 'ZMW',
    requestType: requestTypeRaw,
    method: methodRaw,
    manualReference: readNullableString(root.manualReference),
    reportedAt,
    reportedByOwnerId,
    vendorType:
      vendorTypeRaw === 'mno' || vendorTypeRaw === 'bank' ? vendorTypeRaw : null,
    vendorName: readNullableString(root.vendorName),
    vendorCode: readNullableString(root.vendorCode),
  };
}

function parseAgentReceiptView(
  value: unknown
): OwnerCashFloatAgentReceiptView | null {
  const root = asRecord(value);
  if (!root || root.receivedFullAmount !== true) return null;
  const amountNgwee = readPositiveSafeInt(root.amountNgwee);
  const amount = asTrimmedString(root.amount);
  const currency = asTrimmedString(root.currency);
  const requestTypeRaw = asTrimmedString(root.requestType);
  const confirmedAt = asTrimmedString(root.confirmedAt);
  const confirmedByPublicAgentId = asTrimmedString(
    root.confirmedByPublicAgentId
  );
  if (
    amountNgwee === null ||
    !amount ||
    currency !== 'ZMW' ||
    !isOwnerRequestType(requestTypeRaw) ||
    !confirmedAt ||
    !confirmedByPublicAgentId
  ) {
    return null;
  }
  const vendorTypeRaw = readNullableString(root.vendorType);
  return {
    receivedFullAmount: true,
    amountNgwee,
    amount,
    currency: 'ZMW',
    requestType: requestTypeRaw,
    confirmedAt,
    confirmedByPublicAgentId,
    vendorType:
      vendorTypeRaw === 'mno' || vendorTypeRaw === 'bank' ? vendorTypeRaw : null,
    vendorName: readNullableString(root.vendorName),
    vendorCode: readNullableString(root.vendorCode),
  };
}

export function parseOwnerCashFloatRequestListItem(
  value: unknown
): OwnerCashFloatRequestListItem {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Cash / Float request payload was malformed.',
    } satisfies BusinessOwnerCashFloatError;
  }

  const requestId = asTrimmedString(root.requestId);
  if (!requestId || !OWNER_CASH_FLOAT_REQUEST_ID_PATTERN.test(requestId)) {
    throw {
      kind: 'service_unavailable',
      message: 'Cash / Float response was missing a valid requestId.',
    } satisfies BusinessOwnerCashFloatError;
  }

  const statusRaw = asTrimmedString(root.status);
  if (!statusRaw || !isOwnerStatus(statusRaw)) {
    throw {
      kind: 'service_unavailable',
      message: 'Cash / Float response had an unexpected status.',
    } satisfies BusinessOwnerCashFloatError;
  }

  const requestTypeRaw = asTrimmedString(root.requestType);
  if (!requestTypeRaw || !isOwnerRequestType(requestTypeRaw)) {
    throw {
      kind: 'service_unavailable',
      message: 'Cash / Float response had an unexpected requestType.',
    } satisfies BusinessOwnerCashFloatError;
  }

  const amountNgwee = readPositiveSafeInt(root.amountNgwee);
  const amount = asTrimmedString(root.amount);
  const currency = asTrimmedString(root.currency);
  const businessId = asTrimmedString(root.businessId);
  const recipientOwnerId = asTrimmedString(root.recipientOwnerId);
  const createdByPublicAgentId = asTrimmedString(root.createdByPublicAgentId);
  const agentDisplayName = asTrimmedString(root.agentDisplayName);
  const storeId = asTrimmedString(root.storeId);
  const boothId = asTrimmedString(root.boothId);
  const createdAt = asTrimmedString(root.createdAt);

  if (
    amountNgwee === null ||
    !amount ||
    currency !== 'ZMW' ||
    !businessId ||
    !recipientOwnerId ||
    !createdByPublicAgentId ||
    !storeId ||
    !boothId ||
    !createdAt
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Cash / Float response was missing required fields.',
    } satisfies BusinessOwnerCashFloatError;
  }

  const vendorTypeRaw = readNullableString(root.vendorType);
  const vendorType =
    vendorTypeRaw === 'mno' || vendorTypeRaw === 'bank' ? vendorTypeRaw : null;

  const decidedAt = readNullableString(root.decidedAt);
  const decidedByOwnerId = readNullableString(root.decidedByOwnerId);
  const rejectionReason =
    statusRaw === OWNER_CASH_FLOAT_STATUS_REJECTED
      ? readNullableString(root.rejectionReason)
      : null;

  const showDecision = statusRaw !== OWNER_CASH_FLOAT_STATUS_PENDING_REVIEW;
  const ownerFulfilment =
    statusRaw === OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED ||
    statusRaw === OWNER_CASH_FLOAT_STATUS_COMPLETED
      ? parseOwnerFulfilmentView(root.ownerFulfilment)
      : null;
  const agentReceipt =
    statusRaw === OWNER_CASH_FLOAT_STATUS_COMPLETED
      ? parseAgentReceiptView(root.agentReceipt)
      : null;

  return {
    requestId,
    status: statusRaw,
    requestType: requestTypeRaw,
    amountNgwee,
    amount,
    currency: 'ZMW',
    businessId,
    recipientOwnerId,
    createdByPublicAgentId,
    agentDisplayName,
    storeId,
    boothId,
    storeName: readNullableString(root.storeName),
    boothName: readNullableString(root.boothName),
    servicePointName: readNullableString(root.servicePointName),
    vendorType,
    vendorName: readNullableString(root.vendorName),
    vendorCode: readNullableString(root.vendorCode),
    createdAt,
    decidedAt: showDecision ? decidedAt : null,
    decidedByOwnerId: showDecision ? decidedByOwnerId : null,
    rejectionReason,
    ownerFulfilment,
    agentReceipt,
  };
}

export function parseListBusinessOwnerCashFloatRequestsResponse(
  data: unknown
): ListBusinessOwnerCashFloatRequestsResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty Cash / Float list response.',
    } satisfies BusinessOwnerCashFloatError;
  }
  if (!Array.isArray(root.requests)) {
    throw {
      kind: 'service_unavailable',
      message: 'Cash / Float list response was missing requests.',
    } satisfies BusinessOwnerCashFloatError;
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;

  return {
    requests: root.requests.map(parseOwnerCashFloatRequestListItem),
    nextPageToken,
  };
}

export function parseGetBusinessOwnerCashFloatRequestResponse(
  data: unknown
): GetBusinessOwnerCashFloatRequestResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty Cash / Float detail response.',
    } satisfies BusinessOwnerCashFloatError;
  }
  return {
    request: parseOwnerCashFloatRequestListItem(root.request),
  };
}

export function parseDecideBusinessOwnerCashFloatRequestResponse(
  data: unknown
): DecideBusinessOwnerCashFloatRequestResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty Cash / Float decision response.',
    } satisfies BusinessOwnerCashFloatError;
  }

  const requestId = asTrimmedString(root.requestId);
  const statusRaw = asTrimmedString(root.status);
  const requestTypeRaw = asTrimmedString(root.requestType);
  const amountNgwee = readPositiveSafeInt(root.amountNgwee);
  const amount = asTrimmedString(root.amount);
  const currency = asTrimmedString(root.currency);
  const businessId = asTrimmedString(root.businessId);
  const recipientOwnerId = asTrimmedString(root.recipientOwnerId);
  const decidedAt = asTrimmedString(root.decidedAt);
  const created =
    typeof root.created === 'boolean'
      ? root.created
      : String(root.created).toLowerCase() === 'true';

  if (
    !requestId ||
    !OWNER_CASH_FLOAT_REQUEST_ID_PATTERN.test(requestId) ||
    (statusRaw !== OWNER_CASH_FLOAT_STATUS_APPROVED &&
      statusRaw !== OWNER_CASH_FLOAT_STATUS_REJECTED) ||
    !isOwnerRequestType(requestTypeRaw) ||
    amountNgwee === null ||
    !amount ||
    currency !== 'ZMW' ||
    !businessId ||
    !recipientOwnerId ||
    !decidedAt
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Cash / Float decision response was incomplete.',
    } satisfies BusinessOwnerCashFloatError;
  }

  return {
    requestId,
    status: statusRaw,
    requestType: requestTypeRaw,
    amountNgwee,
    amount,
    currency: 'ZMW',
    businessId,
    recipientOwnerId,
    created,
    decidedAt,
    rejectionReason:
      statusRaw === OWNER_CASH_FLOAT_STATUS_REJECTED
        ? readNullableString(root.rejectionReason)
        : null,
  };
}

export function parseReportBusinessOwnerCashFloatFulfilmentResponse(
  data: unknown
): ReportBusinessOwnerCashFloatFulfilmentResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty Cash / Float fulfilment response.',
    } satisfies BusinessOwnerCashFloatError;
  }

  const requestId = asTrimmedString(root.requestId);
  const statusRaw = asTrimmedString(root.status);
  const requestTypeRaw = asTrimmedString(root.requestType);
  const amountNgwee = readPositiveSafeInt(root.amountNgwee);
  const amount = asTrimmedString(root.amount);
  const currency = asTrimmedString(root.currency);
  const businessId = asTrimmedString(root.businessId);
  const recipientOwnerId = asTrimmedString(root.recipientOwnerId);
  const reportedAt = asTrimmedString(root.reportedAt);
  const methodRaw = asTrimmedString(root.method);
  const created =
    typeof root.created === 'boolean'
      ? root.created
      : String(root.created).toLowerCase() === 'true';

  if (
    !requestId ||
    !OWNER_CASH_FLOAT_REQUEST_ID_PATTERN.test(requestId) ||
    statusRaw !== OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED ||
    !isOwnerRequestType(requestTypeRaw) ||
    amountNgwee === null ||
    !amount ||
    currency !== 'ZMW' ||
    !businessId ||
    !recipientOwnerId ||
    !reportedAt ||
    !isFulfilmentMethod(methodRaw)
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Cash / Float fulfilment response was incomplete.',
    } satisfies BusinessOwnerCashFloatError;
  }

  return {
    requestId,
    status: OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED,
    requestType: requestTypeRaw,
    amountNgwee,
    amount,
    currency: 'ZMW',
    businessId,
    recipientOwnerId,
    created,
    reportedAt,
    method: methodRaw,
    manualReference: readNullableString(root.manualReference),
  };
}

function readErrorDetails(err: unknown): Record<string, unknown> | null {
  if (!err || typeof err !== 'object') return null;
  const record = err as Record<string, unknown>;
  const details = record.details ?? record.customData;
  return asRecord(details);
}

/**
 * Reconcile an ambiguous decide failure by rereading the request.
 * Returns the current request when the expected decision is already recorded;
 * otherwise null (caller may offer a retry).
 */
export function reconcileOwnerCashFloatDecision(
  current: OwnerCashFloatRequestListItem,
  expected: {
    status:
      | typeof OWNER_CASH_FLOAT_STATUS_APPROVED
      | typeof OWNER_CASH_FLOAT_STATUS_REJECTED;
    rejectionReason?: string | null;
  }
): OwnerCashFloatRequestListItem | null {
  if (current.status !== expected.status) return null;
  if (expected.status === OWNER_CASH_FLOAT_STATUS_REJECTED) {
    const expectedReason = (expected.rejectionReason ?? '').trim();
    const actualReason = (current.rejectionReason ?? '').trim();
    if (expectedReason && actualReason !== expectedReason) return null;
  }
  return current;
}

/**
 * Reconcile an ambiguous fulfilment report by rereading the request.
 * Matches owner_fulfilled with the same optional manual reference.
 */
export function reconcileOwnerCashFloatFulfilment(
  current: OwnerCashFloatRequestListItem,
  expectedManualReference: string | null
): OwnerCashFloatRequestListItem | null {
  if (current.status !== OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED) return null;
  const saved = current.ownerFulfilment?.manualReference ?? null;
  const expected = expectedManualReference;
  if ((saved ?? null) !== (expected ?? null)) return null;
  return current;
}

export function mapBusinessOwnerCashFloatError(
  err: unknown
): BusinessOwnerCashFloatError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerCashFloatError).message === 'string'
  ) {
    return err as BusinessOwnerCashFloatError;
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
  const details = readErrorDetails(err);
  const detailReason =
    details && typeof details.reason === 'string'
      ? details.reason.trim()
      : '';
  const currentStatus =
    details && typeof details.status === 'string'
      ? details.status.trim()
      : details && details.status === null
        ? null
        : undefined;

  if (
    detailReason === 'conflicting_decision' ||
    /conflicting (Owner )?decision/i.test(messageFromServer)
  ) {
    return {
      kind: 'conflicting_decision',
      code: normalized || code || undefined,
      reason: 'conflicting_decision',
      currentStatus: currentStatus ?? null,
      message:
        messageFromServer ||
        businessOwnerCashFloatErrorMessage('conflicting_decision'),
    };
  }

  if (
    detailReason === 'conflicting_fulfilment' ||
    /conflicting Owner fulfilment/i.test(messageFromServer)
  ) {
    return {
      kind: 'conflicting_fulfilment',
      code: normalized || code || undefined,
      reason: 'conflicting_fulfilment',
      currentStatus: currentStatus ?? null,
      message:
        messageFromServer ||
        businessOwnerCashFloatErrorMessage('conflicting_fulfilment'),
    };
  }

  if (
    detailReason === 'not_pending_review' ||
    /pending review/i.test(messageFromServer)
  ) {
    return {
      kind: 'not_pending_review',
      code: normalized || code || undefined,
      reason: 'not_pending_review',
      currentStatus: currentStatus ?? null,
      message:
        messageFromServer ||
        businessOwnerCashFloatErrorMessage('not_pending_review'),
    };
  }

  if (
    detailReason === 'not_approved' ||
    /Only an approved request can report Owner fulfilment/i.test(
      messageFromServer
    )
  ) {
    return {
      kind: 'not_approved',
      code: normalized || code || undefined,
      reason: 'not_approved',
      currentStatus: currentStatus ?? null,
      message:
        messageFromServer || businessOwnerCashFloatErrorMessage('not_approved'),
    };
  }

  if (
    detailReason === 'already_completed' ||
    /already completed/i.test(messageFromServer)
  ) {
    return {
      kind: 'already_completed',
      code: normalized || code || undefined,
      reason: 'already_completed',
      currentStatus: currentStatus ?? null,
      message:
        messageFromServer ||
        businessOwnerCashFloatErrorMessage('already_completed'),
    };
  }

  const kindMap: Record<string, BusinessOwnerCashFloatErrorKind> = {
    unauthenticated: 'unauthenticated',
    'permission-denied': 'permission',
    'not-found': 'not_found',
    'failed-precondition': 'failed_precondition',
    'invalid-argument': 'invalid_argument',
    unavailable: 'service_unavailable',
    internal: 'service_unavailable',
    'deadline-exceeded': 'service_unavailable',
    'resource-exhausted': 'service_unavailable',
  };

  const kind = kindMap[normalized] || 'unknown';
  return {
    kind,
    code: normalized || code || undefined,
    reason: detailReason || undefined,
    currentStatus: currentStatus,
    message:
      messageFromServer ||
      businessOwnerCashFloatErrorMessage(
        kind === 'unknown' ? 'unknown' : kind
      ),
  };
}

/** True when a decide/fulfil call may have succeeded but the response was lost. */
export function isAmbiguousOwnerCashFloatNetworkError(
  err: BusinessOwnerCashFloatError
): boolean {
  return (
    err.kind === 'service_unavailable' ||
    err.kind === 'unknown' ||
    err.code === 'deadline-exceeded' ||
    err.code === 'unavailable' ||
    err.code === 'internal'
  );
}
