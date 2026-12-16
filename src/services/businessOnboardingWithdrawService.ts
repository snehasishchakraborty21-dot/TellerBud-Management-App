import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOnboardingWithdrawError,
  normalizeWithdrawalReason,
  parseWithdrawBusinessOnboardingApplicationResponse,
} from '../auth/businessOnboardingWithdraw';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOnboardingWithdrawError,
  WithdrawBusinessOnboardingApplicationResponse,
} from '../types/businessOnboardingWithdraw';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Withdrawal requires a live Super Admin session.',
    } satisfies BusinessOnboardingWithdrawError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin before withdrawing an application.',
      code: 'unauthenticated',
    } satisfies BusinessOnboardingWithdrawError;
  }
}

/**
 * Super Admin: `withdrawBusinessOnboardingApplication` (us-central1).
 * Sends { applicationId, reason } only (reason trimmed, 1–2000 chars).
 */
export async function withdrawBusinessOnboardingApplication(input: {
  applicationId: string;
  reason: string;
}): Promise<WithdrawBusinessOnboardingApplicationResponse> {
  const applicationId = input.applicationId.trim();
  if (!applicationId) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingWithdrawError;
  }

  const reason = normalizeWithdrawalReason(input.reason);

  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'withdrawBusinessOnboardingApplication'
    );
    const result = await callable({ applicationId, reason });
    return parseWithdrawBusinessOnboardingApplicationResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingWithdrawError(err);
  }
}
