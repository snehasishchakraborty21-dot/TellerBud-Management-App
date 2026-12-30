import {
  AGENT_EXECUTION_METHODS,
  CASH_PICKUP_VENDOR_CODES,
  CASH_PICKUP_TRANSACTION_TYPES,
  CUSTOMER_EXECUTION_METHODS,
  EXECUTION_METHODS,
  IDENTIFIER_TYPES,
  type AgentExecutionMethod,
  type CashPickupTransactionType,
  type CustomerExecutionMethod,
  type ProviderExecutionMethod,
  type ReceivingIdentifierType,
} from '../types/cashPickupPhase1';
import {
  CUSTOMER_AMOUNT_REPRESENTATIONS,
  CUSTOMER_DESTINATION_REPRESENTATIONS,
  type CustomerAmountRepresentation,
  type CustomerDestinationRepresentation,
  type CustomerDiallerProcedureFormats,
  type ProviderConfigurationDetail,
  type ProviderConfigurationDraft,
  type ProviderConfigurationHistoryEntry,
  type ProviderConfigurationListItem,
  type ProviderConfigurationRecord,
  type ProviderUssdProcedure,
  type ProviderManualProcedureConfig,
  type ManualMenuProcedure,
  type PurchaseServiceConfiguration,
  type SaveProviderConfigurationResult,
  PURCHASE_SERVICE_CATEGORIES,
} from '../types/cashPickupProviderConfiguration';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

function asBooleanTrue(value: unknown): boolean {
  return value === true;
}

function asSafeInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) ? value : null;
}

export function deriveCustomerExecutionMethod(
  customerExecutionMethod: unknown,
  executionMethod: unknown
): CustomerExecutionMethod {
  if (
    customerExecutionMethod === 'none' ||
    customerExecutionMethod === 'customer_native_dialler'
  ) {
    return customerExecutionMethod;
  }
  return executionMethod === 'customer_native_dialler'
    ? 'customer_native_dialler'
    : 'none';
}

export function deriveAgentExecutionMethod(
  agentExecutionMethod: unknown,
  executionMethod: unknown
): AgentExecutionMethod {
  if (
    agentExecutionMethod === 'none' ||
    agentExecutionMethod === 'agent_in_app_dialler' ||
    agentExecutionMethod === 'agent_manual_in_app_ussd'
  ) {
    return agentExecutionMethod;
  }
  if (
    executionMethod === 'agent_in_app_dialler' ||
    executionMethod === 'agent_manual_in_app_ussd'
  ) {
    return executionMethod;
  }
  return 'none';
}

export function methodsRequireGeneratedTemplate(input: {
  executionMethod: ProviderExecutionMethod;
  customerExecutionMethod: CustomerExecutionMethod;
  agentExecutionMethod: AgentExecutionMethod;
}): boolean {
  return (
    input.executionMethod === 'customer_native_dialler' ||
    input.executionMethod === 'agent_in_app_dialler' ||
    input.customerExecutionMethod === 'customer_native_dialler' ||
    input.agentExecutionMethod === 'agent_in_app_dialler'
  );
}

export function compatibleLegacyExecutionMethod(input: {
  customerExecutionMethod: CustomerExecutionMethod;
  agentExecutionMethod: AgentExecutionMethod;
}): ProviderExecutionMethod {
  if (input.customerExecutionMethod === 'customer_native_dialler') {
    return 'customer_native_dialler';
  }
  if (input.agentExecutionMethod === 'agent_in_app_dialler') {
    return 'agent_in_app_dialler';
  }
  if (input.agentExecutionMethod === 'agent_manual_in_app_ussd') {
    return 'agent_manual_in_app_ussd';
  }
  return 'none';
}

export function parseCustomerProcedure(
  value: unknown,
  present: boolean
): CustomerDiallerProcedureFormats | null | undefined {
  if (!present) return undefined;
  if (value === null) return null;
  const root = asRecord(value);
  if (!root) return null;
  const amountRepresentation = CUSTOMER_AMOUNT_REPRESENTATIONS.includes(
    root.amountRepresentation as CustomerAmountRepresentation
  )
    ? (root.amountRepresentation as CustomerAmountRepresentation)
    : '';
  const destinationRepresentation = CUSTOMER_DESTINATION_REPRESENTATIONS.includes(
    root.destinationRepresentation as CustomerDestinationRepresentation
  )
    ? (root.destinationRepresentation as CustomerDestinationRepresentation)
    : '';
  return {
    officiallyConfirmed: asBooleanTrue(root.officiallyConfirmed),
    amountRepresentation,
    destinationRepresentation,
  };
}

export function emptyCustomerProcedure(): CustomerDiallerProcedureFormats {
  return {
    officiallyConfirmed: false,
    amountRepresentation: '',
    destinationRepresentation: '',
  };
}

export function customerAmountRepresentationLabel(
  value: string | null | undefined
): string {
  if (value === 'integer_ngwee') return 'Integer Ngwee';
  if (value === 'integer_kwacha') return 'Whole Kwacha';
  if (value === 'decimal_kwacha') return 'Decimal Kwacha';
  return 'Not selected';
}

export function customerDestinationRepresentationLabel(
  value: string | null | undefined
): string {
  if (value === 'e164') return 'International with +260';
  if (value === 'international_digits') return 'International without +';
  if (value === 'national') return 'National with leading zero';
  if (value === 'local_nine') return 'Local nine digits';
  return 'Not selected';
}

