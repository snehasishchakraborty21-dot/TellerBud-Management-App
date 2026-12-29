/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';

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

describe('STEP 13C.7B.4.4.4.1 approval safety', () => {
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

  it('approves only the saved configuration when no unsaved edits exist', async () => {
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    expect(screen.getByText('Approve Provider Configuration?')).toBeTruthy();
    expect(screen.getByText(/Configuration version:/)).toBeTruthy();
    expect(screen.getAllByText('3').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Integer Ngwee/).length).toBeGreaterThan(0);
    expect(screen.getByText(/This updates the provider configuration status/)).toBeTruthy();
    expect(screen.queryByText(/Activate Provider/)).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
    expect(reviewProvider.mock.calls[0][0]).toMatchObject({
      vendorCode: 'MTN-ZM',
      expectedVersion: 3,
      action: 'approve',
    });
    expect(saveProvider).not.toHaveBeenCalled();
  });

  it('blocks approval while material unsaved edits exist and does not invoke review', async () => {
    renderDetail();
    expect(await screen.findByRole('button', { name: 'Approve' })).toHaveProperty(
      'disabled',
      false
    );
    fireEvent.change(screen.getByLabelText('Amount format'), {
      target: { value: 'integer_kwacha' },
    });
    expect(screen.getByText('Save your changes before approval.')).toBeTruthy();
    const approve = screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement;
    expect(approve.disabled).toBe(true);
    fireEvent.click(approve);
    expect(screen.queryByText('Approve Provider Configuration?')).toBeNull();
    expect(reviewProvider).not.toHaveBeenCalled();
    expect(saveProvider).not.toHaveBeenCalled();
  });

  it('keeps rejection available for the saved version while unsaved edits exist', async () => {
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Verification notes'), {
      target: { value: 'Unsaved notes' },
    });
    const reject = screen.getByRole('button', { name: 'Reject' }) as HTMLButtonElement;
    expect(reject.disabled).toBe(false);
    fireEvent.click(reject);
    expect(screen.getByText('Reject Provider Configuration?')).toBeTruthy();
    expect(screen.getByText(/Configuration version:/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Reason for Rejection'), {
      target: { value: 'Saved draft is incomplete' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Reject' }).at(-1)!);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
    expect(reviewProvider.mock.calls[0][0]).toMatchObject({
      expectedVersion: 3,
      action: 'reject',
    });
  });

  it('uses the latest saved version for review after a successful save', async () => {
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
          version: 4,
          customerProcedure: {
            officiallyConfirmed: true,
            amountRepresentation: 'integer_kwacha',
            destinationRepresentation: 'e164',
          },
        },
        history: [],
      });
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Amount format'), {
      target: { value: 'integer_kwacha' },
    });
    fireEvent.click(screen.getByLabelText('Official Customer procedure confirmed'));
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalled());
    expect(await screen.findByDisplayValue('Whole Kwacha')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(screen.getAllByText(/Whole Kwacha/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalled());
    expect(reviewProvider.mock.calls[0][0].expectedVersion).toBe(4);
  });

  it('blocks save and review mutations after a version conflict', async () => {
    saveProvider.mockRejectedValue({
      kind: 'conflict',
      message:
        'This record was updated by someone else. Reload the latest version before trying again.',
    });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Save Draft' }));
    expect(await screen.findByRole('button', { name: 'Reload Latest Version' })).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Save Draft' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    expect((screen.getByRole('button', { name: 'Reject' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(saveProvider).toHaveBeenCalledTimes(1);
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('blocks approval after a version conflict without retrying the mutation', async () => {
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
    fireEvent.click(screen.getByRole('button', { name: 'Reload Latest Version' }));
    await waitFor(() => expect(getProvider).toHaveBeenCalledTimes(2));
  });

  it('blocks rejection after a version conflict', async () => {
    reviewProvider.mockRejectedValue({
      kind: 'conflict',
      message:
        'This record was updated by someone else. Reload the latest version before trying again.',
    });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Reject' }));
    fireEvent.change(screen.getByLabelText('Reason for Rejection'), {
      target: { value: 'Needs correction' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Reject' }).at(-1)!);
    expect(await screen.findByText('Version conflict')).toBeTruthy();
    expect(reviewProvider).toHaveBeenCalledTimes(1);
  });

  it('blocks an already-open review dialog after a stale conflict state', async () => {
    let release: ((reason?: unknown) => void) | undefined;
    reviewProvider.mockImplementation(
      () =>
        new Promise((_, reject) => {
          release = reject;
        })
    );
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
    release?.({
      kind: 'conflict',
      message:
        'This record was updated by someone else. Reload the latest version before trying again.',
    });
    expect(await screen.findByText('Version conflict')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload Latest Version' })).toBeTruthy();
    const approve = screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement;
    expect(approve.disabled).toBe(true);
    fireEvent.click(approve);
    expect(reviewProvider).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Reload Latest Version' }));
    await waitFor(() => expect(getProvider).toHaveBeenCalledTimes(2));
    expect(reviewProvider).toHaveBeenCalledTimes(1);
  });

  it('keeps stale mutations blocked after a failed reload', async () => {
    saveProvider.mockRejectedValue({
      kind: 'conflict',
      message:
        'This record was updated by someone else. Reload the latest version before trying again.',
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
    fireEvent.click(await screen.findByRole('button', { name: 'Save Draft' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reload Latest Version' }));
    expect(await screen.findByText('Provider configuration is unavailable.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('recovers review controls after a successful reload', async () => {
    saveProvider.mockRejectedValue({
      kind: 'conflict',
      message:
        'This record was updated by someone else. Reload the latest version before trying again.',
    });
    getProvider
      .mockResolvedValueOnce({
        vendorCode: 'MTN-ZM',
        configuration: nativeConfig,
        history: [],
      })
      .mockResolvedValueOnce({
        vendorCode: 'MTN-ZM',
        configuration: { ...nativeConfig, version: 4, verificationNotes: 'Reloaded notes' },
        history: [],
      });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Save Draft' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reload Latest Version' }));
    expect(await screen.findByDisplayValue('Reloaded notes')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      false
    );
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

  it('does not leak another provider response into the current review', async () => {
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
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(screen.getAllByText('8').length).toBeGreaterThan(0);
    expect(screen.queryByText('Stale MTN notes')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
    expect(reviewProvider.mock.calls[0][0]).toMatchObject({
      vendorCode: 'AIRTEL-ZM',
      expectedVersion: 8,
      action: 'approve',
    });
  });

  it('resets Customer confirmation after material edits and does not restore it from the saved record', async () => {
    renderDetail();
    expect(
      ((await screen.findByLabelText('Official Customer procedure confirmed')) as HTMLInputElement)
        .checked
    ).toBe(true);
    fireEvent.change(screen.getByLabelText('Official USSD template'), {
      target: { value: '*150*{destination}*{amount}#' },
    });
    expect(
      (screen.getByLabelText('Official Customer procedure confirmed') as HTMLInputElement).checked
    ).toBe(false);
    fireEvent.change(screen.getByLabelText('Customer execution method'), {
      target: { value: 'none' },
    });
    fireEvent.change(screen.getByLabelText('Customer execution method'), {
      target: { value: 'customer_native_dialler' },
    });
    expect(
      (screen.getByLabelText('Official Customer procedure confirmed') as HTMLInputElement).checked
    ).toBe(false);
  });

  it('preserves stored Customer procedure information after an unrelated Agent edit', async () => {
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Agent execution method'), {
      target: { value: 'none' },
    });
    expect((screen.getByLabelText('Amount format') as HTMLSelectElement).value).toBe(
      'integer_ngwee'
    );
    expect(
      (screen.getByLabelText('Official Customer procedure confirmed') as HTMLInputElement).checked
    ).toBe(true);
  });

  it('blocks save of an incompatible identifier-length combination', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...nativeConfig,
        identifierMinLength: 9,
        identifierMaxLength: 9,
      },
      history: [],
    });
    renderDetail();
    expect(
      (await screen.findAllByText(/outside the configured identifier length limits/)).length
    ).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    expect(saveProvider).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('keeps legacy omitted Customer procedures readable and Agent-only approval available', async () => {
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
    expect(await screen.findByText('Customer procedure not configured')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(screen.getByText(/Official Customer procedure confirmed:/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
  });

  it('keeps Decimal Kwacha readable as unsupported without treating it as executable', async () => {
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
    expect(screen.queryByText(/Configured for Customer execution/)).toBeNull();
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it('blocks unauthorized roles from approval controls', async () => {
    authState.currentUser = { role: 'business_admin', authSource: 'firebase' };
    renderDetail();
    expect(await screen.findByText('Provider Configuration unavailable')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });

  it('blocks approval of unsaved Customer confirmation edits without inventing a saved-state block', async () => {
    renderDetail();
    fireEvent.click(await screen.findByLabelText('Official Customer procedure confirmed'));
    expect(screen.getByText('Save your changes before approval.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('refuses approval of a saved draft whose Customer procedure is unconfirmed', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...nativeConfig,
        customerProcedure: {
          ...nativeConfig.customerProcedure,
          officiallyConfirmed: false,
        },
      },
      history: [],
    });
    renderDetail();
    expect(await screen.findByText('Confirmation required')).toBeTruthy();
    expect(
      screen.getByText(
        'Complete and confirm a supported Customer payment procedure before approval or activation.'
      )
    ).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('blocks activation mutations after a version conflict', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...nativeConfig,
        approvalStatus: 'approved',
        activationStatus: 'disabled',
      },
      history: [],
    });
    reviewProvider.mockRejectedValue({
      kind: 'conflict',
      message:
        'This record was updated by someone else. Reload the latest version before trying again.',
    });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Activate' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Activate' }).at(-1)!);
    expect(await screen.findByText('Version conflict')).toBeTruthy();
    expect(reviewProvider).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect((screen.getByRole('button', { name: 'Activate' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    fireEvent.click(screen.getByRole('button', { name: 'Activate' }));
    expect(reviewProvider).toHaveBeenCalledTimes(1);
  });

  it('does not restore previous Customer confirmation through an omitted save field', async () => {
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Amount format'), {
      target: { value: '' },
    });
    fireEvent.change(screen.getByLabelText('Customer execution method'), {
      target: { value: 'none' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalledTimes(1));
    expect(saveProvider.mock.calls[0][0].draft.customerProcedure).toEqual({
      officiallyConfirmed: false,
      amountRepresentation: 'integer_ngwee',
      destinationRepresentation: 'e164',
    });
  });
});
