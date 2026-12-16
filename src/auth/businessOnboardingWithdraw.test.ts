import { describe, expect, it } from 'vitest';
import {
  mapBusinessOnboardingWithdrawError,
  normalizeWithdrawalReason,
  parseWithdrawBusinessOnboardingApplicationResponse,
} from './businessOnboardingWithdraw';
import { WITHDRAWABLE_ONBOARDING_STATUSES } from '../types/businessOnboardingWithdraw';

describe('businessOnboardingWithdraw auth', () => {
  it('matches backend withdrawable source statuses exactly', () => {
    expect([...WITHDRAWABLE_ONBOARDING_STATUSES].sort()).toEqual(
      [
        'Approved – Onboarding Pending',
        'Onboarding in Progress',
        'Returned for Correction',
        'Submitted for Activation',
      ].sort()
    );
  });

  it('normalizes a valid withdrawal reason', () => {
    expect(normalizeWithdrawalReason('  Applicant withdrew  ')).toBe(
      'Applicant withdrew'
    );
  });

  it('rejects empty or oversized reasons', () => {
    expect(() => normalizeWithdrawalReason('   ')).toThrow();
    expect(() => normalizeWithdrawalReason('x'.repeat(2001))).toThrow();
  });

  it('parses a strict success response', () => {
    expect(
      parseWithdrawBusinessOnboardingApplicationResponse({
        applicationId: 'app_1',
        status: 'Withdrawn',
        withdrawalReason: 'Duplicate',
        created: true,
      })
    ).toEqual({
      applicationId: 'app_1',
      status: 'Withdrawn',
      withdrawalReason: 'Duplicate',
      created: true,
    });
  });

  it('treats incomplete success payloads as ambiguous', () => {
    expect(() =>
      parseWithdrawBusinessOnboardingApplicationResponse({
        applicationId: 'app_1',
        status: 'Withdrawn',
      })
    ).toThrow(
      expect.objectContaining({
        kind: 'ambiguous',
      })
    );
  });

  it('maps network codes to ambiguous for reread-before-retry', () => {
    expect(
      mapBusinessOnboardingWithdrawError({
        code: 'functions/deadline-exceeded',
      })
    ).toMatchObject({ kind: 'ambiguous' });
    expect(
      mapBusinessOnboardingWithdrawError({ code: 'functions/unavailable' })
    ).toMatchObject({ kind: 'ambiguous' });
    expect(
      mapBusinessOnboardingWithdrawError({ code: 'functions/aborted' })
    ).toMatchObject({ kind: 'aborted' });
    expect(
      mapBusinessOnboardingWithdrawError({
        code: 'functions/failed-precondition',
      })
    ).toMatchObject({ kind: 'failed_precondition' });
  });
});