export function destinationRepresentationLength(
  representation: string | null | undefined
): number | null {
  if (representation === 'e164') return 13;
  if (representation === 'international_digits') return 12;
  if (representation === 'national') return 10;
  if (representation === 'local_nine') return 9;
  return null;
}

export function customerDestinationFitsIdentifierBounds(
  representation: string | null | undefined,
  minLength: number,
  maxLength: number
): boolean {
  const length = destinationRepresentationLength(representation);
  if (length === null) return false;
  return length >= minLength && length <= maxLength;
}

export function wholeKwachaCanRepresentNgwee(principalAmountNgwee: number): boolean {
  return (
    Number.isSafeInteger(principalAmountNgwee) &&
    principalAmountNgwee > 0 &&
    principalAmountNgwee % 100 === 0
  );
}

export function isCompleteCustomerProcedure(
  procedure: CustomerDiallerProcedureFormats | null | undefined
): procedure is CustomerDiallerProcedureFormats & {
  amountRepresentation: CustomerAmountRepresentation;
  destinationRepresentation: CustomerDestinationRepresentation;
} {
  return (
    !!procedure &&
    CUSTOMER_AMOUNT_REPRESENTATIONS.includes(
      procedure.amountRepresentation as CustomerAmountRepresentation
    ) &&
    CUSTOMER_DESTINATION_REPRESENTATIONS.includes(
      procedure.destinationRepresentation as CustomerDestinationRepresentation
    )
  );
}

export function customerProcedureMaterialSignature(input: {
  customerExecutionMethod: string;
  ussdTemplate: string | null | undefined;
  amountRepresentation: string | null | undefined;
  destinationRepresentation: string | null | undefined;
  identifierMinLength: number;
  identifierMaxLength: number;
}): string {
  return [
    input.customerExecutionMethod,
    input.ussdTemplate ?? '',
    input.amountRepresentation ?? '',
    input.destinationRepresentation ?? '',
    String(input.identifierMinLength),
    String(input.identifierMaxLength),
  ].join('|');
}

export function customerProcedureTemplateIsRenderable(
  ussd: ProviderUssdProcedure | null | undefined,
  manualProcedure?: ProviderManualProcedureConfig | null
): boolean {
  if (
    manualProcedure?.mode === 'interactive_menu_root' &&
    manualProcedure.officiallyConfirmed === true &&
    isRestrictedUssdTemplate(manualProcedure.entryCode) &&
    (ussd === null || ussd === undefined || ussd.template === manualProcedure.entryCode)
  ) {
    return true;
  }
  if (!ussd || !isRestrictedUssdTemplate(ussd.template)) return false;
  const declared = new Set(ussd.placeholders ?? []);
  if (declared.size === 0) return false;
  const found = new Set<string>();
  const matcher = /\{(destination|amount)\}/g;
  let match = matcher.exec(ussd.template);
  while (match) {
    found.add(match[1]);
    match = matcher.exec(ussd.template);
  }
  if (found.size !== declared.size) return false;
  for (const placeholder of declared) {
    if (!found.has(placeholder)) return false;
  }
  return declared.has('destination') && declared.has('amount');
}

export function mapSavedCustomerNativeDiallerConfigurationReason(
  configuration: Pick<
    ProviderConfigurationDraft,
    | 'customerExecutionMethod'
    | 'officiallyConfirmed'
    | 'mobileNumberTransactionSupported'
    | 'ussd'
    | 'customerProcedure'
    | 'manualProcedure'
    | 'identifierMinLength'
    | 'identifierMaxLength'
  > | null
): string | null {
  if (!configuration || configuration.customerExecutionMethod !== 'customer_native_dialler') {
    return null;
  }
  if (configuration.officiallyConfirmed !== true) {
    return 'customer_dialler_procedure_unavailable';
  }
  if (configuration.mobileNumberTransactionSupported !== true) {
    return 'mobile_number_support_unconfirmed';
  }
  if (configuration.manualProcedure?.mode === 'interactive_menu_root') {
    if (
      configuration.manualProcedure.officiallyConfirmed !== true ||
      configuration.manualProcedure.customerWithdrawal?.officiallyConfirmed !== true
    ) {
      return 'customer_dialler_procedure_unavailable';
    }
  } else if (!configuration.ussd || configuration.ussd.officiallyConfirmed !== true) {
    return 'customer_dialler_procedure_unavailable';
  }
  if (
    !customerProcedureTemplateIsRenderable(
      configuration.ussd,
      configuration.manualProcedure
    )
  ) {
    return 'customer_dialler_procedure_unavailable';
  }
  if (
    !configuration.customerProcedure ||
    configuration.customerProcedure.officiallyConfirmed !== true
  ) {
    return 'customer_dialler_procedure_unavailable';
  }
  if (!isCompleteCustomerProcedure(configuration.customerProcedure)) {
    return 'customer_dialler_procedure_unavailable';
  }
  if (configuration.customerProcedure.amountRepresentation === 'decimal_kwacha') {
    return 'customer_dialler_procedure_unavailable';
  }
  if (
    !customerDestinationFitsIdentifierBounds(
      configuration.customerProcedure.destinationRepresentation,
      configuration.identifierMinLength,
      configuration.identifierMaxLength
    )
  ) {
    return 'identifier_bounds_incompatible';
  }
  return null;
}

