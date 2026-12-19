/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGetByRef = vi.fn();
const mockExportTranscript = vi.fn();
const mockListMessages = vi.fn();

vi.mock('../../services/businessOwnerCashPickupChatService', () => ({
  listBusinessOwnerCashPickupChatMessagesPage: (...args: unknown[]) =>
    mockListMessages(...args),
}));

vi.mock('../../services/chatReportService', () => ({
  chatReportService: {
    getConversationByReference: (...args: unknown[]) => mockGetByRef(...args),
    exportTranscriptCSV: (...args: unknown[]) => mockExportTranscript(...args),
    logAudit: vi.fn(),
  },
  formatToCAT: (v: string) => v || '—',
  maskPhoneNumber: (v?: string) => v || '—',
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    fullName: 'Live Owner',
    uid: 'owner-1',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { ChatDetailPage } from './ChatDetailPage';

function renderLive(path = '/business-owner/communication/chat-report/CHAT-STALE-1') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/business-owner/communication/chat-report/:chatReference"
          element={<ChatDetailPage />}
        />
        <Route
          path="/business-owner/communication/chat-report"
          element={<div>Conversations directory</div>}
        />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'business_owner',
    authSource: 'firebase',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    fullName: 'Live Owner',
    uid: 'owner-1',
  };
  mockGetByRef.mockReturnValue(null);
  mockListMessages.mockResolvedValue({
    requestId: 'REQ-123456',
    messages: [{ messageId: 'm-1', senderRole: 'agent', text: 'Ready', createdAt: '2026-12-17T02:00:00Z' }],
    nextPageToken: null,
  });
});

describe('ChatDetailPage live Firebase Owner', () => {
  it('loads an authorized read-only transcript without using demo data', async () => {
    renderLive('/business-owner/communication/chat-report/REQ-123456');
    await waitFor(() => {
      expect(screen.getByText('Ready')).toBeTruthy();
    });
    expect(mockListMessages).toHaveBeenCalledWith({ requestId: 'REQ-123456' });
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(mockExportTranscript).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /send|export/i })).toBeNull();
    expect(screen.getByText('Read only')).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: 'Cash Pickup Conversation' })
    ).toBeNull();
    expect(screen.getByText('Ready').closest('.max-w-3xl')).toBeTruthy();
    expect(document.querySelector('.max-w-3xl.mx-auto')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /Back to Cash Pickup Conversations/i })
    );
    await waitFor(() => {
      expect(screen.getByText('Conversations directory')).toBeTruthy();
    });
  });

  it('loads older messages once and keeps newest first', async () => {
    mockListMessages.mockResolvedValueOnce({
      requestId: 'REQ-123456',
      messages: [{ messageId: 'new', senderRole: 'agent', text: 'New', createdAt: '2026-12-17T02:00:00Z' }],
      nextPageToken: 'next',
    }).mockResolvedValueOnce({
      requestId: 'REQ-123456',
      messages: [{ messageId: 'old', senderRole: 'customer', text: 'Old', createdAt: '2026-12-17T01:00:00Z' }],
      nextPageToken: null,
    });
    renderLive('/business-owner/communication/chat-report/REQ-123456');
    await waitFor(() => expect(screen.getByText('New')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Load older messages' }));
    await waitFor(() => expect(screen.getByText('Old')).toBeTruthy());
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('New'), expect.stringContaining('Old'),
    ]);
    expect(mockListMessages).toHaveBeenLastCalledWith({ requestId: 'REQ-123456', pageToken: 'next' });
  });

  it('keeps empty and error transcript states read-only', async () => {
    mockListMessages.mockResolvedValueOnce({
      requestId: 'REQ-EMPTY',
      messages: [],
      nextPageToken: null,
    });
    renderLive('/business-owner/communication/chat-report/REQ-EMPTY');
    await waitFor(() => {
      expect(screen.getByText('No saved messages.')).toBeTruthy();
    });
    expect(screen.getByText('Read only')).toBeTruthy();

    cleanup();
    mockListMessages.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Transcript is temporarily unavailable.',
    });
    renderLive('/business-owner/communication/chat-report/REQ-ERR');
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /Retry/i })).toBeTruthy();
    expect(mockGetByRef).not.toHaveBeenCalled();
  });

  it('does not call the Owner transcript for a live Business Admin', async () => {
    authState.currentUser = { ...authState.currentUser, role: 'business_admin' };
    renderLive();
    expect(screen.getByText(/Conversation unavailable/i)).toBeTruthy();
    expect(mockListMessages).not.toHaveBeenCalled();
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('does not expose demo transcripts to a live Super Admin direct route', () => {
    authState.currentUser = { ...authState.currentUser, role: 'super_admin' };
    renderLive();
    expect(screen.getByText(/Conversation unavailable/i)).toBeTruthy();
    expect(mockListMessages).not.toHaveBeenCalled();
    expect(mockGetByRef).not.toHaveBeenCalled();
  });
});

describe('ChatDetailPage demo isolation', () => {
  it('keeps prototype transcript path for local Owners', async () => {
    authState.currentUser = {
      ...authState.currentUser,
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderLive();
    await waitFor(() => {
      expect(mockGetByRef).toHaveBeenCalledWith(
        'CHAT-STALE-1',
        expect.objectContaining({ authSource: 'local' })
      );
    });
    expect(screen.queryByText(/transcripts are not available in the live/i)).toBeNull();
  });
});
