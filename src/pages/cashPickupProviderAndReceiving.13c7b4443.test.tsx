/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { mapCashPickupCallableError } from '../auth/cashPickupCallableErrors';
import {
  mapSavedCustomerNativeDiallerConfigurationReason,
  savedProviderReviewBlockMessage,
} from '../auth/cashPickupProviderConfiguration';

const authState = {
  currentUser: {
    role: 'super_admin',
    authSource: 'firebase',
  } as { role: string; authSource: string } | null,
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => authState,
}));

const getProvider = vi.fn();
const saveProvider = vi.fn();
const reviewProvider = vi.fn();

vi.mock('../services/cashPickupProviderConfigurationService', () => ({
  listAdminCashPickupProviderConfigurations: vi.fn(),
  getAdminCashPickupProviderConfiguration: (...args: unknown[]) => getProvider(...args),
  saveAdminCashPickupProviderConfiguration: (...args: unknown[]) => saveProvider(...args),
  reviewAdminCashPickupProviderConfiguration: (...args: unknown[]) => reviewProvider(...args),
  enrichProviderConfigurationDirectory: vi.fn(),
}));

import { SuperAdminProviderConfigurationPage } from './SuperAdminProviderConfigurationPage';

const SYNTHETIC_TEMPLATE = '*123*{destination}*{amount}#';
const PROCEDURE_REFUSAL =
  'Complete and confirm a supported Customer payment procedure before approval or activation.';
const IDENTIFIER_REFUSAL =
  'The receiving mobile number format is outside the configured identifier length limits.';
const MOBILE_REFUSAL =
  'Confirm mobile-number transaction support before approval or activation.';

const nativeConfig = {
  vendorType: 'mno',
  vendorName: 'MTN',
  vendorCode: 'MTN-ZM',
  category: 'mno',
  version: 3,
  approvalStatus: 'draft',
  activationStatus: 'disabled',
  effectiveAtIso: null,
  approvedByUid: null,
  approvedAtIso: null,
  updatedAtIso: '2026-12-27T00:00:00.000Z',
  updatedByUid: 'synthetic-sa',
  rejectionReason: null,
  supportedTransactionTypes: ['deposit', 'withdrawal'],
  supportedDestinationTypes: ['msisdn'],
  beneficiaryIdentifierTypes: ['msisdn'],
  identifierMinLength: 9,
  identifierMaxLength: 16,
  identifierPattern: null,
  executionMethod: 'customer_native_dialler',
  customerExecutionMethod: 'customer_native_dialler',
  agentExecutionMethod: 'agent_manual_in_app_ussd',
  mobileNumberTransactionSupported: true,
  ussd: {
    officiallyConfirmed: true,
    template: SYNTHETIC_TEMPLATE,
    placeholders: ['destination', 'amount'],
  },
  customerProcedure: {
    officiallyConfirmed: true,
    amountRepresentation: 'integer_ngwee',
    destinationRepresentation: 'e164',
  },
  referenceRequired: true,
  uniquenessScope: 'provider',
  referenceMinLength: null,
  referenceMaxLength: null,
  referencePattern: null,
  referenceNormalization: 'none',
  minAmountNgwee: null,
  maxAmountNgwee: null,
  officiallyConfirmed: true,
  verificationNotes: 'Saved notes',
};

