import {
  Auth,
  ConfirmationResult,
  RecaptchaVerifier,
  signInWithPhoneNumber,
} from 'firebase/auth';
import {
  isExactZambiaE164Phone,
  normalizeZambiaPhoneInput,
} from '../utils/walletCreditUtils';

export const EXECUTIVE_RECAPTCHA_CONTAINER_ID = 'executive-phone-recaptcha';

/** Normalize and accept only exact +260 + nine digits. */
export function normalizeExecutivePhoneE164(raw: string): string {
  return normalizeZambiaPhoneInput(raw);
}

export function isValidExecutivePhoneE164(phoneE164: string): boolean {
  return isExactZambiaE164Phone(phoneE164);
}

export function mapExecutivePhoneAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-phone-number':
      return 'Enter a valid Zambian mobile number as +260 followed by exactly nine digits.';
    case 'auth/missing-phone-number':
      return 'Enter your Executive mobile number to receive a sign-in code.';
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Wait a moment, then try again.';
    case 'auth/quota-exceeded':
      return 'SMS sign-in is temporarily unavailable. Try again later.';
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential':
    case 'auth/missing-app-credential':
      return 'Phone verification could not start. Refresh the page and try again.';
    case 'auth/code-expired':
    case 'auth/session-expired':
      return 'That verification code has expired. Request a new code and try again.';
    case 'auth/invalid-verification-code':
    case 'auth/missing-verification-code':
      return 'Invalid verification code. Check the SMS code and try again.';
    case 'auth/invalid-verification-id':
      return 'The verification session expired. Request a new code and try again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Auth. Check your connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Phone sign-in is not enabled for this Firebase project.';
    default:
      return 'Could not complete Executive phone sign-in. Try again.';
  }
}

export function clearRecaptchaVerifier(
  verifier: RecaptchaVerifier | null | undefined
): void {
  if (!verifier) return;
  try {
    verifier.clear();
  } catch {
    /* ignore dispose races after navigation */
  }
}

/**
 * Builds an invisible RecaptchaVerifier bound to a persistent container element.
 * Caller must dispose via clearRecaptchaVerifier before creating another.
 */
export function createExecutiveRecaptchaVerifier(
  auth: Auth,
  containerId: string = EXECUTIVE_RECAPTCHA_CONTAINER_ID
): RecaptchaVerifier {
  return new RecaptchaVerifier(auth, containerId, {
    size: 'invisible',
  });
}

/**
 * Sends the SMS OTP. Does not log the phone beyond Firebase’s own transport.
 * Never logs verification codes.
 */
export async function requestExecutivePhoneSignIn(
  auth: Auth,
  phoneE164: string,
  verifier: RecaptchaVerifier
): Promise<ConfirmationResult> {
  return signInWithPhoneNumber(auth, phoneE164, verifier);
}
