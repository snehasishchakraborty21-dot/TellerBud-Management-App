import { describe, expect, it } from 'vitest';
import {
  applyWebsitePrefillToTabletDraft,
  buildEditableDraftPatch,
  buildLiveExecutiveTabletDraft,
  emptyTabletDraft,
  mapServerDraftToTabletDraft,
  parseGetBusinessOnboardingExecutiveAssignmentResponse,
} from './businessOnboardingExecutive';
import type { BusinessOnboardingExecutiveWebsiteSummary } from '../types/businessOnboardingExecutive';

const appointment = {
  executiveId: 'TB-EMP-000010',
  executiveName: 'Field Executive',
  scheduledOnboardingDate: '2026-12-12T08:00:00.000Z',
  assignedAt: '2026-12-11T10:00:00.000Z',
  status: 'Scheduled',
};

/** Approved + assigned website snapshot — field shapes only; no invented PII. */
const approvedWebsite: BusinessOnboardingExecutiveWebsiteSummary = {
  ownerFullName: 'AB',
  businessName: 'ASCO Global Solutions',
  email: 'owner@example.com',
  phone: '+260970000001',
  operatingCities: ['Lusaka'],
  cityLocations: { Lusaka: 'Cairo Road' },
  numberOfAgents: 4,
  selectedProviders: ['Airtel Money', 'MTN Mobile Money'],
  submittedAt: '2026-12-01T12:00:00.000Z',
  additionalInformation: null,
};

describe('Executive assignment allowlist + Step 1 prefill', () => {
  it('parses businessId and websiteData from an approved assignment response', () => {
    const parsed = parseGetBusinessOnboardingExecutiveAssignmentResponse({
      applicationId: 'V893uCTlD5iOkkk0Om0A',
      status: 'Onboarding in Progress',
      appointment,
      correctionNotes: null,
      businessId: 'TB-BIZ-000042',
      businessOwnerId: 'TB-BOO-000042',
      websiteData: approvedWebsite,
    });

    expect(parsed.businessId).toBe('TB-BIZ-000042');
    expect(parsed.businessOwnerId).toBe('TB-BOO-000042');
    expect(parsed.websiteData.businessName).toBe('ASCO Global Solutions');
    expect(parsed.websiteData.ownerFullName).toBe('AB');
    expect(parsed.websiteData.operatingCities).toEqual(['Lusaka']);
    expect(parsed.websiteData.numberOfAgents).toBe(4);
    expect(parsed.websiteData.email).toBe('owner@example.com');
    expect(parsed.websiteData.phone).toBe('+260970000001');
  });

  it('tolerates legacy assignment payloads without websiteData/businessId', () => {
    const parsed = parseGetBusinessOnboardingExecutiveAssignmentResponse({
      applicationId: 'legacy-app-1',
      status: 'Onboarding in Progress',
      appointment,
      correctionNotes: null,
    });
    expect(parsed.businessId).toBeNull();
    expect(parsed.businessOwnerId).toBeNull();
    expect(parsed.websiteData.businessName).toBeNull();
    expect(parsed.websiteData.operatingCities).toEqual([]);
    expect(parsed.websiteData.numberOfAgents).toBeNull();
  });

  it('prefills Step 1 from website when the server draft is empty', () => {
    const draft = buildLiveExecutiveTabletDraft({
      serverDraft: {},
      websiteData: approvedWebsite,
    });

    expect(draft.legalBusinessName).toBe('ASCO Global Solutions');
    expect(draft.ownerFullLegalName).toBe('AB');
    expect(draft.businessContactPhone).toBe('+260970000001');
    expect(draft.ownerPhone).toBe('+260970000001');
    expect(draft.businessEmailAddress).toBe('owner@example.com');
    expect(draft.ownerEmail).toBe('owner@example.com');
    expect(draft.operatingCities).toEqual(['Lusaka']);
    expect(draft.cityLocations).toEqual({ Lusaka: 'Cairo Road' });
    expect(draft.numberOfAgents).toBe(4);
    // emptyTabletDraft alone would leave agents at 1
    expect(emptyTabletDraft().numberOfAgents).toBe(1);
  });

  it('on reload, non-empty draft fields win over website snapshot', () => {
    const draft = buildLiveExecutiveTabletDraft({
      serverDraft: {
        legalBusinessName: 'Corrected Legal Name',
        ownerFullLegalName: 'Corrected Owner',
        numberOfAgents: 2,
        operatingCities: ['Ndola'],
        businessContactPhone: '+260971111111',
        businessEmailAddress: 'corrected@example.com',
      },
      websiteData: approvedWebsite,
      savedAt: '2026-12-11T12:00:00.000Z',
    });

    expect(draft.legalBusinessName).toBe('Corrected Legal Name');
    expect(draft.ownerFullLegalName).toBe('Corrected Owner');
    expect(draft.numberOfAgents).toBe(2);
    expect(draft.operatingCities).toEqual(['Ndola']);
    expect(draft.businessContactPhone).toBe('+260971111111');
    expect(draft.businessEmailAddress).toBe('corrected@example.com');
    // blanks still fill from website (owner phone/email were not in the saved draft)
    expect(draft.ownerPhone).toBe('+260970000001');
    expect(draft.ownerEmail).toBe('owner@example.com');
    expect(draft.lastSavedAt).toBe('2026-12-11T12:00:00.000Z');
  });

  it('does not invent missing website values when draft and website are empty', () => {
    const draft = buildLiveExecutiveTabletDraft({
      serverDraft: {},
      websiteData: {
        ownerFullName: null,
        businessName: null,
        email: null,
        phone: null,
        operatingCities: [],
        cityLocations: {},
        numberOfAgents: null,
        selectedProviders: [],
        submittedAt: null,
        additionalInformation: null,
      },
    });

    expect(draft.legalBusinessName).toBe('');
    expect(draft.ownerFullLegalName).toBe('');
    expect(draft.businessContactPhone).toBe('');
    expect(draft.businessEmailAddress).toBe('');
    expect(draft.operatingCities).toEqual([]);
    expect(draft.numberOfAgents).toBe(1);
  });

  it('mapServerDraftToTabletDraft alone leaves blanks for empty draft (regression)', () => {
    const mapped = mapServerDraftToTabletDraft({});
    expect(mapped.legalBusinessName).toBe('');
    expect(mapped.ownerFullLegalName).toBe('');
    expect(mapped.numberOfAgents).toBe(1);
  });

  it('applyWebsitePrefill never overwrites a non-empty draft string', () => {
    const base = emptyTabletDraft({
      legalBusinessName: 'Already Set',
      businessEmailAddress: 'kept@example.com',
    });
    const next = applyWebsitePrefillToTabletDraft(base, approvedWebsite, {
      numberOfAgentsUnset: true,
    });
    expect(next.legalBusinessName).toBe('Already Set');
    expect(next.businessEmailAddress).toBe('kept@example.com');
    expect(next.ownerFullLegalName).toBe('AB');
    expect(next.numberOfAgents).toBe(4);
  });
});

