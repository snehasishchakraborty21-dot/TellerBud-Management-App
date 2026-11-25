import type {
  BusinessOnboardingEvidenceImageType,
  BusinessOnboardingEvidenceReceipt,
  BusinessOnboardingTermsAcceptanceReceipt,
  EvidenceImagePreview,
} from './businessOnboardingEvidence';

export type {
  BusinessOnboardingEvidenceImageType,
  BusinessOnboardingEvidenceReceipt,
  BusinessOnboardingTermsAcceptanceReceipt,
  EvidenceImagePreview,
};

/**
 * Response from us-central1 `getBusinessOnboardingAdminEvidence`.
 * reviewReady is true when status is Submitted for Activation.
 */
export interface GetBusinessOnboardingAdminEvidenceResponse {
  applicationId: string;
  status: string;
  reviewReady: boolean;
  nrcFront: BusinessOnboardingEvidenceReceipt | null;
  nrcBack: BusinessOnboardingEvidenceReceipt | null;
  pacraCertificate: BusinessOnboardingEvidenceReceipt | null;
  ownerLivePhoto: BusinessOnboardingEvidenceReceipt | null;
  signature: BusinessOnboardingEvidenceReceipt | null;
  termsAcceptance: BusinessOnboardingTermsAcceptanceReceipt | null;
}

/** Response from us-central1 `getBusinessOnboardingAdminEvidenceImage`. */
export interface GetBusinessOnboardingAdminEvidenceImageResponse {
  applicationId: string;
  evidenceType: BusinessOnboardingEvidenceImageType;
  contentType: 'image/jpeg';
  imageBase64: string;
  sourceContentSha256: string;
}

/** Statuses that may call Admin evidence APIs (backend-aligned). */
export const ADMIN_EVIDENCE_REVIEWABLE_STATUSES = [
  'Onboarding in Progress',
  'Returned for Correction',
  'Submitted for Activation',
  'Active',
] as const;

export type AdminEvidenceReviewableStatus =
  (typeof ADMIN_EVIDENCE_REVIEWABLE_STATUSES)[number];

export function isAdminEvidenceReviewableStatus(
  status: string
): status is AdminEvidenceReviewableStatus {
  return (ADMIN_EVIDENCE_REVIEWABLE_STATUSES as readonly string[]).includes(
    status
  );
}
