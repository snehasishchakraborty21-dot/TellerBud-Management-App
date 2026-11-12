import { httpsCallable } from 'firebase/functions';
import { getFirebaseAuth, getFirebaseFunctions } from '../lib/firebase';
import {
  CreditCustomerWalletRequest,
  CreditCustomerWalletResult,
  LookupCustomerForWalletCreditRequest,
  WalletCreditCustomerLookup,
  WalletCreditError,
} from '../types/walletCredit';
import {
  isExactZambiaE164Phone,
  mapFirebaseCallableError,
  validateWalletCreditAmount,
  validateWalletCreditReason,
} from '../utils/walletCreditUtils';

function asNumber(value: unknown, field: string): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) {
    throw { code: 'invalid-argument', message: `Invalid ${field} in response.` };
  }
  return n;
}

/** Builds the exact callable payload — field name must be phoneE164. */
export function buildLookupCustomerForWalletCreditRequest(
  phoneE164: string
): LookupCustomerForWalletCreditRequest {
  return { phoneE164: phoneE164.trim() };
}

/**
 * Builds the exact creditCustomerWallet callable payload.
 * `amount` must already be an exact two-decimal string (e.g. "20.00").
 */
export function buildCreditCustomerWalletRequest(input: {
  customerId: string;
  amount: string;
  reason: string;
  idempotencyKey: string;
}): CreditCustomerWalletRequest {
  if (typeof input.amount !== 'string') {
    throw {
      kind: 'validation',
      message: 'Amount must be a string in exact two-decimal ZMW form (e.g. "20.00").',
    } satisfies WalletCreditError;
  }

  const amountCheck = validateWalletCreditAmount(input.amount);
  if (!amountCheck.ok || !amountCheck.value) {
    throw {
      kind: 'validation',
      message: amountCheck.message || 'Invalid amount.',
    } satisfies WalletCreditError;
  }

  return {
    customerId: input.customerId.trim(),
    amount: amountCheck.value,
    reason: input.reason.trim(),
    idempotencyKey: input.idempotencyKey.trim(),
  };
}

export function parseLookupResponse(data: unknown): WalletCreditCustomerLookup {
  if (!data || typeof data !== 'object') {
    throw { code: 'internal', message: 'Empty lookup response from wallet service.' };
  }
  const raw = data as Record<string, unknown>;
  const customerId = String(raw.customerId ?? '').trim();
  const customerName = String(raw.customerName ?? '').trim();
  const phoneE164 = String(raw.phoneE164 ?? '').trim();
  const currency = String(raw.currency ?? '').trim();

  if (!customerId || !customerName || !phoneE164 || !currency) {
    throw {
      code: 'internal',
      message:
        'Lookup response was missing required fields (customerId, customerName, phoneE164, currency).',
    };
  }

  return {
    customerId,
    customerName,
    phoneE164,
    currency,
    settledBalance: asNumber(raw.settledBalance, 'settledBalance'),
    heldAmount: asNumber(raw.heldAmount, 'heldAmount'),
    spendableAmount: asNumber(raw.spendableAmount, 'spendableAmount'),
  };
}

export function parseCreditResponse(
  data: unknown,
  request: CreditCustomerWalletRequest
): CreditCustomerWalletResult {
  if (!data || typeof data !== 'object') {
    throw { code: 'internal', message: 'Empty credit response from wallet service.' };
  }
  const raw = data as Record<string, unknown>;
  const ledgerEntryId = String(raw.ledgerEntryId ?? '').trim();

  if (!ledgerEntryId) {
    throw {
      code: 'internal',
      message: 'Credit response was missing ledgerEntryId.',
    };
  }

  if (raw.created === undefined || raw.created === null) {
    throw {
      code: 'internal',
      message: 'Credit response was missing created.',
    };
  }

  const created =
    typeof raw.created === 'boolean'
      ? raw.created
      : String(raw.created).toLowerCase() === 'true';

  // Prefer the exact submitted amount string; never coerce a JS number into the result.
  let amount = request.amount;
  if (typeof raw.amount === 'string') {
    const normalized = validateWalletCreditAmount(raw.amount);
    if (normalized.ok && normalized.value) {
      amount = normalized.value;
    }
  }

  return {
    ledgerEntryId,
    created,
    customerId: String(raw.customerId ?? request.customerId).trim(),
    amount,
    settledBalance: asNumber(raw.settledBalance, 'settledBalance'),
    heldAmount: asNumber(raw.heldAmount, 'heldAmount'),
    spendableAmount: asNumber(raw.spendableAmount, 'spendableAmount'),
  };
}

