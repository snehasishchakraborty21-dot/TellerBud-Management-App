/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type {
  ListEndOfDayDeclarationsInput,
  ListEndOfDayDeclarationsResponse,
} from '../../types/endOfDayDeclaration';
import {
  DASHBOARD_DECLARATION_REVIEW_PAGE_SIZE,
  LiveDashboardDeclarationsAwaitingReview,
} from './LiveDashboardDeclarationsAwaitingReview';

const DECLARATION = {
  declarationId: 'TB-EOD-000011',
  recordKind: 'agent_cash_declaration' as const,
  shiftId: 'TB-SHF-000011',
  businessDate: '2026-12-06',
  timeZone: 'Africa/Lusaka' as const,
  publicAgentId: 'TB-AGT-000011',
  agentDisplayName: 'Review Agent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Booth A',
  servicePointName: null,
  startedAt: '2026-12-06T05:45:00.000Z',
  endedAt: '2026-12-06T14:10:00.000Z',
  declaredCash: '1250.00',
  declaredAt: '2026-12-06T14:12:00.000Z',
  declaredByPublicId: 'TB-AGT-000011',
  submittedAt: '2026-12-06T14:12:00.000Z',
  status: 'submitted' as const,
  revision: 1,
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

function page(overrides?: {
  declarations?: typeof DECLARATION[];
  nextPageToken?: string | null;
  businessDate?: string;
}) {
  return {
    businessDate: overrides?.businessDate ?? '2026-12-06',
    timeZone: 'Africa/Lusaka' as const,
    declarations: overrides?.declarations ?? [DECLARATION],
    nextPageToken: overrides?.nextPageToken ?? null,
  };
}

function renderSection(
  listPage: ReturnType<typeof vi.fn>,
  opts?: { businessDate?: string; sessionKey?: string }
) {
  return render(
    <MemoryRouter>
      <LiveDashboardDeclarationsAwaitingReview
        businessDate={opts?.businessDate ?? '2026-12-06'}
        sessionKey={opts?.sessionKey ?? 'owner-session'}
        listPage={
          listPage as (
            input: ListEndOfDayDeclarationsInput
          ) => Promise<ListEndOfDayDeclarationsResponse>
        }
      />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('LiveDashboardDeclarationsAwaitingReview', () => {
  it('requests only the selected date, submitted status, and small page size', async () => {
    const listPage = vi.fn().mockResolvedValue(page());
    renderSection(listPage);
    await waitFor(() => expect(listPage).toHaveBeenCalledTimes(1));
    expect(listPage).toHaveBeenCalledWith({
      businessDate: '2026-12-06',
      status: 'submitted',
      pageSize: DASHBOARD_DECLARATION_REVIEW_PAGE_SIZE,
    });
    const payload = listPage.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).not.toHaveProperty('businessId');
    expect(payload).not.toHaveProperty('agentId');
    expect(payload).not.toHaveProperty('publicAgentId');
    expect(payload).not.toHaveProperty('role');
    expect(payload).not.toHaveProperty('authUid');
    expect(screen.getByText('Declarations awaiting review')).toBeTruthy();
    expect(screen.queryByText(/reconcil/i)).toBeNull();
    expect(screen.getByText('Review Agent')).toBeTruthy();
    expect(screen.getByText('TB-SHF-000011')).toBeTruthy();
    expect(screen.getByText('ZMW 1250.00')).toBeTruthy();
    expect(screen.getByText('04:12 PM')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Review Agent/i }).getAttribute('href')
    ).toBe('/business-owner/attendance-end-of-day/declarations/TB-SHF-000011');
  });

  it('shows loading, then an empty state without a zero total', async () => {
    let resolvePage: (value: unknown) => void = () => undefined;
    const listPage = vi.fn(
      () =>
        new Promise((resolve) => {
          resolvePage = resolve;
        })
    );
    renderSection(listPage);
    expect(
      screen.getByText('Loading declarations awaiting review…')
    ).toBeTruthy();
    expect(screen.queryByText('No submitted declarations')).toBeNull();
    resolvePage(page({ declarations: [] }));
    await waitFor(() => {
      expect(screen.getByText('No submitted declarations')).toBeTruthy();
    });
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.queryByRole('link', { name: 'View all' })).toBeNull();
  });

  it('shows a callable error without turning it into a zero count', async () => {
    const listPage = vi.fn().mockRejectedValue({
      kind: 'service_unavailable',
      message:
        'Cash declarations are temporarily unavailable. Please try again shortly.',
    });
    renderSection(listPage);
    await waitFor(() => {
      expect(
        screen.getByText(
          'Cash declarations are temporarily unavailable. Please try again shortly.'
        )
      ).toBeTruthy();
    });
    expect(screen.queryByText('No submitted declarations')).toBeNull();
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.queryByText(/awaiting review \(/i)).toBeNull();
  });

  it('shows View all only when nextPageToken exists and does not invent a total', async () => {
    const listPage = vi.fn().mockResolvedValue(page({ nextPageToken: 'page-2' }));
    renderSection(listPage);
    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'View all' })).toBeTruthy();
    });
    expect(
      screen.getByRole('link', { name: 'View all' }).getAttribute('href')
    ).toBe('/business-owner/attendance-end-of-day?tab=eod');
    expect(screen.queryByText(/1 declaration/i)).toBeNull();
    expect(screen.queryByText(/5\+/)).toBeNull();
    expect(screen.queryByText(/total/i)).toBeNull();
  });

  it('ignores a stale response after the selected date changes', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    const listPage = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockResolvedValueOnce(
        page({
          businessDate: '2026-12-07',
          declarations: [
            {
              ...DECLARATION,
              declarationId: 'TB-EOD-000012',
              shiftId: 'TB-SHF-000012',
              agentDisplayName: 'Next Day Agent',
              businessDate: '2026-12-07',
            },
          ],
        })
      );
    const { rerender } = renderSection(listPage, { businessDate: '2026-12-06' });
    rerender(
      <MemoryRouter>
        <LiveDashboardDeclarationsAwaitingReview
          businessDate="2026-12-07"
          sessionKey="owner-session"
          listPage={
            listPage as (
              input: ListEndOfDayDeclarationsInput
            ) => Promise<ListEndOfDayDeclarationsResponse>
          }
        />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('Next Day Agent')).toBeTruthy();
    });
    resolveFirst(page());
    await waitFor(() => {
      expect(screen.getByText('Next Day Agent')).toBeTruthy();
    });
    expect(screen.queryByText('Review Agent')).toBeNull();
    expect(listPage).toHaveBeenLastCalledWith({
      businessDate: '2026-12-07',
      status: 'submitted',
      pageSize: DASHBOARD_DECLARATION_REVIEW_PAGE_SIZE,
    });
  });

  it('ignores a stale response after the signed-in session changes', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    const listPage = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockResolvedValueOnce(
        page({
          declarations: [
            {
              ...DECLARATION,
              agentDisplayName: 'Admin Session Agent',
            },
          ],
        })
      );
    const { rerender } = renderSection(listPage, { sessionKey: 'owner-session' });
    rerender(
      <MemoryRouter>
        <LiveDashboardDeclarationsAwaitingReview
          businessDate="2026-12-06"
          sessionKey="admin-session"
          listPage={
            listPage as (
              input: ListEndOfDayDeclarationsInput
            ) => Promise<ListEndOfDayDeclarationsResponse>
          }
        />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('Admin Session Agent')).toBeTruthy();
    });
    resolveFirst(page());
    await waitFor(() => {
      expect(screen.getByText('Admin Session Agent')).toBeTruthy();
    });
    expect(screen.queryByText('Review Agent')).toBeNull();
  });
});
