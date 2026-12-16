import { formatWithdrawalDate } from '../utils/formatters';
import type {
  BusinessOwnerWalkInError,
  BusinessOwnerWalkInErrorKind,
  BusinessOwnerWalkInRecordView,
  GetBusinessOwnerWalkInRecordResponse,
  ListBusinessOwnerWalkInRecordsResponse,
  OwnerWalkInTransactionType,
  OwnerWalkInVendorType,
} from '../types/businessOwnerWalkIn';
import {
  OWNER_WALK_IN_ACTIVITY_KIND,
  OWNER_WALK_IN_ID_PATTERN,
  OWNER_WALK_IN_PROVIDER_VERIFICATION_UNVERIFIED,
  OWNER_WALK_IN_STATUS_RECORDED,
  OWNER_WALK_IN_TRANSACTION_TYPES,
  OWNER_WALK_IN_TX_DEPOSIT,
  OWNER_WALK_IN_TX_PURCHASE,
  OWNER_WALK_IN_TX_WITHDRAWAL,
  OWNER_WALK_IN_UI_STATUS,
} from '../types/businessOwnerWalkIn';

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

function isTransactionType(value: string): value is OwnerWalkInTransactionType {
  return (OWNER_WALK_IN_TRANSACTION_TYPES as readonly string[]).includes(value);
}

function isVendorType(value: string): value is OwnerWalkInVendorType {
  return value === 'mno' || value === 'bank';
}

export function businessOwnerWalkInErrorMessage(
  kind: BusinessOwnerWalkInErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to view Walk-In activity.';
    case 'permission':
      return 'This account is not authorised to view Walk-In activity for this Business.';
    case 'not_found':
      return 'Walk-In activity was not found for this Business Owner.';
    case 'invalid_argument':
      return 'Invalid Walk-In activity request.';
    case 'failed_precondition':
      return 'Walk-In activity cannot be loaded in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Walk-In activity is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Walk-In activity right now. Please try again.';
  }
}

export function mapBusinessOwnerWalkInError(
  err: unknown
): BusinessOwnerWalkInError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerWalkInError).message === 'string'
  ) {
    return err as BusinessOwnerWalkInError;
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
      message: businessOwnerWalkInErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessOwnerWalkInErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessOwnerWalkInErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessOwnerWalkInErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessOwnerWalkInErrorMessage('failed_precondition'),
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
      message: businessOwnerWalkInErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessOwnerWalkInErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseBusinessOwnerWalkInRecordView(
  value: unknown
): BusinessOwnerWalkInRecordView | null {
  const root = asRecord(value);
  if (!root) return null;

  const walkInId = asTrimmedString(root.walkInId);
  if (!OWNER_WALK_IN_ID_PATTERN.test(walkInId)) return null;

  const status = asTrimmedString(root.status);
  if (status !== OWNER_WALK_IN_STATUS_RECORDED) return null;

  const activityKind = asTrimmedString(root.activityKind);
  if (activityKind !== OWNER_WALK_IN_ACTIVITY_KIND) return null;

  const transactionTypeRaw = asTrimmedString(root.transactionType);
  if (!isTransactionType(transactionTypeRaw)) return null;

  const vendorTypeRaw = asTrimmedString(root.vendorType);
  if (!isVendorType(vendorTypeRaw)) return null;

  const vendorName = asTrimmedString(root.vendorName);
  const vendorCode = asTrimmedString(root.vendorCode);
  const amount = asTrimmedString(root.amount);
  const publicAgentId = asTrimmedString(root.publicAgentId);
  const storeId = asTrimmedString(root.storeId);
  const boothId = asTrimmedString(root.boothId);
  const recordedAt = asTrimmedString(root.recordedAt);
  if (
    !vendorName ||
    !vendorCode ||
    !amount ||
    !publicAgentId ||
    !storeId ||
    !boothId ||
    !recordedAt
  ) {
    return null;
  }

  const amountNgwee =
    typeof root.amountNgwee === 'number' &&
    Number.isSafeInteger(root.amountNgwee) &&
    root.amountNgwee > 0
      ? root.amountNgwee
      : null;
  if (amountNgwee === null) return null;

  const currency = asTrimmedString(root.currency);
  if (currency !== 'ZMW') return null;

  const providerVerificationStatus = asTrimmedString(
    root.providerVerificationStatus
  );
  if (
    providerVerificationStatus !==
    OWNER_WALK_IN_PROVIDER_VERIFICATION_UNVERIFIED
  ) {
    return null;
  }

  // providerConfirmedAt must remain null — never claim provider confirmation.
  if (
    root.providerConfirmedAt !== null &&
    root.providerConfirmedAt !== undefined
  ) {
    return null;
  }

  return {
    walkInId,
    status: OWNER_WALK_IN_STATUS_RECORDED,
    activityKind: OWNER_WALK_IN_ACTIVITY_KIND,
    statusLabel:
      asTrimmedString(root.statusLabel) || OWNER_WALK_IN_UI_STATUS,
    statusDescription:
      asTrimmedString(root.statusDescription) ||
      'Agent-reported Walk-In activity. Not provider-verified completion.',
    transactionType: transactionTypeRaw,
    vendorType: vendorTypeRaw,
    vendorName,
    vendorCode,
    amountNgwee,
    amount,
    currency: 'ZMW',
    publicAgentId,
    agentDisplayName: readNullableString(root.agentDisplayName),
    storeId,
    storeName: readNullableString(root.storeName),
    boothId,
    boothName: readNullableString(root.boothName),
    servicePointName: readNullableString(root.servicePointName),
    recordedAt,
    providerVerificationStatus:
      OWNER_WALK_IN_PROVIDER_VERIFICATION_UNVERIFIED,
    providerConfirmedAt: null,
  };
}

export function parseListBusinessOwnerWalkInRecordsResponse(
  data: unknown
): ListBusinessOwnerWalkInRecordsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.records)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessOwnerWalkInRecords response.',
    } satisfies BusinessOwnerWalkInError;
  }
  const records: BusinessOwnerWalkInRecordView[] = [];
  for (const item of root.records) {
    const mapped = parseBusinessOwnerWalkInRecordView(item);
    if (mapped) records.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { records, nextPageToken };
}

