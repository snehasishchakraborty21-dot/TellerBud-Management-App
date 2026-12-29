/** Official Phase 1 Cash Pickup provider catalog and shared labels. */

export type CashPickupVendorType = 'mno' | 'bank';

export interface CashPickupPhase1Provider {
  vendorType: CashPickupVendorType;
  vendorName: string;
  vendorCode: string;
  logoSrc: string;
}

export const CASH_PICKUP_PHASE1_PROVIDERS: readonly CashPickupPhase1Provider[] = [
  { vendorType: 'mno', vendorName: 'MTN', vendorCode: 'MTN-ZM', logoSrc: '/assets/vendors/mtn.svg' },
  { vendorType: 'mno', vendorName: 'Airtel', vendorCode: 'AIRTEL-ZM', logoSrc: '/assets/vendors/airtel.svg' },
  { vendorType: 'mno', vendorName: 'Zamtel', vendorCode: 'ZAMTEL-ZM', logoSrc: '/assets/vendors/zamtel.svg' },
  { vendorType: 'bank', vendorName: 'Zanaco', vendorCode: 'ZANACO-ZM', logoSrc: '/assets/vendors/zanaco.svg' },
  { vendorType: 'bank', vendorName: 'FNB', vendorCode: 'FNB-ZM', logoSrc: '/assets/vendors/fnb.svg' },
  { vendorType: 'bank', vendorName: 'INDO', vendorCode: 'INDO-ZM', logoSrc: '/assets/vendors/indo.svg' },
  { vendorType: 'bank', vendorName: 'Stanbic', vendorCode: 'STANBIC-ZM', logoSrc: '/assets/vendors/stanbic.svg' },
  { vendorType: 'bank', vendorName: 'Access', vendorCode: 'ACCESS-ZM', logoSrc: '/assets/vendors/access.svg' },
] as const;

export const CASH_PICKUP_VENDOR_CODES = CASH_PICKUP_PHASE1_PROVIDERS.map(
  (provider) => provider.vendorCode
);

export function findPhase1Provider(
  vendorCode: string
): CashPickupPhase1Provider | undefined {
  return CASH_PICKUP_PHASE1_PROVIDERS.find(
    (provider) => provider.vendorCode === vendorCode
  );
}

export const CUSTOMER_EXECUTION_METHODS = [
  'none',
  'customer_native_dialler',
] as const;
export const AGENT_EXECUTION_METHODS = [
  'none',
  'agent_in_app_dialler',
  'agent_manual_in_app_ussd',
] as const;
export const EXECUTION_METHODS = [
  'none',
  'customer_native_dialler',
  'agent_in_app_dialler',
  'agent_manual_in_app_ussd',
] as const;

export type CustomerExecutionMethod = (typeof CUSTOMER_EXECUTION_METHODS)[number];
export type AgentExecutionMethod = (typeof AGENT_EXECUTION_METHODS)[number];
export type ProviderExecutionMethod = (typeof EXECUTION_METHODS)[number];

export const IDENTIFIER_TYPES = [
  'msisdn',
  'merchant_id',
  'agent_code',
  'bank_account',
] as const;
export type ReceivingIdentifierType = (typeof IDENTIFIER_TYPES)[number];

export const CASH_PICKUP_TRANSACTION_TYPES = [
  'deposit',
  'withdrawal',
  'purchase',
] as const;
export type CashPickupTransactionType = (typeof CASH_PICKUP_TRANSACTION_TYPES)[number];

export function transactionTypeLabel(type: string | null | undefined): string {
  if (type === 'deposit') return 'Deposit';
  if (type === 'withdrawal') return 'Withdrawal';
  if (type === 'purchase') return 'Purchase';
  return 'Unavailable';
}

export function formatTransactionTypes(
  types: readonly string[] | null | undefined
): string {
  if (!types || types.length === 0) return '—';
  return types.map((type) => transactionTypeLabel(type)).join(', ');
}

export function customerMethodLabel(method: string | null | undefined): string {
  if (method === 'customer_native_dialler') return 'Customer Phone Dialler';
  if (method === 'none' || !method) return 'Disabled';
  return 'Unavailable';
}

export function agentMethodLabel(method: string | null | undefined): string {
  if (method === 'agent_in_app_dialler') return 'Generated In-App USSD';
  if (method === 'agent_manual_in_app_ussd') return 'Manual In-App USSD';
  if (method === 'none' || !method) return 'Disabled';
  return 'Unavailable';
}

export function approvalStatusLabel(status: string | null | undefined): string {
  if (status === 'approved') return 'Approved';
  if (status === 'rejected') return 'Rejected';
  if (status === 'draft') return 'Draft';
  if (status === 'unconfigured') return 'Not configured';
  return 'Unavailable';
}

export function activationStatusLabel(status: string | null | undefined): string {
  if (status === 'enabled') return 'Activated';
  if (status === 'suspended') return 'Suspended';
  if (status === 'disabled') return 'Disabled';
  return 'Unavailable';
}

export function verificationStatusLabel(status: string | null | undefined): string {
  if (status === 'verified') return 'Verified';
  if (status === 'unverified') return 'Pending Review';
  if (status === 'pending_reverification') return 'Replacement pending';
  if (status === 'rejected') return 'Rejected';
  if (status === 'suspended') return 'Suspended';
  return 'Unavailable';
}

export function identifierTypeLabel(type: string | null | undefined): string {
  if (type === 'msisdn') return 'Mobile number';
  if (type === 'bank_account') return 'Historical bank account';
  if (type === 'merchant_id') return 'Historical merchant ID';
  if (type === 'agent_code') return 'Historical agent code';
  return 'Unavailable';
}

export function vendorTypeLabel(type: string | null | undefined): string {
  if (type === 'mno') return 'MNO';
  if (type === 'bank') return 'Bank';
  return 'Unavailable';
}

export function historyActionLabel(action: string | null | undefined): string {
  if (action === 'draft_saved') return 'Draft saved';
  if (action === 'approve') return 'Approved';
  if (action === 'reject') return 'Rejected';
  if (action === 'activate') return 'Activated';
  if (action === 'suspend') return 'Suspended';
  if (action === 'deactivate') return 'Deactivated';
  if (action === 'submitted') return 'Submitted';
  return action ? 'Updated' : '—';
}
