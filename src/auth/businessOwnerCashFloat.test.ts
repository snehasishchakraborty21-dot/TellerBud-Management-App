import { describe, expect, it } from 'vitest';
import {
  canReportOwnerCashFloatFulfilment,
  isAmbiguousOwnerCashFloatNetworkError,
  mapBusinessOwnerCashFloatError,
  mapOwnerCashFloatToUiRequest,
  mapOwnerStatusToUiStatus,
  mapUiStatusToOwnerStatus,
  parseDecideBusinessOwnerCashFloatRequestResponse,
  parseGetBusinessOwnerCashFloatRequestResponse,
  parseListBusinessOwnerCashFloatRequestsResponse,
  parseOwnerAmountToNumber,
  parseReportBusinessOwnerCashFloatFulfilmentResponse,
  reconcileOwnerCashFloatDecision,
  reconcileOwnerCashFloatFulfilment,
  validateOwnerCashFloatManualReference,
  validateOwnerCashFloatRejectionReason,
} from './businessOwnerCashFloat';
import type { OwnerCashFloatRequestListItem } from '../types/businessOwnerCashFloat';
import { formatWithdrawalDate } from '../utils/formatters';

const SAMPLE_ITEM: OwnerCashFloatRequestListItem = {
  requestId: 'TB-CFR-000001',
  status: 'pending_review',
  requestType: 'cash',
  amountNgwee: 125050,
  amount: '1250.50',
  currency: 'ZMW',
  businessId: 'TB-BIZ-009901',
  recipientOwnerId: 'TB-BOO-009901',
  createdByPublicAgentId: 'TB-AGT-000001',
  agentDisplayName: 'Synth BoothAgent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road Test Store',
  boothName: 'Counter 1 - Cash Desk',
  servicePointName: null,
  vendorType: 'mno',
  vendorName: 'MTN',
  vendorCode: 'mtn',
  createdAt: '2026-12-05T10:00:00.000Z',
  decidedAt: null,
  decidedByOwnerId: null,
  rejectionReason: null,
  ownerFulfilment: null,
  agentReceipt: null,
};

describe('validateOwnerCashFloatRejectionReason', () => {
  it('requires a trimmed non-empty reason', () => {
    expect(validateOwnerCashFloatRejectionReason('')).toMatch(/reason/i);
    expect(validateOwnerCashFloatRejectionReason('   ')).toMatch(/reason/i);
  });

  it('accepts 1–2000 character trimmed reasons', () => {
    expect(validateOwnerCashFloatRejectionReason('x')).toBeNull();
    expect(validateOwnerCashFloatRejectionReason(`  ${'a'.repeat(2000)}  `)).toBeNull();
  });

  it('rejects reasons longer than 2000 after trim', () => {
    expect(validateOwnerCashFloatRejectionReason('a'.repeat(2001))).toMatch(
      /2000/
    );
  });
});

describe('status mapping / gating', () => {
  it('maps backend statuses to UI labels', () => {
    expect(mapOwnerStatusToUiStatus('pending_review')).toBe('Pending Review');
    expect(mapOwnerStatusToUiStatus('approved')).toBe('Approved');
    expect(mapOwnerStatusToUiStatus('rejected')).toBe('Rejected');
    expect(mapOwnerStatusToUiStatus('owner_fulfilled')).toBe(
      'Fulfilment Reported'
    );
    expect(mapOwnerStatusToUiStatus('completed')).toBe('Completed');
  });

  it('maps live statuses back from UI and leaves mock-only null', () => {
    expect(mapUiStatusToOwnerStatus('Pending Review')).toBe('pending_review');
    expect(mapUiStatusToOwnerStatus('Approved')).toBe('approved');
    expect(mapUiStatusToOwnerStatus('Rejected')).toBe('rejected');
    expect(mapUiStatusToOwnerStatus('Fulfilment Reported')).toBe(
      'owner_fulfilled'
    );
    expect(mapUiStatusToOwnerStatus('Completed')).toBe('completed');
    expect(mapUiStatusToOwnerStatus('Processing')).toBeNull();
    expect(mapUiStatusToOwnerStatus('Fulfilled')).toBeNull();
    expect(mapUiStatusToOwnerStatus('Cancelled')).toBeNull();
  });

  it('exposes Report Fulfilment only for approved', () => {
    expect(canReportOwnerCashFloatFulfilment('approved')).toBe(true);
    expect(canReportOwnerCashFloatFulfilment('Approved')).toBe(true);
    expect(canReportOwnerCashFloatFulfilment('pending_review')).toBe(false);
    expect(canReportOwnerCashFloatFulfilment('rejected')).toBe(false);
    expect(canReportOwnerCashFloatFulfilment('owner_fulfilled')).toBe(false);
    expect(canReportOwnerCashFloatFulfilment('completed')).toBe(false);
  });
});

