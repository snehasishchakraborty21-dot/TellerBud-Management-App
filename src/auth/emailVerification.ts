import type { User } from 'firebase/auth';

export type EmailVerificationSendResult =
  | { ok: true }
  | { ok: false; reason: 'already_verified' | 'send_failed'; message: string };

/**
 * Sends a Firebase Auth verification email for an already signed-in user.
 * Does not elevate portal access and never returns or logs the verification link.
 */
export async function requestEmailVerificationForUser(
  user: User,
  sendFn: (user: User) => Promise<void>
): Promise<EmailVerificationSendResult> {
  if (user.emailVerified) {
    return {
      ok: false,
      reason: 'already_verified',
      message: 'This email is already verified. Sign in again to continue.',
    };
  }

  try {
    await sendFn(user);
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: 'send_failed',
      message:
        'Could not send a verification email right now. Wait a moment and try again.',
    };
  }
}

export function emailVerificationInboxMessage(email: string): string {
  const trimmed = email.trim();
  return trimmed
    ? `Check your inbox at ${trimmed} for a verification link from Firebase Auth. After you verify, return here and sign in again.`
    : 'Check your inbox for a verification link from Firebase Auth. After you verify, return here and sign in again.';
}
