import { describe, expect, it } from 'vitest';
import {
  baOwnerContactSourceLabel,
  formatBaProfileField,
  parseBusinessAdminBusinessProfileView,
  parseGetBusinessAdminBusinessProfileResponse,
} from './businessAdminBusinessProfile';

function sampleProfile(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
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
    streetAddress: 'Plot 1 Cairo Road',
    area: 'CBD',
    city: 'Lusaka',
    province: 'Lusaka Province',
    country: 'Zambia',
    operatingCurrency: 'ZMW',
    timeZone: 'Africa/Lusaka',
    logoUrl: 'https://cdn.example/logo.png',
    logoInitials: 'CR',
    operatingCities: ['Lusaka', 'Ndola'],
    cityLocations: {
      Lusaka: 'Cairo Road branch',
      Ndola: 'Broadway kiosk',
    },
    registeredAgentCount: 8,
    owner: {
      ownerPublicId: 'TB-BOO-000001',
      ownerName: 'Chileshe Mwamba',
      ownerEmail: 'owner@cairo.example',
      accountRole: 'business_owner',
    },
    ownerPublicId: 'TB-BOO-FLAT',
    ownerName: 'Flat Owner',
    ownerPhone: '+260977123456',
    ownerEmail: 'flat@cairo.example',
    ownerContactSource: 'business_record',
    onboardingSnapshotNote:
      'Onboarding details may be older than the current business record.',
    onboardingApplicationId: 'TB-ONA-000001',
    updatedAt: '2026-08-14T12:00:00.000Z',
    privateSecret: 'secret',
    ...overrides,
  };
}

describe('parseBusinessAdminBusinessProfileView', () => {
  it('parses a full profile without inventing private fields', () => {
    const profile = parseBusinessAdminBusinessProfileView(sampleProfile());
    expect(profile).not.toBeNull();
    expect(profile!.businessId).toBe('TB-BIZ-000001');
    expect(profile!.registeredAgentCount).toBe(8);
    expect(profile!.operatingCities).toEqual(['Lusaka', 'Ndola']);
    expect(profile!.cityLocations.Lusaka).toBe('Cairo Road branch');
    expect(profile!.ownerContactSource).toBe('business_record');
    expect(profile!.ownerPublicId).toBe('TB-BOO-000001');
    expect(profile!.ownerName).toBe('Chileshe Mwamba');
    expect(profile!.ownerEmail).toBe('owner@cairo.example');
    expect(profile!.ownerPhone).toBeNull();
    expect(profile!.ownerName).not.toBe('Flat Owner');
    expect(profile!.onboardingSnapshotNote).toMatch(/older than the current/i);
    expect(profile).not.toHaveProperty('privateSecret');
    expect(JSON.stringify(profile)).not.toMatch(/secret/i);
  });

  it('keeps sparse nullables as Unavailable-ready nulls — never invents ZMW/timezone/logo', () => {
    const sparse = parseBusinessAdminBusinessProfileView(
      sampleProfile({
        businessType: null,
        registrationNumber: '',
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
        registeredAgentCount: null,
        owner: null,
        ownerContactSource: 'unavailable',
        onboardingSnapshotNote: null,
        onboardingApplicationId: null,
        updatedAt: null,
      })
    );
    expect(sparse).not.toBeNull();
    expect(formatBaProfileField(sparse!.businessPhone)).toBe('Unavailable');
    expect(formatBaProfileField(sparse!.operatingCurrency)).toBe('Unavailable');
    expect(formatBaProfileField(sparse!.timeZone)).toBe('Unavailable');
    expect(formatBaProfileField(sparse!.logoUrl)).toBe('Unavailable');
    expect(formatBaProfileField(sparse!.registeredAgentCount)).toBe(
      'Unavailable'
    );
    expect(sparse!.operatingCities).toEqual([]);
    expect(sparse!.ownerPublicId).toBeNull();
    expect(sparse!.ownerName).toBeNull();
    expect(sparse!.ownerEmail).toBeNull();
    expect(sparse!.ownerPhone).toBeNull();
    expect(baOwnerContactSourceLabel(sparse!.ownerContactSource)).toMatch(
      /unavailable/i
    );
  });

  it('respects ownerContactSource variations and onboarding note', () => {
    const fromOnboarding = parseBusinessAdminBusinessProfileView(
      sampleProfile({
        ownerContactSource: 'onboarding_snapshot',
        onboardingSnapshotNote: 'Snapshot note from server.',
      })
    );
    expect(fromOnboarding!.ownerContactSource).toBe('onboarding_snapshot');
    expect(baOwnerContactSourceLabel(fromOnboarding!.ownerContactSource)).toMatch(
      /onboarding snapshot/i
    );
    expect(fromOnboarding!.onboardingSnapshotNote).toBe(
      'Snapshot note from server.'
    );

    const unknownSource = parseBusinessAdminBusinessProfileView(
      sampleProfile({ ownerContactSource: 'invented' })
    );
    expect(unknownSource!.ownerContactSource).toBe('unavailable');
  });

  it('keeps allowed null Owner name and email on a nested Owner', () => {
    const profile = parseBusinessAdminBusinessProfileView(
      sampleProfile({
        owner: {
          ownerPublicId: 'TB-BOO-000001',
          ownerName: null,
          ownerEmail: null,
          accountRole: 'business_owner',
        },
      })
    );
    expect(profile).not.toBeNull();
    expect(profile!.ownerPublicId).toBe('TB-BOO-000001');
    expect(profile!.ownerName).toBeNull();
    expect(profile!.ownerEmail).toBeNull();
    expect(formatBaProfileField(profile!.ownerName)).toBe('Unavailable');
    expect(formatBaProfileField(profile!.ownerEmail)).toBe('Unavailable');
  });

  it('rejects a missing or malformed nested Owner without using flat Owner fields', () => {
    expect(
      parseBusinessAdminBusinessProfileView(
        sampleProfile({ owner: undefined })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminBusinessProfileView(sampleProfile({ owner: 'TB-BOO-000001' }))
    ).toBeNull();
    expect(
      parseBusinessAdminBusinessProfileView(
        sampleProfile({
          owner: {
            ownerName: 'Chileshe Mwamba',
            ownerEmail: 'owner@cairo.example',
          },
        })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminBusinessProfileView(
        sampleProfile({
          owner: {
            ownerPublicId: '   ',
            ownerName: 'Chileshe Mwamba',
            ownerEmail: 'owner@cairo.example',
          },
        })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminBusinessProfileView(
        sampleProfile({
          owner: {
            ownerPublicId: 'TB-BOO-000001',
            ownerName: 42,
            ownerEmail: 'owner@cairo.example',
          },
        })
      )
    ).toBeNull();
    expect(
      parseBusinessAdminBusinessProfileView(
        sampleProfile({
          owner: {
            ownerPublicId: 'TB-BOO-000001',
            ownerName: 'Chileshe Mwamba',
            ownerEmail: { value: 'owner@cairo.example' },
          },
        })
      )
    ).toBeNull();
    expect(() =>
      parseGetBusinessAdminBusinessProfileResponse({
        profile: sampleProfile({ owner: [] }),
      })
    ).toThrow();
  });

  it('rejects unmappable get payloads', () => {
    expect(parseBusinessAdminBusinessProfileView(null)).toBeNull();
    expect(
      parseBusinessAdminBusinessProfileView(
        sampleProfile({ businessId: 'BIZ-LUS-001' })
      )
    ).toBeNull();
    expect(() =>
      parseGetBusinessAdminBusinessProfileResponse({ profile: null })
    ).toThrow();
  });
});
