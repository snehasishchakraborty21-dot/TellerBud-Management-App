/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';

const authState = {
  currentUser: {
    role: 'super_admin',
    authSource: 'firebase',
    businessId: 'TB-BIZ-000001',
  } as { role: string; authSource: string; businessId?: string } | null,
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => authState,
}));

const listProviders = vi.fn();
const getProvider = vi.fn();
const saveProvider = vi.fn();
const reviewProvider = vi.fn();
const enrich = vi.fn();

vi.mock('../services/cashPickupProviderConfigurationService', () => ({
  listAdminCashPickupProviderConfigurations: (...args: unknown[]) => listProviders(...args),
  getAdminCashPickupProviderConfiguration: (...args: unknown[]) => getProvider(...args),
  saveAdminCashPickupProviderConfiguration: (...args: unknown[]) => saveProvider(...args),
  reviewAdminCashPickupProviderConfiguration: (...args: unknown[]) => reviewProvider(...args),
  enrichProviderConfigurationDirectory: (...args: unknown[]) => enrich(...args),
}));

import { SuperAdminProviderConfigurationPage } from './SuperAdminProviderConfigurationPage';

const SYNTHETIC_TEMPLATE = '*123*{destination}*{amount}#';

const baseConfig = {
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
  executionMethod: 'none',
  customerExecutionMethod: 'none',
  agentExecutionMethod: 'agent_manual_in_app_ussd',
  mobileNumberTransactionSupported: true,
  ussd: null,
  referenceRequired: true,
  uniquenessScope: 'provider',
  referenceMinLength: null,
  referenceMaxLength: null,
  referencePattern: null,
  referenceNormalization: 'none',
  minAmountNgwee: null,
  maxAmountNgwee: null,
  officiallyConfirmed: true,
  verificationNotes: 'Synthetic review notes',
};

const nativeProcedure = {
  officiallyConfirmed: true,
  amountRepresentation: 'integer_ngwee',
  destinationRepresentation: 'e164',
};

function nativeConfig(overrides: Record<string, unknown> = {}) {
  return {
    ...baseConfig,
    customerExecutionMethod: 'customer_native_dialler',
    executionMethod: 'customer_native_dialler',
    ussd: {
      officiallyConfirmed: true,
      template: SYNTHETIC_TEMPLATE,
      placeholders: ['destination', 'amount'],
    },
    customerProcedure: nativeProcedure,
    ...overrides,
  };
}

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

