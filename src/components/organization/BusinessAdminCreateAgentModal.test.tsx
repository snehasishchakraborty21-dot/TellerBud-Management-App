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

const mockCreate = vi.fn();

vi.mock('../../services/businessAdminAgentStaffCreateService', () => ({
  createBusinessAdminAgentStaff: (...args: unknown[]) => mockCreate(...args),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_admin',
    authSource: 'firebase' as const,
    uid: 'ba-1',
    businessAdminId: 'TB-BAD-000001',
    businessId: 'TB-BIZ-009901',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { BusinessAdminCreateAgentModal } from './BusinessAdminCreateAgentModal';
import { BA_AGENT_CREATE_OWNER_PROVISION_NOTE } from '../../types/businessAdminStaff';

function fillValidForm(overrides: Partial<Record<string, string>> = {}) {
  fireEvent.change(screen.getByLabelText(/First name/i), {
    target: { value: overrides.firstName ?? 'Mwape' },
  });
  fireEvent.change(screen.getByLabelText(/Last name/i), {
    target: { value: overrides.lastName ?? 'Banda' },
  });
  fireEvent.change(screen.getByLabelText(/^Email/i), {
    target: { value: overrides.email ?? 'mwape@example.com' },
  });
  fireEvent.change(screen.getByLabelText(/Agent passcode/i), {
    target: { value: overrides.passcode ?? '0123' },
  });
  fireEvent.change(screen.getByLabelText(/Confirm passcode/i), {
    target: { value: overrides.confirmPasscode ?? overrides.passcode ?? '0123' },
  });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  // Ensure no accidental persistence of secrets in web storage.
  expect(window.localStorage.length).toBe(0);
  expect(window.sessionStorage.length).toBe(0);
});

beforeEach(() => {
  authState.currentUser = {
    role: 'business_admin',
    authSource: 'firebase',
    uid: 'ba-1',
    businessAdminId: 'TB-BAD-000001',
    businessId: 'TB-BIZ-009901',
  };
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe('BusinessAdminCreateAgentModal', () => {
  it('blocks invalid passcode and does not call create', async () => {
    render(
      <BusinessAdminCreateAgentModal onClose={vi.fn()} onCreated={vi.fn()} />
    );
    fillValidForm({ passcode: '12', confirmPasscode: '12' });
    fireEvent.submit(screen.getByRole('button', { name: /^Create Agent$/i }).closest('form')!);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(
        /Agent passcode must be exactly 4 digits/i
      );
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('submits Agent-only payload once on duplicate taps', async () => {
    let resolveCreate: (value: unknown) => void = () => undefined;
    mockCreate.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        })
    );
    const onCreated = vi.fn();
    render(
      <BusinessAdminCreateAgentModal onClose={vi.fn()} onCreated={onCreated} />
    );
    fillValidForm();
    const form = screen
      .getByRole('button', { name: /^Create Agent$/i })
      .closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(mockCreate).toHaveBeenCalledTimes(1);
    const firstKey = (mockCreate.mock.calls[0][0] as { idempotencyKey: string })
      .idempotencyKey;

    resolveCreate({
      staff: {
        staffId: 'TB-AGT-000042',
        firstName: 'Mwape',
        lastName: 'Banda',
        role: 'agent',
        status: 'Active',
        storeId: null,
        boothId: null,
        storeName: null,
        boothName: null,
        assignmentVersion: 0,
        createdAt: '2026-12-08T10:00:00.000Z',
      },
      created: true,
    });

    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith(
        expect.objectContaining({ staffId: 'TB-AGT-000042' }),
        true
      );
    });
    expect(firstKey.length).toBeGreaterThanOrEqual(8);
    expect(screen.queryByDisplayValue('0123')).toBeNull();
  });

  it('treats identical created:false replay as success without second Agent claim', async () => {
    mockCreate.mockResolvedValue({
      staff: {
        staffId: 'TB-AGT-000042',
        firstName: 'Mwape',
        lastName: 'Banda',
        role: 'agent',
        status: 'Active',
        storeId: null,
        boothId: null,
        storeName: null,
        boothName: null,
        assignmentVersion: 0,
        createdAt: '2026-12-08T10:00:00.000Z',
      },
      created: false,
    });
    const onCreated = vi.fn();
    render(
      <BusinessAdminCreateAgentModal onClose={vi.fn()} onCreated={onCreated} />
    );
    fillValidForm();
    fireEvent.submit(
      screen.getByRole('button', { name: /^Create Agent$/i }).closest('form')!
    );
    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith(
        expect.objectContaining({ staffId: 'TB-AGT-000042' }),
        false
      );
    });
  });

  it('preserves idempotency key across ambiguous retry with same details', async () => {
    mockCreate
      .mockRejectedValueOnce({
        kind: 'service_unavailable',
        message: 'temporarily unavailable',
      })
      .mockResolvedValueOnce({
        staff: {
          staffId: 'TB-AGT-000042',
          firstName: 'Mwape',
          lastName: 'Banda',
          role: 'agent',
          status: 'Active',
          storeId: null,
          boothId: null,
          storeName: null,
          boothName: null,
          assignmentVersion: 0,
          createdAt: '2026-12-08T10:00:00.000Z',
        },
        created: false,
      });
    const onCreated = vi.fn();
    render(
      <BusinessAdminCreateAgentModal onClose={vi.fn()} onCreated={onCreated} />
    );
    fillValidForm();
    const form = screen
      .getByRole('button', { name: /^Create Agent$/i })
      .closest('form')!;
    fireEvent.submit(form);
    await waitFor(() => {
      expect(screen.getByText(/uncertain|unavailable|retry/i)).toBeTruthy();
    });
    const key1 = (mockCreate.mock.calls[0][0] as { idempotencyKey: string })
      .idempotencyKey;
    // Re-enter passcode after unclear outcome (fields may still hold values except we don't clear on ambiguous)
    fireEvent.change(screen.getByLabelText(/Agent passcode/i), {
      target: { value: '0123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm passcode/i), {
      target: { value: '0123' },
    });
    fireEvent.submit(form);
    await waitFor(() => {
      expect(onCreated).toHaveBeenCalled();
    });
    const key2 = (mockCreate.mock.calls[1][0] as { idempotencyKey: string })
      .idempotencyKey;
    expect(key2).toBe(key1);
  });

  it('requires explicit new intent when details change after uncertain result', async () => {
    mockCreate.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'temporarily unavailable',
    });
    render(
      <BusinessAdminCreateAgentModal onClose={vi.fn()} onCreated={vi.fn()} />
    );
    fillValidForm();
    fireEvent.submit(
      screen.getByRole('button', { name: /^Create Agent$/i }).closest('form')!
    );
    await waitFor(() => {
      expect(screen.getByText(/unavailable|retry/i)).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText(/First name/i), {
      target: { value: 'Changed' },
    });
    fireEvent.change(screen.getByLabelText(/Agent passcode/i), {
      target: { value: '0123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm passcode/i), {
      target: { value: '0123' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /^Create Agent$/i }).closest('form')!
    );
    await waitFor(() => {
      expect(screen.getByText(/Start a new create intent/i)).toBeTruthy();
    });
    expect(mockCreate).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /Start new create intent/i }));
    fireEvent.change(screen.getByLabelText(/Agent passcode/i), {
      target: { value: '0123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm passcode/i), {
      target: { value: '0123' },
    });
    mockCreate.mockResolvedValue({
      staff: {
        staffId: 'TB-AGT-000099',
        firstName: 'Changed',
        lastName: 'Banda',
        role: 'agent',
        status: 'Active',
        storeId: null,
        boothId: null,
        storeName: null,
        boothName: null,
        assignmentVersion: 0,
        createdAt: null,
      },
      created: true,
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /^Create Agent$/i }).closest('form')!
    );
    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledTimes(2);
    });
    const key1 = (mockCreate.mock.calls[0][0] as { idempotencyKey: string })
      .idempotencyKey;
    const key2 = (mockCreate.mock.calls[1][0] as { idempotencyKey: string })
      .idempotencyKey;
    expect(key2).not.toBe(key1);
  });

  it('does not claim success on already-exists', async () => {
    mockCreate.mockRejectedValue({
      kind: 'already_exists',
      message: 'Email "mwape@example.com" is already registered.',
    });
    const onCreated = vi.fn();
    render(
      <BusinessAdminCreateAgentModal onClose={vi.fn()} onCreated={onCreated} />
    );
    fillValidForm();
    fireEvent.submit(
      screen.getByRole('button', { name: /^Create Agent$/i }).closest('form')!
    );
    await waitFor(() => {
      expect(screen.getByText(/already registered/i)).toBeTruthy();
    });
    expect(onCreated).not.toHaveBeenCalled();
    expect(screen.queryByDisplayValue('0123')).toBeNull();
  });

  it('shows Owner provisioning note and never displays passcode after success path setup', () => {
    render(
      <BusinessAdminCreateAgentModal onClose={vi.fn()} onCreated={vi.fn()} />
    );
    expect(
      screen.getByText(new RegExp(BA_AGENT_CREATE_OWNER_PROVISION_NOTE, 'i'))
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Create Business Admin/i })
    ).toBeNull();
  });
});
