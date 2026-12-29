import { httpsCallable } from 'firebase/functions';
import {
  parseProviderConfigurationDetail,
  parseProviderConfigurationList,
  parseSaveProviderConfigurationResult,
} from '../auth/cashPickupProviderConfiguration';
import { mapCashPickupCallableError } from '../auth/cashPickupCallableErrors';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  CashPickupCallableError,
  ProviderConfigurationDetail,
  ProviderConfigurationListItem,
  ReviewProviderConfigurationInput,
  SaveProviderConfigurationInput,
  SaveProviderConfigurationResult,
} from '../types/cashPickupProviderConfiguration';
import { CASH_PICKUP_VENDOR_CODES } from '../types/cashPickupPhase1';
import { getCashPickupReviewBridge } from './cashPickupReviewBridge';

async function invokeCallable(name: string, payload: unknown): Promise<unknown> {
  const review = getCashPickupReviewBridge();
  if (review) {
    return review.call(name, payload);
  }
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message: 'Provider configuration is unavailable.',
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

export async function listAdminCashPickupProviderConfigurations(): Promise<
  ProviderConfigurationListItem[]
> {
  try {
    const data = await invokeCallable('listAdminCashPickupProviderConfigurations', {});
    const parsed = parseProviderConfigurationList(data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'Provider configuration response could not be read.',
      } satisfies CashPickupCallableError;
    }
    return parsed;
  } catch (err) {
    throw mapCashPickupCallableError(
      err,
      'Provider configuration is unavailable.'
    );
  }
}

export async function getAdminCashPickupProviderConfiguration(
  vendorCode: string
): Promise<ProviderConfigurationDetail> {
  if (!CASH_PICKUP_VENDOR_CODES.includes(vendorCode)) {
    throw {
      kind: 'invalid_argument',
      message: 'Select a supported provider.',
    } satisfies CashPickupCallableError;
  }
  try {
    const data = await invokeCallable('getAdminCashPickupProviderConfiguration', {
      vendorCode,
    });
    const parsed = parseProviderConfigurationDetail(data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'Provider configuration detail could not be read.',
      } satisfies CashPickupCallableError;
    }
    return parsed;
  } catch (err) {
    throw mapCashPickupCallableError(
      err,
      'Provider configuration detail is unavailable.'
    );
  }
}

export async function saveAdminCashPickupProviderConfiguration(
  input: SaveProviderConfigurationInput
): Promise<SaveProviderConfigurationResult> {
  try {
    const data = await invokeCallable(
      'saveAdminCashPickupProviderConfiguration',
      input
    );
    const parsed = parseSaveProviderConfigurationResult(data);
    if (!parsed || parsed.approvalStatus !== 'draft') {
      throw {
        kind: 'service_unavailable',
        message: 'The configuration was not confirmed as saved.',
      } satisfies CashPickupCallableError;
    }
    return parsed;
  } catch (err) {
    throw mapCashPickupCallableError(err, 'The configuration could not be saved.');
  }
}

export async function reviewAdminCashPickupProviderConfiguration(
  input: ReviewProviderConfigurationInput
): Promise<SaveProviderConfigurationResult> {
  try {
    const payload: Record<string, unknown> = {
      vendorCode: input.vendorCode,
      expectedVersion: input.expectedVersion,
      action: input.action,
    };
    if (input.action === 'reject') {
      payload.reason = input.reason ?? '';
    }
    const data = await invokeCallable(
      'reviewAdminCashPickupProviderConfiguration',
      payload
    );
    const parsed = parseSaveProviderConfigurationResult(data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'The review action was not confirmed.',
      } satisfies CashPickupCallableError;
    }
    return parsed;
  } catch (err) {
    throw mapCashPickupCallableError(err, 'The review action could not be completed.');
  }
}

export async function enrichProviderConfigurationDirectory(
  items: ProviderConfigurationListItem[]
): Promise<ProviderConfigurationListItem[]> {
  const enriched: ProviderConfigurationListItem[] = [];
  for (const item of items) {
    if (!item.configured) {
      enriched.push(item);
      continue;
    }
    try {
      const detail = await getAdminCashPickupProviderConfiguration(item.vendorCode);
      const config = detail.configuration;
      enriched.push({
        ...item,
        customerExecutionMethod: config?.customerExecutionMethod ?? null,
        agentExecutionMethod: config?.agentExecutionMethod ?? null,
        mobileNumberTransactionSupported:
          config?.mobileNumberTransactionSupported === true,
        supportedTransactionTypes: config?.supportedTransactionTypes ?? null,
        updatedAtIso: config?.updatedAtIso ?? item.updatedAtIso,
      });
    } catch {
      enriched.push(item);
    }
  }
  return enriched;
}