export function savedProviderReviewBlockMessage(
  configuration: ProviderConfigurationRecord | null,
  action: 'approve' | 'activate'
): string | null {
  if (!configuration) return null;
  if (action === 'approve' && configuration.officiallyConfirmed !== true) {
    return 'Official confirmation is required before approval.';
  }
  if (action === 'activate') {
    if (configuration.approvalStatus !== 'approved') {
      return 'Only an approved configuration can be activated.';
    }
    if (configuration.mobileNumberTransactionSupported !== true) {
      return 'Confirm mobile-number transaction support before approval or activation.';
    }
    if (
      configuration.customerExecutionMethod === 'none' &&
      configuration.agentExecutionMethod === 'none'
    ) {
      return 'At least one Customer or Agent execution method is required.';
    }
  }
  const reason = mapSavedCustomerNativeDiallerConfigurationReason(configuration);
  if (reason === 'mobile_number_support_unconfirmed') {
    return 'Confirm mobile-number transaction support before approval or activation.';
  }
  if (reason === 'identifier_bounds_incompatible') {
    return 'The receiving mobile number format is outside the configured identifier length limits.';
  }
  if (reason === 'customer_dialler_procedure_unavailable') {
    return 'Complete and confirm a supported Customer payment procedure before approval or activation.';
  }
  return null;
}

export function customerRelevantConfigurationChanged(
  draft: ProviderConfigurationDraft,
  configuration: ProviderConfigurationRecord | null
): boolean {
  if (!configuration) return false;
  return (
    draft.customerExecutionMethod !== configuration.customerExecutionMethod ||
    draft.mobileNumberTransactionSupported !==
      (configuration.mobileNumberTransactionSupported === true) ||
    draft.officiallyConfirmed !== (configuration.officiallyConfirmed === true) ||
    draft.identifierMinLength !== configuration.identifierMinLength ||
    draft.identifierMaxLength !== configuration.identifierMaxLength ||
    draft.identifierPattern !== configuration.identifierPattern ||
    draft.minAmountNgwee !== configuration.minAmountNgwee ||
    draft.maxAmountNgwee !== configuration.maxAmountNgwee ||
    JSON.stringify(draft.supportedDestinationTypes) !==
      JSON.stringify(configuration.supportedDestinationTypes) ||
    JSON.stringify(draft.ussd ?? null) !== JSON.stringify(configuration.ussd ?? null) ||
    (draft.customerProcedure?.amountRepresentation ?? '') !==
      (configuration.customerProcedure?.amountRepresentation ?? '') ||
    (draft.customerProcedure?.destinationRepresentation ?? '') !==
      (configuration.customerProcedure?.destinationRepresentation ?? '')
  );
}

export function customerProcedureReadiness(input: {
  customerExecutionMethod: string;
  customerProcedure: CustomerDiallerProcedureFormats | null | undefined;
  approvalStatus?: string | null;
  activationStatus?: string | null;
  identifierMinLength: number;
  identifierMaxLength: number;
}): string {
  if (input.customerExecutionMethod !== 'customer_native_dialler') {
    return input.customerProcedure
      ? 'Customer procedure stored. Customer Native Dialler is not selected.'
      : 'Customer procedure not configured';
  }
  if (!isCompleteCustomerProcedure(input.customerProcedure)) {
    return 'Incomplete configuration';
  }
  if (
    !customerDestinationFitsIdentifierBounds(
      input.customerProcedure.destinationRepresentation,
      input.identifierMinLength,
      input.identifierMaxLength
    )
  ) {
    return 'Incomplete configuration';
  }
  if (input.customerProcedure.amountRepresentation === 'decimal_kwacha') {
    return 'Unsupported format';
  }
  if (input.customerProcedure.officiallyConfirmed !== true) {
    return 'Confirmation required';
  }
  if (input.approvalStatus === 'draft') return 'Draft saved';
  if (input.approvalStatus === 'approved' && input.activationStatus !== 'enabled') {
    return 'Approved but inactive';
  }
  if (input.approvalStatus === 'approved' && input.activationStatus === 'enabled') {
    return 'Configured for Customer execution. This does not enable live payments.';
  }
  return 'Awaiting approval';
}

function parseMenu(value: unknown, fallbackEntry: string): ManualMenuProcedure | null {
  const root = asRecord(value);
  if (!root) return null;
  const steps = Array.isArray(root.steps)
    ? root.steps.filter((entry): entry is string => typeof entry === 'string' && entry.trim() !== '')
    : [];
  if (steps.length === 0) return null;
  return {
    officiallyConfirmed: asBooleanTrue(root.officiallyConfirmed),
    entryCode: asString(root.entryCode) ?? fallbackEntry,
    steps,
  };
}

