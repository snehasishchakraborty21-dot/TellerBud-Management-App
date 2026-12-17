/**
 * Business Owner read-only Cash Pickup conversation directory DTOs
 * (listBusinessOwnerCashPickupConversations).
 *
 * Metadata only — no message bodies, customer PII, transcripts, or export.
 * Scope is session.businessId via assignedBusinessId — never client businessId.
 * Order is by parent assignment time (agentAssignedAtIso), not last message.
 * parentScanCapped means the parent scan hit its bound; not a total count.
 */

import type { OwnerCashPickupMonitorStatus } from './businessOwnerCashPickup';
import {
  OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
  OWNER_CASH_PICKUP_STATUS_COMPLETED,
} from './businessOwnerCashPickup';

export const OWNER_CASH_PICKUP_CHAT_TYPE = 'cash_pickup' as const;

export const DEFAULT_OWNER_CASH_PICKUP_CHAT_PAGE_SIZE = 20;
export const MAX_OWNER_CASH_PICKUP_CHAT_PAGE_SIZE = 50;

export type OwnerCashPickupConversationStatus =
  | typeof OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED
  | typeof OWNER_CASH_PICKUP_STATUS_COMPLETED;

export interface BusinessOwnerCashPickupConversationAssignedView {
  publicAgentId: string;
  agentDisplayName: string | null;
  storeId: string;
  storeName: string | null;
  boothId: string;
  boothName: string | null;
  /** Assignment snapshot time (ISO). Sort key on the server. */
  assignedAt: string;
}

export interface BusinessOwnerCashPickupConversationView {
  /** Stable id: `cash_pickup:{requestId}`. */
  conversationId: string;
  requestId: string;
  chatType: typeof OWNER_CASH_PICKUP_CHAT_TYPE;
  /** Parent request status (agent_assigned | completed). */
  status: OwnerCashPickupConversationStatus;
  assigned: BusinessOwnerCashPickupConversationAssignedView;
  firstMessageAt: string | null;
  lastMessageAt: string | null;
}

export interface ListBusinessOwnerCashPickupConversationsResponse {
  conversations: BusinessOwnerCashPickupConversationView[];
  nextPageToken: string | null;
  /**
   * True when this call stopped because the parent scan cap was hit before
   * the parent collection was exhausted. Not a total-count claim — continue
   * with nextPageToken when present.
   */
  parentScanCapped: boolean;
}

export interface ListBusinessOwnerCashPickupConversationsInput {
  pageSize?: number;
  pageToken?: string | null;
}

export interface BusinessOwnerCashPickupChatMessage {
  messageId: string;
  senderRole: 'customer' | 'agent';
  text: string;
  createdAt: string;
}

export interface ListBusinessOwnerCashPickupChatMessagesResponse {
  requestId: string;
  messages: BusinessOwnerCashPickupChatMessage[];
  nextPageToken: string | null;
}

export type BusinessOwnerCashPickupChatErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerCashPickupChatError {
  kind: BusinessOwnerCashPickupChatErrorKind;
  message: string;
  code?: string;
}

export {
  OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
  OWNER_CASH_PICKUP_STATUS_COMPLETED,
};
export type { OwnerCashPickupMonitorStatus };
