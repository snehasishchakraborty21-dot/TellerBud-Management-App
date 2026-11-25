/** Allowlisted evidence receipt — no Storage paths or image bytes. */
export interface BusinessOnboardingEvidenceReceipt {
  contentType: string;
  byteSize: number;
  contentSha256: string;
  savedAt: string | null;
}

export interface BusinessOnboardingTermsAcceptanceReceipt {
  termsVersionAccepted: string;
  acceptedByExecutiveId: string;
  acceptedAt: string;
}

/** Response from us-central1 `getBusinessOnboardingEvidence`. */
export interface GetBusinessOnboardingEvidenceResponse {
  applicationId: string;
  status: string;
  /** True when status is Submitted for Activation (writes remain blocked). */
  readOnly: boolean;
  nrcFront: BusinessOnboardingEvidenceReceipt | null;
  nrcBack: BusinessOnboardingEvidenceReceipt | null;
  pacraCertificate: BusinessOnboardingEvidenceReceipt | null;
  ownerLivePhoto: BusinessOnboardingEvidenceReceipt | null;
  signature: BusinessOnboardingEvidenceReceipt | null;
  termsAcceptance: BusinessOnboardingTermsAcceptanceReceipt | null;
}

export const BUSINESS_ONBOARDING_EVIDENCE_IMAGE_TYPES = [
  'nrcFront',
  'nrcBack',
  'pacraCertificate',
  'ownerLivePhoto',
  'signature',
] as const;

export type BusinessOnboardingEvidenceImageType =
  (typeof BUSINESS_ONBOARDING_EVIDENCE_IMAGE_TYPES)[number];

/** Response from us-central1 `getBusinessOnboardingEvidenceImage`. */
export interface GetBusinessOnboardingEvidenceImageResponse {
  applicationId: string;
  evidenceType: BusinessOnboardingEvidenceImageType;
  contentType: 'image/jpeg';
  imageBase64: string;
  sourceContentSha256: string;
}

/** In-memory JPEG preview keyed to the receipt SHA that authorized it. */
export interface EvidenceImagePreview {
  evidenceType: BusinessOnboardingEvidenceImageType;
  sourceContentSha256: string;
  /** data:image/jpeg;base64,… — memory only, never persisted. */
  dataUrl: string;
}

export type BusinessOnboardingEvidenceErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOnboardingEvidenceError {
  kind: BusinessOnboardingEvidenceErrorKind;
  message: string;
  code?: string;
}

/** NRC side for `uploadBusinessOnboardingNrc`. */
export type BusinessOnboardingNrcSide = 'front' | 'back';

/** Shared image-upload receipt fields (NRC / PACRA / live photo / signature). */
export interface BusinessOnboardingImageUploadReceipt {
  applicationId: string;
  contentType: string;
  byteSize: number;
  contentSha256: string;
  /** Private Storage path — never use as a client download URL. */
  storagePath: string;
  created: boolean;
}

export interface UploadBusinessOnboardingNrcResponse
  extends BusinessOnboardingImageUploadReceipt {
  side: BusinessOnboardingNrcSide;
}

export type UploadBusinessOnboardingPacraDocumentResponse =
  BusinessOnboardingImageUploadReceipt;

export type UploadBusinessOnboardingOwnerLivePhotoResponse =
  BusinessOnboardingImageUploadReceipt;

export interface AcceptBusinessOnboardingTermsResponse {
  applicationId: string;
  confirmedAccuracy: true;
  acceptedOnboardingTerms: true;
  termsVersionAccepted: string;
  acceptedByExecutiveId: string;
  acceptedAt: string;
  created: boolean;
}

export interface SaveBusinessOnboardingSignatureResponse
  extends BusinessOnboardingImageUploadReceipt {
  recordedByExecutiveId: string;
  recordedAt: string;
}

/** In-memory capture waiting for a Firebase write (or refresh after write). */
export type EvidenceWriteStatus =
  | 'unsaved'
  | 'saving'
  | 'error'
  | 'refresh_error';

export type EvidenceWriteKey =
  | BusinessOnboardingEvidenceImageType
  | 'terms';

export interface PendingEvidenceWrite {
  status: EvidenceWriteStatus;
  /** data URL kept in memory until saved; omitted for terms. */
  dataUrl?: string;
  error?: string;
}