export function parseManualProcedure(
  value: unknown
): ProviderManualProcedureConfig | null {
  const root = asRecord(value);
  if (!root) return null;
  if (root.mode !== 'concatenated_ussd' && root.mode !== 'interactive_menu_root') {
    return null;
  }
  const entryCode = asString(root.entryCode);
  if (!entryCode) return null;
  const kinds: Array<'msisdn' | 'agent_code'> = Array.isArray(
    root.destinationIdentifierKinds
  )
    ? root.destinationIdentifierKinds.filter(
        (entry): entry is 'msisdn' | 'agent_code' =>
          entry === 'msisdn' || entry === 'agent_code'
      )
    : ['msisdn'];
  const sender = asRecord(root.mtnSenderReference);
  return {
    mode: root.mode,
    entryCode,
    officiallyConfirmed: asBooleanTrue(root.officiallyConfirmed),
    customerWithdrawal: parseMenu(root.customerWithdrawal, entryCode),
    agentDeposit: parseMenu(root.agentDeposit, entryCode),
    agentAirtime: parseMenu(root.agentAirtime, entryCode),
    customerBalanceEnquiry: parseMenu(root.customerBalanceEnquiry, entryCode),
    agentBalanceEnquiry: parseMenu(root.agentBalanceEnquiry, entryCode),
    agentLastFiveTransactions: parseMenu(root.agentLastFiveTransactions, entryCode),
    destinationIdentifierKinds: kinds.length > 0 ? kinds : ['msisdn'],
    mtnSenderReference: sender
      ? {
          requiredForDeposit: sender.requiredForDeposit === true,
          prefix: asString(sender.prefix) ?? 'TB',
          randomLength: asSafeInt(sender.randomLength) ?? 8,
          operationallyValidated: sender.operationallyValidated === true,
        }
      : null,
  };
}

function parseUssd(value: unknown): ProviderUssdProcedure | null {
  const root = asRecord(value);
  if (!root) return null;
  const template = asString(root.template);
  if (!template) return null;
  const placeholders = Array.isArray(root.placeholders)
    ? root.placeholders.filter(
        (entry): entry is string => entry === 'destination' || entry === 'amount'
      )
    : [];
  return {
    officiallyConfirmed: asBooleanTrue(root.officiallyConfirmed),
    template,
    placeholders,
  };
}

function parseIdentifierTypes(value: unknown): ReceivingIdentifierType[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is ReceivingIdentifierType =>
    IDENTIFIER_TYPES.includes(entry as ReceivingIdentifierType)
  );
}

export function parseTransactionTypes(value: unknown): CashPickupTransactionType[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<CashPickupTransactionType>();
  const types: CashPickupTransactionType[] = [];
  for (const entry of value) {
    if (
      typeof entry === 'string' &&
      CASH_PICKUP_TRANSACTION_TYPES.includes(entry as CashPickupTransactionType) &&
      !seen.has(entry as CashPickupTransactionType)
    ) {
      const type = entry as CashPickupTransactionType;
      seen.add(type);
      types.push(type);
    }
  }
  return types;
}

export function parseProviderConfigurationRecord(
  value: unknown
): ProviderConfigurationRecord | null {
  const raw = asRecord(value);
  if (!raw) return null;
  const vendorCode = asString(raw.vendorCode);
  if (!vendorCode || !CASH_PICKUP_VENDOR_CODES.includes(vendorCode)) {
    return null;
  }
  const executionMethod = EXECUTION_METHODS.includes(
    raw.executionMethod as ProviderExecutionMethod
  )
    ? (raw.executionMethod as ProviderExecutionMethod)
    : 'none';
  const version = asSafeInt(raw.version);
  if (version === null || version < 1) return null;
  const minLength = asSafeInt(raw.identifierMinLength) ?? 9;
  const maxLength = asSafeInt(raw.identifierMaxLength) ?? 16;
  return {
    vendorType: asString(raw.vendorType) ?? '',
    vendorName: asString(raw.vendorName) ?? '',
    vendorCode,
    category: asString(raw.category) ?? asString(raw.vendorType) ?? '',
    version,
    approvalStatus:
      raw.approvalStatus === 'approved' || raw.approvalStatus === 'rejected'
        ? raw.approvalStatus
        : 'draft',
    activationStatus:
      raw.activationStatus === 'enabled' || raw.activationStatus === 'suspended'
        ? raw.activationStatus
        : 'disabled',
    effectiveAtIso: asString(raw.effectiveAtIso),
    approvedByUid: asString(raw.approvedByUid),
    approvedAtIso: asString(raw.approvedAtIso),
    updatedAtIso: asString(raw.updatedAtIso),
    updatedByUid: asString(raw.updatedByUid),
    rejectionReason: asString(raw.rejectionReason),
    supportedTransactionTypes: parseTransactionTypes(raw.supportedTransactionTypes),
    supportedDestinationTypes: parseIdentifierTypes(raw.supportedDestinationTypes),
    beneficiaryIdentifierTypes: parseIdentifierTypes(raw.beneficiaryIdentifierTypes),
    identifierMinLength: minLength,
    identifierMaxLength: maxLength,
    identifierPattern: asString(raw.identifierPattern),
    executionMethod,
    customerExecutionMethod: deriveCustomerExecutionMethod(
      raw.customerExecutionMethod,
      executionMethod
    ),
    agentExecutionMethod: deriveAgentExecutionMethod(
      raw.agentExecutionMethod,
      executionMethod
    ),
    mobileNumberTransactionSupported: asBooleanTrue(
      raw.mobileNumberTransactionSupported
    ),
    ussd: parseUssd(raw.ussd),
    customerProcedure: parseCustomerProcedure(
      raw.customerProcedure,
      Object.prototype.hasOwnProperty.call(raw, 'customerProcedure')
    ),
    manualProcedure: parseManualProcedure(raw.manualProcedure),
    referenceRequired: asBooleanTrue(raw.referenceRequired),
    uniquenessScope:
      raw.uniquenessScope === 'provider_and_destination' ||
      raw.uniquenessScope === 'none'
        ? raw.uniquenessScope
        : 'provider',
    referenceMinLength: asSafeInt(raw.referenceMinLength),
    referenceMaxLength: asSafeInt(raw.referenceMaxLength),
    referencePattern: asString(raw.referencePattern),
    referenceNormalization:
      raw.referenceNormalization === 'uppercase' ||
      raw.referenceNormalization === 'trim_uppercase'
        ? raw.referenceNormalization
        : 'none',
    minAmountNgwee: asSafeInt(raw.minAmountNgwee),
    maxAmountNgwee: asSafeInt(raw.maxAmountNgwee),
    officiallyConfirmed: asBooleanTrue(raw.officiallyConfirmed),
    verificationNotes: asString(raw.verificationNotes),
    purchaseServices: parsePurchaseServices(raw.purchaseServices),
  };
}

