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

const mockProvision = vi.fn();

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_admin',
    authSource: 'firebase' as const,
    uid: 'ba-uid-1',
    businessAdminId: 'TB-BAD-000001',
    businessId: 'TB-BIZ-279101',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../../services/businessAdminAgentAuthProvisionService', () => ({
  provisionBusinessAdminAgentAuth: (...args: unknown[]) =>
    mockProvision(...args),
}));

import type { BusinessAdminStaffView } from '../../types/businessAdminStaff';
import { BusinessAdminProvisionAgentModal } from './BusinessAdminProvisionAgentModal';

const agent: BusinessAdminStaffView = {
  staffId: 'TB-AGT-000001',
  firstName: 'Synth',
  lastName: 'Agentprobe',
  role: 'agent',
  status: 'Active',
  storeId: null,
  boothId: null,
  storeName: null,
  boothName: null,
  assignmentVersion: 0,
  profileVersion: 1,
  email: 'synth@example.com',
  phone: null,
  authProvisioned: false,
  createdAt: '2026-12-01T10:00:00.000Z',
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockProvision.mockReset();
});

describe('BusinessAdminProvisionAgentModal', () => {
  it('Cancel closes without calling provisionBusinessAdminAgentAuth', () => {
    const onClose = vi.fn();
    render(
      <BusinessAdminProvisionAgentModal
        staff={agent}
        onClose={onClose}
        onProvisioned={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockProvision).not.toHaveBeenCalled();
  });

  it('confirms once, refreshes with provisioned staff, and blocks duplicate submit', async () => {
    const onProvisioned = vi.fn();
    let resolveProvision: (v: unknown) => void = () => undefined;
    mockProvision.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveProvision = resolve;
        })
    );

    render(
      <BusinessAdminProvisionAgentModal
        staff={agent}
        onClose={vi.fn()}
        onProvisioned={onProvisioned}
      />
    );

    expect(
      screen.getByText(/Owner-created Agent passcode is not changed/i)
    ).toBeTruthy();
    expect(
      screen.getByText(/does not grant Owner, Business Admin, or Super Admin/i)
    ).toBeTruthy();

    const confirm = screen.getByRole('button', {
      name: /Confirm Provision/i,
    });
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await waitFor(() => {
      expect(mockProvision).toHaveBeenCalledTimes(1);
    });
    expect(mockProvision).toHaveBeenCalledWith({ staffId: 'TB-AGT-000001' });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);

    resolveProvision({
      staffId: 'TB-AGT-000001',
      publicAgentId: 'TB-AGT-000001',
      businessId: 'TB-BIZ-279101',
      storeId: null,
      boothId: null,
      authProvisioned: true,
      created: true,
      staff: { ...agent, authProvisioned: true },
    });

    await waitFor(() => {
      expect(onProvisioned).toHaveBeenCalledWith(
        expect.objectContaining({
          staffId: 'TB-AGT-000001',
          authProvisioned: true,
        }),
        true
      );
    });
  });

  it('shows safe error feedback on denied provision', async () => {
    mockProvision.mockRejectedValue({
      kind: 'permission',
      message: 'This account is not authorised to view staff for this Business.',
    });

    render(
      <BusinessAdminProvisionAgentModal
        staff={agent}
        onClose={vi.fn()}
        onProvisioned={vi.fn()}
      />
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Confirm Provision/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText(/not authorised to view staff/i)
      ).toBeTruthy();
    });
  });

  it('does not offer confirm for already-provisioned Agents', () => {
    render(
      <BusinessAdminProvisionAgentModal
        staff={{ ...agent, authProvisioned: true }}
        onClose={vi.fn()}
        onProvisioned={vi.fn()}
      />
    );
    expect(
      (
        screen.getByRole('button', {
          name: /Confirm Provision/i,
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
    expect(
      screen.getByText(/not already Auth-provisioned/i)
    ).toBeTruthy();
  });
});
