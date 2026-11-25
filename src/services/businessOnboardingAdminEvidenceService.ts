import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOnboardingEvidenceError,
  parseGetBusinessOnboardingAdminEvidenceImageResponse,
  parseGetBusinessOnboardingAdminEvidenceResponse,
} from '../auth/businessOnboardingAdminEvidence';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type { BusinessOnboardingEvidenceError } from '../types/businessOnboardingEvidence';
import type { BusinessOnboardingEvidenceImageType } from '../types/businessOnboardingEvidence';
import type {
  GetBusinessOnboardingAdminEvidenceImageResponse,
  GetBusinessOnboardingAdminEvidenceResponse,
} from '../types/businessOnboardingAdminEvidence';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Admin evidence requires a live Super Admin session.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to load onboarding evidence.',
      code: 'unauthenticated',
    } satisfies BusinessOnboardingEvidenceError;
  }
}

/**
 * Super Admin: `getBusinessOnboardingAdminEvidence` — { applicationId }.
 * Null receipts mean missing items (not a load failure).
 */
export async function getBusinessOnboardingAdminEvidence(
  applicationId: string
): Promise<GetBusinessOnboardingAdminEvidenceResponse> {
  const id = applicationId.trim();
  if (!id) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOnboardingAdminEvidence'
    );
    const result = await callable({ applicationId: id });
    return parseGetBusinessOnboardingAdminEvidenceResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingEvidenceError(err);
  }
}

/**
 * Super Admin: `getBusinessOnboardingAdminEvidenceImage` —
 * { applicationId, evidenceType }. JPEG thumbnail for in-memory preview only.
 */
export async function getBusinessOnboardingAdminEvidenceImage(input: {
  applicationId: string;
  evidenceType: BusinessOnboardingEvidenceImageType;
}): Promise<GetBusinessOnboardingAdminEvidenceImageResponse> {
  const applicationId = input.applicationId.trim();
  if (!applicationId) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOnboardingAdminEvidenceImage'
    );
    const result = await callable({
      applicationId,
      evidenceType: input.evidenceType,
    });
    return parseGetBusinessOnboardingAdminEvidenceImageResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingEvidenceError(err);
  }
}
