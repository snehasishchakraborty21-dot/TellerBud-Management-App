import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOnboardingApproveError,
  parseApproveBusinessOnboardingApplicationResponse,
} from '../auth/businessOnboardingApprove';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  ApproveBusinessOnboardingApplicationResponse,
  BusinessOnboardingApproveError,
} from '../types/businessOnboardingApprove';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Approval requires a live Super Admin session.',
    } satisfies BusinessOnboardingApproveError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin before approving an application.',
      code: 'unauthenticated',
    } satisfies BusinessOnboardingApproveError;
  }
}

/**
 * Super Admin: `approveBusinessOnboardingApplication` with `{ applicationId }`.
 * Uses the existing authenticated Firebase session.
 */
export async function approveBusinessOnboardingApplication(
  applicationId: string
): Promise<ApproveBusinessOnboardingApplicationResponse> {
  const id = applicationId.trim();
  if (!id) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingApproveError;
  }

  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'approveBusinessOnboardingApplication'
    );
    const result = await callable({ applicationId: id });
    return parseApproveBusinessOnboardingApplicationResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingApproveError(err);
  }
}
