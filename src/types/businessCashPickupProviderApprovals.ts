/** Phase 1 Cash Pickup vendor catalog (us-central1 Customer / Business approvals). */

export type CashPickupVendorType = 'mno' | 'bank';

export interface CashPickupVendor {
  vendorType: CashPickupVendorType;
  vendorName: string;
  vendorCode: string;
}

/** Canonical Phase 1 options — codes must match Customer confirm / request docs. */
export const CASH_PICKUP_CATALOG_VENDORS: readonly CashPickupVendor[] = [
  { vendorType: 'mno', vendorName: 'MTN', vendorCode: 'MTN-ZM' },
  { vendorType: 'mno', vendorName: 'Airtel', vendorCode: 'AIRTEL-ZM' },
  { vendorType: 'mno', vendorName: 'Zamtel', vendorCode: 'ZAMTEL-ZM' },
  { vendorType: 'bank', vendorName: 'Zanaco', vendorCode: 'ZANACO-ZM' },
  { vendorType: 'bank', vendorName: 'FNB', vendorCode: 'FNB-ZM' },
  { vendorType: 'bank', vendorName: 'INDO', vendorCode: 'INDO-ZM' },
  { vendorType: 'bank', vendorName: 'Stanbic', vendorCode: 'STANBIC-ZM' },
  { vendorType: 'bank', vendorName: 'Access', vendorCode: 'ACCESS-ZM' },
] as const;

export const BUSINESS_ID_PATTERN = /^TB-BIZ-\d{6}$/;

export const CASH_PICKUP_PROVIDER_APPROVALS_INITIAL_REVISION = 0;

export interface BusinessCashPickupProviderApprovalsResponse {
  businessId: string;
  /** Explicit approved catalog entries; empty when none saved. */
  providers: CashPickupVendor[];
  revision: number;
  updatedAt: string | null;
  updatedByAdminId: string | null;
}

export interface SetBusinessCashPickupProviderApprovalsInput {
  businessId: string;
  providers: CashPickupVendor[];
  expectedRevision: number;
}

export type BusinessCashPickupProviderApprovalsErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'aborted'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessCashPickupProviderApprovalsError {
  kind: BusinessCashPickupProviderApprovalsErrorKind;
  message: string;
  code?: string;
}
