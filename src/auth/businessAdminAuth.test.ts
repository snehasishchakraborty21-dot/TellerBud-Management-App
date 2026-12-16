import { describe, expect, it } from 'vitest';
import {
  isValidBusinessAdminLoginPasscode,
  mapBusinessAdminAuthError,
  mapBusinessAdminSessionToAuthenticatedUser,
  normalizeBusinessAdminLoginPhone,
  parseBusinessAdminSession,
  parseSignInBusinessAdminResponse,
} from './businessAdminAuth';

describe('parseSignInBusinessAdminResponse', () => {
  it('extracts customToken without requiring other fields', () => {
    expect(
      parseSignInBusinessAdminResponse({ customToken: 'tok_ba_abc' })
    ).toEqual({ customToken: 'tok_ba_abc' });
  });

  it('rejects empty responses', () => {
    expect(() => parseSignInBusinessAdminResponse({})).toThrow();
  });
});

describe('parseBusinessAdminSession', () => {
  it('parses nested admin and business details', () => {
    const session = parseBusinessAdminSession({
      admin: {
        publicBusinessAdminId: 'TB-BAD-000001',
        fullName: 'Mwape Banda',
        email: 'ba@example.com',
        accountStatus: 'Active',
      },
      business: {
        businessId: 'TB-BIZ-000001',
        businessName: 'Lusaka Central Express Agency',
      },
    });

    expect(session.admin.publicBusinessAdminId).toBe('TB-BAD-000001');
    expect(session.business.businessName).toBe(
      'Lusaka Central Express Agency'
    );
  });

  it('accepts the canonical displayName-only session response', () => {
    const session = parseBusinessAdminSession({
      staffId: 'TB-BAD-279101',
      publicBusinessAdminId: 'TB-BAD-279101',
      authUid: 'step27i9-business-admin',
      displayName: 'TEST BusinessAdmin',
      email: 'ba@example.com',
      role: 'business_admin',
      accountStatus: 'Active',
      businessId: 'TB-BIZ-279101',
      businessName: 'TEST Step27I9 Device Business',
      businessStatus: 'Active',
    });

    expect(session.admin.fullName).toBe('TEST BusinessAdmin');
    expect(session.admin.publicBusinessAdminId).toBe('TB-BAD-279101');
    expect(session.business.businessId).toBe('TB-BIZ-279101');
  });

  it('rejects displayName-only sessions that omit required identity or status fields', () => {
    const valid = {
      staffId: 'TB-BAD-279101',
      publicBusinessAdminId: 'TB-BAD-279101',
      displayName: 'TEST BusinessAdmin',
      email: 'ba@example.com',
      role: 'business_admin',
      accountStatus: 'Active',
      businessId: 'TB-BIZ-279101',
      businessName: 'TEST Step27I9 Device Business',
      businessStatus: 'Active',
    };

    expect(() =>
      parseBusinessAdminSession({ ...valid, displayName: '   ' })
    ).toThrow(/incomplete/i);
    expect(() =>
      parseBusinessAdminSession({ ...valid, displayName: 12 })
    ).toThrow(/incomplete/i);
    expect(() =>
      parseBusinessAdminSession({ ...valid, publicBusinessAdminId: '' })
    ).toThrow(/incomplete/i);
    expect(() =>
      parseBusinessAdminSession({ ...valid, staffId: '' })
    ).toThrow(/incomplete/i);
    expect(() =>
      parseBusinessAdminSession({
        ...valid,
        staffId: 'TB-BAD-279102',
      })
    ).toThrow(/incomplete/i);
    expect(() =>
      parseBusinessAdminSession({ ...valid, businessId: '' })
    ).toThrow(/incomplete/i);
    expect(() =>
      parseBusinessAdminSession({ ...valid, role: 'business_owner' })
    ).toThrow(/incomplete/i);
    expect(() =>
      parseBusinessAdminSession({ ...valid, accountStatus: '' })
    ).toThrow(/incomplete/i);
    expect(() =>
      parseBusinessAdminSession({
        ...valid,
        displayName: '',
        fullName: '',
      })
    ).toThrow(/incomplete/i);
  });

  it('rejects inactive or revoked Business Admin sessions', () => {
    expect(() =>
      parseBusinessAdminSession({
        admin: {
          publicBusinessAdminId: 'TB-BAD-000002',
          fullName: 'Inactive Admin',
          email: 'inactive@example.com',
          accountStatus: 'Suspended',
        },
        business: {
          businessId: 'TB-BIZ-000002',
          businessName: 'Ada Agency',
        },
      })
    ).toThrow(/not active/i);
  });
});

