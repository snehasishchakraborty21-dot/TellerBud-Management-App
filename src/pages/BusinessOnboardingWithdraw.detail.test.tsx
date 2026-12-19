/** @vitest-environment jsdom */
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { BusinessOnboardingApplication } from '../types/businessOnboarding';

const withdrawMock = vi.fn();
const loadDetailMock = vi.fn();
const liveSaRef = { current: true };
const authUserRef = {
  current: { uid: 'sa-1', role: 'super_admin' } as {
    uid: string;
    role: string;
  } | null,
};

vi.mock('../services/businessOnboardingWithdrawService', () => ({
  withdrawBusinessOnboardingApplication: (input: unknown) =>
    withdrawMock(input),
}));

vi.mock('../services/businessOnboardingAdminReadService', () => ({
  fetchOnboardingApplicationDetail: (...args: unknown[]) =>
    loadDetailMock(...args),
}));

vi.mock('../auth/liveSuperAdminSession', () => ({
  isLiveFirebaseSuperAdminSession: () => liveSaRef.current,
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authUserRef.current }),
}));

vi.mock('../services/businessOnboardingActivationService', () => ({
  activateBusinessOnboardingApplication: vi.fn(),
}));
vi.mock('../services/businessOnboardingApproveService', () => ({
  approveBusinessOnboardingApplication: vi.fn(),
}));
vi.mock('../services/businessOnboardingAssignService', () => ({
  assignBusinessOnboardingExecutive: vi.fn(),
}));
vi.mock('../services/businessOnboardingMoreInfoService', () => ({
  requestBusinessOnboardingMoreInfo: vi.fn(),
}));
vi.mock('../services/businessOnboardingRejectService', () => ({
  rejectBusinessOnboardingApplication: vi.fn(),
}));
vi.mock('../services/businessOnboardingReturnCorrectionService', () => ({
  returnBusinessOnboardingForCorrection: vi.fn(),
}));
vi.mock('../services/businessOnboardingAdminEvidenceService', () => ({
  getBusinessOnboardingAdminEvidence: vi.fn().mockResolvedValue(null),
  getBusinessOnboardingAdminEvidenceImage: vi.fn(),
}));
vi.mock('../services/businessOnboardingAdminCapturedDetailsService', () => ({
  getBusinessOnboardingAdminCapturedDetails: vi.fn().mockResolvedValue(null),
}));
vi.mock('../services/businessOnboardingPasscodeSetupEmailRetryService', () => ({
  retryBusinessOwnerPasscodeSetupEmail: vi.fn(),
}));

import { BusinessOnboardingDetailPage } from './BusinessOnboardingDetailPage';

function baseApp(
  overrides: Partial<BusinessOnboardingApplication> = {}
): BusinessOnboardingApplication {
  return {
    id: 'app_withdraw_live',
    status: 'Onboarding in Progress',
    businessId: 'TB-BIZ-000050',
    businessOwnerId: 'TB-BOO-000050',
    websiteData: {
      ownerFullName: 'Bea Owner',
      businessName: 'Lusaka Express',
      email: 'bea@example.com',
      phone: '260900',
      operatingCities: ['Lusaka'],
      cityLocations: {},
      numberOfAgents: 2,
      selectedProviders: [],
      submittedAt: '2026-01-01T00:00:00.000Z',
    },
    statusHistory: [],
    auditLogs: [],
    documentAccessLogs: [],
    ...overrides,
  } as BusinessOnboardingApplication;
}