export function parseGetBusinessOwnerWalkInRecordResponse(
  data: unknown
): GetBusinessOwnerWalkInRecordResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerWalkInRecord response.',
    } satisfies BusinessOwnerWalkInError;
  }
  const record = parseBusinessOwnerWalkInRecordView(root.record);
  if (!record) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerWalkInRecord response.',
    } satisfies BusinessOwnerWalkInError;
  }
  return { record };
}

export function ownerWalkInTransactionTypeLabel(
  type: OwnerWalkInTransactionType
): string {
  switch (type) {
    case OWNER_WALK_IN_TX_DEPOSIT:
      return 'Deposit';
    case OWNER_WALK_IN_TX_WITHDRAWAL:
      return 'Withdrawal';
    case OWNER_WALK_IN_TX_PURCHASE:
      return 'Purchase';
    default:
      return type;
  }
}

export function ownerWalkInUiStatusLabel(): string {
  return OWNER_WALK_IN_UI_STATUS;
}

export function formatOwnerWalkInAmount(
  record: Pick<BusinessOwnerWalkInRecordView, 'amount' | 'currency'>
): string {
  return `${record.currency} ${record.amount}`;
}

export function formatOwnerWalkInAgent(
  record: Pick<
    BusinessOwnerWalkInRecordView,
    'agentDisplayName' | 'publicAgentId'
  >
): string {
  return record.agentDisplayName?.trim() || record.publicAgentId;
}

/** Frozen create-time store/booth snapshot — not current roster placement. */
export function formatOwnerWalkInPlacementSnapshot(
  record: Pick<
    BusinessOwnerWalkInRecordView,
    'storeName' | 'storeId' | 'boothName' | 'boothId' | 'servicePointName'
  >
): string {
  const store = record.storeName?.trim() || record.storeId;
  const booth = record.boothName?.trim() || record.boothId;
  const parts = [store, booth];
  if (record.servicePointName?.trim()) {
    parts.push(record.servicePointName.trim());
  }
  return parts.join(' · ');
}

export function formatOwnerWalkInRecordedAt(iso: string): string {
  const trimmed = iso.trim();
  if (!trimmed) return '—';
  return formatWithdrawalDate(trimmed);
}

export const LIVE_OWNER_WALK_IN_SCOPE_LABEL =
  'Agent-Reported Walk-In Activity for your Business';

export const LIVE_OWNER_WALK_IN_AMOUNT_NOTE =
  'Amount is the Agent-entered activity amount — not settled volume, revenue, or wallet movement.';

export const LIVE_OWNER_WALK_IN_SNAPSHOT_NOTE =
  'Agent and store/booth values are frozen from the record at create time. They are not current roster placement.';

export const LIVE_OWNER_WALK_IN_STATUS_NOTE =
  '“Recorded — not provider verified” means Agent-reported activity only. It is not Completed, settled, SMS/API confirmed, or provider settlement.';