describe('mapBusinessAdminSessionToAuthenticatedUser', () => {
  it('maps session fields into AuthenticatedUser with business_admin role only', () => {
    const user = mapBusinessAdminSessionToAuthenticatedUser(
      {
        admin: {
          publicBusinessAdminId: 'TB-BAD-000001',
          fullName: 'Mwape Banda',
          email: 'ba@example.com',
          accountStatus: 'Active',
        },
        business: {
          businessId: 'TB-BIZ-000001',
          businessName: 'Lusaka Central Express Agency',
        },
      },
      'firebase-uid-ba-1'
    );

    expect(user).toMatchObject({
      uid: 'firebase-uid-ba-1',
      role: 'business_admin',
      roleLabel: 'Business Admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
      businessName: 'Lusaka Central Express Agency',
      businessAdminId: 'TB-BAD-000001',
      email: 'ba@example.com',
      fullName: 'Mwape Banda',
    });
    expect(user.businessOwnerId).toBeUndefined();
    expect(user.initials).toBe('MB');
  });
});

describe('normalizeBusinessAdminLoginPhone', () => {
  it('accepts +260 and equivalent local Zambia phone forms', () => {
    expect(normalizeBusinessAdminLoginPhone('+260971000001')).toBe(
      '+260971000001'
    );
    expect(normalizeBusinessAdminLoginPhone('+260 971 000 001')).toBe(
      '+260971000001'
    );
    expect(normalizeBusinessAdminLoginPhone('+260-971-000-001')).toBe(
      '+260971000001'
    );
    expect(normalizeBusinessAdminLoginPhone('0971000001')).toBe(
      '+260971000001'
    );
    expect(normalizeBusinessAdminLoginPhone('097 100 0001')).toBe(
      '+260971000001'
    );
    expect(normalizeBusinessAdminLoginPhone('260971000001')).toBe(
      '+260971000001'
    );
    expect(normalizeBusinessAdminLoginPhone('00260971000001')).toBe(
      '+260971000001'
    );
  });

  it('rejects Business Admin IDs and unsupported phone forms', () => {
    expect(normalizeBusinessAdminLoginPhone('TB-BAD-279101')).toBeNull();
    expect(normalizeBusinessAdminLoginPhone('971000001')).toBeNull();
    expect(normalizeBusinessAdminLoginPhone('+26097100000')).toBeNull();
    expect(normalizeBusinessAdminLoginPhone('+2609710000012')).toBeNull();
    expect(normalizeBusinessAdminLoginPhone('')).toBeNull();
  });

  it('accepts Owner-created 5–12 digit passcodes and keeps leading zeros', () => {
    expect(isValidBusinessAdminLoginPasscode('01234')).toBe(true);
    expect(isValidBusinessAdminLoginPasscode('123456789012')).toBe(true);
    expect(isValidBusinessAdminLoginPasscode('1234')).toBe(false);
    expect(isValidBusinessAdminLoginPasscode('1234567890123')).toBe(false);
    expect(isValidBusinessAdminLoginPasscode('12 345')).toBe(false);
  });
});

describe('mapBusinessAdminAuthError', () => {
  it('maps bad credentials, revoked access, and throttling', () => {
    expect(
      mapBusinessAdminAuthError({ code: 'functions/unauthenticated' })
    ).toMatchObject({ kind: 'invalid_credentials' });
    expect(
      mapBusinessAdminAuthError({ code: 'functions/permission-denied' })
    ).toMatchObject({ kind: 'missing_access' });
    expect(
      mapBusinessAdminAuthError({ code: 'functions/failed-precondition' })
    ).toMatchObject({ kind: 'missing_access' });
    expect(
      mapBusinessAdminAuthError({ code: 'functions/resource-exhausted' })
    ).toMatchObject({ kind: 'throttled' });
  });
});
