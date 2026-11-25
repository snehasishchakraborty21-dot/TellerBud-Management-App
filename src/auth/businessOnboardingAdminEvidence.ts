import {
  mapBusinessOnboardingEvidenceError,
  parseEvidenceReceipt,
  parseGetBusinessOnboardingEvidenceImageResponse,
  parseTermsAcceptance,
} from './businessOnboardingEvidence';
import type { BusinessOnboardingEvidenceError } from '../types/businessOnboardingEvidence';
import type {
  GetBusinessOnboardingAdminEvidenceImageResponse,
  GetBusinessOnboardingAdminEvidenceResponse,
} from '../types/businessOnboardingAdminEvidence';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export { mapBusinessOnboardingEvidenceError };

export function parseGetBusinessOnboardingAdminEvidenceResponse(
  data: unknown
): GetBusinessOnboardingAdminEvidenceResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty admin evidence response from onboarding service.',
    } satisfies BusinessOnboardingEvidenceError;
  }

  const applicationId = asTrimmedString(root.applicationId);
  const status = asTrimmedString(root.status);
  if (!applicationId || !status) {
    throw {
      kind: 'service_unavailable',
      message: 'Admin evidence response was missing applicationId or status.',
    } satisfies BusinessOnboardingEvidenceError;
  }

  const reviewReady =
    typeof root.reviewReady === 'boolean'
      ? root.reviewReady
      : String(root.reviewReady).toLowerCase() === 'true';

  return {
    applicationId,
    status,
    reviewReady,
    nrcFront: parseEvidenceReceipt(root.nrcFront),
    nrcBack: parseEvidenceReceipt(root.nrcBack),
    pacraCertificate: parseEvidenceReceipt(root.pacraCertificate),
    ownerLivePhoto: parseEvidenceReceipt(root.ownerLivePhoto),
    signature: parseEvidenceReceipt(root.signature),
    termsAcceptance: parseTermsAcceptance(root.termsAcceptance),
  };
}

export function parseGetBusinessOnboardingAdminEvidenceImageResponse(
  data: unknown
): GetBusinessOnboardingAdminEvidenceImageResponse {
  return parseGetBusinessOnboardingEvidenceImageResponse(data);
}
