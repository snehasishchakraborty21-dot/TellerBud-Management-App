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
import { MemoryRouter } from 'react-router-dom';

const mockGet = vi.fn();

vi.mock('../../services/businessOwnerBusinessProfileService', () => ({
  getBusinessOwnerBusinessProfile: (...args: unknown[]) => mockGet(...args),
}));

import { BusinessOwnerBusinessProfilePanel } from './BusinessOwnerBusinessProfilePanel';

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
  cityLocations: { Lusaka: 'Cairo Road branch' },
  registeredAgentCount: 8,
  ownerPublicId: 'TB-BOO-000001',
  ownerName: 'Chileshe Mwamba',
  ownerPhone: '+260977123456',
  ownerEmail: 'owner@cairo.example',
  ownerContactSource: 'business_record' as const,
  addressContactSource: 'business_record' as const,
  onboardingSnapshotNote:
    'Onboarding details may be older than the current business record.',
  onboardingApplicationId: 'TB-ONA-000001',
  profileRevision: 2,
  profileUpdatedAt: '2026-08-14T12:00:00.000Z',
  updatedAt: '2026-08-14T12:00:00.000Z',
};

function renderPanel(sessionKey = 'firebase:owner:biz1:uid1') {
  return render(
    <MemoryRouter initialEntries={['/business-owner/people/business-profile']}>
      <BusinessOwnerBusinessProfilePanel sessionKey={sessionKey} />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockGet.mockResolvedValue({ profile: FULL });
});

describe('BusinessOwnerBusinessProfilePanel', () => {
  it('loads complete profile with revision, address source, Edit control', async () => {
    renderPanel();
    await waitFor(() => {
      expect(screen.getByText('Cairo Road Agency')).toBeTruthy();
    });
    expect(mockGet).toHaveBeenCalled();
    expect(screen.getByText('2')).toBeTruthy();
    expect(
      screen.getByText(/Contact & address from the saved Business record/i)
    ).toBeTruthy();
    expect(
      screen.getByText(/From the current Business record/i)
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Edit$/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /save/i })).toBeNull();
  });

  it('shows sparse Unavailable fields and onboarding address source label', async () => {
    mockGet.mockResolvedValueOnce({
      profile: {
        ...FULL,
        primaryContactPerson: null,
        businessPhone: null,
        businessEmail: null,
        alternativePhone: null,
        area: null,
        province: null,
        country: null,
        operatingCurrency: null,
        timeZone: null,
        logoUrl: null,
        addressContactSource: 'onboarding_snapshot',
        ownerContactSource: 'onboarding_snapshot',
      },
    });
    renderPanel();
    await waitFor(() => {
      expect(screen.getByText('Cairo Road Agency')).toBeTruthy();
    });
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(4);
    expect(
      screen.getByText(/onboarding snapshot \(onboarding records are not edited/i)
    ).toBeTruthy();
  });

  it('shows loading then error Retry; soft Refresh keeps profile on error', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockGet.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    renderPanel();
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
  });

  it('clears previous session profile on sessionKey change', async () => {
    const { rerender } = render(
      <MemoryRouter>
        <BusinessOwnerBusinessProfilePanel sessionKey="firebase:owner:biz1:uid1" />
      </MemoryRouter>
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
      <MemoryRouter>
        <BusinessOwnerBusinessProfilePanel sessionKey="firebase:owner:biz99:uid2" />
      </MemoryRouter>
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
      <MemoryRouter>
        <BusinessOwnerBusinessProfilePanel sessionKey="session-a" />
      </MemoryRouter>
    );
    mockGet.mockResolvedValueOnce({
      profile: { ...FULL, businessName: 'Session B Agency' },
    });
    rerender(
      <MemoryRouter>
        <BusinessOwnerBusinessProfilePanel sessionKey="session-b" />
      </MemoryRouter>
    );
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
