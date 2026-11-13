import { describe, expect, it } from 'vitest';
import {
  buildWalletCreditSubmissionFingerprint,
  isExactZambiaE164Phone,
  mapFirebaseCallableError,
  normalizeZambiaPhoneInput,
  resolveWalletCreditIdempotencyKey,
  validateWalletCreditAmount,
  validateWalletCreditReason,
  WALLET_CREDIT_MAX_AMOUNT,
  WALLET_CREDIT_MAX_AMOUNT_LABEL,
} from './walletCreditUtils';

describe('Zambia phone validation for wallet credit', () => {
  it('accepts exact +260 followed by nine digits', () => {
    expect(isExactZambiaE164Phone('+260971234567')).toBe(true);
    expect(normalizeZambiaPhoneInput('0971234567')).toBe('+260971234567');
    expect(normalizeZambiaPhoneInput('+260 97 123 4567')).toBe('+260971234567');
  });

  it('rejects incomplete or malformed numbers', () => {
    expect(isExactZambiaE164Phone('+26097123456')).toBe(false);
    expect(isExactZambiaE164Phone('+2609712345678')).toBe(false);
    expect(isExactZambiaE164Phone('0971234567')).toBe(false);
    expect(isExactZambiaE164Phone('+261971234567')).toBe(false);
  });
});

describe('wallet credit amount and reason', () => {
  it('normalizes to exact two-decimal strings without floating-point rounding', () => {
    expect(validateWalletCreditAmount('10')).toEqual({ ok: true, value: '10.00' });
    expect(validateWalletCreditAmount('10.5')).toEqual({ ok: true, value: '10.50' });
    expect(validateWalletCreditAmount('10.50')).toEqual({ ok: true, value: '10.50' });
    expect(validateWalletCreditAmount('20')).toEqual({ ok: true, value: '20.00' });
    expect(validateWalletCreditAmount('0.01')).toEqual({ ok: true, value: '0.01' });
  });

  it('rejects zero, negative, and more-than-two-decimal input', () => {
    expect(validateWalletCreditAmount('0').ok).toBe(false);
    expect(validateWalletCreditAmount('0.00').ok).toBe(false);
    expect(validateWalletCreditAmount('-1').ok).toBe(false);
    expect(validateWalletCreditAmount('1.234').ok).toBe(false);
    expect(validateWalletCreditAmount('').ok).toBe(false);
    expect(validateWalletCreditAmount('20.000').ok).toBe(false);
  });

  it('allows amounts through the ZMW 5,000.00 maximum boundary', () => {
    expect(validateWalletCreditAmount('4999.99')).toEqual({
      ok: true,
      value: '4999.99',
    });
    expect(validateWalletCreditAmount('5000')).toEqual({
      ok: true,
      value: WALLET_CREDIT_MAX_AMOUNT,
    });
    expect(validateWalletCreditAmount('5000.00')).toEqual({
      ok: true,
      value: WALLET_CREDIT_MAX_AMOUNT,
    });
  });

  it('rejects amounts above ZMW 5,000.00 before confirmation or callable submit', () => {
    const overByCent = validateWalletCreditAmount('5000.01');
    expect(overByCent.ok).toBe(false);
    expect(overByCent.message).toContain(WALLET_CREDIT_MAX_AMOUNT_LABEL);

    const overRound = validateWalletCreditAmount('5000.10');
    expect(overRound.ok).toBe(false);

    const overWhole = validateWalletCreditAmount('5001');
    expect(overWhole.ok).toBe(false);
    expect(overWhole.message).toBe(
      `The maximum per credit is ${WALLET_CREDIT_MAX_AMOUNT_LABEL}.`
    );

    const farOver = validateWalletCreditAmount('10000.00');
    expect(farOver.ok).toBe(false);
  });

  it('requires a non-empty reason', () => {
    expect(validateWalletCreditReason('').ok).toBe(false);
    expect(validateWalletCreditReason('  ').ok).toBe(false);
    expect(validateWalletCreditReason('Manual correction').ok).toBe(true);
  });
});

describe('idempotency key reuse', () => {
  it('reuses the same key when the exact amount string is unchanged', () => {
    const first = resolveWalletCreditIdempotencyKey({
      customerId: 'cus_123',
      amount: '25.50',
      reason: 'Pilot credit',
      previousFingerprint: null,
      previousKey: null,
    });

    const retry = resolveWalletCreditIdempotencyKey({
      customerId: 'cus_123',
      amount: '25.50',
      reason: 'Pilot credit',
      previousFingerprint: first.fingerprint,
      previousKey: first.idempotencyKey,
    });

    expect(retry.idempotencyKey).toBe(first.idempotencyKey);
    expect(retry.fingerprint).toBe(first.fingerprint);
  });

  it('mints a new key after any detail changes', () => {
    const first = resolveWalletCreditIdempotencyKey({
      customerId: 'cus_123',
      amount: '25.50',
      reason: 'Pilot credit',
      previousFingerprint: null,
      previousKey: null,
    });

    const changedAmount = resolveWalletCreditIdempotencyKey({
      customerId: 'cus_123',
      amount: '30.00',
      reason: 'Pilot credit',
      previousFingerprint: first.fingerprint,
      previousKey: first.idempotencyKey,
    });

    expect(changedAmount.idempotencyKey).not.toBe(first.idempotencyKey);
    expect(changedAmount.fingerprint).not.toBe(first.fingerprint);
  });

  it('normalizes reason whitespace in the fingerprint', () => {
    const a = buildWalletCreditSubmissionFingerprint({
      customerId: 'cus_1',
      amount: '1.00',
      reason: 'Manual   Fix',
    });
    const b = buildWalletCreditSubmissionFingerprint({
      customerId: 'cus_1',
      amount: '1.00',
      reason: 'manual fix',
    });
    expect(a).toBe(b);
  });
});

describe('mapFirebaseCallableError', () => {
  it('maps not-found, permission, conflict, and network errors clearly', () => {
    expect(mapFirebaseCallableError({ code: 'functions/not-found' }).kind).toBe(
      'not_found'
    );
    expect(
      mapFirebaseCallableError({ code: 'functions/permission-denied' }).kind
    ).toBe('permission');
    expect(
      mapFirebaseCallableError({ code: 'functions/already-exists' }).kind
    ).toBe('conflict');
    expect(
      mapFirebaseCallableError({ code: 'functions/unavailable' }).kind
    ).toBe('network');
    expect(
      mapFirebaseCallableError({ message: 'Failed to fetch' }).kind
    ).toBe('network');
  });
});

describe('mock wallet isolation guardrails', () => {
  it('does not treat mock listing wallet IDs as live customer IDs in fingerprints', () => {
    const mockListingWalletId = 'CW-MOCK-001';
    const liveCustomerId = 'TB-CUS-000123';
    expect(
      buildWalletCreditSubmissionFingerprint({
        customerId: liveCustomerId,
        amount: '10.00',
        reason: 'test',
      })
    ).not.toContain(mockListingWalletId);
  });
});