describe('validateOwnerCashFloatManualReference', () => {
  it('treats blank as null and caps at 128', () => {
    expect(validateOwnerCashFloatManualReference('   ')).toEqual({
      value: null,
    });
    expect(validateOwnerCashFloatManualReference('  handoff-1  ')).toEqual({
      value: 'handoff-1',
    });
    expect(
      validateOwnerCashFloatManualReference('a'.repeat(129))
    ).toMatchObject({ error: expect.stringMatching(/128/) });
  });
});

describe('list/detail/decision response mapping', () => {
  it('parses a list page with nextPageToken', () => {
    const parsed = parseListBusinessOwnerCashFloatRequestsResponse({
      requests: [SAMPLE_ITEM],
      nextPageToken: 'token-1',
    });
    expect(parsed.requests).toHaveLength(1);
    expect(parsed.requests[0].requestId).toBe('TB-CFR-000001');
    expect(parsed.nextPageToken).toBe('token-1');
  });

  it('parses detail and maps to UI CashFloatRequest', () => {
    const { request } = parseGetBusinessOwnerCashFloatRequestResponse({
      request: SAMPLE_ITEM,
    });
    const ui = mapOwnerCashFloatToUiRequest(request, 'Passcode Activate Emulator Ltd');
    expect(ui.reference).toBe('TB-CFR-000001');
    expect(ui.status).toBe('Pending Review');
    expect(ui.requestType).toBe('Cash');
    expect(ui.amount).toBe(1250.5);
    expect(ui.businessName).toBe('Passcode Activate Emulator Ltd');
    expect(ui.agentId).toBe('TB-AGT-000001');
  });

  it('parses decide response including created:false retry', () => {
    const decided = parseDecideBusinessOwnerCashFloatRequestResponse({
      requestId: 'TB-CFR-000001',
      status: 'approved',
      requestType: 'cash',
      amountNgwee: 125050,
      amount: '1250.50',
      currency: 'ZMW',
      businessId: 'TB-BIZ-009901',
      recipientOwnerId: 'TB-BOO-009901',
      created: false,
      decidedAt: '2026-12-05T11:00:00.000Z',
      rejectionReason: null,
    });
    expect(decided.created).toBe(false);
    expect(decided.status).toBe('approved');
    expect(decided.rejectionReason).toBeNull();
  });

  it('parses amount strings without float drift for two decimals', () => {
    expect(parseOwnerAmountToNumber('20.00')).toBe(20);
    expect(parseOwnerAmountToNumber('0.10')).toBe(0.1);
  });

  it('parses fulfilment report including created:false retry', () => {
    const reported = parseReportBusinessOwnerCashFloatFulfilmentResponse({
      requestId: 'TB-CFR-000001',
      status: 'owner_fulfilled',
      requestType: 'cash',
      amountNgwee: 125050,
      amount: '1250.50',
      currency: 'ZMW',
      businessId: 'TB-BIZ-009901',
      recipientOwnerId: 'TB-BOO-009901',
      created: false,
      reportedAt: '2026-12-05T12:00:00.000Z',
      method: 'physical_cash_handover',
      manualReference: 'desk-42',
    });
    expect(reported.created).toBe(false);
    expect(reported.status).toBe('owner_fulfilled');
    expect(reported.method).toBe('physical_cash_handover');
    expect(reported.manualReference).toBe('desk-42');
  });

  it('maps owner_fulfilled detail into server-confirmed UI fields', () => {
    const reportedAt = '2026-12-05T17:31:33.000Z';
    const manualReference = 'desk-handover-17c';
    const fulfilled: OwnerCashFloatRequestListItem = {
      ...SAMPLE_ITEM,
      status: 'owner_fulfilled',
      decidedAt: '2026-12-05T11:00:00.000Z',
      decidedByOwnerId: 'TB-BOO-009901',
      ownerFulfilment: {
        deliveredFullAmount: true,
        amountNgwee: 125050,
        amount: '1250.50',
        currency: 'ZMW',
        requestType: 'cash',
        method: 'physical_cash_handover',
        manualReference,
        reportedAt,
        reportedByOwnerId: 'TB-BOO-009901',
        vendorType: null,
        vendorName: null,
        vendorCode: null,
      },
    };
    const ui = mapOwnerCashFloatToUiRequest(fulfilled, 'Test Biz');
    expect(ui.status).toBe('Fulfilment Reported');
    expect(ui.fulfilmentMethod).toBe('Physical Cash Handover');
    expect(ui.manualReference).toBe(manualReference);
    // Both ActionPanel (fulfilledAt) and history use the same server instant.
    expect(ui.fulfilledAt).toBe(reportedAt);
    const fulfilmentEvent = ui.history?.find((h) =>
      h.status.includes('Awaiting Agent Confirmation')
    );
    expect(fulfilmentEvent?.timestamp).toBe(reportedAt);
    expect(fulfilmentEvent?.manualReference).toBe(manualReference);
    expect(fulfilmentEvent?.reason).toBeUndefined();
    // History and ActionPanel must render the same Africa/Lusaka instant.
    expect(formatWithdrawalDate(ui.fulfilledAt!)).toBe(
      formatWithdrawalDate(fulfilmentEvent!.timestamp)
    );
    expect(formatWithdrawalDate(reportedAt)).toBe(
      '05 Dec 2026, 07:31 PM'
    );
  });

  it('maps completed distinctly with Agent receipt history and Lusaka times', () => {
    const ownerReportedAt = '2026-12-05T12:00:00.000Z';
    const agentConfirmedAt = '2026-12-05T13:15:00.000Z';
    const completed: OwnerCashFloatRequestListItem = {
      ...SAMPLE_ITEM,
      status: 'completed',
      requestType: 'float',
      decidedAt: '2026-12-05T11:00:00.000Z',
      decidedByOwnerId: 'TB-BOO-009901',
      ownerFulfilment: {
        deliveredFullAmount: true,
        amountNgwee: 125050,
        amount: '1250.50',
        currency: 'ZMW',
        requestType: 'float',
        method: 'manual_float_transfer',
        manualReference: 'float-desk-9',
        reportedAt: ownerReportedAt,
        reportedByOwnerId: 'TB-BOO-009901',
        vendorType: 'mno',
        vendorName: 'MTN',
        vendorCode: 'MTN-ZM',
      },
      agentReceipt: {
        receivedFullAmount: true,
        amountNgwee: 125050,
        amount: '1250.50',
        currency: 'ZMW',
        requestType: 'float',
        confirmedAt: agentConfirmedAt,
        confirmedByPublicAgentId: 'TB-AGT-000001',
        vendorType: 'mno',
        vendorName: 'MTN',
        vendorCode: 'MTN-ZM',
      },
    };
    const ui = mapOwnerCashFloatToUiRequest(completed);
    expect(ui.status).toBe('Completed');
    expect(ui.status).not.toBe('Fulfilment Reported');

    const ownerEvent = ui.history?.find((h) =>
      h.status.startsWith('Owner Fulfilment Reported')
    );
    const agentEvent = ui.history?.find((h) =>
      h.status.includes('Agent Confirmed Receipt')
    );
    expect(ownerEvent).toBeTruthy();
    expect(agentEvent).toBeTruthy();
    expect(ownerEvent?.timestamp).toBe(ownerReportedAt);
    expect(ownerEvent?.manualReference).toBe('float-desk-9');
    expect(agentEvent?.timestamp).toBe(agentConfirmedAt);
    expect(agentEvent?.actor).toBe('TB-AGT-000001');
    expect(ownerEvent?.timestamp).not.toBe(agentEvent?.timestamp);

    expect(ui.fulfilledAt).toBe(ownerReportedAt);
    expect(ui.agentReceiptConfirmedAt).toBe(agentConfirmedAt);
    expect(ui.agentReceiptConfirmedByPublicAgentId).toBe('TB-AGT-000001');
    expect(formatWithdrawalDate(ui.agentReceiptConfirmedAt!)).toBe(
      formatWithdrawalDate(agentEvent!.timestamp)
    );
    expect(formatWithdrawalDate(agentConfirmedAt)).toBe('05 Dec 2026, 03:15 PM');
  });

  it('maps completed without inventing receipt fields when agentReceipt is absent', () => {
    const completedWithoutReceipt: OwnerCashFloatRequestListItem = {
      ...SAMPLE_ITEM,
      status: 'completed',
      decidedAt: '2026-12-05T11:00:00.000Z',
      decidedByOwnerId: 'TB-BOO-009901',
      ownerFulfilment: {
        deliveredFullAmount: true,
        amountNgwee: 125050,
        amount: '1250.50',
        currency: 'ZMW',
        requestType: 'cash',
        method: 'physical_cash_handover',
        manualReference: null,
        reportedAt: '2026-12-05T12:00:00.000Z',
        reportedByOwnerId: 'TB-BOO-009901',
        vendorType: null,
        vendorName: null,
        vendorCode: null,
      },
      agentReceipt: null,
    };
    const ui = mapOwnerCashFloatToUiRequest(completedWithoutReceipt);
    expect(ui.status).toBe('Completed');
    expect(ui.manualReference).toBeUndefined();
    expect(ui.agentReceiptConfirmedAt).toBeUndefined();
    expect(ui.agentReceiptConfirmedByPublicAgentId).toBeUndefined();
    expect(
      ui.history?.some((h) => h.status.includes('Agent Confirmed Receipt'))
    ).toBe(false);
    expect(
      ui.history?.some((h) => h.status.startsWith('Owner Fulfilment Reported'))
    ).toBe(true);
  });

  it('keeps owner_fulfilled distinct from completed on refresh/readback mapping', () => {
    const reportedAt = '2026-12-05T12:30:00.000Z';
    const awaiting: OwnerCashFloatRequestListItem = {
      ...SAMPLE_ITEM,
      status: 'owner_fulfilled',
      decidedAt: '2026-12-05T11:00:00.000Z',
      decidedByOwnerId: 'TB-BOO-009901',
      ownerFulfilment: {
        deliveredFullAmount: true,
        amountNgwee: 125050,
        amount: '1250.50',
        currency: 'ZMW',
        requestType: 'cash',
        method: 'physical_cash_handover',
        manualReference: null,
        reportedAt,
        reportedByOwnerId: 'TB-BOO-009901',
        vendorType: null,
        vendorName: null,
        vendorCode: null,
      },
      agentReceipt: null,
    };
    const first = mapOwnerCashFloatToUiRequest(awaiting);
    const reread = mapOwnerCashFloatToUiRequest(awaiting);
    expect(first.status).toBe('Fulfilment Reported');
    expect(reread.status).toBe('Fulfilment Reported');
    expect(first.status).not.toBe('Completed');
    expect(reread.fulfilledAt).toBe(reportedAt);
    expect(reread.agentReceiptConfirmedAt).toBeUndefined();
    expect(
      reread.history?.some((h) =>
        h.status.includes('Awaiting Agent Confirmation')
      )
    ).toBe(true);
  });
});

