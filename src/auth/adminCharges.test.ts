import { describe, expect, it } from 'vitest';
import {
  adminChargeCaptureLabel,
  adminChargeReleaseLabel,
  adminChargeStoredAmountLabel,
  parseGetAdminChargeResponse,
  parseListAdminChargesResponse,
} from './adminCharges';

const dimensions = {
  reservationCharges: {
    status: 'available',
    source: 'customers/{customerId}/requests/{requestId}',
    reason: 'Reservation Fee snapshots are stored at Cash Pickup confirm.',
  },
  platformRevenue: { status: 'unavailable', reason: 'No platform revenue ledger.' },
  tellerBudCharges: { status: 'unavailable', reason: 'No stored TellerBud charge.' },
  businessRevenue: { status: 'unavailable', reason: 'No stored Business Owner revenue.' },
  commissions: { status: 'unavailable', reason: 'No commission ledger.' },
  settlements: { status: 'unavailable', reason: 'No settlement record.' },
  payouts: { status: 'unavailable', reason: 'No payout record.' },
  walkInFees: { status: 'not_applicable', reason: 'Walk-In writes no fee.' },
  cashPickupTransactionFees: {
    status: 'not_applicable',
    reason: 'No second transaction fee.',
  },
  postCaptureRefunds: { status: 'unavailable', reason: 'No refund write.' },
  kpiTotals: { status: 'unavailable', reason: 'No KPI totals.' },
  businessDate: { status: 'unavailable', reason: 'No business date.' },
};

function listItem(overrides?: Record<string, unknown>) {
  return {
    chargeId: 'TB-REQ-CHG010',
    chargeType: 'reservation_fee',
    service: 'cashPickup',
    currency: 'ZMW',
    currencyState: 'stored',
    reservationFee: '0.00',
    reservationFeeState: 'stored',
    principalAmount: '25000.00',
    principalAmountState: 'stored',
    principalAmountNote: 'principalAmount is the stored Cash Pickup OTC amount.',
    requestStatus: 'completed',
    holdState: 'settled',
    holdAmount: '0.00',
    holdAmountState: 'stored',
    chargeOutcome: 'captured',
    chargeOutcomeNote: 'Captured is not TellerBud revenue.',
    capturedAmount: null,
    capturedAmountState: 'missing',
    releasedAmount: null,
    releasedAmountState: 'not_released',
    customerId: 'customer-charges-a',
    businessId: 'TB-BIZ-991001',
    businessName: 'Charge Business',
    businessState: 'assigned',
    agreedAt: '2026-12-07T12:00:00.000Z',
    capturedAt: '2026-12-07T12:02:00.000Z',
    releasedAt: null,
    businessDate: null,
    agentVisibleShare: '0.00',
    agentVisibleShareState: 'stored',
    agentVisibleShareNote:
      'agentVisibleShare is the saved display-only share of the Reservation Fee. It is not paid earnings, commission, or settlement.',
    ...overrides,
  };
}

describe('parseListAdminChargesResponse', () => {
  it('keeps a stored zero fee distinct from a missing capture receipt', () => {
    const page = parseListAdminChargesResponse({
      contract: 'reservation_charges_v1',
      charges: [listItem()],
      nextPageToken: null,
      dimensions,
    });
    expect(page.charges[0].reservationFee).toBe('0.00');
    expect(page.charges[0].reservationFeeState).toBe('stored');
    expect(page.charges[0].capturedAmount).toBeNull();
    expect(page.charges[0].capturedAmountState).toBe('missing');
    expect(adminChargeStoredAmountLabel('stored', '0.00')).toBe('ZMW 0.00');
    expect(adminChargeCaptureLabel('missing', null)).toBe('Missing receipt');
    expect(adminChargeCaptureLabel('not_captured', null)).toBe('Not captured');
    expect(adminChargeReleaseLabel('not_released', null)).toBe('Not released');
  });

  it('does not display a fee when reservationFeeState is missing', () => {
    const page = parseListAdminChargesResponse({
      contract: 'reservation_charges_v1',
      charges: [
        listItem({
          reservationFee: '500.00',
          reservationFeeState: 'missing',
        }),
      ],
      nextPageToken: 'cursor-a',
      dimensions,
    });
    expect(page.charges[0].reservationFee).toBeNull();
    expect(page.charges[0].reservationFeeState).toBe('missing');
    expect(page.nextPageToken).toBe('cursor-a');
  });
});

describe('parseGetAdminChargeResponse', () => {
  it('keeps saved fee breakdown and display-only share', () => {
    const detail = parseGetAdminChargeResponse(
      {
        contract: 'reservation_charges_v1',
        charge: {
          ...listItem({
            reservationFee: '500.00',
            capturedAmount: '500.00',
            capturedAmountState: 'stored',
            agentVisibleShare: '400.00',
          }),
          transactionType: 'withdrawal',
          feeBreakdown: {
            percentageComponent: '200.00',
            timeComponent: '150.00',
            flatComponent: '150.00',
            totalReservationFee: '500.00',
            agentVisibleShare: '400.00',
          },
          feeBreakdownState: 'stored',
        },
        dimensions,
      },
      'TB-REQ-CHG010'
    );
    expect(detail.charge.feeBreakdown?.totalReservationFee).toBe('500.00');
    expect(detail.charge.agentVisibleShare).toBe('400.00');
    expect(detail.charge.agentVisibleShareNote).toMatch(/not paid earnings/);
    expect(detail.dimensions.kpiTotals.status).toBe('unavailable');
  });
});
