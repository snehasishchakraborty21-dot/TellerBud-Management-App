import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockCallable,
  mockHttpsCallable,
  mockGetFirebaseAuth,
  mockGetFirebaseFunctions,
  mockIsFirebaseClientConfigured,
} = vi.hoisted(() => {
  const mockCallable = vi.fn();
  const mockHttpsCallable = vi.fn(
    (_functions: unknown, _name: string) => mockCallable
  );
  const mockGetFirebaseAuth = vi.fn(() => ({
    currentUser: { uid: 'owner-uid' },
  }));
  const mockGetFirebaseFunctions = vi.fn(() => ({ region: 'us-central1' }));
  const mockIsFirebaseClientConfigured = vi.fn(() => true);
  return {
    mockCallable,
    mockHttpsCallable,
    mockGetFirebaseAuth,
    mockGetFirebaseFunctions,
    mockIsFirebaseClientConfigured,
  };
});

vi.mock('firebase/functions', () => ({
  httpsCallable: mockHttpsCallable,
}));

vi.mock('../lib/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
  getFirebaseFunctions: () => mockGetFirebaseFunctions(),
  isFirebaseClientConfigured: () => mockIsFirebaseClientConfigured(),
}));

import {
  listBusinessOwnerCashPickupConversationsPage,
  listBusinessOwnerCashPickupChatMessagesPage,
} from './businessOwnerCashPickupChatService';

const CONVERSATION = {
  conversationId: 'cash_pickup:TB-CPR-000001',
  requestId: 'TB-CPR-000001',
  chatType: 'cash_pickup',
  status: 'completed',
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
};

describe('businessOwnerCashPickupChatService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'owner-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with pageSize/pageToken only — never businessId or filters', async () => {
    mockCallable.mockResolvedValue({
      data: {
        conversations: [CONVERSATION],
        nextPageToken: 'tok-2',
        parentScanCapped: true,
      },
    });
    const page = await listBusinessOwnerCashPickupConversationsPage({
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessOwnerCashPickupConversations'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('status');
    expect(page.conversations).toHaveLength(1);
    expect(page.conversations[0].status).toBe('completed');
    expect(page.parentScanCapped).toBe(true);
    expect(page.nextPageToken).toBe('tok-2');
  });

  it('maps unauthenticated when Firebase user is missing', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: null });
    await expect(listBusinessOwnerCashPickupConversationsPage()).rejects.toMatchObject(
      { kind: 'unauthenticated' }
    );
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('reads only the request transcript and drops unexpected fields', async () => {
    mockCallable.mockResolvedValue({ data: {
      requestId: 'TB-CPR-000001',
      messages: [{ messageId: 'm-1', senderRole: 'agent', text: 'Ready',
        createdAt: '2026-12-17T02:00:00Z', clientMessageId: 'private', phone: '+260000000000' }],
      nextPageToken: 'next',
    } });
    const page = await listBusinessOwnerCashPickupChatMessagesPage({
      requestId: 'TB-CPR-000001', pageSize: 1, pageToken: 'previous',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(), 'listBusinessOwnerCashPickupChatMessages'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      requestId: 'TB-CPR-000001', pageSize: 1, pageToken: 'previous',
    });
    expect(page.messages).toEqual([{ messageId: 'm-1', senderRole: 'agent',
      text: 'Ready', createdAt: '2026-12-17T02:00:00Z' }]);
    expect(page.nextPageToken).toBe('next');
  });
});
