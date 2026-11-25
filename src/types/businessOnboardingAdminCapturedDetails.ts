/**
 * Allowlisted Executive-captured text fields from
 * us-central1 `getBusinessOnboardingAdminCapturedDetails`.
 * Distinct from websiteData; images/terms remain on Admin evidence APIs.
 */
export interface BusinessOnboardingAdminCapturedDetails {
  currentStep: number | null;
  legalBusinessName: string | null;
  tradingName: string | null;
  pacraRegistrationNumber: string | null;
  businessType: string | null;
  ownerFullLegalName: string | null;
  ownerNrcNumber: string | null;
  ownerEmail: string | null;
  ownerPhone: string | null;
  proposedStoresCount: number | null;
  proposedBoothsCount: number | null;
}

/** Response from us-central1 `getBusinessOnboardingAdminCapturedDetails`. */
export interface GetBusinessOnboardingAdminCapturedDetailsResponse {
  applicationId: string;
  status: string;
  /** True when status is Submitted for Activation. */
  reviewReady: boolean;
  /** Null when the Executive draft has not been created / has no fields. */
  capturedDetails: BusinessOnboardingAdminCapturedDetails | null;
  draftRevision: number | null;
  draftSavedAt: string | null;
}

/** Same statuses as Admin evidence review (backend-aligned). */
export {
  ADMIN_EVIDENCE_REVIEWABLE_STATUSES as ADMIN_CAPTURED_DETAILS_REVIEWABLE_STATUSES,
  isAdminEvidenceReviewableStatus as isAdminCapturedDetailsReviewableStatus,
} from './businessOnboardingAdminEvidence';