describe('buildEditableDraftPatch progressive Step 1 save', () => {
  it('omits empty pacraRegistrationNumber and other blank progressive fields', () => {
    const draft = buildLiveExecutiveTabletDraft({
      serverDraft: {},
      websiteData: approvedWebsite,
    });
    expect(draft.pacraRegistrationNumber).toBe('');
    expect(draft.ownerNrcNumber).toBe('');
    // Website city location may prefill primaryBusinessAddress; PACRA stays blank.

    const patch = buildEditableDraftPatch(draft);

    expect(patch.pacraRegistrationNumber).toBeUndefined();
    expect(patch.ownerNrcNumber).toBeUndefined();
    expect(patch.businessRegistrationDate).toBeUndefined();
    expect(patch.ownerDateOfBirth).toBeUndefined();
    expect(patch.ownerResidentialAddress).toBeUndefined();
    expect(patch.ownerPosition).toBeUndefined();
    expect(patch.legalBusinessName).toBe('ASCO Global Solutions');
    expect(patch.ownerFullLegalName).toBe('AB');
    expect(patch.businessContactPhone).toBe('+260970000001');
    expect(patch.ownerPhone).toBe('+260970000001');
    expect(patch.operatingCities).toEqual(['Lusaka']);
    expect(patch.cityLocations).toEqual({ Lusaka: 'Cairo Road' });
    expect(patch.numberOfAgents).toBe(4);
    expect(patch.businessType).toBe('Private Limited Company (PLC)');
    expect(patch.currentStep).toBe(1);
  });

  it('includes pacraRegistrationNumber once the Executive enters it (Step 2 partial save)', () => {
    const draft = buildLiveExecutiveTabletDraft({
      serverDraft: {},
      websiteData: approvedWebsite,
    });
    draft.pacraRegistrationNumber = 'PACRA/123456';
    draft.primaryBusinessAddress = 'Cairo Road, Lusaka';
    draft.currentStep = 2;

    const patch = buildEditableDraftPatch(draft);
    expect(patch.pacraRegistrationNumber).toBe('PACRA/123456');
    expect(patch.primaryBusinessAddress).toBe('Cairo Road, Lusaka');
    expect(patch.currentStep).toBe(2);
  });

  it('reload mapping leaves blank PACRA until saved on server', () => {
    const draft = buildLiveExecutiveTabletDraft({
      serverDraft: {
        legalBusinessName: 'ASCO Global Solutions',
        ownerFullLegalName: 'AB',
        // pacra intentionally absent on first partial save
      },
      websiteData: approvedWebsite,
    });
    expect(draft.pacraRegistrationNumber).toBe('');
    expect(buildEditableDraftPatch(draft).pacraRegistrationNumber).toBeUndefined();
  });

  it('includes empty clearable fields so intentional clears are not preserved server-side', () => {
    const draft = buildLiveExecutiveTabletDraft({
      serverDraft: {
        operationalNotes: 'Remove me',
        selectedProviders: ['Airtel'],
        operatingCities: ['Lusaka'],
        cityLocations: { Lusaka: 'Cairo Road' },
      },
      websiteData: approvedWebsite,
    });
    draft.operationalNotes = '';
    draft.selectedProviders = [];
    draft.operatingCities = [];
    draft.cityLocations = {};

    const patch = buildEditableDraftPatch(draft);
    expect(patch.operationalNotes).toBe('');
    expect(patch.selectedProviders).toEqual([]);
    expect(patch.operatingCities).toEqual([]);
    expect(patch.cityLocations).toEqual({});
    // Required-text blanks still omitted (backend rejects empty PACRA on draft save)
    expect(patch.pacraRegistrationNumber).toBeUndefined();
  });
});
