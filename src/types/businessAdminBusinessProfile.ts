/**
 * Business Admin read-only Business Profile DTO
 * (getBusinessAdminBusinessProfile in us-central1).
 *
 * Read-only — no updateBusinessProfile / mock edit. Null contact, address,
 * logo, currency, and time-zone fields stay unavailable; never invent ZMW,
 * browser timezone, mock logos, or session-derived contact.
 */

export const BA_BUSINESS_ID_PATTERN = /^TB-BIZ-\d{6}$/;

/**
 * How Owner contact was resolved for the BA profile.
 * - business_record: current Business/Owner record
 * - onboarding_snapshot: verified onboarding package (may be older)
 * - unavailable: no Owner public contact returned
 */
export const BA_OWNER_CONTACT_SOURCES = [
  'business_record',
  'onboarding_snapshot',
  'unavailable',
] as const;

export type BusinessAdminOwnerContactSource =
  (typeof BA_OWNER_CONTACT_SOURCES)[number];

export interface BusinessAdminBusinessProfileView {
  businessId: string;
  businessName: string;
  accountStatus: string;
  businessType: string | null;
  registrationNumber: string | null;
  tradingName: string | null;
  legalBusinessName: string | null;
  /** ISO or server date string when present. */
  dateRegistered: string | null;
  accountCreationDate: string | null;
  primaryContactPerson: string | null;
  businessPhone: string | null;
  businessEmail: string | null;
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
  /** City → saved location text from the BA callable. */
  cityLocations: Record<string, string>;
  /**
   * Registered Agent staff count for this Business — not online/active Agents.
   */
  registeredAgentCount: number | null;
  /** From profile.owner.ownerPublicId. Null when the backend returns owner: null. */
  ownerPublicId: string | null;
  /** From profile.owner.ownerName. Null when the backend returns null. */
  ownerName: string | null;
  /** Backend profile omits Owner phone. Kept null so the shared layout can show Unavailable. */
  ownerPhone: string | null;
  /** From profile.owner.ownerEmail. Null when the backend returns null. */
  ownerEmail: string | null;
  ownerContactSource: BusinessAdminOwnerContactSource;
  /**
   * Server note that onboarding details may be older than the current
   * business record. Display as returned; do not invent.
   */
  onboardingSnapshotNote: string | null;
  onboardingApplicationId: string | null;
  updatedAt: string | null;
}

export interface GetBusinessAdminBusinessProfileResponse {
  profile: BusinessAdminBusinessProfileView;
}

export type BusinessAdminBusinessProfileErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminBusinessProfileError {
  kind: BusinessAdminBusinessProfileErrorKind;
  message: string;
  code?: string;
}
