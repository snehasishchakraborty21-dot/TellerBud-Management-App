import { mapSavedCustomerNativeDiallerConfigurationReason } from './cashPickupProviderConfiguration';
import type { ProviderConfigurationRecord } from '../types/cashPickupProviderConfiguration';

export function providerHasExecutionMethod(
  configuration: Pick<
    ProviderConfigurationRecord,
    'customerExecutionMethod' | 'agentExecutionMethod'
  > | null
): boolean {
  if (!configuration) return false;
  return (
    configuration.customerExecutionMethod !== 'none' ||
    configuration.agentExecutionMethod !== 'none'
  );
}

export function canActivateProviderConfiguration(
  configuration: ProviderConfigurationRecord | null
): boolean {
  return (
    !!configuration &&
    configuration.approvalStatus === 'approved' &&
    configuration.mobileNumberTransactionSupported === true &&
    providerHasExecutionMethod(configuration) &&
    mapSavedCustomerNativeDiallerConfigurationReason(configuration) === null
  );
}
