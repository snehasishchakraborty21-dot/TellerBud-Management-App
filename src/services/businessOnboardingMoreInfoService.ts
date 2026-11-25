import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOnboardingMoreInfoError,
  normalizeMoreInfoRequestReason,
  parseRequestBusinessOnboardingMoreInfoResponse,
} from '../auth/businessOnboardingMoreInfo';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOnboardingMoreInfoError,
  RequestBusinessOnboardingMoreInfoResponse,
} from '../types/businessOnboardingMoreInfo';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. More-info requests require a live Super Admin session.',
    } satisfies BusinessOnboardingMoreInfoError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin before requesting more information.',
      code: 'unauthenticated',
    } satisfies BusinessOnboardingMoreInfoError;
  }
}

/**
 * Super Admin: `requestBusinessOnboardingMoreInfo`.
 * Sends { applicationId, reason } (reason trimmed, 1–2000 chars).
 */
export async function requestBusinessOnboardingMoreInfo(input: {
  applicationId: string;
  reason: string;
}): Promise<RequestBusinessOnboardingMoreInfoResponse> {
  const applicationId = input.applicationId.trim();
  if (!applicationId) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingMoreInfoError;
  }

  const reason = normalizeMoreInfoRequestReason(input.reason);

  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'requestBusinessOnboardingMoreInfo'
    );
    const result = await callable({ applicationId, reason });
    return parseRequestBusinessOnboardingMoreInfoResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingMoreInfoError(err);
  }
}
