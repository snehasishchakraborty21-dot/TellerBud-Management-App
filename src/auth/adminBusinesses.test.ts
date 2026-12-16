import { describe, expect, it } from 'vitest';
import {
  adminBusinessesErrorMessage,
  isAlreadyAtTargetStatusError,
  isStaleBusinessStatusError,
  mapAdminBusinessDetailsToUi,
  mapAdminBusinessListItemToUi,
  mapAdminBusinessesError,
  reconcileAdminBusinessStatusUpdate,
} from './adminBusinesses';

describe('mapAdminBusiness*ToUi live directory arrays', () => {
  const listItem = {
    businessId: 'TB-BIZ-260701',
    name: 'Step26G Active Directory Biz',
    status: 'Active',
    ownerPublicId: 'TB-BOO-260701',
    ownerName: 'Step26G Owner',
    ownerEmail: 'owner.step26g@emulator.tellerbud.local',
    onboardingApplicationId: null,
    logoInitials: 'SB',
    activatedAt: '2026-12-10T12:00:00.000Z',
    createdAt: '2026-12-01T12:00:00.000Z',
    updatedAt: '2026-12-10T12:00:00.000Z',
  };

  it('initializes optional list arrays so Activity / Top-Ups tabs do not crash', () => {
    const mapped = mapAdminBusinessListItemToUi(listItem);
    expect(mapped.activityLogs).toEqual([]);
    expect(mapped.walletTopUpsList).toEqual([]);
    expect(mapped.recentLedgerEntries).toEqual([]);
    expect(mapped.contextualAgents).toEqual([]);
    expect(mapped.isLiveDirectoryRow).toBe(true);
  });

  it('masks a live directory phone without using the seed list', () => {
    const mapped = mapAdminBusinessDetailsToUi({
      ...listItem,
      registrationNumber: null,
      businessType: null,
      tradingName: null,
      legalBusinessName: null,
      ownerPhone: '+260971111111',
      streetAddress: null,
      city: null,
      operatingCities: [],
      cityLocations: {},
      proposedAgentsCount: null,
      selectedProviders: [],
      onboardingStatus: null,
    });
    expect(mapped.ownerPhone).toBe('+260971111111');
    expect(mapped.ownerPhoneMasked).toBe('+260 97 ••• 1111');
    expect(mapped.isLiveDirectoryRow).toBe(true);
  });

  it('preserves empty activity arrays on details mapping', () => {
    const mapped = mapAdminBusinessDetailsToUi({
      ...listItem,
      registrationNumber: null,
      businessType: null,
      tradingName: null,
      legalBusinessName: null,
      ownerPhone: null,
      streetAddress: null,
      city: null,
      operatingCities: [],
      cityLocations: {},
      proposedAgentsCount: null,
      selectedProviders: [],
      onboardingStatus: null,
    });
    expect(mapped.activityLogs).toEqual([]);
    expect(mapped.walletTopUpsList).toEqual([]);
  });
});

describe('mapAdminBusinessesError', () => {
  it('maps network / timeout codes to ambiguous for reread-before-retry', () => {
    expect(mapAdminBusinessesError({ code: 'functions/unavailable' })).toMatchObject({
      kind: 'ambiguous',
    });
    expect(mapAdminBusinessesError({ code: 'internal' })).toMatchObject({
      kind: 'ambiguous',
    });
    expect(
      mapAdminBusinessesError({ code: 'deadline-exceeded' })
    ).toMatchObject({ kind: 'ambiguous' });
    expect(mapAdminBusinessesError({})).toMatchObject({ kind: 'ambiguous' });
    expect(adminBusinessesErrorMessage('ambiguous')).toMatch(/could not be confirmed/i);
  });

  it('preserves failed-precondition details for already_at_target_status', () => {
    const mapped = mapAdminBusinessesError({
      code: 'functions/failed-precondition',
      message: 'Business is already Suspended.',
      details: {
        reason: 'already_at_target_status',
        businessId: 'TB-BIZ-000001',
        status: 'Suspended',
      },
    });
    expect(mapped.kind).toBe('failed_precondition');
    expect(isAlreadyAtTargetStatusError(mapped)).toBe(true);
  });

  it('detects stale_business_status aborted errors', () => {
    const mapped = mapAdminBusinessesError({
      code: 'aborted',
      message: 'Business status changed since this request was prepared.',
      details: { reason: 'stale_business_status', currentStatus: 'Suspended' },
    });
    expect(isStaleBusinessStatusError(mapped)).toBe(true);
    expect(isAlreadyAtTargetStatusError(mapped)).toBe(false);
  });
});

describe('reconcileAdminBusinessStatusUpdate', () => {
  it('treats reread target status as applied', () => {
    expect(
      reconcileAdminBusinessStatusUpdate({ status: 'Suspended' }, 'Suspended')
    ).toBe('applied');
    expect(
      reconcileAdminBusinessStatusUpdate({ status: 'Active' }, 'Active')
    ).toBe('applied');
  });

  it('treats remaining Active/Suspended/Pending as unchanged', () => {
    expect(
      reconcileAdminBusinessStatusUpdate({ status: 'Active' }, 'Suspended')
    ).toBe('unchanged');
    expect(
      reconcileAdminBusinessStatusUpdate({ status: 'Pending' }, 'Active')
    ).toBe('unchanged');
  });

  it('flags unexpected statuses as conflict', () => {
    expect(
      reconcileAdminBusinessStatusUpdate({ status: 'Unknown' }, 'Active')
    ).toBe('conflict');
  });
});
