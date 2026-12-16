/**
 * Super Admin Revenue Split / Cash Pickup fee DTOs
 * (getAdminRevenueSplitSettings — Steps 22Z / 23A).
 *
 * Authoritative facts from config/reservationFees only. Prototype TellerBud vs
 * Business Owner splits, schedules, history, ledger payouts, and business-wallet
 * fee credits are always unavailable — never invented from agentVisibleSharePercent.
 */

export const ADMIN_REVENUE_SPLIT_DIMENSION_STATUSES = [
  'configured',
  'unavailable',
] as const;

export type AdminRevenueSplitDimensionStatus =
  (typeof ADMIN_REVENUE_SPLIT_DIMENSION_STATUSES)[number];

export const ADMIN_REVENUE_SPLIT_CONFIG_SOURCE =
  'config/reservationFees' as const;
export type AdminRevenueSplitConfigSource =
  typeof ADMIN_REVENUE_SPLIT_CONFIG_SOURCE;

export const ADMIN_REVENUE_SPLIT_CURRENCY = 'ZMW' as const;
export type AdminRevenueSplitCurrency = typeof ADMIN_REVENUE_SPLIT_CURRENCY;

export const ADMIN_REVENUE_SPLIT_APPLICABLE_SERVICE = 'cashPickup' as const;
export type AdminRevenueSplitApplicableService =
  typeof ADMIN_REVENUE_SPLIT_APPLICABLE_SERVICE;

export const ADMIN_CASH_PICKUP_FEE_SHARE_SEMANTIC =
  'display_only_share_of_reservation_fee' as const;
export type AdminCashPickupFeeShareSemantic =
  typeof ADMIN_CASH_PICKUP_FEE_SHARE_SEMANTIC;

export type AdminRevenueSplitErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface AdminRevenueSplitError {
  kind: AdminRevenueSplitErrorKind;
  message: string;
  code?: string;
}

export interface AdminRevenueSplitUnavailableDimension {
  status: 'unavailable';
  reason: string;
}

export interface AdminCashPickupFeeRateContext {
  percentageRatePercent: number | null;
  timeRatePerMinuteZmw: number | null;
  flatComponentZmw: number | null;
}

export interface AdminCashPickupFeeShare {
  status: AdminRevenueSplitDimensionStatus;
  reason: string | null;
  /**
   * Integer 0–100 when configured (including legitimate 0).
   * Null when config missing/invalid — never invented.
   */
  agentVisibleSharePercent: number | null;
  semantic: AdminCashPickupFeeShareSemantic;
  notes: string;
  feeRateContext: AdminCashPickupFeeRateContext;
  formulaSummary: string | null;
}

export interface AdminPlatformBusinessOwnerSplit
  extends AdminRevenueSplitUnavailableDimension {
  tellerBudSharePercent: null;
  businessOwnerSharePercent: null;
}

export interface AdminRevenueSplitSettings {
  configSource: AdminRevenueSplitConfigSource;
  configStatus: AdminRevenueSplitDimensionStatus;
  configReason: string | null;
  currency: AdminRevenueSplitCurrency | null;
  applicableService: AdminRevenueSplitApplicableService | null;
  cashPickupFeeShare: AdminCashPickupFeeShare;
  platformBusinessOwnerSplit: AdminPlatformBusinessOwnerSplit;
  versionHistory: AdminRevenueSplitUnavailableDimension;
  scheduledChanges: AdminRevenueSplitUnavailableDimension;
  ledgerPayoutSettlement: AdminRevenueSplitUnavailableDimension;
  businessWalletFeeCredit: AdminRevenueSplitUnavailableDimension;
}

export interface GetAdminRevenueSplitSettingsResponse {
  revenueSplit: AdminRevenueSplitSettings;
}

/** Empty-request allowlist only (matches backend parseGetAdminRevenueSplitSettingsData). */
export type GetAdminRevenueSplitSettingsInput = Record<string, never>;
