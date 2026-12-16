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

const mockGet = vi.fn();
const mockUpdateWithReconcile = vi.fn();

vi.mock('../../services/businessOwnerBusinessProfileService', () => ({
  getBusinessOwnerBusinessProfile: (...args: unknown[]) => mockGet(...args),
  updateBusinessOwnerBusinessProfileWithReconcile: (...args: unknown[]) =>
    mockUpdateWithReconcile(...args),
}));

import { BusinessOwnerBusinessProfileEditPanel } from './BusinessOwnerBusinessProfileEditPanel';

const BASE = {
  businessId: 'TB-BIZ-000001',
  businessName: 'Cairo Road Agency',
  accountStatus: 'Active',
  businessType: 'Agency Banking',
  registrationNumber: 'PACRA-100',
  tradingName: null,
  legalBusinessName: null,
  dateRegistered: null,
  accountCreationDate: null,
  primaryContactPerson: 'Chileshe Mwamba',
  businessPhone: '+260971234567',
  businessEmail: 'info@cairo.example',
  alternativePhone: '+260966111222',
  streetAddress: 'Plot 1',
  area: 'CBD',
  city: 'Lusaka',
  province: 'Lusaka Province',
  country: 'Zambia',
  operatingCurrency: 'ZMW',
  timeZone: 'Africa/Lusaka',
  logoUrl: null,
  logoInitials: 'CR',
  operatingCities: ['Lusaka'],
  cityLocations: { Lusaka: 'Main' },
  registeredAgentCount: 8,
  ownerPublicId: 'TB-BOO-000001',
  ownerName: 'Owner',
  ownerPhone: null,
  ownerEmail: null,
  ownerContactSource: 'business_record' as const,
  addressContactSource: 'business_record' as const,
  onboardingSnapshotNote: null,
  onboardingApplicationId: null,
  profileRevision: 0,
  profileUpdatedAt: null,
  updatedAt: null,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockGet.mockResolvedValue({ profile: BASE });
});