export function parseProviderConfigurationList(
  value: unknown
): ProviderConfigurationListItem[] | null {
  const root = asRecord(value);
  if (!root || !Array.isArray(root.providers)) return null;
  const items: ProviderConfigurationListItem[] = [];
  for (const entry of root.providers) {
    const raw = asRecord(entry);
    if (!raw) return null;
    const vendorCode = asString(raw.vendorCode);
    if (!vendorCode) return null;
    items.push({
      vendorType: asString(raw.vendorType) ?? '',
      vendorName: asString(raw.vendorName) ?? vendorCode,
      vendorCode,
      configured: raw.configured === true,
      approvalStatus: asString(raw.approvalStatus) ?? 'unconfigured',
      activationStatus: asString(raw.activationStatus) ?? 'disabled',
      officiallyConfirmed: raw.officiallyConfirmed === true,
      version: asSafeInt(raw.version) ?? 0,
      customerExecutionMethod: null,
      agentExecutionMethod: null,
      mobileNumberTransactionSupported:
        raw.mobileNumberTransactionSupported === true
          ? true
          : raw.mobileNumberTransactionSupported === false
            ? false
            : null,
      supportedTransactionTypes: Array.isArray(raw.supportedTransactionTypes)
        ? parseTransactionTypes(raw.supportedTransactionTypes)
        : null,
      updatedAtIso: asString(raw.updatedAtIso),
    });
  }
  return items;
}

function parseHistory(value: unknown): ProviderConfigurationHistoryEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      version: asSafeInt(entry.version),
      action: asString(entry.action),
      atIso: asString(entry.atIso),
      actorUid: asString(entry.actorUid),
    }));
}

export function parseProviderConfigurationDetail(
  value: unknown
): ProviderConfigurationDetail | null {
  const root = asRecord(value);
  if (!root) return null;
  const vendorCode = asString(root.vendorCode);
  if (!vendorCode) return null;
  if (root.configuration === null) {
    return { vendorCode, configuration: null, history: parseHistory(root.history) };
  }
  const configuration = parseProviderConfigurationRecord(root.configuration);
  if (!configuration) return null;
  return {
    vendorCode,
    configuration,
    history: parseHistory(root.history),
  };
}

export function parseSaveProviderConfigurationResult(
  value: unknown
): SaveProviderConfigurationResult | null {
  const root = asRecord(value);
  if (!root) return null;
  const vendorCode = asString(root.vendorCode);
  const version = asSafeInt(root.version);
  const approvalStatus = asString(root.approvalStatus);
  const activationStatus = asString(root.activationStatus);
  if (!vendorCode || version === null || !approvalStatus || !activationStatus) {
    return null;
  }
  return { vendorCode, version, approvalStatus, activationStatus };
}

export function emptyProviderDraft(): ProviderConfigurationDraft {
  return {
    supportedTransactionTypes: ['deposit', 'withdrawal'],
    supportedDestinationTypes: ['msisdn'],
    beneficiaryIdentifierTypes: ['msisdn'],
    identifierMinLength: 9,
    identifierMaxLength: 16,
    identifierPattern: null,
    executionMethod: 'none',
    customerExecutionMethod: 'none',
    agentExecutionMethod: 'none',
    mobileNumberTransactionSupported: false,
    ussd: null,
    customerProcedure: undefined,
    manualProcedure: null,
    referenceRequired: true,
    uniquenessScope: 'provider',
    referenceMinLength: null,
    referenceMaxLength: null,
    referencePattern: null,
    referenceNormalization: 'none',
    minAmountNgwee: null,
    maxAmountNgwee: null,
    officiallyConfirmed: false,
    verificationNotes: null,
    purchaseServices: emptyPurchaseServices(),
  };
}

export function emptyPurchaseServices(): PurchaseServiceConfiguration[] {
  return PURCHASE_SERVICE_CATEGORIES.map((category) => ({
    category,
    enabled: false,
    officiallyConfirmed: false,
    destinationKind:
      category === 'mobile_airtime' || category === 'internet_data_bundles'
        ? 'msisdn'
        : category === 'electricity_tokens'
          ? 'meter_number'
          : category === 'television_subscriptions'
            ? 'subscription_account'
            : 'bill_reference',
    identifierMinLength: null,
    identifierMaxLength: null,
    identifierPattern: null,
    ussd: null,
    bundles: [],
  }));
}

export function purchaseServiceCategoryLabel(category: string): string {
  if (category === 'mobile_airtime') return 'Mobile Airtime';
  if (category === 'internet_data_bundles') return 'Internet Data Bundles';
  if (category === 'electricity_tokens') return 'Electricity Tokens';
  if (category === 'television_subscriptions') return 'Television Subscriptions';
  if (category === 'other_bill_payments') return 'Other Bill Payments';
  return category;
}