describe('authorization-facing error mapping', () => {
  it('maps unauthenticated / permission / not-found', () => {
    expect(
      mapBusinessOwnerCashFloatError({
        code: 'functions/unauthenticated',
        message: 'Sign-in is required.',
      }).kind
    ).toBe('unauthenticated');
    expect(
      mapBusinessOwnerCashFloatError({
        code: 'functions/permission-denied',
        message: 'Denied.',
      }).kind
    ).toBe('permission');
    expect(
      mapBusinessOwnerCashFloatError({
        code: 'functions/not-found',
        message: 'Cash / Float request was not found.',
      }).kind
    ).toBe('not_found');
  });

  it('maps conflicting_decision and not_pending_review details', () => {
    const conflict = mapBusinessOwnerCashFloatError({
      code: 'functions/failed-precondition',
      message: 'This request already has a conflicting Owner decision.',
      details: {
        reason: 'conflicting_decision',
        requestId: 'TB-CFR-000001',
        status: 'approved',
      },
    });
    expect(conflict.kind).toBe('conflicting_decision');
    expect(conflict.currentStatus).toBe('approved');

    const notPending = mapBusinessOwnerCashFloatError({
      code: 'functions/failed-precondition',
      message: 'Only a pending review request can be decided.',
      details: {
        reason: 'not_pending_review',
        requestId: 'TB-CFR-000001',
        status: 'rejected',
      },
    });
    expect(notPending.kind).toBe('not_pending_review');
  });

  it('maps conflicting_fulfilment and not_approved details', () => {
    const conflict = mapBusinessOwnerCashFloatError({
      code: 'functions/failed-precondition',
      message: 'A conflicting Owner fulfilment already exists.',
      details: {
        reason: 'conflicting_fulfilment',
        requestId: 'TB-CFR-000001',
        status: 'owner_fulfilled',
      },
    });
    expect(conflict.kind).toBe('conflicting_fulfilment');
    expect(conflict.currentStatus).toBe('owner_fulfilled');

    const notApproved = mapBusinessOwnerCashFloatError({
      code: 'functions/failed-precondition',
      message: 'Only an approved request can report Owner fulfilment.',
      details: {
        reason: 'not_approved',
        requestId: 'TB-CFR-000001',
        status: 'pending_review',
      },
    });
    expect(notApproved.kind).toBe('not_approved');
  });
});

