import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOnboardingActivationError,
  parseActivateBusinessOnboardingApplicationResponse,
} from '../auth/businessOnboardingActivation';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type { ActivateBusinessOnboardingApplicationResponse } from '../types/businessOnboardingActivation';
import type { BusinessOnboardingActivationError } from '../types/businessOnboardingActivation';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Activation requires a live Super Admin session.',
    } satisfies BusinessOnboardingActivationError;
  }

  const user = getFirebaseAuth().currentUser;
  if (!user) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin before activating a business.',
      code: 'unauthenticated',
    } satisfies BusinessOnboardingActivationError;
  }
}

/**
 * Super Admin: activate an onboarding application via
 * `activateBusinessOnboardingApplication` ({ applicationId }).
 * Uses the existing Firebase Auth session for the callable.
 */
export async function activateBusinessOnboardingApplication(
  applicationId: string
): Promise<ActivateBusinessOnboardingApplicationResponse> {
  const id = applicationId.trim();
  if (!id) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingActivationError;
  }

  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(getFirebaseFunctions(), 'activateBusinessOnboardingApplication');
    const result = await callable({ applicationId: id });
    return parseActivateBusinessOnboardingApplicationResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingActivationError(err);
  }
}