function DetailHarness() {
  const [, setTick] = useState(0);
  (window as unknown as { __bumpAuth?: () => void }).__bumpAuth = () =>
    setTick((n) => n + 1);
  return (
    <MemoryRouter
      initialEntries={[
        '/super-admin/people/business-onboarding/app_withdraw_live',
      ]}
    >
      <Routes>
        <Route
          path="/super-admin/people/business-onboarding/:id"
          element={<BusinessOnboardingDetailPage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  withdrawMock.mockReset();
  loadDetailMock.mockReset();
  liveSaRef.current = true;
  authUserRef.current = { uid: 'sa-1', role: 'super_admin' };
  delete (window as unknown as { __bumpAuth?: () => void }).__bumpAuth;
});

describe('BusinessOnboardingDetailPage withdraw wiring', () => {
  it('offers Withdraw for live SA withdrawable status and completes success refresh', async () => {
    const initial = baseApp();
    const withdrawn = baseApp({
      status: 'Withdrawn',
      withdrawalReason: 'Applicant left market',
      withdrawnAt: '2026-06-01T10:00:00.000Z',
      withdrawnByAdminId: 'sa-1',
    });
    loadDetailMock
      .mockResolvedValueOnce(initial)
      .mockResolvedValueOnce(withdrawn);
    withdrawMock.mockResolvedValueOnce({
      applicationId: 'app_withdraw_live',
      status: 'Withdrawn',
      withdrawalReason: 'Applicant left market',
      created: true,
    });

    const view = render(<DetailHarness />);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Withdraw Application/i })
      ).toBeTruthy();
    });
    const root = view.container.firstElementChild as HTMLElement | null;
    expect(root).toBeTruthy();
    expect(root?.className).toMatch(/\bw-full\b/);
    expect(root?.className).not.toMatch(/max-w-|mx-auto/);
    expect(screen.queryByText('Business Onboarding Application')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Lusaka Express' })).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /Withdraw Application/i })
    );
    fireEvent.change(screen.getByPlaceholderText(/Applicant withdrew/i), {
      target: { value: 'Applicant left market' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm Withdrawal/i })
    );

    await waitFor(() => {
      expect(withdrawMock).toHaveBeenCalledWith({
        applicationId: 'app_withdraw_live',
        reason: 'Applicant left market',
      });
    });

    await waitFor(() => {
      expect(screen.getAllByText('Applicant left market').length).toBeGreaterThan(
        0
      );
      expect(screen.getByText(/Actor:/i)).toBeTruthy();
      expect(
        screen.queryByRole('button', { name: /Withdraw Application/i })
      ).toBeNull();
      expect(
        screen.queryByRole('button', { name: /Launch Tablet/i })
      ).toBeNull();
    });
  });

  it('discards withdraw success after session switch', async () => {
    let resolveWithdraw: (value: unknown) => void = () => undefined;
    withdrawMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveWithdraw = resolve;
        })
    );
    loadDetailMock.mockResolvedValue(baseApp());

    render(<DetailHarness />);
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Withdraw Application/i })
      ).toBeTruthy();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Withdraw Application/i })
    );
    fireEvent.change(screen.getByPlaceholderText(/Applicant withdrew/i), {
      target: { value: 'Stale session reason' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm Withdrawal/i })
    );

    await waitFor(() => expect(withdrawMock).toHaveBeenCalledTimes(1));

    authUserRef.current = { uid: 'sa-2', role: 'super_admin' };
    (window as unknown as { __bumpAuth: () => void }).__bumpAuth();

    // Wait until session-change effect closes the modal / clears withdraw UI.
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /Confirm Withdrawal/i })
      ).toBeNull();
    });

    resolveWithdraw({
      applicationId: 'app_withdraw_live',
      status: 'Withdrawn',
      withdrawalReason: 'Stale session reason',
      created: true,
    });

    await waitFor(() => {
      expect(screen.queryByText(/Application withdrawn/i)).toBeNull();
      expect(screen.queryByText('Stale session reason')).toBeNull();
      // Modal closed by session discard; page still on pre-withdraw status.
      expect(
        screen.getByRole('button', { name: /Withdraw Application/i })
      ).toBeTruthy();
    });
  });

  it('renders Withdrawn banner with reason, actor, and time; hides mutations', async () => {
    loadDetailMock.mockResolvedValueOnce(
      baseApp({
        status: 'Withdrawn',
        withdrawalReason: 'Closed by Super Admin',
        withdrawnAt: '2026-06-02T12:30:00.000Z',
        withdrawnByAdminId: 'admin-uid-9',
        executiveAssignment: {
          executiveId: 'TB-EMP-0001',
          executiveName: 'Ada Executive',
          assignedAt: '2026-05-20T08:00:00.000Z',
          scheduledOnboardingDate: '2026-06-10T09:00:00.000Z',
          status: 'Scheduled',
          appointmentNotes: 'Bring original documents',
        },
      })
    );

    render(<DetailHarness />);

    await waitFor(() => {
      expect(screen.getByTestId('withdrawn-detail-banner')).toBeTruthy();
      expect(screen.getByText('Closed by Super Admin')).toBeTruthy();
      expect(screen.getByText('admin-uid-9')).toBeTruthy();
      expect(screen.getByText('Historical')).toBeTruthy();
      expect(screen.getByText('Was Scheduled')).toBeTruthy();
      expect(
        screen.getByText('Appointment date (historical):')
      ).toBeTruthy();
      expect(
        screen.getByText(/Retained for audit\. Stored status does not imply pending/i)
      ).toBeTruthy();
      expect(screen.getByText('Ada Executive')).toBeTruthy();
      expect(screen.getByText('Bring original documents')).toBeTruthy();
      expect(screen.queryByText('Tablet Onboarding Mode')).toBeNull();
      expect(
        screen.queryByRole('button', { name: /Open Tablet Onboarding/i })
      ).toBeNull();
      expect(
        screen.queryByRole('button', { name: /Withdraw Application/i })
      ).toBeNull();
      expect(
        screen.queryByRole('button', { name: /Approve Application/i })
      ).toBeNull();
      expect(
        screen.queryByRole('button', { name: /Launch Tablet/i })
      ).toBeNull();
      expect(
        screen.queryByRole('button', { name: /Assign TellerBud Executive/i })
      ).toBeNull();
      expect(
        screen.queryByRole('button', { name: /Reschedule Appointment/i })
      ).toBeNull();
    });
  });

  it('keeps tablet onboarding card for non-Withdrawn live SA applications', async () => {
    loadDetailMock.mockResolvedValueOnce(baseApp());

    render(<DetailHarness />);

    await waitFor(() => {
      expect(screen.getByText('Tablet Onboarding Mode')).toBeTruthy();
      expect(
        screen.getByRole('button', { name: /Open Tablet Onboarding/i })
      ).toBeTruthy();
      expect(
        screen.getByRole('button', { name: /Launch Tablet Onboarding Form/i })
      ).toBeTruthy();
    });
    expect(screen.queryByTestId('withdrawn-detail-banner')).toBeNull();
    expect(screen.queryByText('Historical')).toBeNull();
  });

  it('hides Withdraw control outside live Super Admin session', async () => {
    liveSaRef.current = false;
    authUserRef.current = { uid: 'demo', role: 'super_admin' };
    loadDetailMock.mockResolvedValueOnce(baseApp());

    render(<DetailHarness />);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Launch Tablet Onboarding Form/i })
      ).toBeTruthy();
    });
    expect(
      screen.queryByRole('button', { name: /Withdraw Application/i })
    ).toBeNull();
  });

  it('forces reread before retry after ambiguous withdraw failure', async () => {
    loadDetailMock.mockResolvedValue(baseApp());
    withdrawMock.mockRejectedValueOnce({
      kind: 'ambiguous',
      message:
        'Withdrawal result is unclear. Refresh the application before retrying.',
    });

    render(<DetailHarness />);
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Withdraw Application/i })
      ).toBeTruthy();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Withdraw Application/i })
    );
    fireEvent.change(screen.getByPlaceholderText(/Applicant withdrew/i), {
      target: { value: 'Ambiguous case' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm Withdrawal/i })
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: /Refresh application before retrying/i,
        })
      ).toBeTruthy();
    });

    const confirmBtn = screen.getByRole('button', {
      name: /Confirm Withdrawal/i,
    });
    expect((confirmBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(
      screen.getByRole('button', {
        name: /Refresh application before retrying/i,
      })
    );

    await waitFor(() => {
      expect(loadDetailMock.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
  });
});
