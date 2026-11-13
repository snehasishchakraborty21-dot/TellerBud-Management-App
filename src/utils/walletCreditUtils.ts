/**
 * Pure helpers for Phase 1 Super Admin manual customer wallet credit.
 * Kept free of Firebase / mock wallet dependencies for unit testing.
 */

const ZAMBIA_E164_REGEX = /^\+260\d{9}$/;
/** Digits with optional 1–2 decimal places (no scientific notation). */
const AMOUNT_INPUT_REGEX = /^(\d+)(?:\.(\d{1,2}))?$/;

/** Exact two-decimal maximum per manual Super Admin credit (backend-aligned). */
export const WALLET_CREDIT_MAX_AMOUNT = '5000.00';
export const WALLET_CREDIT_MAX_AMOUNT_LABEL = 'ZMW 5,000.00';
const WALLET_CREDIT_MAX_CENTS = 500000n;

export function normalizeZambiaPhoneInput(raw: string): string {
  const trimmed = raw.trim().replace(/[\s-]/g, '');
  if (trimmed.startsWith('+260')) {
    const digits = trimmed.slice(4).replace(/\D/g, '').slice(0, 9);
    return `+260${digits}`;
  }
  if (trimmed.startsWith('260')) {
    const digits = trimmed.slice(3).replace(/\D/g, '').slice(0, 9);
    return `+260${digits}`;
  }
  if (trimmed.startsWith('0')) {
    const digits = trimmed.slice(1).replace(/\D/g, '').slice(0, 9);
    return `+260${digits}`;
  }
  const digits = trimmed.replace(/\D/g, '').slice(0, 9);
  return digits ? `+260${digits}` : '+260';
}

export function isExactZambiaE164Phone(phone: string): boolean {
  return ZAMBIA_E164_REGEX.test(phone.trim());
}

/**
 * Convert user amount input to exact two-decimal ZMW string (e.g. "20.00").
 * Uses string padding only — never Number/toFixed floating-point rounding.
 */
export function validateWalletCreditAmount(amountStr: string): {
  ok: boolean;
  value?: string;
  message?: string;
} {
  if (typeof amountStr !== 'string') {
    return {
      ok: false,
      message: 'Amount must be a string in exact two-decimal ZMW form.',
    };
  }

  const trimmed = amountStr.trim();
  if (!trimmed) {
    return { ok: false, message: 'Enter a credit amount in ZMW.' };
  }

  if (trimmed.startsWith('-')) {
    return { ok: false, message: 'Amount must be greater than zero.' };
  }

  if (trimmed.includes('e') || trimmed.includes('E')) {
    return {
      ok: false,
      message: 'Amount must be a positive number with at most two decimal places.',
    };
  }

  const match = trimmed.match(AMOUNT_INPUT_REGEX);
  if (!match) {
    return {
      ok: false,
      message: 'Amount must be a positive number with at most two decimal places.',
    };
  }

  // Strip leading zeros from the integer part without using Number().
  const rawInt = match[1];
  const intPart = rawInt.replace(/^0+(?=\d)/, '');
  const fracPart = (match[2] ?? '').padEnd(2, '0');

  if (fracPart.length !== 2 || !/^\d{2}$/.test(fracPart)) {
    return {
      ok: false,
      message: 'Amount must be a positive number with at most two decimal places.',
    };
  }

  // Zero / non-positive check via digit inspection (no float).
  const isZero = /^0*$/.test(intPart) && fracPart === '00';
  if (isZero) {
    return { ok: false, message: 'Amount must be greater than zero.' };
  }

  // Max ZMW 5,000.00 via integer cents (BigInt) — no floating-point rounding.
  const cents = BigInt(intPart) * 100n + BigInt(fracPart);
  if (cents > WALLET_CREDIT_MAX_CENTS) {
    return {
      ok: false,
      message: `The maximum per credit is ${WALLET_CREDIT_MAX_AMOUNT_LABEL}.`,
    };
  }

  const value = `${intPart}.${fracPart}`;
  return { ok: true, value };
}

/** True only for already-normalized exact two-decimal strings like "20.00". */
export function isExactTwoDecimalAmountString(value: string): boolean {
  return /^\d+\.\d{2}$/.test(value) && validateWalletCreditAmount(value).ok;
}

export function validateWalletCreditReason(reason: string): {
  ok: boolean;
  value?: string;
  message?: string;
} {
  const value = reason.trim();
  if (!value) {
    return { ok: false, message: 'A reason is required for this credit.' };
  }
  if (value.length < 3) {
    return { ok: false, message: 'Reason must be at least 3 characters.' };
  }
  return { ok: true, value };
}

/** Stable fingerprint of submission details used to decide idempotency key reuse. */
export function buildWalletCreditSubmissionFingerprint(input: {
  customerId: string;
  amount: string;
  reason: string;
}): string {
  const amount = input.amount.trim();
  const reason = input.reason.trim().replace(/\s+/g, ' ').toLowerCase();
  return `${input.customerId.trim()}|${amount}|${reason}`;
}

export function createWalletCreditIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `wc_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Reuse the same idempotency key when retrying an unchanged submission;
 * mint a new key when any credit detail changes.
 */
export function resolveWalletCreditIdempotencyKey(input: {
  customerId: string;
  amount: string;
  reason: string;
  previousFingerprint: string | null;
  previousKey: string | null;
}): { idempotencyKey: string; fingerprint: string } {
  const fingerprint = buildWalletCreditSubmissionFingerprint(input);
  if (
    input.previousKey &&
    input.previousFingerprint &&
    input.previousFingerprint === fingerprint
  ) {
    return { idempotencyKey: input.previousKey, fingerprint };
  }
  return {
    idempotencyKey: createWalletCreditIdempotencyKey(),
    fingerprint,
  };
}

export function mapFirebaseCallableError(err: unknown): {
  kind: 'not_found' | 'permission' | 'conflict' | 'network' | 'validation' | 'unknown';
  message: string;
  code?: string;
} {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const messageFromServer =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';

  const normalized = code.replace(/^functions\//, '');

  if (
    normalized === 'not-found' ||
    /not[\s_-]?found/i.test(messageFromServer)
  ) {
    return {
      kind: 'not_found',
      code: normalized || code,
      message:
        'No customer wallet was found for that phone number. Check the exact +260 number and try again.',
    };
  }

  if (
    normalized === 'permission-denied' ||
    normalized === 'unauthenticated'
  ) {
    return {
      kind: 'permission',
      code: normalized || code,
      message:
        'You do not have permission to credit customer wallets. Sign in again as a verified Super Admin.',
    };
  }

  if (
    normalized === 'already-exists' ||
    normalized === 'aborted' ||
    normalized === 'failed-precondition' ||
    normalized === 'resource-exhausted'
  ) {
    return {
      kind: 'conflict',
      code: normalized || code,
      message:
        messageFromServer ||
        'This credit conflicts with an existing operation. Review the details or retry with a new submission.',
    };
  }

  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'cancelled' ||
    /network|offline|Failed to fetch|timeout/i.test(messageFromServer) ||
    code === 'NETWORK_ERROR'
  ) {
    return {
      kind: 'network',
      code: normalized || code || 'network',
      message:
        'Network error while contacting wallet services. Check your connection and try again.',
    };
  }

  if (normalized === 'invalid-argument') {
    return {
      kind: 'validation',
      code: normalized,
      message:
        messageFromServer ||
        'The credit request was rejected as invalid. Check the phone, amount, and reason.',
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message:
      messageFromServer ||
      'Wallet credit failed unexpectedly. Try again or contact engineering support.',
  };
}
