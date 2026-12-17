/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockOwnerShifts = vi.fn();
const mockOwnerDeclarations = vi.fn();
const mockAdminDeclarations = vi.fn();

vi.mock('../../services/businessOwnerAgentWorkShiftService', () => ({
  listBusinessOwnerAgentWorkShiftsPage: (...args: unknown[]) => mockOwnerShifts(...args),
}));

vi.mock('../../services/businessOwnerEndOfDayDeclarationService', () => ({
  listBusinessOwnerEndOfDayDeclarationsPage: (...args: unknown[]) =>
    mockOwnerDeclarations(...args),
}));

vi.mock('../../services/businessAdminEndOfDayDeclarationService', () => ({
  listBusinessAdminEndOfDayDeclarationsPage: (...args: unknown[]) =>
    mockAdminDeclarations(...args),
}));

import { LiveBusinessOwnerEndOfDayPanel } from './LiveBusinessOwnerEndOfDayPanel';
import { LiveBusinessOwnerEndOfDayDeclarationPanel } from './LiveBusinessOwnerEndOfDayDeclarationPanel';
import { LiveBusinessAdminEndOfDayDeclarationPanel } from './LiveBusinessAdminEndOfDayDeclarationPanel';

const OPEN_SHIFT = {
  shiftId: 'TB-SHF-000001',
  status: 'open_shift' as const,
  attendanceKind: 'agent_attendance_shift' as const,
  statusLabel: 'Attendance open',
  statusDescription: 'Agent-started attendance shift.',
  businessId: 'TB-BIZ-009901',
  businessDate: '2026-12-06',
  timeZone: 'Africa/Lusaka' as const,
  publicAgentId: 'TB-AGT-000001',
  agentDisplayName: 'Synth BoothAgent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Booth A',
  servicePointName: null,
  startedAt: '2026-12-06T05:45:00.000Z',
  endedAt: null,
  durationMs: null,
  declarationPresence: {
    declarationState: 'not_applicable' as const,
    declarationStateLabel: 'Not applicable',
    activeDeclarationId: null,
  },
};

const REQUIRED_SHIFT = {
  ...OPEN_SHIFT,
  shiftId: 'TB-SHF-000002',
  status: 'completed_shift' as const,
  statusLabel: 'Attendance ended',
  publicAgentId: 'TB-AGT-000002',
  agentDisplayName: 'Ended Agent',
  endedAt: '2026-12-06T14:10:00.000Z',
  durationMs: 30_300_000,
  declarationPresence: {
    declarationState: 'declaration_required' as const,
    declarationStateLabel: 'Declaration required',
    activeDeclarationId: null,
  },
};

const DECLARATION = {
  declarationId: 'TB-EOD-000001',
  recordKind: 'agent_cash_declaration' as const,
  shiftId: 'TB-SHF-000003',
  businessDate: '2026-12-06',
  timeZone: 'Africa/Lusaka' as const,
  publicAgentId: 'TB-AGT-000003',
  agentDisplayName: 'Counted Agent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: null,
  boothName: null,
  servicePointName: null,
  startedAt: '2026-12-06T05:45:00.000Z',
  endedAt: '2026-12-06T14:10:00.000Z',
  declaredCash: '1250.00',
  declaredAt: '2026-12-06T15:00:00.000Z',
  declaredByPublicId: 'TB-AGT-000003',
  submittedAt: '2026-12-06T14:30:00.000Z',
  status: 'submitted' as const,
  revision: 2,
  correctionCount: 0,
  reviewAction: null,
  flagReasonCode: null,
  reviewNote: null,
  reviewedAt: null,
  reviewedByRole: null,
  reviewedByPublicId: null,
  supersedesDeclarationId: null,
  amendmentReason: null,
};

