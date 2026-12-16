/** @vitest-environment jsdom */
import React from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockUpdate = vi.fn();
const mockSetStatus = vi.fn();
const mockResetPasscode = vi.fn();
const mockGetStaff = vi.fn();

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_admin',
    authSource: 'firebase' as const,
    uid: 'ba-uid-1',
    businessAdminId: 'TB-BAD-000001',
    businessId: 'biz-1',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../../services/businessAdminAgentStaffMutateService', () => ({
  updateBusinessAdminAgentStaff: (...args: unknown[]) => mockUpdate(...args),
  setBusinessAdminAgentStaffStatus: (...args: unknown[]) =>
    mockSetStatus(...args),
  resetBusinessAdminAgentStaffPasscode: (...args: unknown[]) =>
    mockResetPasscode(...args),
}));

vi.mock('../../services/businessAdminStaffService', () => ({
  getBusinessAdminStaff: (...args: unknown[]) => mockGetStaff(...args),
}));

import { BA_AGENT_DEACTIVATE_EFFECT_COPY } from '../../auth/businessAdminStaff';
import type { BusinessAdminStaffView } from '../../types/businessAdminStaff';
import { BusinessAdminAgentStatusModal } from './BusinessAdminAgentStatusModal';
import { BusinessAdminEditAgentModal } from './BusinessAdminEditAgentModal';
import { BusinessAdminResetAgentPasscodeModal } from './BusinessAdminResetAgentPasscodeModal';

const agent: BusinessAdminStaffView = {
  staffId: 'TB-AGT-000001',
  firstName: 'Synth',
  lastName: 'BoothAgent',
  role: 'agent',
  status: 'Active',
  storeId: null,
  boothId: null,
  storeName: null,
  boothName: null,
  assignmentVersion: 0,
  profileVersion: 2,
  email: 'synth@example.com',
  phone: null,
  authProvisioned: false,
  createdAt: '2026-12-01T10:00:00.000Z',
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.currentUser = {
    role: 'business_admin',
    authSource: 'firebase',
    uid: 'ba-uid-1',
    businessAdminId: 'TB-BAD-000001',
    businessId: 'biz-1',
  };
});

beforeEach(() => {
  mockGetStaff.mockResolvedValue({ staff: agent });
});

describe('BusinessAdminEditAgentModal', () => {
  it('loads profile, submits edit with expectedProfileVersion, blocks duplicate taps', async () => {
    const onUpdated = vi.fn();
    let resolveUpdate: (v: unknown) => void = () => undefined;
    mockUpdate.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUpdate = resolve;
        })
    );

    render(
      <BusinessAdminEditAgentModal
        staff={agent}
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );

    await waitFor(() => {
      expect(mockGetStaff).toHaveBeenCalledWith('TB-AGT-000001');
    });

    fireEvent.change(screen.getByDisplayValue('Synth'), {
      target: { value: 'Updated' },
    });

    const form = screen.getByRole('button', { name: /Save changes/i }).closest(
      'form'
    )!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledTimes(1);
    });
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Updated',
        expectedProfileVersion: 2,
      })
    );

    resolveUpdate({
      staff: { ...agent, firstName: 'Updated', profileVersion: 3 },
      created: true,
    });
    await waitFor(() => {
      expect(onUpdated).toHaveBeenCalledWith(
        expect.objectContaining({ firstName: 'Updated' }),
        true
      );
    });
  });

  it('reloads saved profile on stale-version abort', async () => {
    mockUpdate.mockRejectedValue({
      kind: 'aborted',
      message: 'Staff profile changed',
    });
    mockGetStaff
      .mockResolvedValueOnce({ staff: agent })
      .mockResolvedValueOnce({
        staff: {
          ...agent,
          firstName: 'ServerSide',
          email: 'new@example.com',
          profileVersion: 5,
        },
      });

    render(
      <BusinessAdminEditAgentModal
        staff={agent}
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />
    );
    await waitFor(() => expect(mockGetStaff).toHaveBeenCalled());

    fireEvent.submit(
      screen.getByRole('button', { name: /Save changes/i }).closest('form')!
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('ServerSide')).toBeTruthy();
    });
    expect(screen.getByText(/stale-version abort/i).textContent).toMatch(
      /Review/
    );
  });
});

