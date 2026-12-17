import { formatWithdrawalDate } from '../utils/formatters';
import type {
  BusinessOwnerCashPickupChatError,
  BusinessOwnerCashPickupChatErrorKind,
  BusinessOwnerCashPickupConversationAssignedView,
  BusinessOwnerCashPickupConversationView,
  ListBusinessOwnerCashPickupConversationsResponse,
  ListBusinessOwnerCashPickupChatMessagesResponse,
  OwnerCashPickupConversationStatus,
} from '../types/businessOwnerCashPickupChat';

export function parseOwnerCashPickupChatMessagesResponse(
  value: unknown,
  expectedRequestId: string
): ListBusinessOwnerCashPickupChatMessagesResponse {
  const root = asRecord(value);
  if (!root || root.requestId !== expectedRequestId || !Array.isArray(root.messages)) {
    throw { kind: 'service_unavailable', message: 'Transcript response is invalid.' };
  }
  const nextPageToken = root.nextPageToken;
  if (nextPageToken !== null &&
    (typeof nextPageToken !== 'string' || !nextPageToken)) {
    throw { kind: 'service_unavailable', message: 'Transcript cursor is invalid.' };
  }
  const messages = root.messages.map((item: unknown) => {
    const row = asRecord(item);
    if (!row || typeof row.messageId !== 'string' || !row.messageId ||
      (row.senderRole !== 'customer' && row.senderRole !== 'agent') ||
      typeof row.text !== 'string' || typeof row.createdAt !== 'string' ||
      !row.createdAt) {
      throw { kind: 'service_unavailable', message: 'Transcript message is invalid.' };
    }
    return {
      messageId: row.messageId,
      senderRole: row.senderRole as 'customer' | 'agent',
      text: row.text,
      createdAt: row.createdAt,
    };
  });
  return { requestId: expectedRequestId, messages, nextPageToken: nextPageToken as string | null };
}
import {
  OWNER_CASH_PICKUP_CHAT_TYPE,
  OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
  OWNER_CASH_PICKUP_STATUS_COMPLETED,
} from '../types/businessOwnerCashPickupChat';
import { ownerCashPickupStatusLabel } from './businessOwnerCashPickup';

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

function isConversationStatus(
  value: string
): value is OwnerCashPickupConversationStatus {
  return (
    value === OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED ||
    value === OWNER_CASH_PICKUP_STATUS_COMPLETED
  );
}

export function businessOwnerCashPickupChatErrorMessage(
  kind: BusinessOwnerCashPickupChatErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to view Cash Pickup conversations.';
    case 'permission':
      return 'This account is not authorised to view Cash Pickup conversations for this Business.';
    case 'not_found':
      return 'Cash Pickup conversation was not found for this Business Owner.';
    case 'invalid_argument':
      return 'Invalid Cash Pickup conversation request.';
    case 'failed_precondition':
      return 'Cash Pickup conversations cannot be loaded in the current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Cash Pickup conversations are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Cash Pickup conversations right now. Please try again.';
  }
}

export function mapBusinessOwnerCashPickupChatError(
  err: unknown
): BusinessOwnerCashPickupChatError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerCashPickupChatError).message === 'string'
  ) {
    return err as BusinessOwnerCashPickupChatError;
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
      message: businessOwnerCashPickupChatErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessOwnerCashPickupChatErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessOwnerCashPickupChatErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessOwnerCashPickupChatErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessOwnerCashPickupChatErrorMessage('failed_precondition'),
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
      message: businessOwnerCashPickupChatErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessOwnerCashPickupChatErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function parseAssigned(
  value: unknown
): BusinessOwnerCashPickupConversationAssignedView | null {
  const root = asRecord(value);
  if (!root) return null;
  const publicAgentId = asTrimmedString(root.publicAgentId);
  const storeId = asTrimmedString(root.storeId);
  const boothId = asTrimmedString(root.boothId);
  const assignedAt = asTrimmedString(root.assignedAt);
  if (!publicAgentId || !storeId || !boothId || !assignedAt) return null;
  return {
    publicAgentId,
    agentDisplayName: readNullableString(root.agentDisplayName),
    storeId,
    storeName: readNullableString(root.storeName),
    boothId,
    boothName: readNullableString(root.boothName),
    assignedAt,
  };
}

export function parseBusinessOwnerCashPickupConversationView(
  value: unknown
): BusinessOwnerCashPickupConversationView | null {
  const root = asRecord(value);
  if (!root) return null;

  const conversationId = asTrimmedString(root.conversationId);
  const requestId = asTrimmedString(root.requestId);
  const chatType = asTrimmedString(root.chatType);
  const statusRaw = asTrimmedString(root.status);
  if (
    !conversationId ||
    !requestId ||
    chatType !== OWNER_CASH_PICKUP_CHAT_TYPE ||
    !isConversationStatus(statusRaw)
  ) {
    return null;
  }

  const assigned = parseAssigned(root.assigned);
  if (!assigned) return null;

  return {
    conversationId,
    requestId,
    chatType: OWNER_CASH_PICKUP_CHAT_TYPE,
    status: statusRaw,
    assigned,
    firstMessageAt: readNullableString(root.firstMessageAt),
    lastMessageAt: readNullableString(root.lastMessageAt),
  };
}

export function parseListBusinessOwnerCashPickupConversationsResponse(
  data: unknown
): ListBusinessOwnerCashPickupConversationsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.conversations)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessOwnerCashPickupConversations response.',
    } satisfies BusinessOwnerCashPickupChatError;
  }

  const conversations: BusinessOwnerCashPickupConversationView[] = [];
  for (const item of root.conversations) {
    const mapped = parseBusinessOwnerCashPickupConversationView(item);
    if (mapped) conversations.push(mapped);
  }

  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;

  const parentScanCapped = root.parentScanCapped === true;

  return { conversations, nextPageToken, parentScanCapped };
}

/** Parent status label for directory rows (reuses Cash Pickup monitor copy). */
export function ownerCashPickupConversationStatusLabel(
  status: OwnerCashPickupConversationStatus
): string {
  return ownerCashPickupStatusLabel(status);
}

export function formatOwnerCashPickupConversationAgent(
  assigned: BusinessOwnerCashPickupConversationAssignedView
): string {
  return assigned.agentDisplayName?.trim() || assigned.publicAgentId;
}

export function formatOwnerCashPickupConversationPlacement(
  assigned: BusinessOwnerCashPickupConversationAssignedView
): string {
  const store = assigned.storeName?.trim() || assigned.storeId;
  const booth = assigned.boothName?.trim() || assigned.boothId;
  return `${store} · ${booth}`;
}

/** Africa/Lusaka display; null/empty → em dash (unavailable data, not a claim). */
export function formatOwnerCashPickupConversationInstant(
  iso: string | null | undefined
): string {
  const trimmed = typeof iso === 'string' ? iso.trim() : '';
  if (!trimmed) return '—';
  return formatWithdrawalDate(trimmed);
}

export const LIVE_OWNER_CASH_PICKUP_CHAT_SCOPE_LABEL =
  'Cash Pickup Conversations for requests assigned to your business';

export const LIVE_OWNER_CASH_PICKUP_CHAT_METADATA_NOTE =
  'Open a request to read its messages.';

export const LIVE_OWNER_CASH_PICKUP_CHAT_SORT_NOTE =
  'Sorted by assignment time (newest first), not by recent chat activity.';

export const LIVE_OWNER_CASH_PICKUP_CHAT_SCAN_CAPPED_NOTE =
  'Parent scan reached its limit for this page. Use Next when available — an empty page does not mean there are no more conversations.';
