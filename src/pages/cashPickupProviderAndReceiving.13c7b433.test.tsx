/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CASH_PICKUP_PHASE1_PROVIDERS, formatTransactionTypes } from '../types/cashPickupPhase1';
import { mapCashPickupCallableError } from '../auth/cashPickupCallableErrors';

const authState = {
  currentUser: {
    role: 'super_admin',
    authSource: 'firebase',
    businessId: 'TB-BIZ-000001',
  } as { role: string; authSource: string; businessId?: string; uid?: string } | null,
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

const listOwnerAccounts = vi.fn();
const getOwnerAccount = vi.fn();
const submitOwnerAccount = vi.fn();
const getOwnerApprovals = vi.fn();
const listAdminAccounts = vi.fn();
const getAdminAccount = vi.fn();
const reviewAdminAccount = vi.fn();

vi.mock('../services/boothReceivingAccountsService', () => ({
  listBusinessOwnerBoothReceivingAccounts: (...args: unknown[]) => listOwnerAccounts(...args),
  getBusinessOwnerBoothReceivingAccount: (...args: unknown[]) => getOwnerAccount(...args),
  submitBusinessOwnerBoothReceivingAccount: (...args: unknown[]) => submitOwnerAccount(...args),
  getBusinessOwnerCashPickupProviderApprovals: (...args: unknown[]) => getOwnerApprovals(...args),
  listAdminBoothReceivingAccounts: (...args: unknown[]) => listAdminAccounts(...args),
  getAdminBoothReceivingAccount: (...args: unknown[]) => getAdminAccount(...args),
  reviewAdminBoothReceivingAccount: (...args: unknown[]) => reviewAdminAccount(...args),
}));

vi.mock('../services/businessStoresService', () => ({
  listAllBusinessStores: async () => [
    {
      storeId: 'TB-STR-000001',
      storeName: 'Cairo Road Long Name For Wrapping Review',
      storeNumber: '1',
      storeCode: 'CR',
      cityId: null,
      cityName: null,
      province: null,
      physicalAddress: null,
      status: 'Active',
      boothCount: 1,
      assignedStaffCount: 0,
      assignedDeviceCount: 0,
      version: 1,
      createdAt: null,
    },
  ],
}));

vi.mock('../services/businessBoothsService', () => ({
  listAllBusinessBooths: async () => [
    {
      boothId: 'TB-BTH-000001',
      storeId: 'TB-STR-000001',
      storeName: 'Cairo Road Long Name For Wrapping Review',
      boothName: 'Booth 1 Long Name For Wrapping Review',
      boothNumber: '1',
      status: 'Active',
      assignedStaffNames: [],
      assignedStaffIds: [],
      assignedDeviceNames: [],
      assignedDeviceIds: [],
      version: 1,
      createdAt: null,
    },
  ],
}));

import { SuperAdminProviderConfigurationPage } from './SuperAdminProviderConfigurationPage';
import {
  OwnerBoothReceivingNumbersPage,
  OwnerBoothReceivingRegisterPage,
} from './OwnerBoothReceivingNumbersPage';
import { SuperAdminBoothReceivingReviewPage } from './SuperAdminBoothReceivingReviewPage';

const baseConfig = {
  vendorType: 'mno',
  vendorName: 'MTN',
  vendorCode: 'MTN-ZM',
  category: 'mno',
  version: 1,
  approvalStatus: 'draft',
  activationStatus: 'disabled',
  effectiveAtIso: null,
  approvedByUid: null,
  approvedAtIso: null,
  updatedAtIso: '2026-12-26T06:50:00.000Z',
  updatedByUid: 'sa-1',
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
  verificationNotes: null,
};

function directoryItem(
  vendor: (typeof CASH_PICKUP_PHASE1_PROVIDERS)[number],
  overrides: Record<string, unknown> = {}
) {
  return {
    ...vendor,
    configured: false,
    approvalStatus: 'unconfigured',
    activationStatus: 'disabled',
    officiallyConfirmed: false,
    version: 0,
    customerExecutionMethod: null,
    agentExecutionMethod: null,
    mobileNumberTransactionSupported: null,
    supportedTransactionTypes: null,
    updatedAtIso: null,
    ...overrides,
  };
}

function ownerDetail(overrides: Record<string, unknown> = {}) {
  return {
    businessId: 'TB-BIZ-000001',
    storeId: 'TB-STR-000001',
    boothId: 'TB-BTH-000001',
    vendorCode: 'MTN-ZM',
    vendorName: 'MTN',
    displayName: null,
    version: 1,
    verifiedVersion: null,
    submissionStatus: 'submitted',
    verificationStatus: 'unverified',
    suspensionStatus: 'active',
    destinationType: 'msisdn',
    destinationValue: '+260977000222',
    verifiedDestinationValue: null,
    pendingDestinationValue: '+260977000222',
    maskedDestination: '*********222',
    submittedAtIso: '2026-12-26T06:50:00.000Z',
    verifiedAtIso: null,
    rejectionReason: null,
    history: [{ version: 1, action: 'submitted', atIso: '2026-12-26T06:50:00.000Z' }],
    ownershipIndependentlyVerified: false,
    ...overrides,
  };
}

async function fillRegister(vendorCode = 'MTN-ZM') {
  expect(await screen.findByText('Register receiving mobile number')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Store'), {
    target: { value: 'TB-STR-000001' },
  });
  await waitFor(() =>
    expect((screen.getByLabelText('Booth') as HTMLSelectElement).disabled).toBe(false)
  );
  fireEvent.change(screen.getByLabelText('Booth'), {
    target: { value: 'TB-BTH-000001' },
  });
  if (vendorCode.startsWith('ZANACO') || vendorCode.startsWith('FNB')) {
    fireEvent.change(screen.getByLabelText('Provider type'), {
      target: { value: 'bank' },
    });
  }
  await waitFor(() =>
    expect((screen.getByLabelText('Provider') as HTMLSelectElement).disabled).toBe(false)
  );
  fireEvent.change(screen.getByLabelText('Provider'), {
    target: { value: vendorCode },
  });
  fireEvent.change(screen.getByLabelText('Receiving mobile number'), {
    target: { value: '977000222' },
  });
}