function parsePurchaseServices(value: unknown): PurchaseServiceConfiguration[] {
  const defaults = emptyPurchaseServices();
  if (!Array.isArray(value)) return defaults;
  return defaults.map((fallback) => {
    const match = value.find(
      (entry) => asRecord(entry)?.category === fallback.category
    );
    const raw = asRecord(match);
    if (!raw) return fallback;
    return {
      ...fallback,
      enabled: asBooleanTrue(raw.enabled),
      officiallyConfirmed: asBooleanTrue(raw.officiallyConfirmed),
      destinationKind:
        raw.destinationKind === 'msisdn' ||
        raw.destinationKind === 'meter_number' ||
        raw.destinationKind === 'subscription_account' ||
        raw.destinationKind === 'bill_reference'
          ? raw.destinationKind
          : fallback.destinationKind,
      identifierMinLength: asSafeInt(raw.identifierMinLength),
      identifierMaxLength: asSafeInt(raw.identifierMaxLength),
      identifierPattern: asString(raw.identifierPattern),
      ussd: parseUssd(raw.ussd),
      bundles: Array.isArray(raw.bundles)
        ? raw.bundles.flatMap((entry) => {
            const bundle = asRecord(entry);
            const optionId = asString(bundle?.optionId);
            const label = asString(bundle?.label);
            if (!optionId || !label) return [];
            return [
              {
                optionId,
                label,
                amountNgwee: asSafeInt(bundle?.amountNgwee),
                officiallyConfirmed: asBooleanTrue(bundle?.officiallyConfirmed),
              },
            ];
          })
        : [],
    };
  });
}

export function draftFromConfiguration(
  configuration: ProviderConfigurationRecord
): ProviderConfigurationDraft {
  return {
    supportedTransactionTypes: configuration.supportedTransactionTypes,
    supportedDestinationTypes: configuration.supportedDestinationTypes.includes(
      'msisdn'
    )
      ? configuration.supportedDestinationTypes
      : ['msisdn', ...configuration.supportedDestinationTypes],
    beneficiaryIdentifierTypes: configuration.beneficiaryIdentifierTypes.includes(
      'msisdn'
    )
      ? configuration.beneficiaryIdentifierTypes
      : ['msisdn', ...configuration.beneficiaryIdentifierTypes],
    identifierMinLength: configuration.identifierMinLength,
    identifierMaxLength: configuration.identifierMaxLength,
    identifierPattern: configuration.identifierPattern,
    executionMethod: configuration.executionMethod,
    customerExecutionMethod: configuration.customerExecutionMethod,
    agentExecutionMethod: configuration.agentExecutionMethod,
    mobileNumberTransactionSupported:
      configuration.mobileNumberTransactionSupported === true,
    ussd: configuration.ussd,
    customerProcedure: configuration.customerProcedure,
    manualProcedure: configuration.manualProcedure ?? null,
    referenceRequired: configuration.referenceRequired,
    uniquenessScope: configuration.uniquenessScope,
    referenceMinLength: configuration.referenceMinLength,
    referenceMaxLength: configuration.referenceMaxLength,
    referencePattern: configuration.referencePattern,
    referenceNormalization: configuration.referenceNormalization,
    minAmountNgwee: configuration.minAmountNgwee,
    maxAmountNgwee: configuration.maxAmountNgwee,
    officiallyConfirmed: configuration.officiallyConfirmed === true,
    verificationNotes: configuration.verificationNotes,
    purchaseServices: parsePurchaseServices(configuration.purchaseServices),
  };
}

function canonicalDraftSnapshot(draft: ProviderConfigurationDraft): string {
  return JSON.stringify({
    supportedTransactionTypes: [...draft.supportedTransactionTypes],
    supportedDestinationTypes: [...draft.supportedDestinationTypes],
    beneficiaryIdentifierTypes: [...draft.beneficiaryIdentifierTypes],
    identifierMinLength: draft.identifierMinLength,
    identifierMaxLength: draft.identifierMaxLength,
    identifierPattern: draft.identifierPattern,
    executionMethod: draft.executionMethod,
    customerExecutionMethod: draft.customerExecutionMethod,
    agentExecutionMethod: draft.agentExecutionMethod,
    mobileNumberTransactionSupported: draft.mobileNumberTransactionSupported === true,
    ussd: draft.ussd
      ? {
          officiallyConfirmed: draft.ussd.officiallyConfirmed === true,
          template: draft.ussd.template,
          placeholders: [...(draft.ussd.placeholders ?? [])],
        }
      : null,
    customerProcedure:
      draft.customerProcedure === undefined
        ? undefined
        : draft.customerProcedure === null
          ? null
          : {
              officiallyConfirmed: draft.customerProcedure.officiallyConfirmed === true,
              amountRepresentation: draft.customerProcedure.amountRepresentation,
              destinationRepresentation: draft.customerProcedure.destinationRepresentation,
            },
    manualProcedure: draft.manualProcedure ?? null,
    referenceRequired: draft.referenceRequired === true,
    uniquenessScope: draft.uniquenessScope,
    referenceMinLength: draft.referenceMinLength,
    referenceMaxLength: draft.referenceMaxLength,
    referencePattern: draft.referencePattern,
    referenceNormalization: draft.referenceNormalization,
    minAmountNgwee: draft.minAmountNgwee,
    maxAmountNgwee: draft.maxAmountNgwee,
    officiallyConfirmed: draft.officiallyConfirmed === true,
    verificationNotes: draft.verificationNotes || null,
    purchaseServices: draft.purchaseServices ?? [],
  });
}

