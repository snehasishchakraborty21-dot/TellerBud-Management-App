import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOnboardingAdminCapturedDetailsError,
  parseGetBusinessOnboardingAdminCapturedDetailsResponse,
} from '../auth/businessOnboardingAdminCapturedDetails';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type { BusinessOnboardingEvidenceError } from '../types/businessOnboardingEvidence';
import type { GetBusinessOnboardingAdminCapturedDetailsResponse } from '../types/businessOnboardingAdminCapturedDetails';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Admin captured details require a live Super Admin session.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to load captured onboarding details.',
      code: 'unauthenticated',
    } satisfies BusinessOnboardingEvidenceError;
  }
}

/**
 * Super Admin: `getBusinessOnboardingAdminCapturedDetails` — { applicationId }.
 * Null `capturedDetails` means no Executive draft text yet (not a load failure).
 */
export async function getBusinessOnboardingAdminCapturedDetails(
  applicationId: string
): Promise<GetBusinessOnboardingAdminCapturedDetailsResponse> {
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
      'getBusinessOnboardingAdminCapturedDetails'
    );
    const result = await callable({ applicationId: id });
    return parseGetBusinessOnboardingAdminCapturedDetailsResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingAdminCapturedDetailsError(err);
  }
}
