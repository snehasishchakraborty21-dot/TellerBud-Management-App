import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOnboardingPasscodeSetupEmailRetryError,
  parseRetryBusinessOwnerPasscodeSetupEmailResponse,
} from '../auth/businessOnboardingPasscodeSetupEmailRetry';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOnboardingPasscodeSetupEmailRetryError,
  RetryBusinessOwnerPasscodeSetupEmailResponse,
} from '../types/businessOnboardingPasscodeSetupEmailRetry';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Setup email retry requires a live Super Admin session.',
    } satisfies BusinessOnboardingPasscodeSetupEmailRetryError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin before retrying the setup email.',
      code: 'unauthenticated',
    } satisfies BusinessOnboardingPasscodeSetupEmailRetryError;
  }
}

/**
 * Super Admin: `retryBusinessOwnerPasscodeSetupEmail` — { applicationId }.
 * Call only on explicit Admin click; backend decides final eligibility.
 */
export async function retryBusinessOwnerPasscodeSetupEmail(
  applicationId: string
): Promise<RetryBusinessOwnerPasscodeSetupEmailResponse> {
  const id = applicationId.trim();
  if (!id) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingPasscodeSetupEmailRetryError;
  }
  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'retryBusinessOwnerPasscodeSetupEmail'
    );
    const result = await callable({ applicationId: id });
    return parseRetryBusinessOwnerPasscodeSetupEmailResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingPasscodeSetupEmailRetryError(err);
  }
}
