import { beforeEach, describe, expect, it, vi } from 'vitest';

const httpsCallableMock = vi.fn();

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    httpsCallableMock(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  getFirebaseFunctions: () => ({ region: 'us-central1' }),
  getFirebaseAuth: () => ({ currentUser: { uid: 'sa-1' } }),
  isFirebaseClientConfigured: () => true,
}));

import {
  getAdminCashPickupProviderConfiguration,
  listAdminCashPickupProviderConfigurations,
  reviewAdminCashPickupProviderConfiguration,
  saveAdminCashPickupProviderConfiguration,
} from './cashPickupProviderConfigurationService';
import { emptyProviderDraft } from '../auth/cashPickupProviderConfiguration';

describe('cashPickupProviderConfigurationService', () => {
  beforeEach(() => {
    httpsCallableMock.mockReset();
  });

  it('reads the authorized provider directory', async () => {
    httpsCallableMock.mockReturnValue(async () => ({
      data: {
        providers: [
          {
            vendorType: 'mno',
            vendorName: 'MTN',
            vendorCode: 'MTN-ZM',
            configured: true,
            approvalStatus: 'draft',
            activationStatus: 'disabled',
            officiallyConfirmed: false,
            version: 1,
          },
        ],
      },
    }));
    const items = await listAdminCashPickupProviderConfigurations();
    expect(httpsCallableMock).toHaveBeenCalledWith(
      { region: 'us-central1' },
      'listAdminCashPickupProviderConfigurations'
    );
    expect(items[0].vendorCode).toBe('MTN-ZM');
  });

  it('saves a draft without treating the response as approval', async () => {
    const callable = vi.fn(async () => ({
      data: {
        vendorCode: 'MTN-ZM',
        version: 1,
        approvalStatus: 'draft',
        activationStatus: 'disabled',
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    const draft = {
      ...emptyProviderDraft(),
      officiallyConfirmed: false,
    };
    const saved = await saveAdminCashPickupProviderConfiguration({
      vendorCode: 'MTN-ZM',
      expectedVersion: 0,
      draft,
    });
    expect(callable).toHaveBeenCalledWith({
      vendorCode: 'MTN-ZM',
      expectedVersion: 0,
      draft,
    });
    expect(saved.approvalStatus).toBe('draft');
    expect(saved.activationStatus).toBe('disabled');
  });

  it('sends purchase in the draft save payload when selected', async () => {
    const callable = vi.fn(async (_payload: unknown) => ({
      data: {
        vendorCode: 'MTN-ZM',
        version: 2,
        approvalStatus: 'draft',
        activationStatus: 'disabled',
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    const draft = {
      ...emptyProviderDraft(),
      supportedTransactionTypes: ['deposit', 'withdrawal', 'purchase'] as Array<
        'deposit' | 'withdrawal' | 'purchase'
      >,
    };
    await saveAdminCashPickupProviderConfiguration({
      vendorCode: 'MTN-ZM',
      expectedVersion: 1,
      draft,
    });
    const payload = callable.mock.calls[0]?.[0] as {
      draft: { supportedTransactionTypes: string[] };
    };
    expect(payload.draft.supportedTransactionTypes).toEqual([
      'deposit',
      'withdrawal',
      'purchase',
    ]);
  });

  it('sends independent customer and agent methods on save', async () => {
    const callable = vi.fn(async (_payload: unknown) => ({
      data: {
        vendorCode: 'ZANACO-ZM',
        version: 2,
        approvalStatus: 'draft',
        activationStatus: 'disabled',
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    const draft = {
      ...emptyProviderDraft(),
      customerExecutionMethod: 'customer_native_dialler' as const,
      agentExecutionMethod: 'agent_manual_in_app_ussd' as const,
      executionMethod: 'customer_native_dialler' as const,
      officiallyConfirmed: true,
      mobileNumberTransactionSupported: true,
      ussd: {
        officiallyConfirmed: true,
        template: '*123*{destination}*{amount}#',
        placeholders: ['destination', 'amount'],
      },
    };
    await saveAdminCashPickupProviderConfiguration({
      vendorCode: 'ZANACO-ZM',
      expectedVersion: 1,
      draft,
    });
    const payload = callable.mock.calls[0][0] as {
      draft: {
        customerExecutionMethod: string;
        agentExecutionMethod: string;
      };
    };
    expect(payload.draft.customerExecutionMethod).toBe('customer_native_dialler');
    expect(payload.draft.agentExecutionMethod).toBe('agent_manual_in_app_ussd');
  });

  it('reviews with expectedVersion and required rejection reason', async () => {
    const callable = vi.fn(async () => ({
      data: {
        vendorCode: 'MTN-ZM',
        version: 2,
        approvalStatus: 'rejected',
        activationStatus: 'disabled',
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    await reviewAdminCashPickupProviderConfiguration({
      vendorCode: 'MTN-ZM',
      expectedVersion: 2,
      action: 'reject',
      reason: 'Template not confirmed',
    });
    expect(callable).toHaveBeenCalledWith({
      vendorCode: 'MTN-ZM',
      expectedVersion: 2,
      action: 'reject',
      reason: 'Template not confirmed',
    });
  });

  it('maps a stale configuration version to a conflict', async () => {
    httpsCallableMock.mockReturnValue(async () => {
      throw {
        code: 'functions/aborted',
        message: 'The provider configuration version has changed.',
        details: { reason: 'configuration_version_conflict' },
      };
    });
    await expect(
      saveAdminCashPickupProviderConfiguration({
        vendorCode: 'MTN-ZM',
        expectedVersion: 1,
        draft: emptyProviderDraft(),
      })
    ).rejects.toMatchObject({ kind: 'conflict' });
  });

  it('fails closed when detail cannot be parsed', async () => {
    httpsCallableMock.mockReturnValue(async () => ({ data: { vendorCode: 'MTN-ZM' } }));
    await expect(
      getAdminCashPickupProviderConfiguration('MTN-ZM')
    ).rejects.toMatchObject({ kind: 'service_unavailable' });
  });
});
