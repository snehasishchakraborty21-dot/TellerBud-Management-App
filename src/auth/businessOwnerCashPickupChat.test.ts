import { describe, expect, it } from 'vitest';
import {
  LIVE_OWNER_CASH_PICKUP_CHAT_METADATA_NOTE,
  formatOwnerCashPickupConversationAgent,
  formatOwnerCashPickupConversationInstant,
  formatOwnerCashPickupConversationPlacement,
  mapBusinessOwnerCashPickupChatError,
  ownerCashPickupConversationStatusLabel,
  parseBusinessOwnerCashPickupConversationView,
  parseListBusinessOwnerCashPickupConversationsResponse,
} from './businessOwnerCashPickupChat';

function sampleConversation(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    conversationId: 'cash_pickup:TB-CPR-000001',
    requestId: 'TB-CPR-000001',
    chatType: 'cash_pickup',
    status: 'agent_assigned',
    assigned: {
      publicAgentId: 'TB-AGT-000001',
      agentDisplayName: 'Synth BoothAgent',
      storeId: 'TB-STR-000001',
      storeName: 'Cairo Road',
      boothId: 'TB-BTH-000001',
      boothName: 'Counter 1',
      assignedAt: '2026-12-06T10:00:00.000Z',
    },
    firstMessageAt: '2026-12-06T10:05:00.000Z',
    lastMessageAt: '2026-12-06T11:00:00.000Z',
    messageBody: 'SECRET transcript body',
    customerPhone: '+260977000000',
    ...overrides,
  };
}

describe('parseBusinessOwnerCashPickupConversationView', () => {
  it('parses allowlisted metadata and drops message bodies / customer PII', () => {
    const parsed = parseBusinessOwnerCashPickupConversationView(
      sampleConversation()
    );
    expect(parsed).not.toBeNull();
    expect(parsed?.requestId).toBe('TB-CPR-000001');
    expect(parsed?.status).toBe('agent_assigned');
    expect(parsed?.assigned.publicAgentId).toBe('TB-AGT-000001');
    expect(parsed).not.toHaveProperty('messageBody');
    expect(parsed).not.toHaveProperty('customerPhone');
    expect(JSON.stringify(parsed)).not.toMatch(
      /SECRET|\+260977|Messages Today/i
    );
  });

  it('accepts completed parent status and null message bounds', () => {
    const completed = parseBusinessOwnerCashPickupConversationView(
      sampleConversation({
        status: 'completed',
        firstMessageAt: null,
        lastMessageAt: null,
      })
    );
    expect(completed?.status).toBe('completed');
    expect(completed?.firstMessageAt).toBeNull();
    expect(completed?.lastMessageAt).toBeNull();
    expect(ownerCashPickupConversationStatusLabel('completed')).toBe(
      'Completed'
    );
    expect(formatOwnerCashPickupConversationInstant(null)).toBe('—');
  });

  it('rejects Active/Resolved/Closed prototype statuses and peer chat types', () => {
    expect(
      parseBusinessOwnerCashPickupConversationView(
        sampleConversation({ status: 'Active' })
      )
    ).toBeNull();
    expect(
      parseBusinessOwnerCashPickupConversationView(
        sampleConversation({ chatType: 'customer_agent' })
      )
    ).toBeNull();
  });
});

describe('parseListBusinessOwnerCashPickupConversationsResponse', () => {
  it('honors parentScanCapped and nextPageToken without inventing a total', () => {
    const page = parseListBusinessOwnerCashPickupConversationsResponse({
      conversations: [sampleConversation()],
      nextPageToken: 'tok-2',
      parentScanCapped: true,
      total: 999,
      messagesToday: 42,
    });
    expect(page.conversations).toHaveLength(1);
    expect(page.nextPageToken).toBe('tok-2');
    expect(page.parentScanCapped).toBe(true);
    expect(page).not.toHaveProperty('total');
    expect(page).not.toHaveProperty('messagesToday');
  });

  it('treats missing parentScanCapped as false', () => {
    const page = parseListBusinessOwnerCashPickupConversationsResponse({
      conversations: [],
      nextPageToken: 'continue',
    });
    expect(page.conversations).toEqual([]);
    expect(page.nextPageToken).toBe('continue');
    expect(page.parentScanCapped).toBe(false);
  });
});

describe('Owner Cash Pickup conversation labels', () => {
  it('formats agent and booth snapshot distinctly from sort note', () => {
    const assigned = parseBusinessOwnerCashPickupConversationView(
      sampleConversation()
    )!.assigned;
    expect(formatOwnerCashPickupConversationAgent(assigned)).toBe(
      'Synth BoothAgent'
    );
    expect(formatOwnerCashPickupConversationPlacement(assigned)).toBe(
      'Cairo Road · Counter 1'
    );
    expect(LIVE_OWNER_CASH_PICKUP_CHAT_METADATA_NOTE).toMatch(
      /open a request to read its messages/i
    );
  });

  it('maps callable errors honestly', () => {
    expect(
      mapBusinessOwnerCashPickupChatError({ code: 'functions/unauthenticated' })
        .kind
    ).toBe('unauthenticated');
    expect(
      mapBusinessOwnerCashPickupChatError({
        code: 'functions/permission-denied',
      }).kind
    ).toBe('permission');
  });
});
