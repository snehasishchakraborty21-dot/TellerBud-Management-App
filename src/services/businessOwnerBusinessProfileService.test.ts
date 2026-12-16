import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockCallable,
  mockHttpsCallable,
  mockGetFirebaseAuth,
  mockGetFirebaseFunctions,
  mockIsFirebaseClientConfigured,
} = vi.hoisted(() => {
  const mockCallable = vi.fn();
  const mockHttpsCallable = vi.fn(
    (_functions: unknown, _name: string) => mockCallable
  );
  const mockGetFirebaseAuth = vi.fn(() => ({
    currentUser: { uid: 'owner-uid' },
  }));
  const mockGetFirebaseFunctions = vi.fn(() => ({ region: 'us-central1' }));
  const mockIsFirebaseClientConfigured = vi.fn(() => true);
  return {
    mockCallable,
    mockHttpsCallable,
    mockGetFirebaseAuth,
    mockGetFirebaseFunctions,
    mockIsFirebaseClientConfigured,
  };
});

vi.mock('firebase/functions', () => ({
  httpsCallable: mockHttpsCallable,
}));

vi.mock('../lib/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
  getFirebaseFunctions: () => mockGetFirebaseFunctions(),
  isFirebaseClientConfigured: () => mockIsFirebaseClientConfigured(),
}));

import {
  getBusinessOwnerBusinessProfile,
  updateBusinessOwnerBusinessProfile,
  updateBusinessOwnerBusinessProfileWithReconcile,
} from './businessOwnerBusinessProfileService';

const PROFILE = {
  businessId: 'TB-BIZ-000001',
  businessName: 'Cairo Road Agency',
  accountStatus: 'Active',
  businessType: null,
  registrationNumber: null,
  tradingName: null,
  legalBusinessName: null,
  dateRegistered: null,
  accountCreationDate: null,
  primaryContactPerson: 'Chileshe',
  businessPhone: '+260971234567',
  businessEmail: 'info@cairo.example',
  alternativePhone: null,
  streetAddress: 'Plot 1',
  area: 'CBD',
  city: 'Lusaka',
  province: 'Lusaka Province',
  country: null,
  operatingCurrency: null,
  timeZone: null,
  logoUrl: null,
  logoInitials: null,
  operatingCities: [],
  cityLocations: {},
  registeredAgentCount: 3,
  ownerPublicId: null,
  ownerName: null,
  ownerPhone: null,
  ownerEmail: null,
  ownerContactSource: 'unavailable',
  addressContactSource: 'business_record',
  onboardingSnapshotNote: null,
  onboardingApplicationId: null,
  profileRevision: 0,
  profileUpdatedAt: null,
  updatedAt: null,
};

describe('businessOwnerBusinessProfileService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'owner-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('gets and updates with Owner-only callables — never BA/SA/mock names', async () => {
    mockCallable.mockResolvedValueOnce({ data: { profile: PROFILE } });
    const got = await getBusinessOwnerBusinessProfile();
    expect(got.profile.profileRevision).toBe(0);

    mockCallable.mockResolvedValueOnce({
      data: {
        profile: {
          ...PROFILE,
          profileRevision: 1,
          city: 'Ndola',
          profileUpdatedAt: '2026-12-08T10:00:00.000Z',
        },
      },
    });
    const updated = await updateBusinessOwnerBusinessProfile({
      expectedRevision: 0,
      changes: { city: 'Ndola' },
    });
    expect(updated.profile.profileRevision).toBe(1);
    expect(updated.profile.city).toBe('Ndola');

    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names).toContain('getBusinessOwnerBusinessProfile');
    expect(names).toContain('updateBusinessOwnerBusinessProfile');
    expect(names).not.toContain('getBusinessAdminBusinessProfile');
    expect(names).not.toContain('updateBusinessProfile');
    expect(names).not.toContain('getAdminBusiness');
    expect(mockCallable.mock.calls[0][0]).toEqual({});
    expect(mockCallable.mock.calls[1][0]).toEqual({
      expectedRevision: 0,
      changes: { city: 'Ndola' },
    });
  });

  it('rejects empty changes and unsigned sessions', async () => {
    await expect(
      updateBusinessOwnerBusinessProfile({
        expectedRevision: 0,
        changes: {},
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    mockGetFirebaseAuth.mockReturnValue({ currentUser: null });
    await expect(getBusinessOwnerBusinessProfile()).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
  });

  it('maps aborted stale revision and reconciles ambiguous success', async () => {
    mockCallable.mockRejectedValueOnce({
      code: 'functions/aborted',
      message: 'stale revision',
    });
    mockCallable.mockResolvedValueOnce({
      data: {
        profile: { ...PROFILE, profileRevision: 2, city: 'Kitwe' },
      },
    });
    const aborted = await updateBusinessOwnerBusinessProfileWithReconcile(
      { expectedRevision: 0, changes: { city: 'Ndola' } },
      PROFILE as never
    );
    expect(aborted.kind).toBe('aborted');
    if (aborted.kind === 'aborted') {
      expect(aborted.latest?.profileRevision).toBe(2);
      expect(aborted.latest?.city).toBe('Kitwe');
    }

    mockCallable.mockRejectedValueOnce({
      code: 'functions/unavailable',
      message: 'network',
    });
    mockCallable.mockResolvedValueOnce({
      data: {
        profile: {
          ...PROFILE,
          profileRevision: 1,
          city: 'Ndola',
          addressContactSource: 'business_record',
        },
      },
    });
    const reconciled = await updateBusinessOwnerBusinessProfileWithReconcile(
      { expectedRevision: 0, changes: { city: 'Ndola' } },
      PROFILE as never
    );
    expect(reconciled.kind).toBe('updated');
    if (reconciled.kind === 'updated') {
      expect(reconciled.profile.city).toBe('Ndola');
    }

    mockCallable.mockRejectedValueOnce({
      code: 'functions/unavailable',
      message: 'network',
    });
    mockCallable.mockResolvedValueOnce({
      data: { profile: { ...PROFILE, profileRevision: 0, city: 'Lusaka' } },
    });
    const unconfirmed = await updateBusinessOwnerBusinessProfileWithReconcile(
      { expectedRevision: 0, changes: { city: 'Ndola' } },
      PROFILE as never
    );
    expect(unconfirmed.kind).toBe('unconfirmed');
  });
});