export function hasUnsavedProviderConfigurationChanges(
  draft: ProviderConfigurationDraft,
  configuration: ProviderConfigurationRecord | null
): boolean {
  if (!configuration) return false;
  return canonicalDraftSnapshot(draft) !== canonicalDraftSnapshot(draftFromConfiguration(configuration));
}

export function validateProviderDraftForSave(
  draft: ProviderConfigurationDraft
): string | null {
  if (draft.supportedTransactionTypes.length === 0) {
    return 'Select at least one supported transaction type.';
  }
  if (!draft.supportedDestinationTypes.includes('msisdn')) {
    return 'New receiving destinations must support mobile numbers.';
  }
  if (!draft.beneficiaryIdentifierTypes.includes('msisdn')) {
    return 'Beneficiary identifiers must support mobile numbers.';
  }
  if (draft.agentExecutionMethod === 'agent_manual_in_app_ussd') {
    if (!draft.officiallyConfirmed) {
      return 'Official confirmation is required for Manual In-App USSD.';
    }
    if (!draft.mobileNumberTransactionSupported) {
      return 'Confirm mobile-number transaction support before saving Manual In-App USSD.';
    }
  }
  if (
    methodsRequireGeneratedTemplate({
      executionMethod: compatibleLegacyExecutionMethod(draft),
      customerExecutionMethod: draft.customerExecutionMethod,
      agentExecutionMethod: draft.agentExecutionMethod,
    })
  ) {
    if (draft.manualProcedure?.mode === 'interactive_menu_root') {
      if (
        !draft.manualProcedure.officiallyConfirmed ||
        draft.manualProcedure.entryCode !== '*115#'
      ) {
        return 'Confirm the interactive *115# menu-root procedure before saving.';
      }
    } else if (!draft.ussd || !draft.ussd.officiallyConfirmed || !draft.ussd.template.trim()) {
      return 'An officially confirmed USSD template is required for the selected dialler method.';
    }
  }
  if (draft.customerExecutionMethod === 'customer_native_dialler') {
    if (!draft.officiallyConfirmed) {
      return 'Official provider confirmation is required for Customer Native Dialler.';
    }
    if (draft.manualProcedure?.mode !== 'interactive_menu_root') {
      if (!draft.ussd?.template.includes('{destination}') || !draft.ussd.template.includes('{amount}')) {
        return 'The shared procedure template must include {destination} and {amount}.';
      }
    }
    if (!isRestrictedUssdTemplate(draft.ussd.template)) {
      return 'Enter an officially confirmed USSD template.';
    }
    if (!isCompleteCustomerProcedure(draft.customerProcedure)) {
      return 'Select the Customer amount format and receiving mobile number format.';
    }
    if (
      !customerDestinationFitsIdentifierBounds(
        draft.customerProcedure.destinationRepresentation,
        draft.identifierMinLength,
        draft.identifierMaxLength
      )
    ) {
      return 'The selected receiving mobile number format is outside the configured identifier length limits.';
    }
    if (draft.customerProcedure.officiallyConfirmed !== true) {
      return 'Official Customer procedure confirmation is required.';
    }
  }
  return null;
}

export function toSaveableProviderDraft(
  draft: ProviderConfigurationDraft
): ProviderConfigurationDraft {
  const next: ProviderConfigurationDraft = { ...draft };
  if (draft.customerExecutionMethod === 'customer_native_dialler') {
    if (isCompleteCustomerProcedure(draft.customerProcedure)) {
      next.customerProcedure = {
        officiallyConfirmed: draft.customerProcedure.officiallyConfirmed === true,
        amountRepresentation: draft.customerProcedure.amountRepresentation,
        destinationRepresentation: draft.customerProcedure.destinationRepresentation,
      };
    }
    return next;
  }
  if (isCompleteCustomerProcedure(draft.customerProcedure)) {
    next.customerProcedure = {
      officiallyConfirmed: draft.customerProcedure.officiallyConfirmed === true,
      amountRepresentation: draft.customerProcedure.amountRepresentation,
      destinationRepresentation: draft.customerProcedure.destinationRepresentation,
    };
    return next;
  }
  if (draft.customerProcedure === null) {
    next.customerProcedure = null;
    return next;
  }
  delete next.customerProcedure;
  return next;
}

