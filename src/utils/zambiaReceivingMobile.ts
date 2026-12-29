/**
 * Zambia receiving mobile-number rules aligned with backend normalizeZambianPhone.
 * Canonical stored form: +260 followed by nine local digits whose first digit is 1-9.
 */

const ZAMBIAN_E164 = /^\+260[1-9]\d{8}$/;

export function normalizeZambiaReceivingMobile(input: string): string | null {
  const compacted = input.trim().replace(/[^\d+]/g, '');
  if (compacted === '') return null;
  let national: string | null = null;
  if (/^\+260\d{9}$/.test(compacted)) {
    national = compacted.substring(4);
  } else if (/^260\d{9}$/.test(compacted)) {
    national = compacted.substring(3);
  } else if (/^0\d{9}$/.test(compacted)) {
    national = compacted.substring(1);
  } else if (/^[1-9]\d{8}$/.test(compacted)) {
    national = compacted;
  }
  if (national === null || !/^[1-9]\d{8}$/.test(national)) {
    return null;
  }
  const e164 = `+260${national}`;
  return ZAMBIAN_E164.test(e164) ? e164 : null;
}

export function isCanonicalZambiaReceivingMobile(value: string): boolean {
  return ZAMBIAN_E164.test(value.trim());
}

export function formatZambiaReceivingMobile(value: string): string {
  const canonical = normalizeZambiaReceivingMobile(value);
  if (!canonical) return value;
  return `+260 ${canonical.slice(4, 6)} ${canonical.slice(6, 9)} ${canonical.slice(9)}`;
}

export function localDigitsFromCanonical(value: string | null | undefined): string {
  const canonical = value ? normalizeZambiaReceivingMobile(value) : null;
  return canonical ? canonical.slice(4) : '';
}

export function applyZambiaMobileInput(raw: string): {
  localDigits: string;
  canonical: string | null;
  error: string | null;
} {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { localDigits: '', canonical: null, error: null };
  }
  const canonical = normalizeZambiaReceivingMobile(trimmed);
  if (canonical) {
    return {
      localDigits: canonical.slice(4),
      canonical,
      error: null,
    };
  }
  const compacted = trimmed.replace(/[^\d+]/g, '');
  if (/[^\d+\s-]/.test(trimmed) && compacted.replace(/\D/g, '') === '') {
    return {
      localDigits: trimmed,
      canonical: null,
      error: 'Enter a valid Zambia mobile number.',
    };
  }
  if (compacted.startsWith('+') && !compacted.startsWith('+260')) {
    return {
      localDigits: trimmed,
      canonical: null,
      error: 'Enter a Zambia mobile number with country code +260.',
    };
  }
  const digits = compacted.replace(/\D/g, '');
  if (digits.startsWith('260') && digits.length !== 12) {
    return {
      localDigits: trimmed,
      canonical: null,
      error: 'Enter exactly nine local digits after +260.',
    };
  }
  if (!digits.startsWith('260') && !digits.startsWith('0') && digits.length !== 9) {
    return {
      localDigits: trimmed,
      canonical: null,
      error: 'Enter exactly nine local digits.',
    };
  }
  if (
    (digits.length === 9 && digits.startsWith('0')) ||
    (digits.length === 10 && digits.startsWith('0') && digits[1] === '0') ||
    (digits.startsWith('260') && digits[3] === '0')
  ) {
    return {
      localDigits: trimmed,
      canonical: null,
      error: 'The first local digit cannot be zero.',
    };
  }
  return {
    localDigits: trimmed,
    canonical: null,
    error: 'Enter a valid Zambia mobile number.',
  };
}
