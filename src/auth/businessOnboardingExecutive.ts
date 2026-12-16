import { TELLERBUD_ROLE_CLAIM } from './superAdminAuth';
import type {
  BusinessOnboardingExecutiveAppointment,
  BusinessOnboardingExecutiveError,
  BusinessOnboardingExecutiveErrorKind,
  BusinessOnboardingExecutiveWebsiteSummary,
  GetBusinessOnboardingDraftResponse,
  GetBusinessOnboardingExecutiveAssignmentResponse,
  ListMyBusinessOnboardingAssignmentsResponse,
  MyBusinessOnboardingAssignmentListItem,
  SaveBusinessOnboardingDraftResponse,
  SubmitBusinessOnboardingForActivationResponse,
} from '../types/businessOnboardingExecutive';
import {
  DEFAULT_MY_ASSIGNMENTS_PAGE_SIZE,
  MAX_MY_ASSIGNMENTS_PAGE_SIZE,
} from '../types/businessOnboardingExecutive';
import type { DigitalOnboardingDraft, BusinessLegalType } from '../types/businessOnboarding';

export const EXECUTIVE_CLAIM_VALUE = 'executive' as const;

/** Editable draft keys accepted by saveBusinessOnboardingDraft. */
export const EDITABLE_DRAFT_FIELD_KEYS = [
  'currentStep',
  'legalBusinessName',
  'tradingName',
  'pacraRegistrationNumber',
  'businessRegistrationDate',
  'businessType',
  'primaryBusinessAddress',
  'operatingCities',
  'cityLocations',
  'numberOfAgents',
  'selectedProviders',
  'businessContactPhone',
  'businessEmailAddress',
  'ownerFullLegalName',
  'ownerNrcNumber',
  'ownerDateOfBirth',
  'ownerResidentialAddress',
  'ownerPhone',
  'ownerEmail',
  'ownerPosition',
  'proposedStoresCount',
  'proposedBoothsCount',
  'operationalNotes',
] as const;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function isExecutiveRoleClaim(claims: Record<string, unknown>): boolean {
  return claims[TELLERBUD_ROLE_CLAIM] === EXECUTIVE_CLAIM_VALUE;
}

export function businessOnboardingExecutiveErrorMessage(
  kind: BusinessOnboardingExecutiveErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a Firebase Executive before opening this tablet assignment.';
    case 'permission':
      return 'This account is not authorised as an assigned Executive for this application.';
    case 'not_found':
      return 'Assignment not found for this Executive session.';
    case 'failed_precondition':
      return 'This application cannot be edited or submitted in its current status. Refresh and review.';
    case 'aborted':
      return 'Draft was updated elsewhere. Refresh to load the latest revision before saving again.';
    case 'invalid_argument':
      return 'Invalid Executive tablet request. Check the application id and draft fields.';
    case 'service_unavailable':
      return 'Executive onboarding is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to complete the Executive tablet action right now. Please try again.';
  }
}