function renderDetail(vendorCode = 'MTN-ZM') {
  return render(
    <MemoryRouter
      initialEntries={[`/super-admin/configuration/cash-pickup-providers/${vendorCode}`]}
    >
      <Routes>
        <Route
          path="/super-admin/configuration/cash-pickup-providers/:vendorCode"
          element={<SuperAdminProviderConfigurationPage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('STEP 13C.7B.4.4.4.3 backend approval integration', () => {
  beforeEach(() => {
    authState.currentUser = { role: 'super_admin', authSource: 'firebase' };
    getProvider.mockReset();
    saveProvider.mockReset();
    reviewProvider.mockReset();
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: nativeConfig,
      history: [],
    });
    reviewProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      version: 3,
      approvalStatus: 'approved',
      activationStatus: 'disabled',
    });
    saveProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      version: 4,
      approvalStatus: 'draft',
      activationStatus: 'disabled',
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('maps customer_dialler_procedure_unavailable from the backend reason field', () => {
    expect(
      mapCashPickupCallableError(
        {
          code: 'functions/failed-precondition',
          message: 'A complete officially confirmed Customer procedure is required before approval.',
          details: { reason: 'customer_dialler_procedure_unavailable' },
        },
        'fallback'
      )
    ).toMatchObject({
      kind: 'failed_precondition',
      reason: 'customer_dialler_procedure_unavailable',
      message: PROCEDURE_REFUSAL,
    });
  });

  it('maps identifier_bounds_incompatible from the backend reason field', () => {
    expect(
      mapCashPickupCallableError(
        {
          code: 'functions/failed-precondition',
          message: 'Customer destination format is incompatible with identifier bounds.',
          details: { reason: 'identifier_bounds_incompatible' },
        },
        'fallback'
      ).message
    ).toBe(IDENTIFIER_REFUSAL);
  });

  it('maps mobile_number_support_unconfirmed for approval and activation', () => {
    expect(
      mapCashPickupCallableError(
        {
          code: 'functions/failed-precondition',
          message: 'Mobile-number transaction support must be confirmed.',
          details: { reason: 'mobile_number_support_unconfirmed' },
        },
        'fallback'
      ).message
    ).toBe(MOBILE_REFUSAL);
  });

  it('keeps a safe fallback for unknown failed-precondition reasons', () => {
    expect(
      mapCashPickupCallableError(
        {
          code: 'functions/failed-precondition',
          message: 'internal backend detail that must not leak',
          details: { reason: 'some_unknown_reason' },
        },
        'fallback'
      ).message
    ).toBe('This action is not allowed for the current status.');
  });

  it('blocks approval when the saved Customer procedure is missing', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: { ...nativeConfig, customerProcedure: null },
      history: [],
    });
    renderDetail();
    expect(await screen.findByText(PROCEDURE_REFUSAL)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('blocks approval when the saved Customer procedure is unconfirmed', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...nativeConfig,
        customerProcedure: { ...nativeConfig.customerProcedure, officiallyConfirmed: false },
      },
      history: [],
    });
    renderDetail();
    expect(await screen.findByText(PROCEDURE_REFUSAL)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('blocks approval of saved Decimal Kwacha while keeping the format readable', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...nativeConfig,
        customerProcedure: {
          officiallyConfirmed: true,
          amountRepresentation: 'decimal_kwacha',
          destinationRepresentation: 'local_nine',
        },
      },
      history: [],
    });
    renderDetail();
    expect(await screen.findByText('Unsupported format')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('keeps Decimal Kwacha draft-saveable after explicit reconfirmation', async () => {
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Amount format'), {
      target: { value: 'decimal_kwacha' },
    });
    fireEvent.click(screen.getByLabelText('Official Customer procedure confirmed'));
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalledTimes(1));
    expect(saveProvider.mock.calls[0][0].draft.customerProcedure).toEqual({
      officiallyConfirmed: true,
      amountRepresentation: 'decimal_kwacha',
      destinationRepresentation: 'e164',
    });
  });

  it('blocks approval when saved identifier bounds are incompatible', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: { ...nativeConfig, identifierMinLength: 9, identifierMaxLength: 9 },
      history: [],
    });
    renderDetail();
    expect(await screen.findByText(IDENTIFIER_REFUSAL)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('approves a valid saved Integer Ngwee configuration', async () => {
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
    expect(reviewProvider.mock.calls[0][0]).toMatchObject({
      vendorCode: 'MTN-ZM',
      expectedVersion: 3,
      action: 'approve',
    });
  });

  it('approves a valid saved Whole Kwacha configuration', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...nativeConfig,
        customerProcedure: {
          officiallyConfirmed: true,
          amountRepresentation: 'integer_kwacha',
          destinationRepresentation: 'national',
        },
      },
      history: [],
    });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
  });

  it('keeps valid Agent-only approval available without Customer formats', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'AIRTEL-ZM',
      configuration: {
        ...nativeConfig,
        vendorCode: 'AIRTEL-ZM',
        vendorName: 'Airtel',
        customerExecutionMethod: 'none',
        executionMethod: 'agent_manual_in_app_ussd',
        ussd: null,
        customerProcedure: undefined,
      },
      history: [],
    });
    renderDetail('AIRTEL-ZM');
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
  });

  it('approves a valid combined Customer and Agent configuration', async () => {
    renderDetail();
    expect(await screen.findByRole('button', { name: 'Approve' })).toHaveProperty(
      'disabled',
      false
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(screen.getByText('Approve Provider Configuration?')).toBeTruthy();
    expect(screen.getByText(/Agent execution method:/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
  });

  it('keeps rejection available for an invalid saved Customer record', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...nativeConfig,
        customerProcedure: { ...nativeConfig.customerProcedure, officiallyConfirmed: false },
      },
      history: [],
    });
    renderDetail();
    const reject = (await screen.findByRole('button', { name: 'Reject' })) as HTMLButtonElement;
    expect(reject.disabled).toBe(false);
    fireEvent.click(reject);
    fireEvent.change(screen.getByLabelText('Reason for Rejection'), {
      target: { value: 'Customer procedure is incomplete' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Reject' }).at(-1)!);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
    expect(reviewProvider.mock.calls[0][0].action).toBe('reject');
  });

  it('keeps deactivation available for an incompatible active record', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...nativeConfig,
        approvalStatus: 'approved',
        activationStatus: 'enabled',
        identifierMinLength: 9,
        identifierMaxLength: 9,
      },
      history: [],
    });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Deactivate' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Deactivate' }).at(-1)!);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
    expect(reviewProvider.mock.calls[0][0].action).toBe('deactivate');
  });

  it('refreshes authoritative detail after an approval refusal and does not retry', async () => {
    reviewProvider.mockRejectedValue({
      kind: 'failed_precondition',
      reason: 'customer_dialler_procedure_unavailable',
      message: PROCEDURE_REFUSAL,
    });
    getProvider
      .mockResolvedValueOnce({
        vendorCode: 'MTN-ZM',
        configuration: nativeConfig,
        history: [],
      })
      .mockResolvedValueOnce({
        vendorCode: 'MTN-ZM',
        configuration: {
          ...nativeConfig,
          customerProcedure: { ...nativeConfig.customerProcedure, officiallyConfirmed: false },
        },
        history: [],
      });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    expect((await screen.findAllByText(PROCEDURE_REFUSAL)).length).toBeGreaterThan(0);
    await waitFor(() => expect(getProvider).toHaveBeenCalledTimes(2));
    expect(reviewProvider).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Confirmation required')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it('refreshes authoritative detail after an activation refusal and does not retry', async () => {
    getProvider
      .mockResolvedValueOnce({
        vendorCode: 'MTN-ZM',
        configuration: {
          ...nativeConfig,
          approvalStatus: 'approved',
          activationStatus: 'disabled',
        },
        history: [],
      })
      .mockResolvedValueOnce({
        vendorCode: 'MTN-ZM',
        configuration: {
          ...nativeConfig,
          approvalStatus: 'approved',
          activationStatus: 'disabled',
          identifierMinLength: 9,
          identifierMaxLength: 9,
        },
        history: [],
      });
    reviewProvider.mockRejectedValue({
      kind: 'failed_precondition',
      reason: 'identifier_bounds_incompatible',
      message: IDENTIFIER_REFUSAL,
    });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Activate' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Activate' }).at(-1)!);
    expect((await screen.findAllByText(IDENTIFIER_REFUSAL)).length).toBeGreaterThan(0);
    await waitFor(() => expect(getProvider).toHaveBeenCalledTimes(2));
    expect(reviewProvider).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Activate' })).toBeNull();
  });

  it('keeps existing detail and blocks stale mutations after a failed refusal refresh', async () => {
    reviewProvider.mockRejectedValue({
      kind: 'failed_precondition',
      reason: 'customer_dialler_procedure_unavailable',
      message: PROCEDURE_REFUSAL,
    });
    getProvider
      .mockResolvedValueOnce({
        vendorCode: 'MTN-ZM',
        configuration: nativeConfig,
        history: [],
      })
      .mockRejectedValueOnce({
        kind: 'service_unavailable',
        message: 'Provider configuration is unavailable.',
      });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    expect(await screen.findByText(PROCEDURE_REFUSAL)).toBeTruthy();
    expect(screen.getByDisplayValue('Saved notes')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload Latest Version' })).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(reviewProvider).toHaveBeenCalledTimes(1);
  });

  it('preserves version-conflict recovery without retrying the mutation', async () => {
    reviewProvider.mockRejectedValue({
      kind: 'conflict',
      message:
        'This record was updated by someone else. Reload the latest version before trying again.',
    });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    expect(await screen.findByText('Version conflict')).toBeTruthy();
    expect(reviewProvider).toHaveBeenCalledTimes(1);
    expect(getProvider).toHaveBeenCalledTimes(1);
  });

  it('keeps unsaved material edits from invoking approval', async () => {
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Amount format'), {
      target: { value: 'integer_kwacha' },
    });
    expect(screen.getByText('Save your changes before approval.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('clears Customer confirmation after Customer-relevant material edits', async () => {
    renderDetail();
    expect(
      ((await screen.findByLabelText('Official Customer procedure confirmed')) as HTMLInputElement)
        .checked
    ).toBe(true);
    fireEvent.click(screen.getByLabelText('Mobile-number transaction support confirmed'));
    expect(
      (screen.getByLabelText('Official Customer procedure confirmed') as HTMLInputElement).checked
    ).toBe(false);
    fireEvent.click(screen.getByLabelText('Official Customer procedure confirmed'));
    fireEvent.click(screen.getByLabelText('Official provider confirmation'));
    expect(
      (screen.getByLabelText('Official Customer procedure confirmed') as HTMLInputElement).checked
    ).toBe(false);
    fireEvent.click(screen.getByLabelText('Official Customer procedure confirmed'));
    fireEvent.click(screen.getByLabelText('USSD template officially confirmed'));
    expect(
      (screen.getByLabelText('Official Customer procedure confirmed') as HTMLInputElement).checked
    ).toBe(false);
  });

  it('allows explicit reconfirmation and save in one operation', async () => {
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Amount format'), {
      target: { value: 'integer_kwacha' },
    });
    expect(
      (screen.getByLabelText('Official Customer procedure confirmed') as HTMLInputElement).checked
    ).toBe(false);
    fireEvent.click(screen.getByLabelText('Official Customer procedure confirmed'));
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalledTimes(1));
    expect(saveProvider.mock.calls[0][0].draft.customerProcedure.officiallyConfirmed).toBe(true);
  });

  it('preserves Customer confirmation after an unrelated Agent edit', async () => {
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Agent execution method'), {
      target: { value: 'none' },
    });
    expect(
      (screen.getByLabelText('Official Customer procedure confirmed') as HTMLInputElement).checked
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalledTimes(1));
    expect(saveProvider.mock.calls[0][0].draft.customerProcedure.officiallyConfirmed).toBe(true);
  });

  it('prevents duplicate approval submissions', async () => {
    let release: ((value: unknown) => void) | undefined;
    reviewProvider.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    const confirm = screen.getAllByRole('button', { name: 'Approve' }).at(-1)!;
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
    release?.({
      vendorCode: 'MTN-ZM',
      version: 3,
      approvalStatus: 'approved',
      activationStatus: 'disabled',
    });
  });

  it('does not apply another provider response after a refusal refresh', async () => {
    let resolveMtn: ((value: unknown) => void) | undefined;
    getProvider.mockImplementation((vendorCode: string) => {
      if (vendorCode === 'MTN-ZM') {
        return new Promise((resolve) => {
          resolveMtn = resolve;
        });
      }
      return Promise.resolve({
        vendorCode: 'AIRTEL-ZM',
        configuration: {
          ...nativeConfig,
          vendorCode: 'AIRTEL-ZM',
          vendorName: 'Airtel',
          version: 8,
          verificationNotes: 'Airtel saved notes',
        },
        history: [],
      });
    });
    render(
      <MemoryRouter
        initialEntries={['/super-admin/configuration/cash-pickup-providers/MTN-ZM']}
      >
        <Link to="/super-admin/configuration/cash-pickup-providers/AIRTEL-ZM">
          Switch provider
        </Link>
        <Routes>
          <Route
            path="/super-admin/configuration/cash-pickup-providers/:vendorCode"
            element={<SuperAdminProviderConfigurationPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('link', { name: 'Switch provider' }));
    expect(await screen.findByDisplayValue('Airtel saved notes')).toBeTruthy();
    resolveMtn?.({
      vendorCode: 'MTN-ZM',
      configuration: { ...nativeConfig, verificationNotes: 'Stale MTN notes' },
      history: [],
    });
    await waitFor(() => {
      expect(screen.getByDisplayValue('Airtel saved notes')).toBeTruthy();
    });
    expect(screen.queryByText('Stale MTN notes')).toBeNull();
  });

  it('blocks unauthorized roles from approval controls', async () => {
    authState.currentUser = { role: 'business_admin', authSource: 'firebase' };
    renderDetail();
    expect(await screen.findByText('Provider Configuration unavailable')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });

  it('evaluates saved Customer Native Dialler readiness without requiring activation', () => {
    expect(mapSavedCustomerNativeDiallerConfigurationReason(nativeConfig as never)).toBeNull();
    expect(
      savedProviderReviewBlockMessage(
        {
          ...nativeConfig,
          customerProcedure: { ...nativeConfig.customerProcedure, officiallyConfirmed: false },
        } as never,
        'approve'
      )
    ).toBe(PROCEDURE_REFUSAL);
  });

  it('blocks approval when saved mobile-number support is unconfirmed', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: { ...nativeConfig, mobileNumberTransactionSupported: false },
      history: [],
    });
    renderDetail();
    expect(await screen.findByText(MOBILE_REFUSAL)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('approves a valid saved Customer-only configuration', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...nativeConfig,
        agentExecutionMethod: 'none',
        executionMethod: 'customer_native_dialler',
      },
      history: [],
    });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
    expect(reviewProvider.mock.calls[0][0].action).toBe('approve');
  });

  it('keeps both-methods-disabled activation blocked', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'ZANACO-ZM',
      configuration: {
        ...nativeConfig,
        vendorCode: 'ZANACO-ZM',
        vendorName: 'Zanaco',
        vendorType: 'bank',
        category: 'bank',
        approvalStatus: 'approved',
        activationStatus: 'disabled',
        customerExecutionMethod: 'none',
        agentExecutionMethod: 'none',
        executionMethod: 'none',
        ussd: null,
        customerProcedure: undefined,
      },
      history: [],
    });
    renderDetail('ZANACO-ZM');
    expect(
      await screen.findByText('At least one Customer or Agent execution method is required.')
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Activate' })).toBeNull();
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it.each([
    ['e164', 'International with +260'],
    ['international_digits', 'International without +'],
    ['national', 'National with leading zero'],
    ['local_nine', 'Local nine digits'],
  ] as const)(
    'approves a valid saved %s destination format',
    async (destinationRepresentation, label) => {
      getProvider.mockResolvedValue({
        vendorCode: 'MTN-ZM',
        configuration: {
          ...nativeConfig,
          customerProcedure: {
            officiallyConfirmed: true,
            amountRepresentation: 'integer_ngwee',
            destinationRepresentation,
          },
        },
        history: [],
      });
      renderDetail();
      expect((await screen.findAllByText(label)).length).toBeGreaterThan(0);
      fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
      fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
      await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
    }
  );

  it('blocks approval when the saved amount representation is missing', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...nativeConfig,
        customerProcedure: {
          officiallyConfirmed: true,
          amountRepresentation: '',
          destinationRepresentation: 'e164',
        },
      },
      history: [],
    });
    renderDetail();
    expect(await screen.findByText(PROCEDURE_REFUSAL)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(reviewProvider).not.toHaveBeenCalled();
  });
});
