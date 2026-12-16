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

vi.mock('../../services/businessAdminBusinessProfileService', () => ({
  getBusinessAdminBusinessProfile: (...args: unknown[]) => mockGet(...args),
}));

import { BusinessAdminBusinessProfilePanel } from './BusinessAdminBusinessProfilePanel';

const FULL = {
  businessId: 'TB-BIZ-000001',
  businessName: 'Cairo Road Agency',
  accountStatus: 'Active',
  businessType: 'Agency Banking',
  registrationNumber: 'PACRA-100',
  tradingName: 'Cairo Express',
  legalBusinessName: 'Cairo Road Agency Ltd',
  dateRegistered: '2023-01-14T00:00:00.000Z',
  accountCreationDate: '2023-01-15T00:00:00.000Z',
  primaryContactPerson: 'Chileshe Mwamba',
  businessPhone: '+260971234567',
  businessEmail: 'info@cairo.example',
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
  cityLocations: { Lusaka: 'Cairo Road branch' },
  registeredAgentCount: 8,
  ownerPublicId: 'TB-BOO-000001',
  ownerName: 'Chileshe Mwamba',
  ownerPhone: '+260977123456',
  ownerEmail: 'owner@cairo.example',
  ownerContactSource: 'business_record' as const,
  onboardingSnapshotNote:
    'Onboarding details may be older than the current business record.',
  onboardingApplicationId: 'TB-ONA-000001',
  updatedAt: '2026-08-14T12:00:00.000Z',
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockGet.mockResolvedValue({ profile: FULL });
});

describe('BusinessAdminBusinessProfilePanel', () => {
  it('loads profile with onboarding note, Owner source, staff count — no edit controls', async () => {
    render(
      <BusinessAdminBusinessProfilePanel sessionKey="firebase:ba:biz1:uid1" />
    );
    await waitFor(() => {
      expect(screen.getByText('Cairo Road Agency')).toBeTruthy();
    });
    expect(mockGet).toHaveBeenCalled();
    expect(
      screen.getByText(/older than the current business record/i)
    ).toBeTruthy();
    expect(
      screen.getByText(/From the current Business record/i)
    ).toBeTruthy();
    expect(screen.getByText('8')).toBeTruthy();
    expect(
      screen.getByText(/staff count for this Business/i)
    ).toBeTruthy();
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /edit/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /save/i })).toBeNull();
  });

  it('shows nested Owner public ID, name, and email on the read-only view', async () => {
    render(
      <BusinessAdminBusinessProfilePanel sessionKey="firebase:ba:biz1:uid1" />
    );
    await waitFor(() => {
      expect(screen.getByText('TB-BOO-000001')).toBeTruthy();
    });
    expect(screen.getAllByText('Chileshe Mwamba').length).toBeGreaterThan(0);
    expect(screen.getByText('owner@cairo.example')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /edit/i })).toBeNull();
  });

  it('shows Unavailable for allowed null Owner name and email', async () => {
    mockGet.mockResolvedValueOnce({
      profile: {
        ...FULL,
        ownerPublicId: 'TB-BOO-000001',
        ownerName: null,
        ownerPhone: null,
        ownerEmail: null,
      },
    });
    render(
      <BusinessAdminBusinessProfilePanel sessionKey="firebase:ba:biz1:uid1" />
    );
    await waitFor(() => {
      expect(screen.getByText('TB-BOO-000001')).toBeTruthy();
    });
    expect(screen.getByText('Owner name').parentElement?.textContent).toMatch(
      /Unavailable/
    );
    expect(screen.getByText('Owner email').parentElement?.textContent).toMatch(
      /Unavailable/
    );
    expect(screen.queryByRole('button', { name: /edit/i })).toBeNull();
  });

  it('shows the unavailable state for an invalid nested Owner response', async () => {
    mockGet.mockRejectedValueOnce({
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminBusinessProfile response.',
    });
    render(
      <BusinessAdminBusinessProfilePanel sessionKey="firebase:ba:biz1:uid1" />
    );
    await waitFor(() => {
      expect(screen.getByText(/Business Profile unavailable/i)).toBeTruthy();
    });
    expect(
      screen.getByText('Invalid getBusinessAdminBusinessProfile response.')
    ).toBeTruthy();
    expect(screen.queryByText('Cairo Road Agency')).toBeNull();
    expect(screen.queryByText('Flat Owner')).toBeNull();
    expect(screen.queryByRole('button', { name: /edit/i })).toBeNull();
  });

  it('shows loading then error Retry; soft Refresh keeps profile on error', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockGet.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    render(
      <BusinessAdminBusinessProfilePanel sessionKey="firebase:ba:biz1:uid1" />
    );
    expect(screen.getByText(/Loading Business Profile/i)).toBeTruthy();
    resolveFirst({ profile: FULL });
    await waitFor(() => {
      expect(screen.getByText('Cairo Road Agency')).toBeTruthy();
    });

    mockGet.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Business Profile is temporarily unavailable.',
    });
    fireEvent.click(screen.getByRole('button', { name: /Refresh/i }));
    await waitFor(() => {
      expect(screen.getByText(/Latest refresh failed/i)).toBeTruthy();
    });
    expect(screen.getByText('Cairo Road Agency')).toBeTruthy();

    cleanup();
    mockGet.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Business Profile is temporarily unavailable.',
    });
    render(
      <BusinessAdminBusinessProfilePanel sessionKey="firebase:ba:biz1:uid1" />
    );
    await waitFor(() => {
      expect(screen.getByText(/Business Profile unavailable/i)).toBeTruthy();
    });
    mockGet.mockResolvedValueOnce({ profile: FULL });
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    await waitFor(() => {
      expect(screen.getByText('Cairo Road Agency')).toBeTruthy();
    });
  });

  it('clears previous session profile on sessionKey change', async () => {
    const { rerender } = render(
      <BusinessAdminBusinessProfilePanel sessionKey="firebase:ba:biz1:uid1" />
    );
    await waitFor(() => {
      expect(screen.getByText('Cairo Road Agency')).toBeTruthy();
    });

    mockGet.mockResolvedValueOnce({
      profile: {
        ...FULL,
        businessId: 'TB-BIZ-000099',
        businessName: 'Switched Agency',
      },
    });
    rerender(
      <BusinessAdminBusinessProfilePanel sessionKey="firebase:ba:biz99:uid2" />
    );
    await waitFor(() => {
      expect(screen.getByText('Switched Agency')).toBeTruthy();
    });
    expect(screen.queryByText('Cairo Road Agency')).toBeNull();
  });

  it('ignores stale response after session switch', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockGet.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    const { rerender } = render(
      <BusinessAdminBusinessProfilePanel sessionKey="session-a" />
    );
    mockGet.mockResolvedValueOnce({
      profile: { ...FULL, businessName: 'Session B Agency' },
    });
    rerender(<BusinessAdminBusinessProfilePanel sessionKey="session-b" />);
    await waitFor(() => {
      expect(screen.getByText('Session B Agency')).toBeTruthy();
    });
    resolveFirst({
      profile: { ...FULL, businessName: 'Stale Session A' },
    });
    await waitFor(() => {
      expect(screen.getByText('Session B Agency')).toBeTruthy();
    });
    expect(screen.queryByText('Stale Session A')).toBeNull();
  });
});