function emptyPage() {
  return {
    businessDate: '2026-12-06',
    timeZone: 'Africa/Lusaka' as const,
    declarations: [],
    nextPageToken: null,
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockOwnerShifts.mockResolvedValue({ shifts: [], nextPageToken: null });
  mockOwnerDeclarations.mockResolvedValue(emptyPage());
  mockAdminDeclarations.mockResolvedValue(emptyPage());
});

describe('live End-of-Day declaration list', () => {
  it('shows presence labels and does not fabricate declaration rows', async () => {
    mockOwnerShifts.mockResolvedValue({
      shifts: [OPEN_SHIFT, REQUIRED_SHIFT, { ...OPEN_SHIFT, shiftId: 'TB-SHF-000009', declarationPresence: null }],
      nextPageToken: null,
    });
    render(
      <MemoryRouter>
        <LiveBusinessOwnerEndOfDayPanel businessDate="2026-12-06" onView={vi.fn()} />
        <LiveBusinessOwnerEndOfDayDeclarationPanel
          businessDate="2026-12-06"
          onView={vi.fn()}
        />
      </MemoryRouter>
    );
    expect(await screen.findByText('Not applicable')).toBeTruthy();
    expect(screen.getByText('Declaration required')).toBeTruthy();
    expect(screen.getByRole('heading', { name: /No cash declarations/i })).toBeTruthy();
    expect(screen.queryByText('TB-EOD-000002')).toBeNull();
    expect(screen.queryByText(/ZMW/i)).toBeNull();
    expect(screen.queryByText(/Expected cash/i)).toBeNull();
    expect(screen.queryByText(/Reconciled|Balanced/i)).toBeNull();
    expect(mockAdminDeclarations).not.toHaveBeenCalled();
    expect(mockOwnerDeclarations.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(mockOwnerDeclarations.mock.calls[0][0]).not.toHaveProperty('role');
    expect(mockOwnerDeclarations.mock.calls[0][0]).not.toHaveProperty('agentId');
  });

  it('pages Owner declarations and does not call the Business Admin list', async () => {
    mockOwnerDeclarations
      .mockResolvedValueOnce({
        ...emptyPage(),
        declarations: [DECLARATION],
        nextPageToken: 'page-2',
      })
      .mockResolvedValueOnce({
        ...emptyPage(),
        declarations: [{ ...DECLARATION, declarationId: 'TB-EOD-000008', shiftId: 'TB-SHF-000008' }],
        nextPageToken: null,
      });
    render(
      <MemoryRouter>
        <LiveBusinessOwnerEndOfDayDeclarationPanel
          businessDate="2026-12-06"
          onView={vi.fn()}
        />
      </MemoryRouter>
    );
    expect(await screen.findByText('TB-EOD-000001')).toBeTruthy();
    expect(screen.getByText('ZMW 1250.00')).toBeTruthy();
    expect(screen.getAllByText('Submitted').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Next declarations' }));
    await waitFor(() => {
      expect(screen.getByText('TB-EOD-000008')).toBeTruthy();
    });
    expect(mockOwnerDeclarations.mock.calls[1][0]).toMatchObject({
      businessDate: '2026-12-06',
      pageToken: 'page-2',
    });
    expect(mockOwnerDeclarations.mock.calls[1][0]).not.toHaveProperty('businessId');
    expect(mockAdminDeclarations).not.toHaveBeenCalled();
  });

  it('uses only the Business Admin declaration list for a Business Admin', async () => {
    mockAdminDeclarations.mockResolvedValue({
      ...emptyPage(),
      declarations: [DECLARATION],
    });
    render(
      <MemoryRouter>
        <LiveBusinessAdminEndOfDayDeclarationPanel
          businessDate="2026-12-06"
          onView={vi.fn()}
        />
      </MemoryRouter>
    );
    expect(await screen.findByText('Counted Agent')).toBeTruthy();
    expect(mockAdminDeclarations).toHaveBeenCalled();
    expect(mockOwnerDeclarations).not.toHaveBeenCalled();
    expect(mockOwnerShifts).not.toHaveBeenCalled();
  });
});
