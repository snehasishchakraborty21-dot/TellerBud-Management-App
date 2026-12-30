import type {
  AgentExecutionMethod,
  CashPickupTransactionType,
  CashPickupVendorType,
  CustomerExecutionMethod,
  ProviderExecutionMethod,
  ReceivingIdentifierType,
} from './cashPickupPhase1';

export type ProviderApprovalStatus = 'draft' | 'approved' | 'rejected' | 'unconfigured';
export type ProviderActivationStatus = 'disabled' | 'enabled' | 'suspended';
export type ProviderReviewAction =
  | 'approve'
  | 'reject'
  | 'activate'
  | 'suspend'
  | 'deactivate';

export interface ProviderUssdProcedure {
  officiallyConfirmed: boolean;
  template: string;
  placeholders: string[];
}

export interface ManualMenuProcedure {
  officiallyConfirmed: boolean;
  entryCode: string;
  steps: string[];
}

export interface MtnSenderReferencePolicy {
  requiredForDeposit: boolean;
  prefix: string;
  randomLength: number;
  operationallyValidated: boolean;
}

export interface ProviderManualProcedureConfig {
  mode: 'concatenated_ussd' | 'interactive_menu_root';
  entryCode: string;
  officiallyConfirmed: boolean;
  customerWithdrawal: ManualMenuProcedure | null;
  agentDeposit: ManualMenuProcedure | null;
  agentAirtime: ManualMenuProcedure | null;
  customerBalanceEnquiry: ManualMenuProcedure | null;
  agentBalanceEnquiry: ManualMenuProcedure | null;
  agentLastFiveTransactions: ManualMenuProcedure | null;
  destinationIdentifierKinds: Array<'msisdn' | 'agent_code'>;
  mtnSenderReference: MtnSenderReferencePolicy | null;
}

export const CUSTOMER_AMOUNT_REPRESENTATIONS = [
  'integer_ngwee',
  'integer_kwacha',
  'decimal_kwacha',
] as const;
export const CUSTOMER_DESTINATION_REPRESENTATIONS = [
  'e164',
  'international_digits',
  'national',
  'local_nine',
] as const;

export type CustomerAmountRepresentation =
  (typeof CUSTOMER_AMOUNT_REPRESENTATIONS)[number];
export type CustomerDestinationRepresentation =
  (typeof CUSTOMER_DESTINATION_REPRESENTATIONS)[number];

export interface CustomerDiallerProcedureFormats {
  officiallyConfirmed: boolean;
  amountRepresentation: CustomerAmountRepresentation | '';
  destinationRepresentation: CustomerDestinationRepresentation | '';
}

export interface ProviderConfigurationDraft {
  supportedTransactionTypes: CashPickupTransactionType[];
  supportedDestinationTypes: ReceivingIdentifierType[];
  beneficiaryIdentifierTypes: ReceivingIdentifierType[];
  identifierMinLength: number;
  identifierMaxLength: number;
  identifierPattern: string | null;
  executionMethod: ProviderExecutionMethod;
  customerExecutionMethod: CustomerExecutionMethod;
  agentExecutionMethod: AgentExecutionMethod;
  mobileNumberTransactionSupported: boolean;
  ussd: ProviderUssdProcedure | null;
  customerProcedure?: CustomerDiallerProcedureFormats | null;
  manualProcedure?: ProviderManualProcedureConfig | null;
  referenceRequired: boolean;
  uniquenessScope: 'provider' | 'provider_and_destination' | 'none';
  referenceMinLength: number | null;
  referenceMaxLength: number | null;
  referencePattern: string | null;
  referenceNormalization: 'none' | 'uppercase' | 'trim_uppercase';
  minAmountNgwee: number | null;
  maxAmountNgwee: number | null;
  officiallyConfirmed: boolean;
  verificationNotes: string | null;
  purchaseServices?: PurchaseServiceConfiguration[];
}

export const PURCHASE_SERVICE_CATEGORIES = [
  'mobile_airtime',
  'internet_data_bundles',
  'electricity_tokens',
  'television_subscriptions',
  'other_bill_payments',
] as const;

export type PurchaseServiceCategory = (typeof PURCHASE_SERVICE_CATEGORIES)[number];

export interface PurchaseServiceBundleOption {
  optionId: string;
  label: string;
  amountNgwee: number | null;
  officiallyConfirmed: boolean;
}

export interface PurchaseServiceConfiguration {
  category: PurchaseServiceCategory;
  enabled: boolean;
  officiallyConfirmed: boolean;
  destinationKind:
    | 'msisdn'
    | 'meter_number'
    | 'subscription_account'
    | 'bill_reference';
  identifierMinLength: number | null;
  identifierMaxLength: number | null;
  identifierPattern: string | null;
  ussd: ProviderUssdProcedure | null;
  bundles: PurchaseServiceBundleOption[];
}

export interface ProviderConfigurationRecord extends ProviderConfigurationDraft {
  vendorType: CashPickupVendorType | string;
  vendorName: string;
  vendorCode: string;
  category: CashPickupVendorType | string;
  version: number;
  approvalStatus: ProviderApprovalStatus;
  activationStatus: ProviderActivationStatus;
  effectiveAtIso: string | null;
  approvedByUid: string | null;
  approvedAtIso: string | null;
  updatedAtIso: string | null;
  updatedByUid: string | null;
  rejectionReason: string | null;
}

export interface ProviderConfigurationListItem {
  vendorType: string;
  vendorName: string;
  vendorCode: string;
  configured: boolean;
  approvalStatus: string;
  activationStatus: string;
  officiallyConfirmed: boolean;
  version: number;
  customerExecutionMethod: CustomerExecutionMethod | null;
  agentExecutionMethod: AgentExecutionMethod | null;
  mobileNumberTransactionSupported: boolean | null;
  supportedTransactionTypes: CashPickupTransactionType[] | null;
  updatedAtIso: string | null;
}

export interface ProviderConfigurationHistoryEntry {
  version: number | null;
  action: string | null;
  atIso: string | null;
  actorUid: string | null;
}

export interface ProviderConfigurationDetail {
  vendorCode: string;
  configuration: ProviderConfigurationRecord | null;
  history: ProviderConfigurationHistoryEntry[];
}

export interface SaveProviderConfigurationInput {
  vendorCode: string;
  expectedVersion: number;
  draft: ProviderConfigurationDraft;
}

export interface SaveProviderConfigurationResult {
  vendorCode: string;
  version: number;
  approvalStatus: string;
  activationStatus: string;
}

export interface ReviewProviderConfigurationInput {
  vendorCode: string;
  expectedVersion: number;
  action: ProviderReviewAction;
  reason?: string;
}

export type CashPickupCallableErrorKind =
  | 'unauthenticated'
  | 'permission_denied'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'conflict'
  | 'service_unavailable'
  | 'network'
  | 'unknown';

export interface CashPickupCallableError {
  kind: CashPickupCallableErrorKind;
  message: string;
  code?: string;
  reason?: string;
}