async function assertSignedInSuperAdminSession(): Promise<void> {
  const auth = getFirebaseAuth();
  const user = auth.currentUser;
  if (!user) {
    const error: WalletCreditError = {
      kind: 'permission',
      message:
        'Sign in as a verified Firebase Super Admin before crediting a customer wallet.',
      code: 'unauthenticated',
    };
    throw error;
  }
}

function toWalletCreditError(err: unknown): WalletCreditError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as WalletCreditError).kind === 'string'
  ) {
    return err as WalletCreditError;
  }
  return mapFirebaseCallableError(err);
}

export const walletCreditService = {
  /**
   * Live lookup only — does not read mock Customer Wallets or localStorage.
   * Callable request contract: { phoneE164: "+260XXXXXXXXX" }
   */
  async lookupCustomerForWalletCredit(
    phoneE164: string
  ): Promise<WalletCreditCustomerLookup> {
    const phone = phoneE164.trim();
    if (!isExactZambiaE164Phone(phone)) {
      throw {
        kind: 'validation',
        message:
          'Enter an exact Zambia phone number as +260 followed by nine digits (example: +260971234567).',
      } satisfies WalletCreditError;
    }

    const payload = buildLookupCustomerForWalletCreditRequest(phone);

    try {
      await assertSignedInSuperAdminSession();
      const callable = httpsCallable<
        LookupCustomerForWalletCreditRequest,
        unknown
      >(getFirebaseFunctions(), 'lookupCustomerForWalletCredit');
      const result = await callable(payload);
      return parseLookupResponse(result.data);
    } catch (err) {
      throw toWalletCreditError(err);
    }
  },

  /**
   * Live credit via callable. Never writes mock/localStorage wallet balances.
   * Request: { customerId, amount: "20.00", reason, idempotencyKey }
   */
  async creditCustomerWallet(
    request: CreditCustomerWalletRequest
  ): Promise<CreditCustomerWalletResult> {
    if (typeof request.amount !== 'string') {
      throw {
        kind: 'validation',
        message: 'Amount must be a string in exact two-decimal ZMW form (e.g. "20.00").',
      } satisfies WalletCreditError;
    }

    const amountCheck = validateWalletCreditAmount(request.amount);
    if (!amountCheck.ok || !amountCheck.value) {
      throw {
        kind: 'validation',
        message: amountCheck.message || 'Invalid amount.',
      } satisfies WalletCreditError;
    }

    const reasonCheck = validateWalletCreditReason(request.reason);
    if (!reasonCheck.ok || !reasonCheck.value) {
      throw {
        kind: 'validation',
        message: reasonCheck.message || 'Invalid reason.',
      } satisfies WalletCreditError;
    }

    const customerId = request.customerId.trim();
    if (!customerId) {
      throw {
        kind: 'validation',
        message: 'customerId is required from the live lookup response.',
      } satisfies WalletCreditError;
    }

    const idempotencyKey = request.idempotencyKey.trim();
    if (!idempotencyKey) {
      throw {
        kind: 'validation',
        message: 'idempotencyKey is required.',
      } satisfies WalletCreditError;
    }

    const payload = buildCreditCustomerWalletRequest({
      customerId,
      amount: amountCheck.value,
      reason: reasonCheck.value,
      idempotencyKey,
    });

    try {
      await assertSignedInSuperAdminSession();
      const callable = httpsCallable<CreditCustomerWalletRequest, unknown>(
        getFirebaseFunctions(),
        'creditCustomerWallet'
      );
      const result = await callable(payload);
      return parseCreditResponse(result.data, payload);
    } catch (err) {
      throw toWalletCreditError(err);
    }
  },
};
