/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { OWNER_INITIAL_PASSCODE_AUDIT_ACTION } from '../../types/businessOwnerInitialPasscode';
import type { BusinessOnboardingApplication } from '../../types/businessOnboarding';

const issueMock = vi.fn();

vi.mock('../../services/businessOwnerInitialPasscodeService', () => ({
  issueBusinessOwnerInitialPasscode: (input: unknown) => issueMock(input),
}));

import { IssueOwnerInitialPasscodePanel } from './IssueOwnerInitialPasscodePanel';

function baseApp(
  overrides: Partial<BusinessOnboardingApplication> = {}
): BusinessOnboardingApplication {
  return {
    id: 'app_1',
    status: 'Active',
    businessId: 'TB-BIZ-000001',
    businessOwnerId: 'TB-BOO-000001',
    websiteData: {
      ownerFullName: 'Ada Owner',
      businessName: 'Ada Agency',
      email: 'owner@example.com',
      phone: '',
      operatingCities: [],
      cityLocations: {},
      numberOfAgents: 1,
      selectedProviders: [],
      submittedAt: '',
      additionalInformation: '',
    },
    auditLogs: [],
    documentAccessLogs: [],
    ...overrides,
  } as BusinessOnboardingApplication;
}

afterEach(() => {
  cleanup();
  issueMock.mockReset();
});

describe('IssueOwnerInitialPasscodePanel', () => {
  it('issues successfully and shows typed passcode once for handoff', async () => {
    issueMock.mockResolvedValueOnce({
      businessOwnerId: 'TB-BOO-000001',
      businessId: 'TB-BIZ-000001',
      email: 'owner@example.com',
      passcodeIssued: true,
      alreadyIssued: false,
      ownerStatus: 'active',
      authLinkOutcome: 'linked',
      adminHandoff: {
        method: 'admin_typed_out_of_band',
        instruction: 'Confirm the passcode you entered.',
      },
    });
    const onReload = vi.fn(async () => baseApp());

    render(
      <IssueOwnerInitialPasscodePanel
        application={baseApp()}
        onReloadStatus={onReload}
      />
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Issue Owner Initial Passcode/i })
    );
    fireEvent.change(screen.getByLabelText(/^Passcode$/i), {
      target: { value: '135791' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm passcode/i), {
      target: { value: '135791' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirm & issue/i }));

    await waitFor(() => {
      expect(issueMock).toHaveBeenCalledWith({
        businessOwnerId: 'TB-BOO-000001',
        passcode: '135791',
        confirmPasscode: '135791',
      });
    });
    expect(screen.getByText('135791')).toBeTruthy();
    expect(onReload).toHaveBeenCalled();
  });

  it('handles alreadyIssued without showing a passcode', async () => {
    issueMock.mockResolvedValueOnce({
      businessOwnerId: 'TB-BOO-000001',
      businessId: 'TB-BIZ-000001',
      email: 'owner@example.com',
      passcodeIssued: false,
      alreadyIssued: true,
      ownerStatus: 'active',
      authLinkOutcome: 'already_linked',
      adminHandoff: {
        method: 'admin_typed_out_of_band',
        instruction: 'Confirm the passcode you entered.',
      },
    });

    render(
      <IssueOwnerInitialPasscodePanel
        application={baseApp()}
        onReloadStatus={vi.fn(async () =>
          baseApp({
            auditLogs: [
              {
                id: 'a1',
                action: OWNER_INITIAL_PASSCODE_AUDIT_ACTION,
                previousStatus: 'None',
                newStatus: 'Active',
                actorId: 'admin',
                actorName: 'Admin',
                timestamp: '2026-12-10T10:00:00.000Z',
                notes: '',
              },
            ],
          })
        )}
      />
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Issue Owner Initial Passcode/i })
    );
    fireEvent.change(screen.getByLabelText(/^Passcode$/i), {
      target: { value: '246810' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm passcode/i), {
      target: { value: '246810' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirm & issue/i }));

    await waitFor(() => {
      expect(screen.getByText(/already issued/i)).toBeTruthy();
    });
    expect(screen.queryByText('246810')).toBeNull();
  });

  it('blocks issuance when application email is missing', () => {
    render(
      <IssueOwnerInitialPasscodePanel
        application={baseApp({
          websiteData: {
            ownerFullName: 'Ada',
            businessName: 'Ada Agency',
            email: '',
            phone: '',
            operatingCities: [],
            cityLocations: {},
            numberOfAgents: 1,
            selectedProviders: [],
            submittedAt: '',
            additionalInformation: '',
          },
        })}
        onReloadStatus={vi.fn(async () => null)}
      />
    );
    expect(screen.getByText(/Missing — issuance blocked/i)).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Issue Owner Initial Passcode/i })
    ).toBeNull();
  });

  it('clears typed passcode on route/application change', async () => {
    const { rerender } = render(
      <IssueOwnerInitialPasscodePanel
        application={baseApp()}
        onReloadStatus={vi.fn(async () => baseApp())}
      />
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Issue Owner Initial Passcode/i })
    );
    fireEvent.change(screen.getByLabelText(/^Passcode$/i), {
      target: { value: '999888' },
    });
    expect((screen.getByLabelText(/^Passcode$/i) as HTMLInputElement).value).toBe(
      '999888'
    );

    rerender(
      <IssueOwnerInitialPasscodePanel
        application={baseApp({ id: 'app_2', businessOwnerId: 'TB-BOO-000002' })}
        onReloadStatus={vi.fn(async () => null)}
      />
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Issue Owner Initial Passcode/i })
    );
    expect((screen.getByLabelText(/^Passcode$/i) as HTMLInputElement).value).toBe(
      ''
    );
  });

  it('requires status refresh after ambiguous network results', async () => {
    issueMock.mockRejectedValueOnce({ code: 'functions/deadline-exceeded' });
    const onReload = vi.fn(async () => baseApp());

    render(
      <IssueOwnerInitialPasscodePanel
        application={baseApp()}
        onReloadStatus={onReload}
      />
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Issue Owner Initial Passcode/i })
    );
    fireEvent.change(screen.getByLabelText(/^Passcode$/i), {
      target: { value: '135791' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm passcode/i), {
      target: { value: '135791' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirm & issue/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Refresh issuance status/i })
      ).toBeTruthy();
    });
    expect(screen.queryByText('135791')).toBeNull();
    expect(onReload).toHaveBeenCalled();
  });
});
