/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { WithdrawApplicationModal } from './WithdrawApplicationModal';
import type { BusinessOnboardingApplication } from '../../types/businessOnboarding';

function baseApp(
  overrides: Partial<BusinessOnboardingApplication> = {}
): BusinessOnboardingApplication {
  return {
    id: 'app_withdraw_1',
    status: 'Approved – Onboarding Pending',
    businessId: 'TB-BIZ-000099',
    businessOwnerId: 'TB-BOO-000099',
    websiteData: {
      ownerFullName: 'Ada Owner',
      businessName: 'Copper Belt Agency',
      email: 'owner@example.com',
      phone: '',
      operatingCities: [],
      cityLocations: {},
      numberOfAgents: 1,
      selectedProviders: [],
      submittedAt: '',
    },
    statusHistory: [],
    auditLogs: [],
    documentAccessLogs: [],
    ...overrides,
  } as BusinessOnboardingApplication;
}

afterEach(() => {
  cleanup();
});

describe('WithdrawApplicationModal', () => {
  it('shows business name and IDs, requires reason + confirmation, explains no reopen', () => {
    const onWithdraw = vi.fn();
    render(
      <WithdrawApplicationModal
        application={baseApp()}
        isOpen
        onClose={() => undefined}
        onWithdraw={onWithdraw}
      />
    );

    expect(screen.getByText('Copper Belt Agency')).toBeTruthy();
    expect(screen.getByText('app_withdraw_1')).toBeTruthy();
    expect(screen.getByText('TB-BIZ-000099')).toBeTruthy();
    expect(screen.getByText('TB-BOO-000099')).toBeTruthy();
    expect(screen.getAllByText(/no reopen action/i).length).toBeGreaterThan(0);

    const confirmBtn = screen.getByRole('button', {
      name: /Confirm Withdrawal/i,
    });
    expect((confirmBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByPlaceholderText(/Applicant withdrew/i), {
      target: { value: 'Applicant withdrew interest' },
    });
    expect((confirmBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('checkbox'));
    expect((confirmBtn as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(confirmBtn);
    expect(onWithdraw).toHaveBeenCalledWith('Applicant withdrew interest');
  });

  it('renders success receipt with Withdrawn status and reason', () => {
    render(
      <WithdrawApplicationModal
        application={baseApp()}
        isOpen
        onClose={() => undefined}
        onWithdraw={() => undefined}
        withdrawalSucceeded
        withdrawalReceipt={{
          applicationId: 'app_withdraw_1',
          status: 'Withdrawn',
          withdrawalReason: 'Duplicate registration',
          created: true,
        }}
      />
    );

    expect(screen.getByText(/Application withdrawn/i)).toBeTruthy();
    expect(screen.getByText('Duplicate registration')).toBeTruthy();
    expect(screen.getAllByText('Withdrawn').length).toBeGreaterThan(0);
  });

  it('requires refresh before retry on ambiguous failure', () => {
    const onRefresh = vi.fn();
    const onWithdraw = vi.fn();
    render(
      <WithdrawApplicationModal
        application={baseApp()}
        isOpen
        onClose={() => undefined}
        onWithdraw={onWithdraw}
        errorMessage="Withdrawal result is unclear. Refresh first."
        errorKind="ambiguous"
        onRefreshApplication={onRefresh}
      />
    );

    const refreshBtn = screen.getByRole('button', {
      name: /Refresh application before retrying/i,
    });
    expect(refreshBtn).toBeTruthy();

    const confirmBtn = screen.getByRole('button', {
      name: /Confirm Withdrawal/i,
    });
    expect((confirmBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(refreshBtn);
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('prevents duplicate submit while submitting', () => {
    const onWithdraw = vi.fn();
    render(
      <WithdrawApplicationModal
        application={baseApp()}
        isOpen
        onClose={() => undefined}
        onWithdraw={onWithdraw}
        isSubmitting
      />
    );

    fireEvent.change(screen.getByPlaceholderText(/Applicant withdrew/i), {
      target: { value: 'Reason' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    const confirmBtn = screen.getByRole('button', { name: /Withdrawing/i });
    expect((confirmBtn as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(confirmBtn);
    expect(onWithdraw).not.toHaveBeenCalled();
  });
});
