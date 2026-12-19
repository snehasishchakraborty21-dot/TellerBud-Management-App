/** @vitest-environment jsdom */
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

const mockListPage = vi.fn();

vi.mock('../../services/businessOwnerCashPickupChatService', () => ({
  listBusinessOwnerCashPickupConversationsPage: (...args: unknown[]) =>
    mockListPage(...args),
}));

import { OwnerCashPickupConversationsMonitor } from './OwnerCashPickupConversationsMonitor';

function renderMonitor() {
  return render(<MemoryRouter><OwnerCashPickupConversationsMonitor /></MemoryRouter>);
}

const ASSIGNED_ROW = {
  conversationId: 'cash_pickup:TB-CPR-000001',
  requestId: 'TB-CPR-000001',
  chatType: 'cash_pickup' as const,
  status: 'agent_assigned' as const,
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

const COMPLETED_ROW = {
  ...ASSIGNED_ROW,
  conversationId: 'cash_pickup:TB-CPR-000002',
  requestId: 'TB-CPR-000002',
  status: 'completed' as const,
  assigned: {
    ...ASSIGNED_ROW.assigned,
    assignedAt: '2026-12-05T09:00:00.000Z',
  },
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockListPage.mockResolvedValue({
    conversations: [ASSIGNED_ROW, COMPLETED_ROW],
    nextPageToken: 'page-2',
    parentScanCapped: false,
  });
});

describe('OwnerCashPickupConversationsMonitor', () => {
  it('loads metadata directory with assignment sort note and no fake KPIs/export', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByText('TB-CPR-000001')).toBeTruthy();
    });
    expect(
      screen.getByText(/Cash Pickup Conversations for requests assigned to your business/i)
    ).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: 'Cash Pickup Conversations' })
    ).toBeNull();
    expect(
      screen.queryByText(/Open a request to read its messages/i)
    ).toBeNull();
    expect(screen.getByRole('link', { name: 'View messages for TB-CPR-000001' })
      .getAttribute('href')).toBe('/business-owner/communication/chat-report/TB-CPR-000001');
    expect(screen.getByText(/Sorted by assignment time/i)).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getAllByText(/Cairo Road · Counter 1/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText('TB-AGT-000001').length).toBeGreaterThan(0);
    expect(screen.queryByText(/\bMessages Today\b/i)).toBeNull();
    expect(screen.queryByText(/^(Active|Resolved|Closed)$/)).toBeNull();
    expect(screen.queryByText(/Export|Download|Customer–Agent/i)).toBeNull();
    expect(screen.queryByText(/\+260|message body|attachment/i)).toBeNull();
    expect(mockListPage).toHaveBeenCalledWith(
      expect.objectContaining({ pageToken: null })
    );
  });

  it('shows empty qualifying page with continuation without false empty claim', async () => {
    mockListPage.mockResolvedValue({
      conversations: [],
      nextPageToken: 'scan-continue',
      parentScanCapped: true,
    });
    renderMonitor();
    await waitFor(() => {
      expect(
        screen.getByText(/No qualifying conversations on this page/i)
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/Parent scan reached its limit/i)
    ).toBeTruthy();
    expect(
      screen.getByText(/Continue with Next when available/i)
    ).toBeTruthy();
    expect(screen.queryByText(/^No Cash Pickup Conversations$/)).toBeNull();
    const next = screen.getByRole('button', { name: /Next/i });
    expect((next as HTMLButtonElement).disabled).toBe(false);
  });

  it('paginates with stable page tokens', async () => {
    renderMonitor();
    await waitFor(() => expect(screen.getByText('TB-CPR-000001')).toBeTruthy());

    mockListPage.mockResolvedValue({
      conversations: [
        {
          ...ASSIGNED_ROW,
          conversationId: 'cash_pickup:TB-CPR-000099',
          requestId: 'TB-CPR-000099',
        },
      ],
      nextPageToken: null,
      parentScanCapped: false,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
      expect(screen.getByText('TB-CPR-000099')).toBeTruthy();
    });
  });
});
