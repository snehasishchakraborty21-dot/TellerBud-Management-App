import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOwnerCashPickupChatError,
  parseListBusinessOwnerCashPickupConversationsResponse,
  parseOwnerCashPickupChatMessagesResponse,
} from '../auth/businessOwnerCashPickupChat';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOwnerCashPickupChatError,
  ListBusinessOwnerCashPickupConversationsInput,
  ListBusinessOwnerCashPickupConversationsResponse,
  ListBusinessOwnerCashPickupChatMessagesResponse,
} from '../types/businessOwnerCashPickupChat';
import {
  DEFAULT_OWNER_CASH_PICKUP_CHAT_PAGE_SIZE,
  MAX_OWNER_CASH_PICKUP_CHAT_PAGE_SIZE,
} from '../types/businessOwnerCashPickupChat';

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Cash Pickup conversations require a live Business Owner session.',
    } satisfies BusinessOwnerCashPickupChatError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Owner to view Cash Pickup conversations.',
      code: 'unauthenticated',
    } satisfies BusinessOwnerCashPickupChatError;
  }
}

/** Live Business Owner transcript, scoped by the server-owned business session. */
export async function listBusinessOwnerCashPickupChatMessagesPage(input: {
  requestId: string;
  pageSize?: number;
  pageToken?: string | null;
}): Promise<ListBusinessOwnerCashPickupChatMessagesResponse> {
  try {
    await assertSignedInOwnerSession();
    if (!/^[A-Za-z0-9_-]{6,128}$/.test(input.requestId)) {
      throw { kind: 'invalid_argument', message: 'Invalid Cash Pickup request ID.' };
    }
    const payload: Record<string, unknown> = {
      requestId: input.requestId,
      pageSize: clampPageSize(input.pageSize),
    };
    if (input.pageToken) payload.pageToken = input.pageToken;
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessOwnerCashPickupChatMessages'
    );
    const result = await callable(payload);
    return parseOwnerCashPickupChatMessagesResponse(result.data, input.requestId);
  } catch (err) {
    throw mapBusinessOwnerCashPickupChatError(err);
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_OWNER_CASH_PICKUP_CHAT_PAGE_SIZE, 1),
    MAX_OWNER_CASH_PICKUP_CHAT_PAGE_SIZE
  );
}

/**
 * Business Owner: one page of `listBusinessOwnerCashPickupConversations`.
 * Never sends businessId — scope is server-owned assignedBusinessId.
 * Metadata only; no transcript get/export.
 */
export async function listBusinessOwnerCashPickupConversationsPage(
  input?: ListBusinessOwnerCashPickupConversationsInput
): Promise<ListBusinessOwnerCashPickupConversationsResponse> {
  try {
    await assertSignedInOwnerSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessOwnerCashPickupConversations'
    );
    const result = await callable(payload);
    return parseListBusinessOwnerCashPickupConversationsResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerCashPickupChatError(err);
  }
}