describe('STEP 13C.7B.4.3.3 backend contract integration', () => {
  beforeEach(() => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      uid: 'sa-1',
    };
    listProviders.mockReset();
    getProvider.mockReset();
    saveProvider.mockReset();
    reviewProvider.mockReset();
    enrich.mockReset();
    listOwnerAccounts.mockReset();
    getOwnerAccount.mockReset();
    submitOwnerAccount.mockReset();
    getOwnerApprovals.mockReset();
    listAdminAccounts.mockReset();
    getAdminAccount.mockReset();
    reviewAdminAccount.mockReset();
    getOwnerApprovals.mockResolvedValue({
      businessId: 'TB-BIZ-000001',
      providers: [
        { vendorType: 'mno', vendorName: 'MTN', vendorCode: 'MTN-ZM' },
        { vendorType: 'bank', vendorName: 'Zanaco', vendorCode: 'ZANACO-ZM' },
      ],
    });
    getOwnerAccount.mockRejectedValue({ kind: 'not_found', message: 'missing' });
  });

  afterEach(() => {
    cleanup();
    delete (window as { matchMedia?: typeof window.matchMedia }).matchMedia;
  });

  it('shows all eight providers with MTN lifecycle states from backend values', async () => {
    const items = CASH_PICKUP_PHASE1_PROVIDERS.map((vendor, index) => {
      if (vendor.vendorCode === 'MTN-ZM') {
        return directoryItem(vendor, {
          configured: true,
          approvalStatus: 'approved',
          activationStatus: 'enabled',
          customerExecutionMethod: 'customer_native_dialler',
          agentExecutionMethod: 'agent_manual_in_app_ussd',
          mobileNumberTransactionSupported: true,
          supportedTransactionTypes: ['deposit', 'withdrawal', 'purchase'],
          updatedAtIso: '2026-12-26T06:50:00.000Z',
        });
      }
      if (vendor.vendorCode === 'AIRTEL-ZM') {
        return directoryItem(vendor, {
          configured: true,
          approvalStatus: 'draft',
          supportedTransactionTypes: ['deposit', 'withdrawal'],
        });
      }
      if (vendor.vendorCode === 'ZAMTEL-ZM') {
        return directoryItem(vendor, {
          configured: true,
          approvalStatus: 'approved',
          activationStatus: 'disabled',
        });
      }
      if (vendor.vendorCode === 'ZANACO-ZM') {
        return directoryItem(vendor, {
          configured: true,
          approvalStatus: 'approved',
          activationStatus: 'suspended',
        });
      }
      if (vendor.vendorCode === 'FNB-ZM') {
        return directoryItem(vendor, {
          configured: true,
          approvalStatus: 'rejected',
          supportedTransactionTypes: ['deposit'],
        });
      }
      return directoryItem(vendor);
    });
    listProviders.mockResolvedValue(items);
    enrich.mockImplementation(async (listed) => listed);
    render(
      <MemoryRouter>
        <SuperAdminProviderConfigurationPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('MTN')).toBeTruthy();
    for (const vendor of CASH_PICKUP_PHASE1_PROVIDERS) {
      expect(screen.getByText(vendor.vendorName)).toBeTruthy();
    }
    expect(screen.getByText('Deposit, Withdrawal, Purchase')).toBeTruthy();
    expect(screen.getAllByText('Activated').length).toBeGreaterThan(1);
    expect(screen.getAllByText('Not configured').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Suspended').length).toBeGreaterThan(1);
    expect(indexSafe(items)).toBe(8);
  });

  it('configures Purchase independently and blocks an empty transaction selection', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...baseConfig,
        supportedTransactionTypes: ['deposit', 'withdrawal', 'purchase'],
      },
      history: [],
    });
    saveProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      version: 2,
      approvalStatus: 'draft',
      activationStatus: 'disabled',
    });
    render(
      <MemoryRouter initialEntries={['/super-admin/configuration/cash-pickup-providers/MTN-ZM']}>
        <Routes>
          <Route
            path="/super-admin/configuration/cash-pickup-providers/:vendorCode"
            element={<SuperAdminProviderConfigurationPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByLabelText('Purchase')).toBeTruthy();
    expect((screen.getByLabelText('Purchase') as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalled());
    expect(saveProvider.mock.calls[0][0].draft.supportedTransactionTypes).toEqual([
      'deposit',
      'withdrawal',
      'purchase',
    ]);

    cleanup();
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: { ...baseConfig, supportedTransactionTypes: ['purchase'] },
      history: [],
    });
    render(
      <MemoryRouter initialEntries={['/super-admin/configuration/cash-pickup-providers/MTN-ZM']}>
        <Routes>
          <Route
            path="/super-admin/configuration/cash-pickup-providers/:vendorCode"
            element={<SuperAdminProviderConfigurationPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('Supported transactions: Purchase')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Purchase'));
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    expect(await screen.findByText('Select at least one supported transaction type.')).toBeTruthy();
    expect(saveProvider).toHaveBeenCalledTimes(1);
  });

  it('does not auto-select Purchase and keeps existing configurations without Purchase unchanged', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'AIRTEL-ZM',
      configuration: {
        ...baseConfig,
        vendorCode: 'AIRTEL-ZM',
        vendorName: 'Airtel',
        supportedTransactionTypes: ['deposit', 'withdrawal'],
      },
      history: [],
    });
    saveProvider.mockResolvedValue({
      vendorCode: 'AIRTEL-ZM',
      version: 2,
      approvalStatus: 'draft',
      activationStatus: 'disabled',
    });
    render(
      <MemoryRouter initialEntries={['/super-admin/configuration/cash-pickup-providers/AIRTEL-ZM']}>
        <Routes>
          <Route
            path="/super-admin/configuration/cash-pickup-providers/:vendorCode"
            element={<SuperAdminProviderConfigurationPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByLabelText('Purchase')).toBeTruthy();
    expect((screen.getByLabelText('Purchase') as HTMLInputElement).checked).toBe(false);
    fireEvent.change(screen.getByLabelText('Verification notes'), {
      target: { value: 'Updated notes' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalled());
    expect(saveProvider.mock.calls[0][0].draft.supportedTransactionTypes).toEqual([
      'deposit',
      'withdrawal',
    ]);
  });

  it('maps the backend activation execution-method safeguard', () => {
    expect(
      mapCashPickupCallableError(
        {
          code: 'functions/failed-precondition',
          message: 'At least one Customer or Agent execution method is required.',
          details: { reason: 'provider_execution_method_required' },
        },
        'fallback'
      ).message
    ).toBe('At least one Customer or Agent execution method is required.');
    expect(
      mapCashPickupCallableError(
        {
          code: 'functions/failed-precondition',
          message: 'A suspended receiving account cannot be replaced.',
          details: { reason: 'receiving_account_suspended' },
        },
        'fallback'
      ).message
    ).toBe('This receiving number is suspended and cannot be replaced.');
  });

  it('shows only approved Owner providers and never falls back to the full catalog', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
      uid: 'owner-1',
    };
    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<OwnerBoothReceivingRegisterPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('Register receiving mobile number')).toBeTruthy();
    await waitFor(() => expect(getOwnerApprovals).toHaveBeenCalledWith());
    const providerSelect = screen.getByLabelText('Provider') as HTMLSelectElement;
    await waitFor(() => expect(providerSelect.disabled).toBe(false));
    const labels = Array.from(providerSelect.options).map((option) => option.text);
    expect(labels).toContain('MTN');
    expect(labels).not.toContain('Airtel');
    expect(labels).not.toContain('Zamtel');
    fireEvent.change(screen.getByLabelText('Provider type'), { target: { value: 'bank' } });
    await waitFor(() =>
      expect(Array.from((screen.getByLabelText('Provider') as HTMLSelectElement).options).map((o) => o.text)).toContain(
        'Zanaco'
      )
    );
    expect(
      Array.from((screen.getByLabelText('Provider') as HTMLSelectElement).options).map((o) => o.text)
    ).not.toContain('FNB');
  });

  it('blocks submission when no approved providers exist or the approvals read fails', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
      uid: 'owner-1',
    };
    getOwnerApprovals.mockResolvedValue({
      businessId: 'TB-BIZ-000001',
      providers: [],
    });
    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<OwnerBoothReceivingRegisterPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('No approved providers are available.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Review' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByText('Airtel')).toBeNull();

    cleanup();
    getOwnerApprovals.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Approved providers are unavailable.',
    });
    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<OwnerBoothReceivingRegisterPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('Approved providers are unavailable.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Review' }) as HTMLButtonElement).disabled).toBe(true);
    getOwnerApprovals.mockResolvedValue({
      businessId: 'TB-BIZ-000001',
      providers: [{ vendorType: 'mno', vendorName: 'MTN', vendorCode: 'MTN-ZM' }],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() =>
      expect((screen.getByLabelText('Provider') as HTMLSelectElement).disabled).toBe(false)
    );
  });

  it('refreshes approvals and clears the provider after a revoked approval', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
      uid: 'owner-1',
    };
    submitOwnerAccount.mockRejectedValue({
      kind: 'failed_precondition',
      reason: 'provider_not_approved',
      message: 'This provider is not approved for the Business.',
    });
    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<OwnerBoothReceivingRegisterPage />} />
        </Routes>
      </MemoryRouter>
    );
    await fillRegister();
    await waitFor(() =>
      expect((screen.getByRole('button', { name: 'Review' }) as HTMLButtonElement).disabled).toBe(
        false
      )
    );
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Submit for review' }));
    expect(
      await screen.findByText('This provider is not approved for the Business.')
    ).toBeTruthy();
    expect(getOwnerApprovals.mock.calls.length).toBeGreaterThan(1);
    expect((screen.getByLabelText('Provider') as HTMLSelectElement).value).toBe('');
  });

  it('clears cached approvals when the Business session changes and ignores late responses', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
      uid: 'owner-1',
    };
    let resolveFirst: ((value: unknown) => void) | undefined;
    getOwnerApprovals.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    const { rerender } = render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<OwnerBoothReceivingRegisterPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('Loading approved providers…')).toBeTruthy();
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000002',
      uid: 'owner-2',
    };
    getOwnerApprovals.mockResolvedValue({
      businessId: 'TB-BIZ-000002',
      providers: [{ vendorType: 'bank', vendorName: 'FNB', vendorCode: 'FNB-ZM' }],
    });
    rerender(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<OwnerBoothReceivingRegisterPage />} />
        </Routes>
      </MemoryRouter>
    );
    resolveFirst?.({
      businessId: 'TB-BIZ-000001',
      providers: [{ vendorType: 'mno', vendorName: 'MTN', vendorCode: 'MTN-ZM' }],
    });
    fireEvent.change(await screen.findByLabelText('Provider type'), {
      target: { value: 'bank' },
    });
    await waitFor(() =>
      expect(
        Array.from((screen.getByLabelText('Provider') as HTMLSelectElement).options).map(
          (option) => option.text
        )
      ).toContain('FNB')
    );
    expect(
      Array.from((screen.getByLabelText('Provider') as HTMLSelectElement).options).map(
        (option) => option.text
      )
    ).not.toContain('MTN');
  });

  it('shows pending, verified, replacement and suspended Owner number states', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    getOwnerAccount.mockResolvedValue(ownerDetail());
    render(
      <MemoryRouter
        initialEntries={[
          '/business-owner/organization/receiving-numbers/TB-STR-000001/TB-BTH-000001/MTN-ZM',
        ]}
      >
        <Routes>
          <Route
            path="/business-owner/organization/receiving-numbers/:storeId/:boothId/:vendorCode"
            element={<OwnerBoothReceivingNumbersPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText(/Submitted Receiving Mobile Number/)).toBeTruthy();
    expect(screen.getByText('Status: Pending Review')).toBeTruthy();
    expect(screen.queryByText(/Current Verified Mobile Number/)).toBeNull();

    cleanup();
    getOwnerAccount.mockResolvedValue(
      ownerDetail({
        verificationStatus: 'verified',
        verifiedDestinationValue: '+260977000222',
        pendingDestinationValue: null,
      })
    );
    render(
      <MemoryRouter
        initialEntries={[
          '/business-owner/organization/receiving-numbers/TB-STR-000001/TB-BTH-000001/MTN-ZM',
        ]}
      >
        <Routes>
          <Route
            path="/business-owner/organization/receiving-numbers/:storeId/:boothId/:vendorCode"
            element={<OwnerBoothReceivingNumbersPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText(/Current Verified Mobile Number/)).toBeTruthy();
    expect(screen.getByText('Status: Verified')).toBeTruthy();

    cleanup();
    getOwnerAccount.mockResolvedValue(
      ownerDetail({
        verificationStatus: 'pending_reverification',
        destinationValue: '+260977000333',
        verifiedDestinationValue: '+260977000222',
        pendingDestinationValue: '+260977000333',
        version: 2,
      })
    );
    render(
      <MemoryRouter
        initialEntries={[
          '/business-owner/organization/receiving-numbers/TB-STR-000001/TB-BTH-000001/MTN-ZM',
        ]}
      >
        <Routes>
          <Route
            path="/business-owner/organization/receiving-numbers/:storeId/:boothId/:vendorCode"
            element={<OwnerBoothReceivingNumbersPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText(/Current Verified Mobile Number/)).toBeTruthy();
    expect(screen.getByText(/\+260 97 700 0222/)).toBeTruthy();
    expect(screen.getByText(/\+260 97 700 0333/)).toBeTruthy();

    cleanup();
    getOwnerAccount.mockResolvedValue(
      ownerDetail({
        verificationStatus: 'verified',
        verifiedDestinationValue: '+260977000222',
        pendingDestinationValue: null,
        rejectionReason: 'The replacement number could not be confirmed.',
      })
    );
    render(
      <MemoryRouter
        initialEntries={[
          '/business-owner/organization/receiving-numbers/TB-STR-000001/TB-BTH-000001/MTN-ZM',
        ]}
      >
        <Routes>
          <Route
            path="/business-owner/organization/receiving-numbers/:storeId/:boothId/:vendorCode"
            element={<OwnerBoothReceivingNumbersPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(
      await screen.findByText(/The replacement number could not be confirmed/)
    ).toBeTruthy();
    expect(screen.getByText(/\+260 97 700 0222/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Request Number Replacement' })).toBeTruthy();

    cleanup();
    getOwnerAccount.mockResolvedValue(
      ownerDetail({
        verificationStatus: 'suspended',
        suspensionStatus: 'suspended',
        verifiedDestinationValue: '+260977000222',
      })
    );
    render(
      <MemoryRouter
        initialEntries={[
          '/business-owner/organization/receiving-numbers/TB-STR-000001/TB-BTH-000001/MTN-ZM',
        ]}
      >
        <Routes>
          <Route
            path="/business-owner/organization/receiving-numbers/:storeId/:boothId/:vendorCode"
            element={<OwnerBoothReceivingNumbersPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText(/This receiving number is suspended/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Request Number Replacement' })).toBeNull();
  });

  it('registers valid MNO and Bank mobile numbers and rejects invalid Zambia numbers', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    submitOwnerAccount.mockResolvedValue({
      businessId: 'TB-BIZ-000001',
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
      vendorCode: 'MTN-ZM',
      version: 1,
      verificationStatus: 'unverified',
      maskedDestination: '*********222',
    });
    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<OwnerBoothReceivingRegisterPage />} />
          <Route
            path="/business-owner/organization/receiving-numbers/:storeId/:boothId/:vendorCode"
            element={<div>Submitted</div>}
          />
        </Routes>
      </MemoryRouter>
    );
    await fillRegister('MTN-ZM');
    await waitFor(() =>
      expect((screen.getByRole('button', { name: 'Review' }) as HTMLButtonElement).disabled).toBe(
        false
      )
    );
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Submit for review' }));
    await waitFor(() => expect(submitOwnerAccount).toHaveBeenCalled());
    expect(submitOwnerAccount.mock.calls[0][0].destinationValue).toBe('+260977000222');

    cleanup();
    submitOwnerAccount.mockClear();
    submitOwnerAccount.mockResolvedValue({
      businessId: 'TB-BIZ-000001',
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
      vendorCode: 'ZANACO-ZM',
      version: 1,
      verificationStatus: 'unverified',
      maskedDestination: '*********222',
    });
    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<OwnerBoothReceivingRegisterPage />} />
          <Route
            path="/business-owner/organization/receiving-numbers/:storeId/:boothId/:vendorCode"
            element={<div>Submitted</div>}
          />
        </Routes>
      </MemoryRouter>
    );
    await fillRegister('ZANACO-ZM');
    await waitFor(() =>
      expect((screen.getByRole('button', { name: 'Review' }) as HTMLButtonElement).disabled).toBe(
        false
      )
    );
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Submit for review' }));
    await waitFor(() => expect(submitOwnerAccount).toHaveBeenCalled());
    expect(submitOwnerAccount.mock.calls[0][0].vendorCode).toBe('ZANACO-ZM');

    cleanup();
    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<OwnerBoothReceivingRegisterPage />} />
        </Routes>
      </MemoryRouter>
    );
    await fillRegister('MTN-ZM');
    fireEvent.change(screen.getByLabelText('Receiving mobile number'), {
      target: { value: '077000222' },
    });
    expect(await screen.findByText(/first local digit cannot be zero/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Review' }) as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it('shows Super Admin names with IDs, search matches and masked destinations', async () => {
    listAdminAccounts.mockResolvedValue([
      {
        businessId: 'TB-BIZ-000001',
        businessName: 'Review Business Long Name For Wrapping',
        storeId: 'TB-STR-000001',
        storeName: 'Cairo Road',
        boothId: 'TB-BTH-000001',
        boothName: 'Booth 1',
        vendorCode: 'MTN-ZM',
        vendorName: 'MTN',
        version: 1,
        verificationStatus: 'unverified',
        maskedDestination: '*********222',
        submittedAtIso: '2026-12-26T06:50:00.000Z',
      },
    ]);
    render(
      <MemoryRouter>
        <SuperAdminBoothReceivingReviewPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('Review Business Long Name For Wrapping')).toBeTruthy();
    expect(screen.getByText('TB-BIZ-000001')).toBeTruthy();
    expect(screen.getByText('*********222')).toBeTruthy();
    fireEvent.change(
      screen.getByPlaceholderText('Search Business, Store, Booth or provider'),
      { target: { value: 'Review Business' } }
    );
    expect(screen.getByText('Review Business Long Name For Wrapping')).toBeTruthy();
    fireEvent.change(
      screen.getByPlaceholderText('Search Business, Store, Booth or provider'),
      { target: { value: 'TB-BTH-000001' } }
    );
    expect(screen.getByText('Booth 1')).toBeTruthy();

    cleanup();
    listAdminAccounts.mockResolvedValue([
      {
        businessId: 'TB-BIZ-000001',
        businessName: null,
        storeId: 'TB-STR-000001',
        storeName: null,
        boothId: 'TB-BTH-000001',
        boothName: null,
        vendorCode: 'MTN-ZM',
        vendorName: 'MTN',
        version: 1,
        verificationStatus: 'unverified',
        maskedDestination: '*********222',
        submittedAtIso: '2026-12-26T06:50:00.000Z',
      },
    ]);
    render(
      <MemoryRouter>
        <SuperAdminBoothReceivingReviewPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('TB-BIZ-000001')).toBeTruthy();
    expect(screen.getByText('TB-STR-000001')).toBeTruthy();
    expect(screen.queryByText('Review Business')).toBeNull();
  });

  it('shows Admin replacement review, approval and required rejection reason', async () => {
    getAdminAccount.mockResolvedValue({
      ...ownerDetail({
        verificationStatus: 'pending_reverification',
        destinationValue: '+260977000333',
        verifiedDestinationValue: '+260977000222',
        pendingDestinationValue: '+260977000333',
        businessName: 'Review Business',
        storeName: 'Cairo Road',
        boothName: 'Booth 1',
        version: 2,
      }),
    });
    reviewAdminAccount.mockResolvedValue({
      verificationStatus: 'verified',
      version: 2,
      ownershipIndependentlyVerified: false,
    });
    render(
      <MemoryRouter
        initialEntries={[
          '/super-admin/operations/booth-receiving-numbers/TB-BIZ-000001/TB-STR-000001/TB-BTH-000001/MTN-ZM',
        ]}
      >
        <Routes>
          <Route
            path="/super-admin/operations/booth-receiving-numbers/:businessId/:storeId/:boothId/:vendorCode"
            element={<SuperAdminBoothReceivingReviewPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('Review Business')).toBeTruthy();
    expect(screen.getByText('TB-BIZ-000001')).toBeTruthy();
    expect(screen.getByText(/Pending Replacement Mobile Number/)).toBeTruthy();
    expect(screen.getByText(/\+260 97 700 0222/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(screen.getByText('Approve Receiving Mobile Number?')).toBeTruthy();
    expect(screen.getAllByText(/Review Business/).length).toBeGreaterThan(1);
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);

    cleanup();
    getAdminAccount.mockResolvedValue({
      ...ownerDetail({
        businessName: 'Review Business',
        storeName: 'Cairo Road',
        boothName: 'Booth 1',
      }),
    });
    render(
      <MemoryRouter
        initialEntries={[
          '/super-admin/operations/booth-receiving-numbers/TB-BIZ-000001/TB-STR-000001/TB-BTH-000001/MTN-ZM',
        ]}
      >
        <Routes>
          <Route
            path="/super-admin/operations/booth-receiving-numbers/:businessId/:storeId/:boothId/:vendorCode"
            element={<SuperAdminBoothReceivingReviewPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Reject' }));
    const dialogReject = screen.getAllByRole('button', { name: 'Reject' }).at(-1) as HTMLButtonElement;
    expect(dialogReject.disabled).toBe(true);
  });

  it('reloads version 2 after a deterministic conflict without retrying the stale mutation', async () => {
    getProvider
      .mockResolvedValueOnce({
        vendorCode: 'MTN-ZM',
        configuration: { ...baseConfig, version: 1, verificationNotes: 'Version one' },
        history: [{ version: 1, action: 'draft_saved', atIso: '2026-12-26T06:40:00.000Z' }],
      })
      .mockResolvedValueOnce({
        vendorCode: 'MTN-ZM',
        configuration: { ...baseConfig, version: 2, verificationNotes: 'Version two' },
        history: [
          { version: 1, action: 'draft_saved', atIso: '2026-12-26T06:40:00.000Z' },
          { version: 2, action: 'draft_saved', atIso: '2026-12-26T06:55:00.000Z' },
        ],
      });
    reviewProvider.mockRejectedValue({
      kind: 'conflict',
      message:
        'This record was updated by someone else. Reload the latest version before trying again.',
    });
    render(
      <MemoryRouter initialEntries={['/super-admin/configuration/cash-pickup-providers/MTN-ZM']}>
        <Routes>
          <Route
            path="/super-admin/configuration/cash-pickup-providers/:vendorCode"
            element={<SuperAdminProviderConfigurationPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByDisplayValue('Version one')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' }).at(-1)!);
    fireEvent.click(await screen.findByRole('button', { name: 'Reload Latest Version' }));
    expect(await screen.findByDisplayValue('Version two')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(reviewProvider).toHaveBeenCalledTimes(1);
  });

  it('keeps required headings, filters and primary actions readable on compact directories', async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width: 1279px'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    listProviders.mockResolvedValue([
      directoryItem(CASH_PICKUP_PHASE1_PROVIDERS[0], {
        configured: true,
        approvalStatus: 'approved',
        activationStatus: 'enabled',
        supportedTransactionTypes: ['deposit', 'withdrawal', 'purchase'],
        customerExecutionMethod: 'none',
        agentExecutionMethod: 'agent_manual_in_app_ussd',
        mobileNumberTransactionSupported: true,
        updatedAtIso: '2026-12-26T06:50:00.000Z',
      }),
    ]);
    enrich.mockImplementation(async (listed) => listed);
    render(
      <MemoryRouter>
        <SuperAdminProviderConfigurationPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('Provider Configuration')).toBeTruthy();
    expect(screen.getByDisplayValue('All approval statuses')).toBeTruthy();
    expect(screen.getByDisplayValue('All activation statuses')).toBeTruthy();
    expect(screen.getByText(/Deposit, Withdrawal, Purchase/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open' })).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    expect(formatTransactionTypes(['deposit', 'withdrawal', 'purchase'])).toBe(
      'Deposit, Withdrawal, Purchase'
    );
    expect(within(document.body).queryByText(/contract/i)).toBeNull();
  });

  it('blocks Business Admin and Executive from provider and receiving management', async () => {
    authState.currentUser = { role: 'business_admin', authSource: 'firebase' };
    render(
      <MemoryRouter>
        <SuperAdminProviderConfigurationPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('Provider Configuration unavailable')).toBeTruthy();
    cleanup();
    authState.currentUser = { role: 'executive', authSource: 'firebase' };
    render(
      <MemoryRouter>
        <SuperAdminBoothReceivingReviewPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('Booth Receiving Numbers unavailable')).toBeTruthy();
  });
});

function indexSafe(items: unknown[]): number {
  return items.length;
}