describe('BusinessAdminAgentStatusModal', () => {
  it('shows deactivate copy and Activate/Deactivate transitions only', async () => {
    const onUpdated = vi.fn();
    mockSetStatus.mockResolvedValue({
      staff: { ...agent, status: 'Inactive', profileVersion: 3 },
      created: true,
    });

    render(
      <BusinessAdminAgentStatusModal
        staff={agent}
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );

    expect(screen.getByText(BA_AGENT_DEACTIVATE_EFFECT_COPY)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Suspend$/i })).toBeNull();

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.submit(
      screen.getByRole('button', { name: /^Deactivate$/i }).closest('form')!
    );

    await waitFor(() => {
      expect(mockSetStatus).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'Inactive',
          expectedProfileVersion: 2,
        })
      );
    });
    expect(onUpdated).toHaveBeenCalled();
  });

  it('offers Activate for Inactive Agents', () => {
    render(
      <BusinessAdminAgentStatusModal
        staff={{ ...agent, status: 'Inactive' }}
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />
    );
    expect(screen.getByRole('button', { name: /^Activate$/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Deactivate$/i })).toBeNull();
  });
});

describe('BusinessAdminResetAgentPasscodeModal', () => {
  it('masks passcode, requires reason, never shows passcode after success', async () => {
    const onReset = vi.fn();
    mockResetPasscode.mockResolvedValue({
      staffId: 'TB-AGT-000001',
      passcodeReset: true,
      profileVersion: 4,
    });

    render(
      <BusinessAdminResetAgentPasscodeModal
        staff={agent}
        onClose={vi.fn()}
        onReset={onReset}
        onUnconfirmed={vi.fn()}
      />
    );

    const passInputs = document.querySelectorAll('input[type="password"]');
    expect(passInputs.length).toBe(2);

    fireEvent.change(passInputs[0], { target: { value: '9876' } });
    fireEvent.change(passInputs[1], { target: { value: '9876' } });
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Forgot passcode' },
    });

    fireEvent.submit(
      screen.getByRole('button', { name: /Reset passcode/i }).closest('form')!
    );

    await waitFor(() => {
      expect(mockResetPasscode).toHaveBeenCalledWith(
        expect.objectContaining({
          newPasscode: '9876',
          reason: 'Forgot passcode',
          expectedProfileVersion: 2,
        })
      );
    });
    expect(onReset).toHaveBeenCalledWith('TB-AGT-000001', 4);
    expect(screen.queryByDisplayValue('9876')).toBeNull();
    expect(document.body.textContent).not.toMatch(/9876/);
  });

  it('shows Result unconfirmed on ambiguous network outcome and blocks blind resubmit', async () => {
    const onUnconfirmed = vi.fn();
    mockResetPasscode.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'network unavailable',
    });
    mockGetStaff.mockResolvedValue({
      staff: { ...agent, profileVersion: 3 },
    });

    render(
      <BusinessAdminResetAgentPasscodeModal
        staff={agent}
        onClose={vi.fn()}
        onReset={vi.fn()}
        onUnconfirmed={onUnconfirmed}
      />
    );

    const passInputs = document.querySelectorAll('input[type="password"]');
    fireEvent.change(passInputs[0], { target: { value: '1111' } });
    fireEvent.change(passInputs[1], { target: { value: '1111' } });
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Reset attempt' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /Reset passcode/i }).closest('form')!
    );

    await waitFor(() => {
      expect(onUnconfirmed).toHaveBeenCalled();
    });
    expect(screen.getByRole('alert').textContent).toMatch(
      /Result unconfirmed/i
    );
    expect(
      screen.queryByRole('button', { name: /Reset passcode/i })
    ).toBeNull();
    expect(document.body.textContent).not.toMatch(/1111/);
  });

  it('discards success after session switch', async () => {
    let resolveReset: (v: unknown) => void = () => undefined;
    mockResetPasscode.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveReset = resolve;
        })
    );
    const onReset = vi.fn();
    const { rerender } = render(
      <BusinessAdminResetAgentPasscodeModal
        staff={agent}
        onClose={vi.fn()}
        onReset={onReset}
        onUnconfirmed={vi.fn()}
      />
    );
    const passInputs = document.querySelectorAll('input[type="password"]');
    fireEvent.change(passInputs[0], { target: { value: '2222' } });
    fireEvent.change(passInputs[1], { target: { value: '2222' } });
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Need reset' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /Reset passcode/i }).closest('form')!
    );
    await waitFor(() => expect(mockResetPasscode).toHaveBeenCalled());

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'ba-uid-2',
      businessId: 'biz-2',
    };
    rerender(
      <BusinessAdminResetAgentPasscodeModal
        staff={agent}
        onClose={vi.fn()}
        onReset={onReset}
        onUnconfirmed={vi.fn()}
      />
    );

    resolveReset({
      staffId: 'TB-AGT-000001',
      passcodeReset: true,
      profileVersion: 9,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(onReset).not.toHaveBeenCalled();
  });
});