export function isRestrictedUssdTemplate(template: string): boolean {
  if (
    !template.startsWith('*') ||
    !template.endsWith('#') ||
    /https?:|tel:|pin|otp|password/i.test(template)
  ) {
    return false;
  }
  const withoutPlaceholders = template.replace(/\{(destination|amount)\}/g, '0');
  return /^\*[0-9*#]+#$/.test(withoutPlaceholders);
}

function menu(steps: string[]): ManualMenuProcedure {
  return { officiallyConfirmed: false, entryCode: '*115#', steps };
}

export function documentedManualProcedureCatalog(
  vendorCode: string
): ProviderManualProcedureConfig | null {
  if (vendorCode === 'AIRTEL-ZM') {
    return {
      mode: 'interactive_menu_root',
      entryCode: '*115#',
      officiallyConfirmed: false,
      customerWithdrawal: menu([
        'Dial *115#.',
        'Select 2 — Get Cash.',
        'Select 1 — Airtel Agent.',
        'Enter the verified Agent Code or registered Agent mobile number.',
        'Verify the provider-displayed Agent identity.',
        'Enter the withdrawal amount.',
        'Review the amount and provider transaction fee.',
        'Enter the four-digit provider PIN privately. TellerBud never asks for it.',
        'Await provider confirmation. Returning to TellerBud does not confirm payment.',
      ]),
      agentDeposit: menu([
        'Dial *115#.',
        'Select 1 — Deposit Money.',
        'Select 1 — Direct Deposit.',
        'Enter the confirmed beneficiary mobile number.',
        'Enter the deposit amount.',
        'Verify the beneficiary name and amount.',
        'Select 1 — Continue.',
        'Enter the four-digit provider PIN privately. TellerBud never asks for it.',
        'Await provider confirmation. Returning to TellerBud does not confirm payment.',
      ]),
      agentAirtime: menu([
        'Dial *115#.',
        'Select 6 — Buy SoChe or Airtime.',
        'Select 2 — Buy Airtime.',
        'Select 2 — For Another Number.',
        'Enter the confirmed beneficiary mobile number.',
        'Enter the purchase amount.',
        'Verify the beneficiary and amount.',
        'Enter the provider PIN privately. TellerBud never asks for it.',
        'Await provider confirmation. Returning to TellerBud does not confirm payment.',
      ]),
      customerBalanceEnquiry: menu([
        'Dial *115#.',
        'Select 6 — Account/PIN.',
        'Select 2 — Check Balance.',
        'Enter the four-digit provider PIN privately. TellerBud never asks for it.',
        'The balance appears through USSD.',
        'Review the provider SMS if it arrives. This enquiry does not confirm payment.',
      ]),
      agentBalanceEnquiry: menu([
        'Dial *115#.',
        'Select 7 — My Account/PIN.',
        'Select 2 — Check Balance.',
        'Select 1 — Current Balance and Transactions.',
        'Enter the four-digit provider PIN privately. TellerBud never asks for it.',
        'Review the provider SMS in the Android inbox. Provider balances are not TellerBud wallet funds.',
      ]),
      agentLastFiveTransactions: menu([
        'Dial *115#.',
        'Select 7 — My Account/PIN.',
        'Select 2 — Check Balance.',
        'Select 2 — Get SMS of Last 5 Transactions.',
        'Review the provider SMS in the Android inbox. Do not use those IDs as payment confirmation.',
      ]),
      destinationIdentifierKinds: ['msisdn', 'agent_code'],
      mtnSenderReference: null,
    };
  }
  if (vendorCode === 'MTN-ZM') {
    return {
      mode: 'interactive_menu_root',
      entryCode: '*115#',
      officiallyConfirmed: false,
      customerWithdrawal: menu([
        'Dial *115#.',
        'Select 2 — Withdraw Cash.',
        'Select 1 — Initiate Cashout.',
        'Select 1 — Agent Number.',
        'Enter the verified Agent mobile number.',
        'Enter the withdrawal amount.',
        'Verify the Agent identity and provider charges.',
        'Enter the five-digit provider PIN privately. TellerBud never asks for it.',
        'Await provider confirmation. Returning to TellerBud does not confirm payment.',
      ]),
      agentDeposit: menu([
        'Dial *115#.',
        'Select 1 — Deposit.',
        'Select 1 — To MoMo Subscriber.',
        'Enter the beneficiary mobile number.',
        'Repeat the beneficiary mobile number.',
        'Enter the deposit amount.',
        'Enter the TellerBud sender reference shown for this payment.',
        'Verify the beneficiary and amount.',
        'Enter the five-digit provider PIN privately. TellerBud never asks for it.',
        'Await provider confirmation. The sender reference is not proof of payment.',
      ]),
      agentAirtime: menu([
        'Dial *115#.',
        'Select 4 — Airtime & Bundles.',
        'Select 1 — Sell Airtime.',
        'Enter the beneficiary mobile number.',
        'Enter the purchase amount.',
        'Verify the destination and amount.',
        'Enter the provider PIN privately. TellerBud never asks for it.',
        'Await provider confirmation. Returning to TellerBud does not confirm payment.',
      ]),
      customerBalanceEnquiry: menu([
        'Dial *115#.',
        'Select 9 — My Account.',
        'Select 1 — Check Balance.',
        'Select 1 — Main Wallet.',
        'Enter the five-digit provider PIN privately. TellerBud never asks for it.',
        'The balance appears through USSD. Review the provider SMS if it arrives.',
      ]),
      agentBalanceEnquiry: menu([
        'Dial *115#.',
        'Select 8 — My Account.',
        'Select 1 — Check Balance.',
        'Enter the five-digit provider PIN privately. TellerBud never asks for it.',
        'Review the provider SMS in the Android inbox. Provider balances are not TellerBud wallet funds.',
      ]),
      agentLastFiveTransactions: null,
      destinationIdentifierKinds: ['msisdn'],
      mtnSenderReference: {
        requiredForDeposit: true,
        prefix: 'TB',
        randomLength: 8,
        operationallyValidated: false,
      },
    };
  }
  return null;
}

export { CUSTOMER_EXECUTION_METHODS, AGENT_EXECUTION_METHODS };
