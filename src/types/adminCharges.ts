/**
 * Super Admin Reservation Charge read DTOs.
 * listAdminCharges / getAdminCharge — contract reservation_charges_v1.
 */

export const ADMIN_CHARGE_REQUEST_STATUSES = [
  'awaiting_agent',
  'agent_assigned',
  'completed',
  'cancelled',
  'expired',
] as const;

export type AdminChargeRequestStatus =
  (typeof ADMIN_CHARGE_REQUEST_STATUSES)[number];

export const ADMIN_CHARGE_HOLD_STATES = [
  'held',
  'settled',
  'released',
  'unknown',
] as const;

export type AdminChargeHoldState = (typeof ADMIN_CHARGE_HOLD_STATES)[number];

export const ADMIN_CHARGE_OUTCOMES = [
  'held',
  'captured',
  'released',
  'unknown',
] as const;

export type AdminChargeOutcome = (typeof ADMIN_CHARGE_OUTCOMES)[number];

export const ADMIN_CHARGE_AMOUNT_STATES = ['stored', 'missing'] as const;
export type AdminChargeAmountState =
  (typeof ADMIN_CHARGE_AMOUNT_STATES)[number];

export const ADMIN_CHARGE_CAPTURE_STATES = [
  'stored',
  'missing',
  'not_captured',
] as const;
export type AdminChargeCaptureState =
  (typeof ADMIN_CHARGE_CAPTURE_STATES)[number];

export const ADMIN_CHARGE_RELEASE_STATES = [
  'stored',
  'missing',
  'not_released',
] as const;
export type AdminChargeReleaseState =
  (typeof ADMIN_CHARGE_RELEASE_STATES)[number];

export const ADMIN_CHARGE_CURRENCY_STATES = ['stored', 'missing'] as const;
export type AdminChargeCurrencyState =
  (typeof ADMIN_CHARGE_CURRENCY_STATES)[number];

export const ADMIN_CHARGE_BUSINESS_STATES = [
  'unassigned',
  'assigned',
  'assigned_business_unknown',
] as const;
export type AdminChargeBusinessState =
  (typeof ADMIN_CHARGE_BUSINESS_STATES)[number];

export const DEFAULT_ADMIN_CHARGES_PAGE_SIZE = 20;
export const MAX_ADMIN_CHARGES_PAGE_SIZE = 50;
export const ADMIN_CHARGES_CONTRACT = 'reservation_charges_v1';

export interface AdminChargeUnavailableDimension {
  status: 'unavailable';
  reason: string;
}

export interface AdminChargeNotApplicableDimension {
  status: 'not_applicable';
  reason: string;
}

export interface AdminChargeAvailableDimension {
  status: 'available';
  source: string;
  reason: string;
}

export interface AdminChargesDimensions {
  reservationCharges: AdminChargeAvailableDimension;
  platformRevenue: AdminChargeUnavailableDimension;
  tellerBudCharges: AdminChargeUnavailableDimension;
  businessRevenue: AdminChargeUnavailableDimension;
  commissions: AdminChargeUnavailableDimension;
  settlements: AdminChargeUnavailableDimension;
  payouts: AdminChargeUnavailableDimension;
  walkInFees: AdminChargeNotApplicableDimension;
  cashPickupTransactionFees: AdminChargeNotApplicableDimension;
  postCaptureRefunds: AdminChargeUnavailableDimension;
  kpiTotals: AdminChargeUnavailableDimension;
  businessDate: AdminChargeUnavailableDimension;
}

export interface AdminChargeListItem {
  chargeId: string;
  chargeType: 'reservation_fee';
  service: 'cashPickup';
  currency: 'ZMW' | null;
  currencyState: AdminChargeCurrencyState;
  reservationFee: string | null;
  reservationFeeState: AdminChargeAmountState;
  principalAmount: string | null;
  principalAmountState: AdminChargeAmountState;
  principalAmountNote: string;
  requestStatus: AdminChargeRequestStatus;
  holdState: AdminChargeHoldState;
  holdAmount: string | null;
  holdAmountState: AdminChargeAmountState;
  chargeOutcome: AdminChargeOutcome;
  chargeOutcomeNote: string;
  capturedAmount: string | null;
  capturedAmountState: AdminChargeCaptureState;
  releasedAmount: string | null;
  releasedAmountState: AdminChargeReleaseState;
  customerId: string | null;
  businessId: string | null;
  businessName: string | null;
  businessState: AdminChargeBusinessState;
  agreedAt: string | null;
  capturedAt: string | null;
  releasedAt: string | null;
  businessDate: null;
  agentVisibleShare: string | null;
  agentVisibleShareState: AdminChargeAmountState;
  agentVisibleShareNote: string;
}

export interface AdminChargeFeeBreakdown {
  percentageComponent: string;
  timeComponent: string;
  flatComponent: string;
  totalReservationFee: string;
  agentVisibleShare: string | null;
}

export interface AdminChargeDetail extends AdminChargeListItem {
  transactionType: 'deposit' | 'withdrawal' | 'purchase' | null;
  feeBreakdown: AdminChargeFeeBreakdown | null;
  feeBreakdownState: AdminChargeAmountState;
}

export interface ListAdminChargesInput {
  status?: AdminChargeRequestStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export interface ListAdminChargesResponse {
  contract: typeof ADMIN_CHARGES_CONTRACT;
  charges: AdminChargeListItem[];
  nextPageToken: string | null;
  dimensions: AdminChargesDimensions;
}

export interface GetAdminChargeResponse {
  contract: typeof ADMIN_CHARGES_CONTRACT;
  charge: AdminChargeDetail;
  dimensions: AdminChargesDimensions;
}

export type AdminChargesErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface AdminChargesError {
  kind: AdminChargesErrorKind;
  message: string;
  code?: string;
}
