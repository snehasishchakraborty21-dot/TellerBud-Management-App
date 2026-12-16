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
});

describe('ChatDetailPage live Firebase Owner', () => {
  it('blocks stale transcript routes without calling mock Chat Report', async () => {
    renderLive();
    await waitFor(() => {
      expect(screen.getByText(/Conversation unavailable/i)).toBeTruthy();
    });
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(mockExportTranscript).not.toHaveBeenCalled();
    expect(screen.queryByText(/Secret body|\+260977|Export Transcript/i)).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /Back to Cash Pickup Conversations/i })
    );
    await waitFor(() => {
      expect(screen.getByText('Conversations directory')).toBeTruthy();
    });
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
