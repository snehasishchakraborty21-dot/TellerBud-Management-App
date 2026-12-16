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
const mockReload = vi.fn();

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner',
    authSource: 'firebase' as const,
    uid: 'owner-uid-1',
    businessOwnerId: 'TB-BO-000001',
    businessId: 'biz-1',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../../services/businessAgentStaffMutateService', () => ({
  updateBusinessAgentStaff: (...args: unknown[]) => mockUpdate(...args),
  setBusinessAgentStaffStatus: (...args: unknown[]) => mockSetStatus(...args),
  resetBusinessAgentStaffPasscode: (...args: unknown[]) =>
    mockResetPasscode(...args),
  reloadBusinessAgentStaff: (...args: unknown[]) => mockReload(...args),
}));

import { OWNER_AGENT_DEACTIVATE_EFFECT_COPY } from '../../auth/businessStaff';
import type { BusinessStaffListItem } from '../../types/businessStaff';
import { OwnerAgentStatusModal } from './OwnerAgentStatusModal';
import { OwnerEditAgentModal } from './OwnerEditAgentModal';
import { OwnerResetAgentPasscodeModal } from './OwnerResetAgentPasscodeModal';

const agent: BusinessStaffListItem = {
  staffId: 'TB-AGT-000001',
  firstName: 'Synth',
  lastName: 'BoothAgent',
  username: 'synth.agent',
  email: 'synth@example.com',
  phone: null,
  role: 'agent',
  status: 'Active',
  storeId: null,
  boothId: null,
  assignmentVersion: 0,
  profileVersion: 2,
  passcodeSet: true,
  authProvisioned: false,
  createdAt: '2026-12-01T10:00:00.000Z',
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.currentUser = {
    role: 'business_owner',
    authSource: 'firebase',
    uid: 'owner-uid-1',
    businessOwnerId: 'TB-BO-000001',
    businessId: 'biz-1',
  };
});

beforeEach(() => {
  mockReload.mockResolvedValue(agent);
});

describe('OwnerEditAgentModal', () => {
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
      <OwnerEditAgentModal
        staff={agent}
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );

    await waitFor(() => {
      expect(mockReload).toHaveBeenCalledWith('TB-AGT-000001');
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
    mockReload
      .mockResolvedValueOnce(agent)
      .mockResolvedValueOnce({
        ...agent,
        firstName: 'ServerSide',
        email: 'new@example.com',
        profileVersion: 5,
      });

    render(
      <OwnerEditAgentModal
        staff={agent}
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />
    );
    await waitFor(() => expect(mockReload).toHaveBeenCalled());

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

describe('OwnerAgentStatusModal', () => {
  it('shows deactivate copy and Activate/Deactivate transitions only', async () => {
    const onUpdated = vi.fn();
    mockSetStatus.mockResolvedValue({
      staff: { ...agent, status: 'Inactive', profileVersion: 3 },
      created: true,
    });

    render(
      <OwnerAgentStatusModal
        staff={agent}
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );

    expect(screen.getByText(OWNER_AGENT_DEACTIVATE_EFFECT_COPY)).toBeTruthy();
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
      <OwnerAgentStatusModal
        staff={{ ...agent, status: 'Inactive' }}
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />
    );
    expect(screen.getByRole('button', { name: /^Activate$/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Deactivate$/i })).toBeNull();
  });
});

describe('OwnerResetAgentPasscodeModal', () => {
  it('masks passcode, requires reason, never shows passcode after success', async () => {
    const onReset = vi.fn();
    mockResetPasscode.mockResolvedValue({
      staffId: 'TB-AGT-000001',
      passcodeReset: true,
      profileVersion: 4,
    });

    render(
      <OwnerResetAgentPasscodeModal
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
    mockReload.mockResolvedValue({ ...agent, profileVersion: 3 });

    render(
      <OwnerResetAgentPasscodeModal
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
      <OwnerResetAgentPasscodeModal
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
      uid: 'owner-uid-2',
      businessId: 'biz-2',
    };
    rerender(
      <OwnerResetAgentPasscodeModal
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
