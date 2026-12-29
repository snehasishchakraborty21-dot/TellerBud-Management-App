import { describe, expect, it } from 'vitest';
import {
  eligibleFindingCategories,
  eligibleResolutionOutcomes,
  auditReasonLabel,
  findingCategoryLabel,
  investigationStateLabel,
  issueReasonLabel,
  mapDisputeCallableError,
  remainingRestrictionAfterOutcome,
  resolutionOutcomeLabel,
  returnedDisputeIdentityMatches,
  validateEvidenceFile,
  validateNoteText,
} from './cashPickupDisputes';

describe('cash pickup dispute labels and validation', () => {
  it('maps investigation states to readable labels', () => {
    expect(investigationStateLabel('under_investigation')).toBe(
      'Under Investigation'
    );
    expect(investigationStateLabel('awaiting_evidence')).toBe('Awaiting Evidence');
  });

  it('does not expose backend issue or audit reason enums as labels', () => {
    expect(issueReasonLabel('cash_not_received')).toBe('Cash was not received');
    expect(issueReasonLabel('cash_not_received')).not.toBe('cash_not_received');
    expect(auditReasonLabel('conversation_review')).toBe('Conversation review');
    expect(auditReasonLabel('conversation_review')).not.toBe('conversation_review');
  });

  it('does not expose backend finding or outcome enums as labels', () => {
    expect(findingCategoryLabel('cash_exchange_did_not_occur')).toBe(
      'Physical cash exchange did not occur'
    );
    expect(
      resolutionOutcomeLabel('physical_exchange_not_occurred_reauth_required')
    ).toContain('separate cash reauthorization');
    expect(findingCategoryLabel('cash_exchange_did_not_occur')).not.toBe(
      'cash_exchange_did_not_occur'
    );
  });

  it('filters findings that are incompatible with the transaction type', () => {
    expect(eligibleFindingCategories('deposit')).not.toContain(
      'cash_already_handed_over'
    );
    expect(eligibleFindingCategories('withdrawal')).not.toContain(
      'cash_already_received'
    );
  });

  it('hides settled resolution while financial uncertainty remains', () => {
    const outcomes = eligibleResolutionOutcomes({
      findingCategory: 'payment_outcome_uncertain',
      financialRestrictionRemaining: true,
      physicalCashUncertain: true,
      electronicPaymentUncertain: true,
    });
    expect(outcomes).not.toContain('resolved_no_remaining_restriction');
    expect(outcomes).not.toContain(
      'physical_exchange_not_occurred_reauth_required'
    );
  });

  it('allows reauth-required resolution only for a did-not-occur finding', () => {
    const outcomes = eligibleResolutionOutcomes({
      findingCategory: 'cash_exchange_did_not_occur',
      financialRestrictionRemaining: true,
      physicalCashUncertain: true,
      electronicPaymentUncertain: false,
    });
    expect(outcomes).toContain(
      'physical_exchange_not_occurred_reauth_required'
    );
  });

  it('treats restricted outcomes as remaining financially restricted', () => {
    expect(
      remainingRestrictionAfterOutcome(
        'payment_discrepancy_progression_restricted'
      )
    ).toBe(true);
    expect(
      remainingRestrictionAfterOutcome('resolved_no_remaining_restriction')
    ).toBe(false);
  });

  it('rejects empty notes and unsupported evidence', () => {
    expect(validateNoteText('   ')).toBe('Note is required.');
    expect(
      validateEvidenceFile({ name: 'shot.gif', type: 'image/gif', size: 12 })
    ).toMatch(/JPEG, PNG, WEBP and PDF/);
    expect(
      validateEvidenceFile({
        name: 'shot.jpg',
        type: 'image/jpeg',
        size: 2 * 1024 * 1024 + 1,
      })
    ).toMatch(/2 MiB/);
  });

  it('maps stale revision and legacy resolution errors without exposing internals', () => {
    expect(
      mapDisputeCallableError(
        {
          code: 'functions/aborted',
          message: 'The dispute revision is stale.',
          details: { reason: 'stale_dispute_revision' },
        },
        'fallback'
      ).message
    ).toMatch(/Review the latest details/);
    expect(
      mapDisputeCallableError(
        {
          code: 'functions/failed-precondition',
          message: 'legacy',
          details: { reason: 'phase4_resolution_required' },
        },
        'fallback'
      ).message
    ).toMatch(/Transaction Verification/);
  });

  it('accepts matching dispute identity fields and rejects a supplied mismatch', () => {
    const requested = {
      customerId: 'customer-p4-1',
      requestId: 'request-p4-1',
      disputeId: 'dsp_customer-p4-1_request-p4-1_e9',
    };
    expect(
      returnedDisputeIdentityMatches(requested, {
        customerId: 'customer-p4-1',
        requestId: 'request-p4-1',
        disputeId: 'dsp_customer-p4-1_request-p4-1_e9',
      })
    ).toBe(true);
    expect(
      returnedDisputeIdentityMatches(requested, {
        disputeId: 'dsp_customer-p4-1_request-p4-1_e1',
      })
    ).toBe(false);
    expect(
      returnedDisputeIdentityMatches(requested, {
        requestId: 'request-other',
      })
    ).toBe(false);
    expect(
      returnedDisputeIdentityMatches(requested, {
        customerId: 'customer-other',
      })
    ).toBe(false);
    expect(returnedDisputeIdentityMatches(requested, {})).toBe(true);
  });
});