describe('retry / reconciliation', () => {
  it('marks unavailable/internal as ambiguous network errors', () => {
    expect(
      isAmbiguousOwnerCashFloatNetworkError({
        kind: 'service_unavailable',
        message: 'down',
        code: 'unavailable',
      })
    ).toBe(true);
    expect(
      isAmbiguousOwnerCashFloatNetworkError({
        kind: 'not_found',
        message: 'missing',
      })
    ).toBe(false);
  });

  it('reconciles when the expected decision is already saved', () => {
    const approved: OwnerCashFloatRequestListItem = {
      ...SAMPLE_ITEM,
      status: 'approved',
      decidedAt: '2026-12-05T11:00:00.000Z',
      decidedByOwnerId: 'TB-BOO-009901',
    };
    expect(
      reconcileOwnerCashFloatDecision(approved, { status: 'approved' })
        ?.status
    ).toBe('approved');
  });

  it('does not reconcile a conflicting rejection reason', () => {
    const rejected: OwnerCashFloatRequestListItem = {
      ...SAMPLE_ITEM,
      status: 'rejected',
      decidedAt: '2026-12-05T11:00:00.000Z',
      decidedByOwnerId: 'TB-BOO-009901',
      rejectionReason: 'Insufficient float on site',
    };
    expect(
      reconcileOwnerCashFloatDecision(rejected, {
        status: 'rejected',
        rejectionReason: 'Different reason',
      })
    ).toBeNull();
    expect(
      reconcileOwnerCashFloatDecision(rejected, {
        status: 'rejected',
        rejectionReason: 'Insufficient float on site',
      })?.rejectionReason
    ).toBe('Insufficient float on site');
  });

  it('reconciles identical owner fulfilment and rejects mismatched reference', () => {
    const fulfilled: OwnerCashFloatRequestListItem = {
      ...SAMPLE_ITEM,
      status: 'owner_fulfilled',
      decidedAt: '2026-12-05T11:00:00.000Z',
      decidedByOwnerId: 'TB-BOO-009901',
      ownerFulfilment: {
        deliveredFullAmount: true,
        amountNgwee: 125050,
        amount: '1250.50',
        currency: 'ZMW',
        requestType: 'cash',
        method: 'physical_cash_handover',
        manualReference: 'desk-42',
        reportedAt: '2026-12-05T12:00:00.000Z',
        reportedByOwnerId: 'TB-BOO-009901',
        vendorType: null,
        vendorName: null,
        vendorCode: null,
      },
    };
    expect(
      reconcileOwnerCashFloatFulfilment(fulfilled, 'desk-42')?.status
    ).toBe('owner_fulfilled');
    expect(reconcileOwnerCashFloatFulfilment(fulfilled, null)).toBeNull();
    expect(reconcileOwnerCashFloatFulfilment(fulfilled, 'other')).toBeNull();
  });
});
