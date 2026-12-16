import { describe, expect, it } from 'vitest';
import {
  parseActivateBusinessOnboardingApplicationResponse,
  parseActivatePasscodeSetupDeliverySummary,
  passcodeSetupDeliveryOutcomeMessage,
} from './businessOnboardingActivation';

describe('activation skipped_admin_initial_passcode', () => {
  it('parses Step 23V activation delivery outcome', () => {
    const delivery = parseActivatePasscodeSetupDeliverySummary({
      outcome: 'skipped_admin_initial_passcode',
      message:
        'Owner sign-in uses Admin-issued initial passcode. Passcode-setup email delivery was not attempted.',
    });
    expect(delivery.outcome).toBe('skipped_admin_initial_passcode');
    expect(passcodeSetupDeliveryOutcomeMessage(delivery)).toMatch(
      /Admin-issued initial passcode/i
    );
  });

  it('parses full activation receipt with skipped email path', () => {
    const receipt = parseActivateBusinessOnboardingApplicationResponse({
      applicationId: 'app_1',
      businessId: 'TB-BIZ-000001',
      businessOwnerId: 'TB-BOO-000001',
      status: 'Active',
      activatedAt: '2026-12-10T10:00:00.000Z',
      created: true,
      passcodeSetupDelivery: {
        outcome: 'skipped_admin_initial_passcode',
        message: 'Owner sign-in uses Admin-issued initial passcode.',
      },
    });
    expect(receipt.businessOwnerId).toBe('TB-BOO-000001');
    expect(receipt.passcodeSetupDelivery.outcome).toBe(
      'skipped_admin_initial_passcode'
    );
  });
});
