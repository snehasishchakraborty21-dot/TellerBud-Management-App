/**
 * Business Owner Business Profile DTO
 * (getBusinessOwnerBusinessProfile / updateBusinessOwnerBusinessProfile in us-central1).
 *
 * Null contact, address, logo, currency, and time-zone fields stay unavailable;
 * never invent ZMW, browser timezone, mock logos, or session-derived contact.
 * Explicit clears send null and must remain cleared after save.
 */

export const OWNER_BUSINESS_ID_PATTERN = /^TB-BIZ-\d{6}$/;

/**
 * How Owner public contact was resolved.
 * - business_record: current Business/Owner record
 * - onboarding_snapshot: verified onboarding package (may be older)
 * - unavailable: no Owner public contact returned
 */
export const OWNER_CONTACT_SOURCES = [
  'business_record',
  'onboarding_snapshot',
  'unavailable',
] as const;

export type BusinessOwnerContactSource =
  (typeof OWNER_CONTACT_SOURCES)[number];

/**
 * How business contact/address facts were resolved for display.
 * Saving via updateBusinessOwnerBusinessProfile writes the Business record only —
 * it does not promise that onboarding snapshots were edited.
 */
export const OWNER_ADDRESS_CONTACT_SOURCES = [
  'business_record',
  'onboarding_snapshot',
  'unavailable',
] as const;

export type BusinessOwnerAddressContactSource =
  (typeof OWNER_ADDRESS_CONTACT_SOURCES)[number];

/** Allowlisted editable fields for updateBusinessOwnerBusinessProfile. */
export const OWNER_PROFILE_EDITABLE_FIELDS = [
  'primaryContactPerson',
  'businessPhone',
  'businessEmail',
  'alternativePhone',
  'streetAddress',
  'area',
  'city',
  'province',
] as const;

export type OwnerProfileEditableField =
  (typeof OWNER_PROFILE_EDITABLE_FIELDS)[number];

/** Partial changes: omit unchanged keys; send null to clear. */
export type OwnerProfileChanges = {
  [K in OwnerProfileEditableField]?: string | null;
};

export const OWNER_PROFILE_PRIMARY_CONTACT_MAX_LENGTH = 120;
export const OWNER_PROFILE_EMAIL_MAX_LENGTH = 254;
export const OWNER_PROFILE_STREET_MAX_LENGTH = 200;
export const OWNER_PROFILE_AREA_MAX_LENGTH = 100;
export const OWNER_PROFILE_CITY_MAX_LENGTH = 100;
export const OWNER_PROFILE_PROVINCE_MAX_LENGTH = 100;

export interface BusinessOwnerBusinessProfileView {
  businessId: string;
  businessName: string;
  accountStatus: string;
  businessType: string | null;
  registrationNumber: string | null;
  tradingName: string | null;
  legalBusinessName: string | null;
  dateRegistered: string | null;
  accountCreationDate: string | null;
  primaryContactPerson: string | null;
  businessPhone: string | null;
  businessEmail: string | null;
  /** Alternate phone when returned; null stays Unavailable / cleared. */
  alternativePhone: string | null;
  streetAddress: string | null;
  area: string | null;
  city: string | null;
  province: string | null;
  country: string | null;
  operatingCurrency: string | null;
  timeZone: string | null;
  logoUrl: string | null;
  logoInitials: string | null;
  operatingCities: string[];
  cityLocations: Record<string, string>;
  /**
   * Registered Agent staff count for this Business — not online/active Agents.
   */
  registeredAgentCount: number | null;
  ownerPublicId: string | null;
  ownerName: string | null;
  ownerPhone: string | null;
  ownerEmail: string | null;
  ownerContactSource: BusinessOwnerContactSource;
  /**
   * Provenance for business contact/address facts (saved record vs onboarding
   * fallback). Distinct from ownerContactSource.
   */
  addressContactSource: BusinessOwnerAddressContactSource;
  onboardingSnapshotNote: string | null;
  onboardingApplicationId: string | null;
  /**
   * Optimistic-concurrency revision for updateBusinessOwnerBusinessProfile.
   * Initial value may be 0; never invent a local revision for writes.
   */
  profileRevision: number;
  /** Server clock for the latest profile revision write. */
  profileUpdatedAt: string | null;
  updatedAt: string | null;
}

export interface GetBusinessOwnerBusinessProfileResponse {
  profile: BusinessOwnerBusinessProfileView;
}

export interface UpdateBusinessOwnerBusinessProfileInput {
  expectedRevision: number;
  changes: OwnerProfileChanges;
}

export interface UpdateBusinessOwnerBusinessProfileResponse {
  profile: BusinessOwnerBusinessProfileView;
}

export type BusinessOwnerBusinessProfileErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'aborted'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerBusinessProfileError {
  kind: BusinessOwnerBusinessProfileErrorKind;
  message: string;
  code?: string;
}
