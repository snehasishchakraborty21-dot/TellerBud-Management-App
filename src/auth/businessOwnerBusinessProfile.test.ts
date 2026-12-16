import { describe, expect, it } from 'vitest';
import {
  addressContactSourceLabel,
  buildOwnerProfileChanges,
  formatOwnerProfileField,
  ownerContactSourceLabel,
  ownerProfileFormFromView,
  parseBusinessOwnerBusinessProfileView,
  parseGetBusinessOwnerBusinessProfileResponse,
  reconcileOwnerProfileUpdate,
  validateOwnerProfileDraft,
} from './businessOwnerBusinessProfile';
import type { BusinessOwnerBusinessProfileView } from '../types/businessOwnerBusinessProfile';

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
    alternativePhone: '+260966111222',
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
    ownerPublicId: 'TB-BOO-000001',
    ownerName: 'Chileshe Mwamba',
    ownerPhone: '+260977123456',
    ownerEmail: 'owner@cairo.example',
    ownerContactSource: 'business_record',
    addressContactSource: 'business_record',
    onboardingSnapshotNote:
      'Onboarding details may be older than the current business record.',
    onboardingApplicationId: 'TB-ONA-000001',
    profileRevision: 3,
    profileUpdatedAt: '2026-08-14T12:00:00.000Z',
    updatedAt: '2026-08-14T12:00:00.000Z',
    privateSecret: 'secret',
    ...overrides,
  };
}

describe('parseBusinessOwnerBusinessProfileView', () => {
  it('parses a full profile including revision  and addressContactSource', () => {
    const profile = parseBusinessOwnerBusinessProfileView(sampleProfile());
    expect(profile).not.toBeNull();
    expect(profile!.profileRevision).toBe(3);
    expect(profile!.profileUpdatedAt).toBe('2026-08-14T12:00:00.000Z');
    expect(profile!.addressContactSource).toBe('business_record');
    expect(profile!.alternativePhone).toBe('+260966111222');
    expect(profile).not.toHaveProperty('privateSecret');
  });

  it('defaults missing profileRevision to initial 0', () => {
    const profile = parseBusinessOwnerBusinessProfileView(
      sampleProfile({ profileRevision: undefined, profileUpdatedAt: null })
    );
    expect(profile!.profileRevision).toBe(0);
    expect(profile!.profileUpdatedAt).toBeNull();
  });

  it('keeps sparse nullables and labels address/owner sources', () => {
    const sparse = parseBusinessOwnerBusinessProfileView(
      sampleProfile({
        primaryContactPerson: null,
        businessPhone: null,
        businessEmail: null,
        alternativePhone: null,
        streetAddress: null,
        area: null,
        city: null,
        province: null,
        country: null,
        operatingCurrency: null,
        timeZone: null,
        logoUrl: null,
        addressContactSource: 'onboarding_snapshot',
        ownerContactSource: 'onboarding_snapshot',
        profileRevision: 0,
      })
    );
    expect(formatOwnerProfileField(sparse!.businessPhone)).toBe('Unavailable');
    expect(addressContactSourceLabel(sparse!.addressContactSource)).toMatch(
      /onboarding snapshot/i
    );
    expect(addressContactSourceLabel(sparse!.addressContactSource)).toMatch(
      /not edited by this save/i
    );
    expect(ownerContactSourceLabel(sparse!.ownerContactSource)).toMatch(
      /onboarding snapshot/i
    );
  });

  it('rejects unmappable get payloads', () => {
    expect(parseBusinessOwnerBusinessProfileView(null)).toBeNull();
    expect(
      parseBusinessOwnerBusinessProfileView(
        sampleProfile({ businessId: 'BIZ-LUS-001' })
      )
    ).toBeNull();
    expect(() =>
      parseGetBusinessOwnerBusinessProfileResponse({ profile: null })
    ).toThrow();
  });
});

describe('Owner profile change building and validation', () => {
  it('sends only changed allowlisted fields and explicit null clears', () => {
    const view = parseBusinessOwnerBusinessProfileView(
      sampleProfile({ profileRevision: 0 })
    ) as BusinessOwnerBusinessProfileView;
    const pristine = ownerProfileFormFromView(view);
    const draft = {
      ...pristine,
      businessEmail: '',
      city: 'Ndola',
      alternativePhone: '',
    };
    const changes = buildOwnerProfileChanges(pristine, draft);
    expect(changes).toEqual({
      businessEmail: null,
      city: 'Ndola',
      alternativePhone: null,
    });
    expect(changes).not.toHaveProperty('primaryContactPerson');
    expect(changes).not.toHaveProperty('logoUrl');
  });

  it('normalizes phones and validates email/phone formats', () => {
    const errors = validateOwnerProfileDraft({
      primaryContactPerson: 'A',
      businessPhone: '0971234567',
      businessEmail: 'not-an-email',
      alternativePhone: '+26096',
      streetAddress: 'Plot 1',
      area: 'CBD',
      city: 'Lusaka',
      province: 'Lusaka',
    });
    expect(errors.businessEmail).toMatch(/valid email/i);
    expect(errors.alternativePhone).toMatch(/\+260/i);

    const okPhone = validateOwnerProfileDraft({
      primaryContactPerson: 'A',
      businessPhone: '0971234567',
      businessEmail: 'ok@example.com',
      alternativePhone: '',
      streetAddress: 'Plot 1',
      area: 'CBD',
      city: 'Lusaka',
      province: 'Lusaka',
    });
    expect(okPhone.businessPhone).toBeUndefined();

    const changes = buildOwnerProfileChanges(
      {
        primaryContactPerson: 'A',
        businessPhone: '+260971234567',
        businessEmail: 'ok@example.com',
        alternativePhone: '',
        streetAddress: 'Plot 1',
        area: 'CBD',
        city: 'Lusaka',
        province: 'Lusaka',
      },
      {
        primaryContactPerson: 'A',
        businessPhone: '0977654321',
        businessEmail: 'ok@example.com',
        alternativePhone: '',
        streetAddress: 'Plot 1',
        area: 'CBD',
        city: 'Lusaka',
        province: 'Lusaka',
      }
    );
    expect(changes.businessPhone).toBe('+260977654321');
  });

  it('reconciles ambiguous updates only when revision advances and fields match', () => {
    const previous = parseBusinessOwnerBusinessProfileView(
      sampleProfile({ profileRevision: 0, city: 'Lusaka' })
    ) as BusinessOwnerBusinessProfileView;
    const matched = parseBusinessOwnerBusinessProfileView(
      sampleProfile({
        profileRevision: 1,
        city: 'Ndola',
        addressContactSource: 'business_record',
      })
    ) as BusinessOwnerBusinessProfileView;
    expect(
      reconcileOwnerProfileUpdate(previous, matched, { city: 'Ndola' })
    ).toBe(true);
    expect(
      reconcileOwnerProfileUpdate(previous, matched, {
        city: 'Ndola',
        area: null,
      })
    ).toBe(false);
    const sameRev = parseBusinessOwnerBusinessProfileView(
      sampleProfile({ profileRevision: 0, city: 'Ndola' })
    ) as BusinessOwnerBusinessProfileView;
    expect(
      reconcileOwnerProfileUpdate(previous, sameRev, { city: 'Ndola' })
    ).toBe(false);
  });
});
