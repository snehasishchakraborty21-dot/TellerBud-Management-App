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

vi.mock('../../services/businessOwnerAdminStaffMutateService', () => ({
  updateBusinessAdminStaff: (...args: unknown[]) => mockUpdate(...args),
  setBusinessAdminStaffStatus: (...args: unknown[]) => mockSetStatus(...args),
  resetBusinessAdminStaffPasscode: (...args: unknown[]) =>
    mockResetPasscode(...args),
  reloadBusinessAdminStaff: (...args: unknown[]) => mockReload(...args),
}));

import { OWNER_BUSINESS_ADMIN_DEACTIVATE_EFFECT_COPY } from '../../auth/businessStaff';
import type { BusinessStaffListItem } from '../../types/businessStaff';
import { OwnerBusinessAdminStatusModal } from './OwnerBusinessAdminStatusModal';
import { OwnerEditBusinessAdminModal } from './OwnerEditBusinessAdminModal';
import { OwnerResetBusinessAdminPasscodeModal } from './OwnerResetBusinessAdminPasscodeModal';

const ba: BusinessStaffListItem = {
  staffId: 'TB-BAD-000101',
  firstName: 'Mwape',
  lastName: 'Banda',
  username: 'mwape.banda',
  email: 'mwape@example.com',
  phone: null,
  role: 'business_admin',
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
  mockReload.mockResolvedValue(ba);
});

describe('OwnerEditBusinessAdminModal', () => {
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
      <OwnerEditBusinessAdminModal
        staff={ba}
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );

    await waitFor(() => {
      expect(mockReload).toHaveBeenCalledWith('TB-BAD-000101');
    });

    fireEvent.change(screen.getByDisplayValue('Mwape'), {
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
      staff: { ...ba, firstName: 'Updated', profileVersion: 3 },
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
      .mockResolvedValueOnce(ba)
      .mockResolvedValueOnce({
        ...ba,
        firstName: 'ServerSide',
        email: 'new@example.com',
        profileVersion: 5,
      });

    render(
      <OwnerEditBusinessAdminModal
        staff={ba}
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

describe('OwnerBusinessAdminStatusModal', () => {
  it('shows deactivate copy about BA sign-in and sessions', async () => {
    const onUpdated = vi.fn();
    mockSetStatus.mockResolvedValue({
      staff: { ...ba, status: 'Inactive', profileVersion: 3 },
      created: true,
    });

    render(
      <OwnerBusinessAdminStatusModal
        staff={ba}
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );

    expect(
      screen.getByText(OWNER_BUSINESS_ADMIN_DEACTIVATE_EFFECT_COPY)
    ).toBeTruthy();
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
});

describe('OwnerResetBusinessAdminPasscodeModal', () => {
  it('masks 5–12 digit passcode, requires reason, never shows passcode after success', async () => {
    const onReset = vi.fn();
    mockResetPasscode.mockResolvedValue({
      staffId: 'TB-BAD-000101',
      passcodeReset: true,
      profileVersion: 4,
    });

    render(
      <OwnerResetBusinessAdminPasscodeModal
        staff={ba}
        onClose={vi.fn()}
        onReset={onReset}
        onUnconfirmed={vi.fn()}
      />
    );

    const passInputs = document.querySelectorAll('input[type="password"]');
    expect(passInputs.length).toBe(2);

    fireEvent.change(passInputs[0], { target: { value: '98765' } });
    fireEvent.change(passInputs[1], { target: { value: '98765' } });
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Forgot passcode' },
    });

    fireEvent.submit(
      screen.getByRole('button', { name: /Reset passcode/i }).closest('form')!
    );

    await waitFor(() => {
      expect(mockResetPasscode).toHaveBeenCalledWith(
        expect.objectContaining({
          newPasscode: '98765',
          reason: 'Forgot passcode',
          expectedProfileVersion: 2,
        })
      );
    });
    expect(onReset).toHaveBeenCalledWith('TB-BAD-000101', 4);
    expect(screen.queryByDisplayValue('98765')).toBeNull();
    expect(document.body.textContent).not.toMatch(/98765/);
  });

  it('rejects 4-digit Agent-length passcode in the BA modal', () => {
    render(
      <OwnerResetBusinessAdminPasscodeModal
        staff={ba}
        onClose={vi.fn()}
        onReset={vi.fn()}
        onUnconfirmed={vi.fn()}
      />
    );
    const passInputs = document.querySelectorAll('input[type="password"]');
    fireEvent.change(passInputs[0], { target: { value: '1234' } });
    fireEvent.change(passInputs[1], { target: { value: '1234' } });
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Attempt' },
    });
    expect(
      (
        screen.getByRole('button', {
          name: /Reset passcode/i,
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
  });

  it('shows Result unconfirmed on ambiguous network outcome and blocks blind resubmit', async () => {
    const onUnconfirmed = vi.fn();
    mockResetPasscode.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'network unavailable',
    });
    mockReload.mockResolvedValue({ ...ba, profileVersion: 3 });

    render(
      <OwnerResetBusinessAdminPasscodeModal
        staff={ba}
        onClose={vi.fn()}
        onReset={vi.fn()}
        onUnconfirmed={onUnconfirmed}
      />
    );

    const passInputs = document.querySelectorAll('input[type="password"]');
    fireEvent.change(passInputs[0], { target: { value: '11111' } });
    fireEvent.change(passInputs[1], { target: { value: '11111' } });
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
    expect(document.body.textContent).not.toMatch(/11111/);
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
      <OwnerResetBusinessAdminPasscodeModal
        staff={ba}
        onClose={vi.fn()}
        onReset={onReset}
        onUnconfirmed={vi.fn()}
      />
    );
    const passInputs = document.querySelectorAll('input[type="password"]');
    fireEvent.change(passInputs[0], { target: { value: '22222' } });
    fireEvent.change(passInputs[1], { target: { value: '22222' } });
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
      <OwnerResetBusinessAdminPasscodeModal
        staff={ba}
        onClose={vi.fn()}
        onReset={onReset}
        onUnconfirmed={vi.fn()}
      />
    );

    resolveReset({
      staffId: 'TB-BAD-000101',
      passcodeReset: true,
      profileVersion: 9,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(onReset).not.toHaveBeenCalled();
  });
});
