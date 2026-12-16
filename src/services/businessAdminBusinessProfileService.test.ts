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
    currentUser: { uid: 'ba-uid' },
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

import { getBusinessAdminBusinessProfile } from './businessAdminBusinessProfileService';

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
  primaryContactPerson: null,
  businessPhone: null,
  businessEmail: null,
  streetAddress: null,
  area: null,
  city: null,
  province: null,
  country: null,
  operatingCurrency: null,
  timeZone: null,
  logoUrl: null,
  logoInitials: null,
  operatingCities: [],
  cityLocations: {},
  registeredAgentCount: 3,
  owner: null,
  ownerContactSource: 'unavailable',
  onboardingSnapshotNote: null,
  onboardingApplicationId: null,
  updatedAt: null,
};

describe('businessAdminBusinessProfileService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'ba-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('calls getBusinessAdminBusinessProfile with empty payload — never Owner/SA/mock names', async () => {
    mockCallable.mockResolvedValue({ data: { profile: PROFILE } });
    const res = await getBusinessAdminBusinessProfile();
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessAdminBusinessProfile'
    );
    expect(mockCallable).toHaveBeenCalledWith({});
    expect(res.profile.businessId).toBe('TB-BIZ-000001');
    expect(res.profile.registeredAgentCount).toBe(3);
    expect(res.profile.ownerPublicId).toBeNull();
    expect(res.profile.ownerName).toBeNull();
    expect(res.profile.ownerEmail).toBeNull();

    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names).not.toContain('getBusinessOwnerBusinessProfile');
    expect(names).not.toContain('updateBusinessProfile');
    expect(names).not.toContain('getAdminBusiness');
    expect(names).not.toContain('getBusinessProfile');
  });

  it('reads Owner public ID, name, and email from nested profile.owner', async () => {
    mockCallable.mockResolvedValue({
      data: {
        profile: {
          ...PROFILE,
          owner: {
            ownerPublicId: 'TB-BOO-000001',
            ownerName: 'Cairo Owner',
            ownerEmail: 'owner@cairo.example',
            accountRole: 'business_owner',
          },
          ownerPublicId: 'TB-BOO-FLAT',
          ownerName: 'Flat Owner',
          ownerEmail: 'flat@cairo.example',
          ownerContactSource: 'business_record',
        },
      },
    });
    const res = await getBusinessAdminBusinessProfile();
    expect(res.profile.ownerPublicId).toBe('TB-BOO-000001');
    expect(res.profile.ownerName).toBe('Cairo Owner');
    expect(res.profile.ownerEmail).toBe('owner@cairo.example');
    expect(res.profile.ownerPhone).toBeNull();
  });

  it('keeps allowed null Owner name and email from nested profile.owner', async () => {
    mockCallable.mockResolvedValue({
      data: {
        profile: {
          ...PROFILE,
          owner: {
            ownerPublicId: 'TB-BOO-000001',
            ownerName: null,
            ownerEmail: null,
            accountRole: 'business_owner',
          },
        },
      },
    });
    const res = await getBusinessAdminBusinessProfile();
    expect(res.profile.ownerPublicId).toBe('TB-BOO-000001');
    expect(res.profile.ownerName).toBeNull();
    expect(res.profile.ownerEmail).toBeNull();
  });

  it('rejects a malformed nested Owner instead of inventing Owner details', async () => {
    mockCallable.mockResolvedValue({
      data: {
        profile: {
          ...PROFILE,
          owner: {
            ownerName: 'Invented Owner',
            ownerEmail: 'invented@cairo.example',
          },
          ownerPublicId: 'TB-BOO-FLAT',
          ownerName: 'Flat Owner',
          ownerEmail: 'flat@cairo.example',
        },
      },
    });
    await expect(getBusinessAdminBusinessProfile()).rejects.toMatchObject({
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminBusinessProfile response.',
    });
  });

  it('requires a signed-in session', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: null });
    await expect(getBusinessAdminBusinessProfile()).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });
});