describe('STEP 13C.7B.4.4.4 Customer payment procedure configuration', () => {
  beforeEach(() => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
    };
    listProviders.mockReset();
    getProvider.mockReset();
    saveProvider.mockReset();
    reviewProvider.mockReset();
    enrich.mockReset();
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

  it('loads an existing Customer procedure into the editor', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: nativeConfig(),
      history: [],
    });
    renderDetail();
    expect(await screen.findByText('Customer Payment Procedure')).toBeTruthy();
    expect((screen.getByLabelText('Amount format') as HTMLSelectElement).value).toBe(
      'integer_ngwee'
    );
    expect(
      (screen.getByLabelText('Receiving mobile number format') as HTMLSelectElement).value
    ).toBe('e164');
    expect(
      (screen.getByLabelText('Official Customer procedure confirmed') as HTMLInputElement)
        .checked
    ).toBe(true);
    expect(screen.getByText('Example: ZMW 150.00 → 15000')).toBeTruthy();
    expect(screen.getByText('Example: +260977000111')).toBeTruthy();
  });

  it('keeps legacy missing and null Customer procedures readable', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: baseConfig,
      history: [],
    });
    renderDetail();
    expect(await screen.findByText('Customer procedure not configured')).toBeTruthy();

    cleanup();
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: { ...baseConfig, customerProcedure: null },
      history: [],
    });
    renderDetail();
    expect(await screen.findByText('Customer procedure not configured')).toBeTruthy();
  });

  it('shows Customer method None without requiring Customer formats', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: baseConfig,
      history: [],
    });
    renderDetail();
    expect(await screen.findByDisplayValue('Manual In-App USSD')).toBeTruthy();
    expect(screen.getByLabelText('Customer execution method')).toHaveProperty('value', 'none');
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalled());
    expect(saveProvider.mock.calls[0][0].draft.customerExecutionMethod).toBe('none');
    expect('customerProcedure' in saveProvider.mock.calls[0][0].draft).toBe(false);
  });

  it('configures Customer Native Dialler amount and destination formats', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: { ...baseConfig, customerExecutionMethod: 'none' },
      history: [],
    });
    renderDetail();
    expect(await screen.findByText('Customer Payment Procedure')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Customer execution method'), {
      target: { value: 'customer_native_dialler' },
    });
    fireEvent.change(screen.getByLabelText('Official USSD template'), {
      target: { value: SYNTHETIC_TEMPLATE },
    });
    fireEvent.click(screen.getByLabelText('USSD template officially confirmed'));
    fireEvent.change(screen.getByLabelText('Amount format'), {
      target: { value: 'integer_kwacha' },
    });
    expect(screen.getByText(/Whole Kwacha cannot process fractional amounts/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Receiving mobile number format'), {
      target: { value: 'national' },
    });
    expect(screen.getByText('Example: 0977000111')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Official Customer procedure confirmed'));
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalled());
    expect(saveProvider.mock.calls[0][0].expectedVersion).toBe(3);
    expect(saveProvider.mock.calls[0][0].draft.customerProcedure).toEqual({
      officiallyConfirmed: true,
      amountRepresentation: 'integer_kwacha',
      destinationRepresentation: 'national',
    });
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('identifies Decimal Kwacha as unsupported for current Customer execution', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: nativeConfig({
        customerProcedure: {
          officiallyConfirmed: true,
          amountRepresentation: 'decimal_kwacha',
          destinationRepresentation: 'local_nine',
        },
      }),
      history: [],
    });
    renderDetail();
    expect(await screen.findByText('Unsupported format')).toBeTruthy();
    expect(
      screen.getByText(/Decimal Kwacha is recognized but unsupported/)
    ).toBeTruthy();
  });

  it('shows identifier length validation without changing stored bounds', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: nativeConfig({
        identifierMinLength: 9,
        identifierMaxLength: 9,
      }),
      history: [],
    });
    renderDetail();
    expect(
      (await screen.findAllByText(/outside the configured identifier length limits/)).length
    ).toBeGreaterThan(0);
    expect(screen.getByText('Identifier length limits: 9–9')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    expect(
      (
        await screen.findAllByText(
          'The selected receiving mobile number format is outside the configured identifier length limits.'
        )
      ).length
    ).toBeGreaterThan(0);
    expect(saveProvider).not.toHaveBeenCalled();
  });

  it('requires explicit Customer confirmation and does not infer it from Agent approval', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: nativeConfig({
        officiallyConfirmed: true,
        customerProcedure: {
          officiallyConfirmed: false,
          amountRepresentation: 'integer_ngwee',
          destinationRepresentation: 'international_digits',
        },
      }),
      history: [],
    });
    renderDetail();
    expect(await screen.findByText('Confirmation required')).toBeTruthy();
    expect(
      (screen.getByLabelText('Official Customer procedure confirmed') as HTMLInputElement)
        .checked
    ).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    expect(
      await screen.findByText('Official Customer procedure confirmation is required.')
    ).toBeTruthy();
    expect(saveProvider).not.toHaveBeenCalled();
  });

  it('resets Customer confirmation after a material format change', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: nativeConfig(),
      history: [],
    });
    renderDetail();
    expect(
      await screen.findByLabelText('Official Customer procedure confirmed')
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Amount format'), {
      target: { value: 'integer_kwacha' },
    });
    expect(
      (screen.getByLabelText('Official Customer procedure confirmed') as HTMLInputElement)
        .checked
    ).toBe(false);
    fireEvent.change(screen.getByLabelText('Official USSD template'), {
      target: { value: '*150*{destination}*{amount}#' },
    });
    expect(
      (screen.getByLabelText('Official Customer procedure confirmed') as HTMLInputElement)
        .checked
    ).toBe(false);
  });

  it('preserves stored Customer formats on unrelated edits and keeps Purchase valid', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: nativeConfig({
        supportedTransactionTypes: ['deposit', 'withdrawal', 'purchase'],
      }),
      history: [],
    });
    renderDetail();
    expect(await screen.findByLabelText('Purchase')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Verification notes'), {
      target: { value: 'Unrelated note' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalled());
    expect(saveProvider.mock.calls[0][0].draft.customerProcedure).toEqual(nativeProcedure);
    expect(saveProvider.mock.calls[0][0].draft.supportedTransactionTypes).toEqual([
      'deposit',
      'withdrawal',
      'purchase',
    ]);
  });

  it('sends explicit null only when the loaded Customer procedure was null and remains incomplete', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...baseConfig,
        customerProcedure: null,
      },
      history: [],
    });
    renderDetail();
    expect(await screen.findByText('Customer procedure not configured')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalled());
    expect(saveProvider.mock.calls[0][0].draft.customerProcedure).toBeNull();
  });

  it('shows Customer format information before review', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: nativeConfig(),
      history: [],
    });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    expect(screen.getByText(/Customer amount format/)).toBeTruthy();
    expect(screen.getAllByText('Integer Ngwee').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Receiving mobile number format/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('International with +260').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Official Customer procedure confirmed/).length).toBeGreaterThan(
      0
    );
  });

  it('does not approve or activate after a successful draft save', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: nativeConfig(),
      history: [],
    });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalled());
    expect(reviewProvider).not.toHaveBeenCalled();
    expect(saveProvider.mock.calls[0][0].draft.customerProcedure.officiallyConfirmed).toBe(
      true
    );
  });

  it('prevents duplicate save submissions', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: nativeConfig(),
      history: [],
    });
    let release: ((value: unknown) => void) | undefined;
    saveProvider.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    renderDetail();
    const save = await screen.findByRole('button', { name: 'Save Draft' });
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(saveProvider).toHaveBeenCalledTimes(1));
    release?.({
      vendorCode: 'MTN-ZM',
      version: 4,
      approvalStatus: 'draft',
      activationStatus: 'disabled',
    });
  });

  it('recovers from a version conflict without retrying the stale save', async () => {
    getProvider
      .mockResolvedValueOnce({
        vendorCode: 'MTN-ZM',
        configuration: nativeConfig({ version: 3, verificationNotes: 'Version three' }),
        history: [],
      })
      .mockResolvedValueOnce({
        vendorCode: 'MTN-ZM',
        configuration: nativeConfig({ version: 4, verificationNotes: 'Version four' }),
        history: [],
      });
    saveProvider.mockRejectedValue({
      kind: 'conflict',
      message:
        'This record was updated by someone else. Reload the latest version before trying again.',
    });
    renderDetail();
    expect(await screen.findByDisplayValue('Version three')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    expect(
      await screen.findByText(
        'This record was updated by someone else. Reload the latest version before trying again.'
      )
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reload Latest Version' }));
    expect(await screen.findByDisplayValue('Version four')).toBeTruthy();
    expect(saveProvider).toHaveBeenCalledTimes(1);
  });

  it('ignores a stale provider response after switching providers', async () => {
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
          ...baseConfig,
          vendorCode: 'AIRTEL-ZM',
          vendorName: 'Airtel',
          verificationNotes: 'Airtel notes',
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
    expect(await screen.findByDisplayValue('Airtel notes')).toBeTruthy();
    resolveMtn?.({
      vendorCode: 'MTN-ZM',
      configuration: nativeConfig({ verificationNotes: 'Stale MTN notes' }),
      history: [],
    });
    await waitFor(() => {
      expect(screen.getByDisplayValue('Airtel notes')).toBeTruthy();
    });
    expect(screen.queryByDisplayValue('Stale MTN notes')).toBeNull();
    expect(screen.queryByDisplayValue('Integer Ngwee')).toBeNull();
  });

  it('shows load and save failures without claiming success', async () => {
    getProvider.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Provider configuration is unavailable.',
    });
    renderDetail();
    expect(await screen.findByText('Provider configuration is unavailable.')).toBeTruthy();

    cleanup();
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: nativeConfig(),
      history: [],
    });
    saveProvider.mockRejectedValue({
      kind: 'unknown',
      message: 'The draft could not be saved.',
    });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Save Draft' }));
    expect(await screen.findByText('The draft could not be saved.')).toBeTruthy();
  });

  it('blocks unauthorized roles from Customer procedure editing', async () => {
    for (const role of ['business_owner', 'business_admin', 'executive'] as const) {
      authState.currentUser = { role, authSource: 'firebase' };
      renderDetail();
      expect(await screen.findByText('Provider Configuration unavailable')).toBeTruthy();
      expect(screen.queryByText('Customer Payment Procedure')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Save Draft' })).toBeNull();
      cleanup();
    }
    authState.currentUser = null;
    renderDetail();
    expect(await screen.findByText('Provider Configuration unavailable')).toBeTruthy();
  });

  it('shows destination examples for remaining representations', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: nativeConfig({
        customerProcedure: {
          officiallyConfirmed: true,
          amountRepresentation: 'integer_ngwee',
          destinationRepresentation: 'international_digits',
        },
      }),
      history: [],
    });
    renderDetail();
    expect(await screen.findByText('Example: 260977000111')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Receiving mobile number format'), {
      target: { value: 'local_nine' },
    });
    expect(screen.getByText('Example: 977000111')).toBeTruthy();
  });
});
