import { httpsCallable } from 'firebase/functions';
import {
  parseAdminReceivingAccountList,
  parseBusinessOwnerCashPickupProviderApprovals,
  parseOwnerReceivingAccountList,
  parseReceivingAccountDetail,
  parseReviewReceivingAccountResult,
  parseSubmitReceivingAccountResult,
  type BusinessOwnerCashPickupProviderApprovals,
} from '../auth/boothReceivingAccounts';
import { mapCashPickupCallableError } from '../auth/cashPickupCallableErrors';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type { CashPickupCallableError } from '../types/cashPickupProviderConfiguration';
import type {
  BoothReceivingAccountDetail,
  BoothReceivingAccountListItem,
  ReviewBoothReceivingAccountInput,
  SubmitBoothReceivingAccountInput,
  SubmitBoothReceivingAccountResult,
} from '../types/boothReceivingAccounts';
import {
  BOOTH_ID_PATTERN,
  BUSINESS_ID_PATTERN,
  STORE_ID_PATTERN,
} from '../types/boothReceivingAccounts';
import { CASH_PICKUP_VENDOR_CODES } from '../types/cashPickupPhase1';
import { normalizeZambiaReceivingMobile } from '../utils/zambiaReceivingMobile';
import { getCashPickupReviewBridge } from './cashPickupReviewBridge';

async function invokeCallable(name: string, payload: unknown): Promise<unknown> {
  const review = getCashPickupReviewBridge();
  if (review) {
    return review.call(name, payload);
  }
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message: 'Receiving mobile numbers are unavailable.',
    } satisfies CashPickupCallableError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Your session has expired. Sign in again.',
    } satisfies CashPickupCallableError;
  }
  const callable = httpsCallable(getFirebaseFunctions(), name);
  const result = await callable(payload);
  return result.data;
}

function assertStoreBooth(storeId: string, boothId: string): void {
  if (!STORE_ID_PATTERN.test(storeId) || !BOOTH_ID_PATTERN.test(boothId)) {
    throw {
      kind: 'invalid_argument',
      message: 'Select an authorized Store and Booth.',
    } satisfies CashPickupCallableError;
  }
}

export async function getBusinessOwnerCashPickupProviderApprovals(): Promise<BusinessOwnerCashPickupProviderApprovals> {
  try {
    const data = await invokeCallable(
      'getBusinessOwnerCashPickupProviderApprovals',
      {}
    );
    const parsed = parseBusinessOwnerCashPickupProviderApprovals(data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'Approved providers could not be read.',
      } satisfies CashPickupCallableError;
    }
    return parsed;
  } catch (err) {
    throw mapCashPickupCallableError(
      err,
      'Approved providers are unavailable.'
    );
  }
}

export async function listBusinessOwnerBoothReceivingAccounts(input: {
  storeId: string;
  boothId: string;
}): Promise<BoothReceivingAccountListItem[]> {
  assertStoreBooth(input.storeId, input.boothId);
  try {
    const data = await invokeCallable('listBusinessOwnerBoothReceivingAccounts', {
      storeId: input.storeId,
      boothId: input.boothId,
    });
    const parsed = parseOwnerReceivingAccountList(data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'Receiving number list could not be read.',
      } satisfies CashPickupCallableError;
    }
    return parsed;
  } catch (err) {
    throw mapCashPickupCallableError(
      err,
      'Receiving mobile numbers are unavailable.'
    );
  }
}

export async function getBusinessOwnerBoothReceivingAccount(input: {
  storeId: string;
  boothId: string;
  vendorCode: string;
}): Promise<BoothReceivingAccountDetail> {
  assertStoreBooth(input.storeId, input.boothId);
  if (!CASH_PICKUP_VENDOR_CODES.includes(input.vendorCode)) {
    throw {
      kind: 'invalid_argument',
      message: 'Select a supported provider.',
    } satisfies CashPickupCallableError;
  }
  try {
    const data = await invokeCallable('getBusinessOwnerBoothReceivingAccount', input);
    const parsed = parseReceivingAccountDetail(data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'Receiving number detail could not be read.',
      } satisfies CashPickupCallableError;
    }
    return parsed;
  } catch (err) {
    throw mapCashPickupCallableError(
      err,
      'Receiving number detail is unavailable.'
    );
  }
}