export function mapBusinessOnboardingExecutiveError(
  err: unknown
): BusinessOnboardingExecutiveError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOnboardingExecutiveError).message === 'string'
  ) {
    return err as BusinessOnboardingExecutiveError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const messageFromServer =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';
  const normalized = code.replace(/^functions\//, '');

  const kindMap: Record<string, BusinessOnboardingExecutiveErrorKind> = {
    unauthenticated: 'unauthenticated',
    'permission-denied': 'permission',
    'not-found': 'not_found',
    aborted: 'aborted',
    'failed-precondition': 'failed_precondition',
    'invalid-argument': 'invalid_argument',
    unavailable: 'service_unavailable',
    internal: 'service_unavailable',
    'deadline-exceeded': 'service_unavailable',
    'resource-exhausted': 'service_unavailable',
  };

  const kind = kindMap[normalized] || 'unknown';
  return {
    kind,
    code: normalized || code || undefined,
    message:
      messageFromServer ||
      businessOnboardingExecutiveErrorMessage(
        kind === 'unknown' ? 'unknown' : kind
      ),
  };
}

function parseAppointment(
  value: unknown
): BusinessOnboardingExecutiveAppointment {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Assignment response was missing appointment details.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  const executiveId = asTrimmedString(root.executiveId);
  const executiveName = asTrimmedString(root.executiveName);
  const scheduledOnboardingDate = asTrimmedString(root.scheduledOnboardingDate);
  const assignedAt = asTrimmedString(root.assignedAt);
  const status = asTrimmedString(root.status);
  if (
    !executiveId ||
    !executiveName ||
    !scheduledOnboardingDate ||
    !assignedAt ||
    !status
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Assignment appointment fields were incomplete.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  const appointment: BusinessOnboardingExecutiveAppointment = {
    executiveId,
    executiveName,
    scheduledOnboardingDate,
    assignedAt,
    status,
  };
  const notes = asTrimmedString(root.appointmentNotes);
  if (notes) appointment.appointmentNotes = notes;
  return appointment;
}

export function clampMyAssignmentsPageSize(pageSize?: number): number {
  if (
    typeof pageSize !== 'number' ||
    !Number.isSafeInteger(pageSize) ||
    pageSize < 1
  ) {
    return DEFAULT_MY_ASSIGNMENTS_PAGE_SIZE;
  }
  return Math.min(pageSize, MAX_MY_ASSIGNMENTS_PAGE_SIZE);
}

function parseMyAssignmentListItem(
  value: unknown
): MyBusinessOnboardingAssignmentListItem {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'My Assignments response contained an invalid entry.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  const applicationId = asTrimmedString(root.applicationId);
  const status = asTrimmedString(root.status);
  const scheduledOnboardingDate = asTrimmedString(root.scheduledOnboardingDate);
  const appointmentStatus = asTrimmedString(root.appointmentStatus);
  const assignedAt = asTrimmedString(root.assignedAt);
  if (
    !applicationId ||
    !status ||
    !scheduledOnboardingDate ||
    !appointmentStatus ||
    !assignedAt
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'My Assignments entry was missing required fields.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  const businessIdRaw = root.businessId;
  const businessNameRaw = root.businessName;
  const businessId =
    businessIdRaw === null || businessIdRaw === undefined
      ? null
      : asTrimmedString(businessIdRaw) || null;
  const businessName =
    businessNameRaw === null || businessNameRaw === undefined
      ? null
      : asTrimmedString(businessNameRaw) || null;
  return {
    applicationId,
    status,
    businessId,
    businessName,
    scheduledOnboardingDate,
    appointmentStatus,
    assignedAt,
  };
}

export function parseListMyBusinessOnboardingAssignmentsResponse(
  data: unknown
): ListMyBusinessOnboardingAssignmentsResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty My Assignments response from onboarding service.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  if (!Array.isArray(root.assignments)) {
    throw {
      kind: 'service_unavailable',
      message: 'My Assignments response was missing assignments.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  const assignments = root.assignments.map(parseMyAssignmentListItem);
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { assignments, nextPageToken };
}

function emptyExecutiveWebsiteSummary(): BusinessOnboardingExecutiveWebsiteSummary {
  return {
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
  };
}

function asNullableTrimmed(value: unknown): string | null {
  const trimmed = asTrimmedString(value);
  return trimmed || null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
}

function asStringRecord(value: unknown): Record<string, string> {
  const root = asRecord(value);
  if (!root) return {};
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(root)) {
    if (typeof raw === 'string' && raw.trim()) {
      out[key] = raw.trim();
    }
  }
  return out;
}

function asNullableNonNegativeInt(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return Math.trunc(value);
}

/** Parses allowlisted website snapshot; missing payload → empty summary. */
export function parseExecutiveAssignmentWebsiteData(
  value: unknown
): BusinessOnboardingExecutiveWebsiteSummary {
  const root = asRecord(value);
  if (!root) return emptyExecutiveWebsiteSummary();
  return {
    ownerFullName: asNullableTrimmed(root.ownerFullName),
    businessName: asNullableTrimmed(root.businessName),
    email: asNullableTrimmed(root.email),
    phone: asNullableTrimmed(root.phone),
    operatingCities: asStringArray(root.operatingCities),
    cityLocations: asStringRecord(root.cityLocations),
    numberOfAgents: asNullableNonNegativeInt(root.numberOfAgents),
    selectedProviders: asStringArray(root.selectedProviders),
    submittedAt: asNullableTrimmed(root.submittedAt),
    additionalInformation: asNullableTrimmed(root.additionalInformation),
  };
}

export function parseGetBusinessOnboardingExecutiveAssignmentResponse(
  data: unknown
): GetBusinessOnboardingExecutiveAssignmentResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty Executive assignment response.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  const applicationId = asTrimmedString(root.applicationId);
  const status = asTrimmedString(root.status);
  if (!applicationId || !status) {
    throw {
      kind: 'service_unavailable',
      message: 'Executive assignment response was missing required fields.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  const notesRaw = root.correctionNotes;
  const correctionNotes =
    notesRaw === null || notesRaw === undefined
      ? null
      : asTrimmedString(notesRaw) || null;
  const businessIdRaw = root.businessId;
  const businessId =
    businessIdRaw === null || businessIdRaw === undefined
      ? null
      : asTrimmedString(businessIdRaw) || null;
  const businessOwnerIdRaw = root.businessOwnerId;
  const businessOwnerId =
    businessOwnerIdRaw === null || businessOwnerIdRaw === undefined
      ? null
      : asTrimmedString(businessOwnerIdRaw) || null;
  return {
    applicationId,
    status,
    appointment: parseAppointment(root.appointment),
    correctionNotes,
    businessId,
    businessOwnerId,
    websiteData: parseExecutiveAssignmentWebsiteData(root.websiteData),
  };
}

export function parseGetBusinessOnboardingDraftResponse(
  data: unknown
): GetBusinessOnboardingDraftResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty Executive draft response.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  const applicationId = asTrimmedString(root.applicationId);
  const revision =
    typeof root.revision === 'number' && Number.isSafeInteger(root.revision)
      ? root.revision
      : NaN;
  if (!applicationId || !Number.isFinite(revision) || revision < 0) {
    throw {
      kind: 'service_unavailable',
      message: 'Executive draft response was missing required fields.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  const savedAt =
    root.savedAt === null || root.savedAt === undefined
      ? null
      : asTrimmedString(root.savedAt) || null;
  const draft = asRecord(root.draft) ?? {};
  return { applicationId, revision, savedAt, draft };
}

export function parseSaveBusinessOnboardingDraftResponse(
  data: unknown
): SaveBusinessOnboardingDraftResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty draft-save response.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  const applicationId = asTrimmedString(root.applicationId);
  const revision =
    typeof root.revision === 'number' && Number.isSafeInteger(root.revision)
      ? root.revision
      : NaN;
  const savedAt = asTrimmedString(root.savedAt);
  if (!applicationId || !Number.isFinite(revision) || !savedAt) {
    throw {
      kind: 'service_unavailable',
      message: 'Draft-save response was missing required fields.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  return { applicationId, revision, savedAt };
}

export function parseSubmitBusinessOnboardingForActivationResponse(
  data: unknown
): SubmitBusinessOnboardingForActivationResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty submit-for-activation response.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  const applicationId = asTrimmedString(root.applicationId);
  const status = asTrimmedString(root.status);
  const submittedAt = asTrimmedString(root.submittedAt);
  const created =
    typeof root.created === 'boolean'
      ? root.created
      : String(root.created).toLowerCase() === 'true';
  if (
    !applicationId ||
    status !== 'Submitted for Activation' ||
    !submittedAt
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Submit-for-activation response was missing required fields.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  return {
    applicationId,
    status: 'Submitted for Activation',
    submittedAt,
    created,
  };
}

export function emptyTabletDraft(
  overrides: Partial<DigitalOnboardingDraft> = {}
): DigitalOnboardingDraft {
  return {
    currentStep: 1,
    lastSavedAt: new Date().toISOString(),
    fieldCorrections: [],
    legalBusinessName: '',
    tradingName: '',
    pacraRegistrationNumber: '',
    businessRegistrationDate: '',
    businessType: 'Private Limited Company (PLC)',
    primaryBusinessAddress: '',
    operatingCities: [],
    cityLocations: {},
    numberOfAgents: 1,
    selectedProviders: [],
    businessContactPhone: '',
    businessEmailAddress: '',
    ownerFullLegalName: '',
    ownerNrcNumber: '',
    ownerDateOfBirth: '',
    ownerResidentialAddress: '',
    ownerPhone: '',
    ownerEmail: '',
    ownerPosition: '',
    proposedStoresCount: 1,
    proposedBoothsCount: 1,
    confirmedAccuracy: false,
    acceptedOnboardingTerms: false,
    ...overrides,
  };
}

/** Maps server editable draft fields onto the approved tablet draft model. */
export function mapServerDraftToTabletDraft(
  serverDraft: Record<string, unknown>,
  base?: DigitalOnboardingDraft
): DigitalOnboardingDraft {
  const next = emptyTabletDraft(base);
  const str = (key: string) => asTrimmedString(serverDraft[key]);
  const num = (key: string, fallback: number) => {
    const v = serverDraft[key];
    return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  };

  if (typeof serverDraft.currentStep === 'number') {
    next.currentStep = Math.min(8, Math.max(1, serverDraft.currentStep));
  }
  if (str('legalBusinessName')) next.legalBusinessName = str('legalBusinessName');
  if (str('tradingName')) next.tradingName = str('tradingName');
  if (str('pacraRegistrationNumber')) {
    next.pacraRegistrationNumber = str('pacraRegistrationNumber');
  }
  if (str('businessRegistrationDate')) {
    next.businessRegistrationDate = str('businessRegistrationDate');
  }
  if (str('businessType')) {
    next.businessType = str('businessType') as BusinessLegalType;
  }
  if (str('primaryBusinessAddress')) {
    next.primaryBusinessAddress = str('primaryBusinessAddress');
  }
  if (Array.isArray(serverDraft.operatingCities)) {
    next.operatingCities = serverDraft.operatingCities
      .filter((c): c is string => typeof c === 'string')
      .map((c) => c.trim())
      .filter(Boolean);
  }
  if (asRecord(serverDraft.cityLocations)) {
    const locs: Record<string, string> = {};
    for (const [k, v] of Object.entries(serverDraft.cityLocations as object)) {
      if (typeof v === 'string') locs[k] = v;
    }
    next.cityLocations = locs;
  }
  next.numberOfAgents = num('numberOfAgents', next.numberOfAgents);
  if (Array.isArray(serverDraft.selectedProviders)) {
    next.selectedProviders = serverDraft.selectedProviders
      .filter((c): c is string => typeof c === 'string')
      .map((c) => c.trim())
      .filter(Boolean);
  }
  if (str('businessContactPhone')) {
    next.businessContactPhone = str('businessContactPhone');
  }
  if (str('businessEmailAddress')) {
    next.businessEmailAddress = str('businessEmailAddress');
  }
  if (str('ownerFullLegalName')) next.ownerFullLegalName = str('ownerFullLegalName');
  if (str('ownerNrcNumber')) next.ownerNrcNumber = str('ownerNrcNumber');
  if (str('ownerDateOfBirth')) next.ownerDateOfBirth = str('ownerDateOfBirth');
  if (str('ownerResidentialAddress')) {
    next.ownerResidentialAddress = str('ownerResidentialAddress');
  }
  if (str('ownerPhone')) next.ownerPhone = str('ownerPhone');
  if (str('ownerEmail')) next.ownerEmail = str('ownerEmail');
  if (str('ownerPosition')) next.ownerPosition = str('ownerPosition');
  next.proposedStoresCount = num('proposedStoresCount', next.proposedStoresCount);
  next.proposedBoothsCount = num('proposedBoothsCount', next.proposedBoothsCount);
  if (str('operationalNotes')) next.operationalNotes = str('operationalNotes');
  return next;
}

/**
 * Fills blank Step 1 tablet fields from the website submission snapshot.
 * Never invents values; never overwrites non-empty draft/server fields.
 * When `numberOfAgentsUnset` is true (server draft omitted the key), replaces
 * the emptyTabletDraft default of 1 with the website count when present.
 */
export function applyWebsitePrefillToTabletDraft(
  draft: DigitalOnboardingDraft,
  website: BusinessOnboardingExecutiveWebsiteSummary | null | undefined,
  options?: { numberOfAgentsUnset?: boolean }
): DigitalOnboardingDraft {
  if (!website) return draft;
  const next = { ...draft };

  const fillStr = (current: string, incoming: string | null | undefined) =>
    current.trim() ? current : (incoming?.trim() || current);

  next.legalBusinessName = fillStr(next.legalBusinessName, website.businessName);
  next.tradingName = fillStr(next.tradingName, website.businessName);
  next.ownerFullLegalName = fillStr(
    next.ownerFullLegalName,
    website.ownerFullName
  );
  next.businessContactPhone = fillStr(
    next.businessContactPhone,
    website.phone
  );
  next.ownerPhone = fillStr(next.ownerPhone, website.phone);
  next.businessEmailAddress = fillStr(
    next.businessEmailAddress,
    website.email
  );
  next.ownerEmail = fillStr(next.ownerEmail, website.email);

  if (next.operatingCities.length === 0 && website.operatingCities.length > 0) {
    next.operatingCities = [...website.operatingCities];
  }
  if (
    Object.keys(next.cityLocations).length === 0 &&
    Object.keys(website.cityLocations).length > 0
  ) {
    next.cityLocations = { ...website.cityLocations };
  }
  if (
    !next.primaryBusinessAddress.trim() &&
    next.operatingCities[0] &&
    website.cityLocations[next.operatingCities[0]]
  ) {
    next.primaryBusinessAddress = website.cityLocations[next.operatingCities[0]];
  }
  if (next.selectedProviders.length === 0 && website.selectedProviders.length > 0) {
    next.selectedProviders = [...website.selectedProviders];
  }
  if (
    options?.numberOfAgentsUnset &&
    website.numberOfAgents !== null &&
    website.numberOfAgents !== undefined
  ) {
    next.numberOfAgents = website.numberOfAgents;
  }
  if (
    (!next.proposedStoresCount || next.proposedStoresCount === 1) &&
    website.operatingCities.length > 0 &&
    options?.numberOfAgentsUnset
  ) {
    next.proposedStoresCount = website.operatingCities.length;
  }
  if (
    options?.numberOfAgentsUnset &&
    website.numberOfAgents !== null &&
    website.numberOfAgents !== undefined
  ) {
    next.proposedBoothsCount = website.numberOfAgents;
  }

  return next;
}

/**
 * Live Executive tablet bootstrap: map server draft, then fill blanks from
 * website snapshot. Draft/server values always win over website.
 */
export function buildLiveExecutiveTabletDraft(input: {
  serverDraft: Record<string, unknown>;
  websiteData?: BusinessOnboardingExecutiveWebsiteSummary | null;
  savedAt?: string | null;
}): DigitalOnboardingDraft {
  const mapped = mapServerDraftToTabletDraft(input.serverDraft);
  if (input.savedAt) mapped.lastSavedAt = input.savedAt;
  const numberOfAgentsUnset = !Object.prototype.hasOwnProperty.call(
    input.serverDraft,
    'numberOfAgents'
  );
  return applyWebsitePrefillToTabletDraft(mapped, input.websiteData, {
    numberOfAgentsUnset,
  });
}

/**
 * Fields where the draft-save backend accepts an intentional empty value
 * (clear / empty list / empty map). Omitting these would silently preserve
 * the previously saved server value.
 */
export const CLEARABLE_EMPTY_DRAFT_FIELDS: ReadonlySet<string> = new Set([
  'operationalNotes',
  'operatingCities',
  'selectedProviders',
  'cityLocations',
]);

/**
 * Whether a tablet field value is ready to include in saveBusinessOnboardingDraft.
 * Blank progressive fields that the backend rejects as required text
 * (e.g. pacraRegistrationNumber before Step 2) are omitted.
 * Clearable fields always ship when present, including empty string/list/map.
 * Final submission still enforces PACRA via Step 2 UI + submit activation.
 */
export function isEditableDraftPatchValueReady(
  key: string,
  value: unknown
): boolean {
  if (value === undefined || value === null) {
    return false;
  }
  if (CLEARABLE_EMPTY_DRAFT_FIELDS.has(key)) {
    if (typeof value === 'string') {
      return true;
    }
    if (Array.isArray(value) || typeof value === 'object') {
      return true;
    }
    return false;
  }
  if (typeof value === 'string') {
    return value.trim() !== '';
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (typeof value === 'object') {
    return Object.keys(value as Record<string, unknown>).length > 0;
  }
  // numbers / booleans (currentStep, counts, …)
  return true;
}

/** Builds a draftPatch from the tablet draft for saveBusinessOnboardingDraft. */
export function buildEditableDraftPatch(
  draft: DigitalOnboardingDraft
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const key of EDITABLE_DRAFT_FIELD_KEYS) {
    const value = (draft as unknown as Record<string, unknown>)[key];
    if (!isEditableDraftPatchValueReady(key, value)) {
      continue;
    }
    if (typeof value === 'string') {
      patch[key] = value.trim();
      continue;
    }
    patch[key] = value;
  }
  return patch;
}

export function isExecutiveEditableApplicationStatus(status: string): boolean {
  return (
    status === 'Onboarding in Progress' || status === 'Returned for Correction'
  );
}