describe('BusinessOwnerBusinessProfileEditPanel', () => {
  it('loads revision 0 and saves partial changes only', async () => {
    const onSaved = vi.fn();
    mockUpdateWithReconcile.mockResolvedValue({
      kind: 'updated',
      profile: {
        ...BASE,
        profileRevision: 1,
        city: 'Ndola',
        profileUpdatedAt: '2026-12-08T12:00:00.000Z',
        addressContactSource: 'business_record',
      },
    });

    render(
      <BusinessOwnerBusinessProfileEditPanel
        sessionKey="firebase:owner:biz1:uid1"
        onCancel={() => undefined}
        onSaved={onSaved}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Expected revision 0/i)).toBeTruthy();
    });
    expect(screen.getByText(/Read-only identity/i)).toBeTruthy();
    expect(screen.queryByText(/Upload Logo/i)).toBeNull();

    fireEvent.change(screen.getByLabelText(/City/i), {
      target: { value: 'Ndola' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(mockUpdateWithReconcile).toHaveBeenCalledWith(
        {
          expectedRevision: 0,
          changes: { city: 'Ndola' },
        },
        expect.objectContaining({ profileRevision: 0 })
      );
    });
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(
        expect.objectContaining({ profileRevision: 1, city: 'Ndola' })
      );
    });
  });

  it('validates phone/email and supports explicit clears', async () => {
    const onSaved = vi.fn();
    mockUpdateWithReconcile.mockResolvedValue({
      kind: 'updated',
      profile: {
        ...BASE,
        profileRevision: 1,
        alternativePhone: null,
        businessEmail: null,
      },
    });
    render(
      <BusinessOwnerBusinessProfileEditPanel
        sessionKey="firebase:owner:biz1:uid1"
        onCancel={() => undefined}
        onSaved={onSaved}
      />
    );
    await waitFor(() => {
      expect(screen.getByLabelText(/Business email/i)).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/Business email/i), {
      target: { value: 'bad' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));
    await waitFor(() => {
      expect(screen.getByText(/valid email/i)).toBeTruthy();
    });
    expect(mockUpdateWithReconcile).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Business email/i), {
      target: { value: '' },
    });
    fireEvent.change(screen.getByLabelText(/Alternate phone/i), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));
    await waitFor(() => {
      expect(mockUpdateWithReconcile).toHaveBeenCalledWith(
        {
          expectedRevision: 0,
          changes: {
            businessEmail: null,
            alternativePhone: null,
          },
        },
        expect.anything()
      );
    });
  });

  it('keeps draft on stale revision and locks save after unconfirmed result', async () => {
    mockUpdateWithReconcile.mockResolvedValueOnce({
      kind: 'aborted',
      error: {
        kind: 'aborted',
        message: 'Business Profile was updated elsewhere.',
      },
      latest: {
        ...BASE,
        profileRevision: 4,
        city: 'Kitwe',
        primaryContactPerson: 'Server Person',
      },
    });

    render(
      <BusinessOwnerBusinessProfileEditPanel
        sessionKey="firebase:owner:biz1:uid1"
        onCancel={() => undefined}
        onSaved={() => undefined}
      />
    );
    await waitFor(() => {
      expect(screen.getByDisplayValue('Lusaka')).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/City/i), {
      target: { value: 'Ndola' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(screen.getByText(/updated elsewhere/i)).toBeTruthy();
    });
    expect(screen.getByDisplayValue('Ndola')).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /Current saved values/i })
    ).toBeTruthy();
    expect(screen.getByText(/Kitwe/)).toBeTruthy();
    expect(screen.getByText(/Expected revision 4/i)).toBeTruthy();

    cleanup();
    mockGet.mockResolvedValue({ profile: BASE });
    mockUpdateWithReconcile.mockResolvedValueOnce({
      kind: 'unconfirmed',
      error: {
        kind: 'service_unavailable',
        message: 'The save result could not be confirmed.',
      },
      latest: BASE,
    });
    render(
      <BusinessOwnerBusinessProfileEditPanel
        sessionKey="firebase:owner:biz1:uid1"
        onCancel={() => undefined}
        onSaved={() => undefined}
      />
    );
    await waitFor(() => {
      expect(screen.getByDisplayValue('Lusaka')).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText(/City/i), {
      target: { value: 'Ndola' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));
    await waitFor(() => {
      expect(screen.getByText(/could not be confirmed/i)).toBeTruthy();
    });
    const saveBtn = screen.getByRole('button', { name: /^Save$/i });
    expect((saveBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it('prevents duplicate submit while saving and discards stale session responses', async () => {
    let resolveUpdate: (value: unknown) => void = () => undefined;
    mockUpdateWithReconcile.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveUpdate = resolve;
        })
    );
    const onSaved = vi.fn();
    const { rerender } = render(
      <BusinessOwnerBusinessProfileEditPanel
        sessionKey="session-a"
        onCancel={() => undefined}
        onSaved={onSaved}
      />
    );
    await waitFor(() => {
      expect(screen.getByDisplayValue('Lusaka')).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText(/City/i), {
      target: { value: 'Ndola' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));
    await waitFor(() => {
      expect(mockUpdateWithReconcile).toHaveBeenCalledTimes(1);
    });
    fireEvent.click(screen.getByRole('button', { name: /Saving/i }));
    expect(mockUpdateWithReconcile).toHaveBeenCalledTimes(1);

    mockGet.mockResolvedValueOnce({
      profile: { ...BASE, businessName: 'Session B Agency', city: 'Livingstone' },
    });
    rerender(
      <BusinessOwnerBusinessProfileEditPanel
        sessionKey="session-b"
        onCancel={() => undefined}
        onSaved={onSaved}
      />
    );
    await waitFor(() => {
      expect(screen.getByText('TB-BIZ-000001')).toBeTruthy();
      expect(screen.getByDisplayValue('Livingstone')).toBeTruthy();
    });
    resolveUpdate({
      kind: 'updated',
      profile: { ...BASE, profileRevision: 9, city: 'Stale' },
    });
    await waitFor(() => {
      expect(onSaved).not.toHaveBeenCalled();
    });
    expect(screen.queryByDisplayValue('Stale')).toBeNull();
  });
});