export async function submitBusinessOwnerBoothReceivingAccount(
  input: SubmitBoothReceivingAccountInput
): Promise<SubmitBoothReceivingAccountResult> {
  assertStoreBooth(input.storeId, input.boothId);
  if (input.destinationType !== 'msisdn' && input.destinationType !== 'agent_code') {
    throw {
      kind: 'invalid_argument',
      message: 'This receiving destination type is not supported.',
    } satisfies CashPickupCallableError;
  }
  if (input.destinationType === 'agent_code' && input.vendorCode !== 'AIRTEL-ZM') {
    throw {
      kind: 'invalid_argument',
      message: 'Agent Code receiving destinations are available only for Airtel Money.',
    } satisfies CashPickupCallableError;
  }
  let destinationValue = input.destinationValue.trim();
  if (input.destinationType === 'msisdn') {
    const canonical = normalizeZambiaReceivingMobile(input.destinationValue);
    if (!canonical) {
      throw {
        kind: 'invalid_argument',
        message: 'Enter a valid Zambia mobile number.',
      } satisfies CashPickupCallableError;
    }
    destinationValue = canonical;
  } else if (
    destinationValue === '' ||
    /^TB-[A-Z]{3}-\d{6}$/i.test(destinationValue)
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'Enter the provider-issued Agent Code. A TellerBud Agent ID cannot be used.',
    } satisfies CashPickupCallableError;
  }
  try {
    const payload: Record<string, unknown> = {
      storeId: input.storeId,
      boothId: input.boothId,
      vendorCode: input.vendorCode,
      destinationType: input.destinationType,
      destinationValue,
      expectedVersion: input.expectedVersion,
    };
    if (input.displayName) payload.displayName = input.displayName;
    const data = await invokeCallable(
      'submitBusinessOwnerBoothReceivingAccount',
      payload
    );
    const parsed = parseSubmitReceivingAccountResult(data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'The submission was not confirmed.',
      } satisfies CashPickupCallableError;
    }
    return parsed;
  } catch (err) {
    throw mapCashPickupCallableError(
      err,
      'The receiving mobile number could not be submitted.'
    );
  }
}

export async function listAdminBoothReceivingAccounts(input?: {
  verificationStatus?: string | null;
}): Promise<BoothReceivingAccountListItem[]> {
  try {
    const payload: Record<string, unknown> = {};
    if (input?.verificationStatus) {
      payload.verificationStatus = input.verificationStatus;
    }
    const data = await invokeCallable('listAdminBoothReceivingAccounts', payload);
    const parsed = parseAdminReceivingAccountList(data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'Receiving number review list could not be read.',
      } satisfies CashPickupCallableError;
    }
    return parsed;
  } catch (err) {
    throw mapCashPickupCallableError(
      err,
      'Receiving number review is unavailable.'
    );
  }
}

export async function getAdminBoothReceivingAccount(input: {
  businessId: string;
  storeId: string;
  boothId: string;
  vendorCode: string;
}): Promise<BoothReceivingAccountDetail> {
  if (
    !BUSINESS_ID_PATTERN.test(input.businessId) ||
    !STORE_ID_PATTERN.test(input.storeId) ||
    !BOOTH_ID_PATTERN.test(input.boothId)
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'The receiving number record is unavailable.',
    } satisfies CashPickupCallableError;
  }
  try {
    const data = await invokeCallable('getAdminBoothReceivingAccount', input);
    const parsed = parseReceivingAccountDetail(data, {
      requireAdminOwnershipFlag: true,
    });
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'Receiving number detail could not be read.',
      } satisfies CashPickupCallableError;
    }
    return parsed;
  } catch (err) {
    throw mapCashPickupCallableError(
      err,
      'Receiving number detail is unavailable.'
    );
  }
}

export async function reviewAdminBoothReceivingAccount(
  input: ReviewBoothReceivingAccountInput
): Promise<{
  verificationStatus: string;
  version: number;
  ownershipIndependentlyVerified: false;
}> {
  try {
    const payload: Record<string, unknown> = {
      businessId: input.businessId,
      storeId: input.storeId,
      boothId: input.boothId,
      vendorCode: input.vendorCode,
      expectedVersion: input.expectedVersion,
      action: input.action,
    };
    if (input.action === 'reject') payload.reason = input.reason ?? '';
    const data = await invokeCallable('reviewAdminBoothReceivingAccount', payload);
    const parsed = parseReviewReceivingAccountResult(data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'The review action was not confirmed.',
      } satisfies CashPickupCallableError;
    }
    return parsed;
  } catch (err) {
    throw mapCashPickupCallableError(
      err,
      'The review action could not be completed.'
    );
  }
}
