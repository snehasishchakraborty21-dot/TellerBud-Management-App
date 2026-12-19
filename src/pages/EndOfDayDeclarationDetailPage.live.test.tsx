/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LiveEndOfDayDeclarationDetail } from '../components/attendance/LiveEndOfDayDeclarationDetail';
import type {
  EndOfDayDeclarationDetail,
  EndOfDayReviewRequest,
} from '../types/endOfDayDeclaration';

const mockGetOwner = vi.fn();
const mockReviewOwner = vi.fn();
const mockGetAdmin = vi.fn();
const mockReviewAdmin = vi.fn();
const mockGetEndOfDayRecord = vi.fn();

vi.mock('../services/businessOwnerEndOfDayDeclarationService', () => ({
  getBusinessOwnerEndOfDayDeclaration: (...args: unknown[]) => mockGetOwner(...args),
  reviewBusinessOwnerEndOfDayDeclaration: (...args: unknown[]) =>
    mockReviewOwner(...args),
  listBusinessOwnerEndOfDayDeclarationsPage: vi.fn(),
}));

vi.mock('../services/businessAdminEndOfDayDeclarationService', () => ({
  getBusinessAdminEndOfDayDeclaration: (...args: unknown[]) => mockGetAdmin(...args),
  reviewBusinessAdminEndOfDayDeclaration: (...args: unknown[]) =>
    mockReviewAdmin(...args),
  listBusinessAdminEndOfDayDeclarationsPage: vi.fn(),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getEndOfDayRecordByReference: (...args: unknown[]) => mockGetEndOfDayRecord(...args),
    getEndOfDayRecords: vi.fn(),
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as 'business_owner' | 'business_admin',
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: 'TB-BIZ-009901',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { EndOfDayDeclarationDetailPage } from './EndOfDayDeclarationDetailPage';

function declaration(
  overrides: Partial<EndOfDayDeclarationDetail> = {}
): EndOfDayDeclarationDetail {
  return {
    declarationId: 'TB-EOD-000801',
    recordKind: 'agent_cash_declaration',
    shiftId: 'TB-SHF-000801',
    businessDate: '2026-12-06',
    timeZone: 'Africa/Lusaka',
    publicAgentId: 'TB-AGT-000801',
    agentDisplayName: 'Counted Agent',
    storeId: 'TB-STR-000001',
    boothId: 'TB-BTH-000001',
    storeName: 'Cairo Road',
    boothName: 'Booth A',
    servicePointName: null,
    startedAt: '2026-12-06T05:45:00.000Z',
    endedAt: '2026-12-06T14:10:00.000Z',
    declaredCash: '1250.00',
    declaredAt: '2026-12-06T15:00:00.000Z',
    declaredByPublicId: 'TB-AGT-000801',
    submittedAt: '2026-12-06T14:30:00.000Z',
    status: 'submitted',
    revision: 2,
    correctionCount: 0,
    reviewAction: null,
    flagReasonCode: null,
    reviewNote: null,
    reviewedAt: null,
    reviewedByRole: null,
    reviewedByPublicId: null,
    supersedesDeclarationId: 'TB-EOD-000100',
    amendmentReason: null,
    history: [
      {
        declarationId: 'TB-EOD-000100',
        revision: 4,
        status: 'acknowledged',
        declaredCash: '1000.00',
        submittedAt: '2026-12-05T14:30:00.000Z',
        reviewedAt: '2026-12-05T16:00:00.000Z',
        reviewAction: 'acknowledge',
        flagReasonCode: null,
        reviewNote: 'Accepted the count',
        supersedesDeclarationId: null,
        amendmentReason: 'Corrected after review',
      },
    ],
    ...overrides,
  };
}

function renderDetail(
  load: (shiftId: string) => Promise<{ declaration: EndOfDayDeclarationDetail }>,
  review: (request: EndOfDayReviewRequest) => Promise<{ created: boolean; declaration: EndOfDayDeclarationDetail }>,
  shiftId = 'TB-SHF-000801'
) {
  return render(
    <MemoryRouter>
      <LiveEndOfDayDeclarationDetail shiftId={shiftId} load={load} review={review} />
    </MemoryRouter>
  );
}

function renderPage(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/business-owner/attendance-end-of-day/declarations/:shiftId"
          element={<EndOfDayDeclarationDetailPage />}
        />
        <Route
          path="/business-owner/people/attendance/declarations/:shiftId"
          element={<EndOfDayDeclarationDetailPage />}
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
  };
});

describe('EndOfDayDeclarationDetail review', () => {
  it('loads a declaration directly and shows immutable amendment history', async () => {
    const load = vi.fn().mockResolvedValue({ declaration: declaration() });
    const review = vi.fn();
    const view = renderDetail(load, review);
    expect(await screen.findByText('ZMW 1250.00')).toBeTruthy();
    expect(screen.getByText('TB-SHF-000801')).toBeTruthy();
    expect(screen.getByText(/does not reconcile it/i)).toBeTruthy();
    const history = screen.getByRole('article', {
      name: /Reviewed version TB-EOD-000100/i,
    });
    expect(history.textContent).toMatch(/unchanged/i);
    expect(history.textContent).toMatch(/Corrected after review/);
    expect(history.querySelector('button')).toBeNull();
    expect(screen.queryByRole('columnheader', { name: /Expected Cash/i })).toBeNull();
    expect(screen.queryByText(/Variance/i)).toBeNull();
    expect(screen.queryByText(/formula/i)).toBeNull();
    expect(screen.queryByText(/Reconciled|Balanced/i)).toBeNull();
    expect(mockGetEndOfDayRecord).not.toHaveBeenCalled();
    view.unmount();
    renderDetail(load, review);
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    expect(load).toHaveBeenNthCalledWith(1, 'TB-SHF-000801');
    expect(load).toHaveBeenNthCalledWith(2, 'TB-SHF-000801');
  });

  it('does not call for a non-shift id or a missing declaration', async () => {
    const load = vi.fn().mockRejectedValue({
      kind: 'not_found',
      message: 'Cash declaration was not found.',
    });
    renderDetail(load, vi.fn(), 'TB-EOD-000801');
    expect(await screen.findByRole('heading', { name: /Cash declaration was not found/i })).toBeTruthy();
    expect(load).not.toHaveBeenCalled();
    cleanup();
    renderDetail(load, vi.fn());
    expect(await screen.findByRole('heading', { name: /Cash declaration was not found/i })).toBeTruthy();
    expect(load).toHaveBeenCalledWith('TB-SHF-000801');
    expect(mockGetEndOfDayRecord).not.toHaveBeenCalled();
  });

  it('requires a flag reason and note, and acknowledge sends no reason code', async () => {
    const load = vi.fn().mockResolvedValue({ declaration: declaration() });
    const review = vi.fn().mockResolvedValue({
      created: true,
      declaration: declaration({ status: 'acknowledged', revision: 3, reviewAction: 'acknowledge' }),
    });
    renderDetail(load, review);
    await screen.findByRole('button', { name: 'Acknowledge count' });
    fireEvent.click(screen.getByRole('button', { name: 'Flag count' }));
    const confirmFlag = screen.getByRole('button', { name: 'Confirm flag' });
    expect(confirmFlag).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText('Flag reason'), {
      target: { value: 'count_disputed' },
    });
    fireEvent.change(screen.getByLabelText('Flag note'), {
      target: { value: 'x'.repeat(501) },
    });
    expect(screen.getByRole('button', { name: 'Confirm flag' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm flag' }));
    expect(review).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Flag note'), {
      target: { value: '  The count is short  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm flag' }));
    await waitFor(() => expect(review).toHaveBeenCalledTimes(1));
    const flagPayload = review.mock.calls[0][0];
    expect(flagPayload).toMatchObject({
      shiftId: 'TB-SHF-000801',
      action: 'flag_exception',
      expectedRevision: 2,
      reasonCode: 'count_disputed',
      note: 'The count is short',
    });
    expect(flagPayload).not.toHaveProperty('businessId');
    expect(flagPayload).not.toHaveProperty('role');
    expect(String(flagPayload.idempotencyKey).length).toBeGreaterThanOrEqual(8);

    cleanup();
    review.mockClear();
    load.mockClear();
    load.mockResolvedValue({ declaration: declaration() });
    renderDetail(load, review);
    await screen.findByRole('button', { name: 'Acknowledge count' });
    fireEvent.click(screen.getByRole('button', { name: 'Acknowledge count' }));
    expect(screen.queryByLabelText('Flag reason')).toBeNull();
    expect(screen.getByRole('dialog').textContent).toMatch(/TB-SHF-000801/);
    expect(screen.getByRole('dialog').textContent).toMatch(/Counted Agent/);
    expect(screen.getByRole('dialog').textContent).toMatch(/ZMW 1250\.00/);
    expect(screen.getByRole('dialog').textContent).toMatch(/Acknowledge/);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm acknowledge' }));
    await waitFor(() => expect(review).toHaveBeenCalledTimes(1));
    expect(review.mock.calls[0][0]).not.toHaveProperty('reasonCode');
    expect(review.mock.calls[0][0]).not.toHaveProperty('note');
    expect(load.mock.calls.length).toBeGreaterThan(1);
  });

  it('retries an uncertain review with the same payload and refreshes after a revision conflict', async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce({ declaration: declaration() })
      .mockResolvedValue({
        declaration: declaration({ status: 'acknowledged', revision: 3 }),
      });
    const review = vi
      .fn()
      .mockRejectedValueOnce({ code: 'functions/unavailable', message: 'unavailable' })
      .mockResolvedValueOnce({
        created: false,
        declaration: declaration({ status: 'acknowledged', revision: 3 }),
      });
    renderDetail(load, review);
    await screen.findByRole('button', { name: 'Acknowledge count' });
    fireEvent.click(screen.getByRole('button', { name: 'Acknowledge count' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm acknowledge' }));
    expect(await screen.findByRole('button', { name: 'Retry same request' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry same request' }));
    await waitFor(() => expect(review).toHaveBeenCalledTimes(2));
    expect(review.mock.calls[1][0]).toEqual(review.mock.calls[0][0]);
    expect((await screen.findAllByText('Acknowledged')).length).toBeGreaterThan(0);

    cleanup();
    const conflictLoad = vi
      .fn()
      .mockResolvedValueOnce({ declaration: declaration() })
      .mockResolvedValueOnce({ declaration: declaration({ revision: 5 }) });
    const conflictReview = vi.fn().mockRejectedValue({
      code: 'functions/failed-precondition',
      message: 'The declaration was updated. Retry with the current revision.',
    });
    renderDetail(conflictLoad, conflictReview);
    await screen.findByRole('button', { name: 'Acknowledge count' });
    fireEvent.click(screen.getByRole('button', { name: 'Acknowledge count' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm acknowledge' }));
    expect(await screen.findByText(/Retry with the current revision/i)).toBeTruthy();
    await waitFor(() => expect(screen.getByText('5')).toBeTruthy());
    expect(conflictLoad).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Acknowledge count' }));
    conflictReview.mockResolvedValueOnce({
      created: true,
      declaration: declaration({ status: 'acknowledged', revision: 6 }),
    });
    conflictLoad.mockResolvedValueOnce({
      declaration: declaration({ status: 'acknowledged', revision: 6 }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm acknowledge' }));
    await waitFor(() => expect(conflictReview).toHaveBeenCalledTimes(2));
    expect(conflictReview.mock.calls[1][0].expectedRevision).toBe(5);
    expect(conflictReview.mock.calls[1][0].idempotencyKey).not.toBe(
      conflictReview.mock.calls[0][0].idempotencyKey
    );
  });

  it('does not send a second review while one is pending', async () => {
    let resolveReview: (value: {
      created: boolean;
      declaration: EndOfDayDeclarationDetail;
    }) => void = () => undefined;
    const review = vi.fn(
      () =>
        new Promise<{ created: boolean; declaration: EndOfDayDeclarationDetail }>(
          (resolve) => {
            resolveReview = resolve;
          }
        )
    );
    const load = vi.fn().mockResolvedValue({ declaration: declaration() });
    renderDetail(load, review);
    await screen.findByRole('button', { name: 'Acknowledge count' });
    fireEvent.click(screen.getByRole('button', { name: 'Acknowledge count' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm acknowledge' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm acknowledge' }));
    fireEvent.click(screen.getByRole('button', { name: 'Flag count' }));
    expect(review).toHaveBeenCalledTimes(1);
    resolveReview({
      created: true,
      declaration: declaration({ status: 'acknowledged', revision: 3 }),
    });
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  });

  it('keeps Owner and Business Admin reviews on their own callables', async () => {
    mockGetOwner.mockResolvedValue({ declaration: declaration() });
    mockGetAdmin.mockResolvedValue({ declaration: declaration() });
    renderPage('/business-owner/attendance-end-of-day/declarations/TB-SHF-000801');
    expect(await screen.findByText('TB-EOD-000801')).toBeTruthy();
    expect(mockGetOwner).toHaveBeenCalledWith('TB-SHF-000801');
    expect(mockGetAdmin).not.toHaveBeenCalled();
    expect(mockReviewAdmin).not.toHaveBeenCalled();
    expect(mockGetEndOfDayRecord).not.toHaveBeenCalled();

    cleanup();
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
    };
    renderPage('/business-owner/attendance-end-of-day/declarations/TB-SHF-000801');
    expect(await screen.findByText('TB-EOD-000801')).toBeTruthy();
    expect(mockGetAdmin).toHaveBeenCalledWith('TB-SHF-000801');
    expect(mockReviewOwner).not.toHaveBeenCalled();

    cleanup();
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'TB-BIZ-009901',
    };
    mockGetOwner.mockClear();
    mockGetAdmin.mockClear();
    renderPage('/business-owner/attendance-end-of-day/declarations/TB-SHF-000801');
    expect(
      await screen.findByText(/available in a live Business Owner or Business Admin session/i)
    ).toBeTruthy();
    expect(mockGetOwner).not.toHaveBeenCalled();
    expect(mockGetAdmin).not.toHaveBeenCalled();
  });
});

function expectDeclarationWidth() {
  const page = document.getElementById('end-of-day-declaration-detail-page');
  expect(page).toBeTruthy();
  expect(page?.className).toContain('w-full');
  expect(page?.className).not.toContain('max-w-3xl');
  expect(document.querySelector('.max-w-3xl')).toBeNull();
  expect(document.querySelector('.max-w-xl')).toBeNull();
}

describe('EndOfDayDeclarationDetailPage live title and width', () => {
  it('covers Owner loading, error, not-found, populated, empty history, and alias', async () => {
    let resolveLoad: (value: unknown) => void = () => undefined;
    mockGetOwner.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve;
        })
    );
    renderPage('/business-owner/attendance-end-of-day/declarations/TB-SHF-000801');
    expect(screen.getByText(/Loading cash declaration/i)).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: /^Cash declaration$/i })
    ).toBeNull();
    expect(screen.getByText(/does not reconcile it/i)).toBeTruthy();
    expectDeclarationWidth();

    resolveLoad({ declaration: declaration() });
    await waitFor(() => {
      expect(screen.getByText('ZMW 1250.00')).toBeTruthy();
    });
    expect(screen.getByText('Review status')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Acknowledge count' })).toBeTruthy();
    expect(screen.queryByText(/Reconciled|Balanced/i)).toBeNull();
    expectDeclarationWidth();

    cleanup();
    mockGetOwner.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Cash declaration is temporarily unavailable.',
    });
    renderPage('/business-owner/people/attendance/declarations/TB-SHF-000801');
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
    expect(screen.getByText(/does not reconcile it/i)).toBeTruthy();
    expectDeclarationWidth();

    cleanup();
    mockGetOwner.mockRejectedValueOnce({
      kind: 'not_found',
      message: 'Cash declaration was not found.',
    });
    renderPage('/business-owner/attendance-end-of-day/declarations/TB-SHF-000999');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Cash declaration was not found/i })
      ).toBeTruthy();
    });
    expectDeclarationWidth();

    cleanup();
    mockGetOwner.mockResolvedValueOnce({
      declaration: declaration({ history: [] }),
    });
    renderPage('/business-owner/people/attendance/declarations/TB-SHF-000801');
    expect(await screen.findByText('No earlier declaration.')).toBeTruthy();
    expectDeclarationWidth();
  });

  it('covers Business Admin loading, error, not-found, and populated width', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
    };
    let resolveLoad: (value: unknown) => void = () => undefined;
    mockGetAdmin.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve;
        })
    );
    renderPage('/business-owner/attendance-end-of-day/declarations/TB-SHF-000801');
    expect(screen.getByText(/Loading cash declaration/i)).toBeTruthy();
    expectDeclarationWidth();

    resolveLoad({ declaration: declaration() });
    await waitFor(() => {
      expect(screen.getByText('ZMW 1250.00')).toBeTruthy();
    });
    expect(mockGetOwner).not.toHaveBeenCalled();
    expectDeclarationWidth();

    cleanup();
    mockGetAdmin.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Cash declaration is temporarily unavailable.',
    });
    renderPage('/business-owner/people/attendance/declarations/TB-SHF-000801');
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
    expectDeclarationWidth();

    cleanup();
    mockGetAdmin.mockRejectedValueOnce({
      kind: 'not_found',
      message: 'Cash declaration was not found.',
    });
    renderPage('/business-owner/people/attendance/declarations/TB-SHF-000999');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Cash declaration was not found/i })
      ).toBeTruthy();
    });
    expectDeclarationWidth();
  });
});
