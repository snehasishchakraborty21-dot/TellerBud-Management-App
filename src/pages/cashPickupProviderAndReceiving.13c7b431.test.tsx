/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { applyZambiaMobileInput } from '../utils/zambiaReceivingMobile';
import { formatZambiaOperationalTime } from '../utils/zambiaDateTime';
import { canActivateProviderConfiguration } from '../auth/providerActivation';
import {
  canApproveReceivingDestination,
  parseAdminReceivingAccountList,
} from '../auth/boothReceivingAccounts';
import { mapCashPickupCallableError } from '../auth/cashPickupCallableErrors';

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

const listOwnerAccounts = vi.fn();
const getOwnerAccount = vi.fn();
const submitOwnerAccount = vi.fn();
const listAdminAccounts = vi.fn();
const getAdminAccount = vi.fn();
const reviewAdminAccount = vi.fn();

const getOwnerApprovals = vi.fn();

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
      storeName: 'Cairo Road',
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
      storeName: 'Cairo Road',
      boothName: 'Booth 1',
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

const draftConfig = {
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
    maskedDestination: '*********222',
    submittedAtIso: '2026-12-26T06:50:00.000Z',
    verifiedAtIso: null,
    rejectionReason: null,
    history: [{ version: 1, action: 'submitted', atIso: '2026-12-26T06:50:00.000Z' }],
    ownershipIndependentlyVerified: false,
    ...overrides,
  };
}

function clickLastButton(name: string) {
  const buttons = screen.getAllByRole('button', { name });
  fireEvent.click(buttons[buttons.length - 1]);
}

async function fillRegister(vendorCode = 'MTN-ZM', number = '977000222') {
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
  if (vendorCode.startsWith('ZANACO')) {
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
    target: { value: number },
  });
}

describe('STEP 13C.7B.4.3.1 corrections', () => {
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
    listOwnerAccounts.mockReset();
    getOwnerAccount.mockReset();
    submitOwnerAccount.mockReset();
    listAdminAccounts.mockReset();
    getAdminAccount.mockReset();
    reviewAdminAccount.mockReset();
    getOwnerApprovals.mockReset();
    getOwnerApprovals.mockResolvedValue({
      businessId: 'TB-BIZ-000001',
      providers: [
        { vendorType: 'mno', vendorName: 'MTN', vendorCode: 'MTN-ZM' },
        { vendorType: 'bank', vendorName: 'Zanaco', vendorCode: 'ZANACO-ZM' },
      ],
    });
  });

  afterEach(() => {
    cleanup();
    delete (window as { matchMedia?: typeof window.matchMedia }).matchMedia;
  });

  it('normalizes local and international Zambia paste values and rejects invalid input', () => {
    expect(applyZambiaMobileInput('0977000222')).toMatchObject({
      localDigits: '977000222',
      canonical: '+260977000222',
      error: null,
    });
    expect(applyZambiaMobileInput('+260977000222').canonical).toBe('+260977000222');
    expect(applyZambiaMobileInput('260977000222').canonical).toBe('+260977000222');
    expect(applyZambiaMobileInput('977000222').canonical).toBe('+260977000222');
    expect(applyZambiaMobileInput('077000222').error).toMatch(/first local digit cannot be zero/);
    expect(applyZambiaMobileInput('+254977000222').error).toMatch(/\+260/);
    expect(applyZambiaMobileInput('97700022').canonical).toBeNull();
    expect(applyZambiaMobileInput('9770002221').canonical).toBeNull();
    expect(applyZambiaMobileInput('abc').error).toMatch(/valid Zambia mobile number/);
    expect(applyZambiaMobileInput('97700022299').localDigits).toBe('97700022299');
  });

  it('formats operational timestamps in Africa/Lusaka', () => {
    expect(formatZambiaOperationalTime('2026-12-26T06:50:00.000Z')).toBe(
      '26 Dec 2026, 08:50 CAT'
    );
  });

  it('blocks activation when both execution methods are disabled', () => {
    expect(
      canActivateProviderConfiguration({
        ...draftConfig,
        approvalStatus: 'approved',
        customerExecutionMethod: 'none',
        agentExecutionMethod: 'none',
      } as never)
    ).toBe(false);
    expect(
      canActivateProviderConfiguration({
        ...draftConfig,
        approvalStatus: 'approved',
      } as never)
    ).toBe(true);
  });

  it('parses authorized display names when present and never invents them', () => {
    const parsed = parseAdminReceivingAccountList({
      accounts: [
        {
          businessId: 'TB-BIZ-000001',
          storeId: 'TB-STR-000001',
          boothId: 'TB-BTH-000001',
          vendorCode: 'MTN-ZM',
          vendorName: 'MTN',
          version: 1,
          verificationStatus: 'unverified',
          maskedDestination: '*********222',
        },
      ],
    });
    expect(parsed?.[0].businessName).toBeNull();
    expect(parsed?.[0].storeName).toBeNull();
    const named = parseAdminReceivingAccountList({
      accounts: [
        {
          businessId: 'TB-BIZ-000001',
          businessName: 'Review Business',
          storeId: 'TB-STR-000001',
          storeName: 'Cairo Road',
          boothId: 'TB-BTH-000001',
          boothName: 'Booth 1',
          vendorCode: 'MTN-ZM',
          vendorName: 'MTN',
          version: 1,
          verificationStatus: 'unverified',
          maskedDestination: '*********222',
        },
      ],
    });
    expect(named?.[0].storeName).toBe('Cairo Road');
  });

  it('maps provider_not_approved to a concise Owner-facing message', () => {
    expect(
      mapCashPickupCallableError(
        {
          code: 'functions/failed-precondition',
          message: 'This provider is not approved for the Business.',
          details: { reason: 'provider_not_approved' },
        },
        'fallback'
      ).message
    ).toBe('This provider is not approved for the Business.');
  });

  it('renders compact Owner and Admin receiving cards when the directory is narrow', async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width: 1279px'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    listOwnerAccounts.mockResolvedValue([
      {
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
        maskedDestination: '*********222',
        submittedAtIso: '2026-12-26T06:50:00.000Z',
        verifiedAtIso: null,
        rejectionReason: null,
      },
    ]);
    render(
      <MemoryRouter>
        <OwnerBoothReceivingNumbersPage />
      </MemoryRouter>
    );
    expect(await screen.findByText(/Cairo Road · Booth 1/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open' })).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();

    cleanup();
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
    };
    listAdminAccounts.mockResolvedValue([
      {
        businessId: 'TB-BIZ-000001',
        storeId: 'TB-STR-000001',
        boothId: 'TB-BTH-000001',
        vendorCode: 'MTN-ZM',
        vendorName: 'MTN',
        version: 1,
        verificationStatus: 'unverified',
        maskedDestination: '*********222',
        submittedAtIso: '2026-12-26T06:50:00.000Z',
        businessName: null,
        storeName: null,
        boothName: null,
        vendorType: 'mno',
      },
    ]);
    render(
      <MemoryRouter>
        <SuperAdminBoothReceivingReviewPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('TB-BIZ-000001')).toBeTruthy();
    expect(screen.getByText(/TB-STR-000001/)).toBeTruthy();
    expect(screen.getByText(/TB-BTH-000001/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Review' })).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('renders compact provider cards when the directory is narrow', async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width: 1279px'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    listProviders.mockResolvedValue([
      {
        vendorType: 'mno',
        vendorName: 'MTN',
        vendorCode: 'MTN-ZM',
        configured: true,
        approvalStatus: 'approved',
        activationStatus: 'disabled',
        officiallyConfirmed: true,
        version: 1,
        customerExecutionMethod: 'none',
        agentExecutionMethod: 'agent_manual_in_app_ussd',
        mobileNumberTransactionSupported: true,
        supportedTransactionTypes: ['deposit', 'withdrawal'],
        updatedAtIso: '2026-12-26T06:50:00.000Z',
      },
    ]);
    enrich.mockImplementation(async (items) => items);
    render(
      <MemoryRouter>
        <SuperAdminProviderConfigurationPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('MTN')).toBeTruthy();
    expect(screen.getByText(/Customer method/)).toBeTruthy();
    expect(screen.getByText(/Agent method/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open' })).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows a fixed +260 prefix and disables Review for an invalid number', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    getOwnerAccount.mockRejectedValue({ kind: 'not_found', message: 'missing' });
    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<OwnerBoothReceivingRegisterPage />} />
        </Routes>
      </MemoryRouter>
    );
    await fillRegister('MTN-ZM', '077000222');
    expect(screen.getByText('+260')).toBeTruthy();
    expect(await screen.findByText(/first local digit cannot be zero/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Review' }) as HTMLButtonElement).disabled).toBe(
      true
    );
    expect(screen.getByLabelText('Display name (optional)')).toBeTruthy();
    expect(screen.queryByLabelText(/bank account/i)).toBeNull();
  });

  it('shows Owner pending, rejected, verified and pending-replacement actions', async () => {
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
    expect(await screen.findByText(/Cairo Road/)).toBeTruthy();
    expect(screen.getByText(/Booth 1/)).toBeTruthy();
    expect(screen.getAllByText(/26 Dec 2026, 08:50 CAT/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Edit Pending Submission' })).toBeTruthy();

    cleanup();
    getOwnerAccount.mockResolvedValue(
      ownerDetail({
        verificationStatus: 'rejected',
        rejectionReason: 'The submitted number could not be confirmed for this Booth.',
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
      await screen.findByText(/The submitted number could not be confirmed for this Booth/)
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Correct and Resubmit' })).toBeTruthy();

    cleanup();
    getOwnerAccount.mockResolvedValue(
      ownerDetail({
        verificationStatus: 'verified',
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
    fireEvent.click(await screen.findByRole('button', { name: 'Request Number Replacement' }));
    expect(await screen.findByText('Request number replacement')).toBeTruthy();
    expect(screen.getByText(/Store:/)).toBeTruthy();
    expect(screen.getByText(/Booth:/)).toBeTruthy();
    expect(screen.getByText(/Provider:/)).toBeTruthy();
    expect(screen.queryByLabelText('Store')).toBeNull();
    expect(screen.queryByLabelText('Booth')).toBeNull();
    expect(screen.queryByLabelText('Provider')).toBeNull();
    expect(screen.getByLabelText('New Receiving Mobile Number')).toBeTruthy();
    expect(screen.getByText(/\+260 97 700 0222/)).toBeTruthy();

    cleanup();
    getOwnerAccount.mockResolvedValue(
      ownerDetail({
        verificationStatus: 'pending_reverification',
        destinationValue: '+260977000333',
        verifiedDestinationValue: '+260977000222',
        pendingDestinationValue: '+260977000333',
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
    expect(await screen.findByText(/Pending Replacement Mobile Number/)).toBeTruthy();
    expect(screen.getByText(/Current Verified Mobile Number/)).toBeTruthy();
    expect(screen.getByText(/\+260 97 700 0222/)).toBeTruthy();
    expect(screen.getByText(/\+260 97 700 0333/)).toBeTruthy();
    expect(screen.queryByText(/Unavailable from the current Owner detail contract/)).toBeNull();
  });

  it('shows a provider eligibility failure without calling Super Admin approvals', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    getOwnerAccount.mockRejectedValue({ kind: 'not_found', message: 'missing' });
    submitOwnerAccount.mockRejectedValue({
      kind: 'failed_precondition',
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
  });

  it('blocks activation in the UI when both methods are disabled', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'ZANACO-ZM',
      configuration: {
        ...draftConfig,
        vendorCode: 'ZANACO-ZM',
        vendorName: 'Zanaco',
        vendorType: 'bank',
        approvalStatus: 'approved',
        customerExecutionMethod: 'none',
        agentExecutionMethod: 'none',
      },
      history: [],
    });
    render(
      <MemoryRouter initialEntries={['/super-admin/configuration/cash-pickup-providers/ZANACO-ZM']}>
        <Routes>
          <Route
            path="/super-admin/configuration/cash-pickup-providers/:vendorCode"
            element={<SuperAdminProviderConfigurationPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('Zanaco')).toBeTruthy();
    expect(
      screen.getByText('At least one Customer or Agent execution method is required.')
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Activate' })).toBeNull();
  });

  it('keeps historical identifiers unapprovable and still allows verified suspension', async () => {
    getAdminAccount.mockResolvedValue(
      ownerDetail({
        vendorCode: 'ZANACO-ZM',
        vendorName: 'Zanaco',
        verificationStatus: 'verified',
        destinationType: 'bank_account',
        destinationValue: '1234567890',
        verifiedDestinationValue: '1234567890',
      })
    );
    render(
      <MemoryRouter
        initialEntries={[
          '/super-admin/operations/booth-receiving-numbers/TB-BIZ-000001/TB-STR-000001/TB-BTH-000001/ZANACO-ZM',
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
    expect(await screen.findByText(/Historical bank account/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Suspend' })).toBeTruthy();
    expect(
      canApproveReceivingDestination({
        destinationType: 'bank_account',
        destinationValue: '1234567890',
      })
    ).toBe(false);
  });

  it('reloads the latest provider version after a visible conflict', async () => {
    getProvider
      .mockResolvedValueOnce({
        vendorCode: 'MTN-ZM',
        configuration: draftConfig,
        history: [],
      })
      .mockResolvedValueOnce({
        vendorCode: 'MTN-ZM',
        configuration: { ...draftConfig, version: 2 },
        history: [],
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
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    clickLastButton('Approve');
    fireEvent.click(await screen.findByRole('button', { name: 'Reload Latest Version' }));
    await waitFor(() => expect(getProvider).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Approve')).toBeTruthy();
    expect(reviewProvider).toHaveBeenCalledTimes(1);
  });

  it('shows backend unavailable on Owner and Admin receiving directories', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    listOwnerAccounts.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Receiving mobile numbers are unavailable.',
    });
    render(
      <MemoryRouter>
        <OwnerBoothReceivingNumbersPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('Receiving mobile numbers are unavailable.')).toBeTruthy();
    cleanup();
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
    };
    listAdminAccounts.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Receiving number review is unavailable.',
    });
    render(
      <MemoryRouter>
        <SuperAdminBoothReceivingReviewPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('Receiving number review is unavailable.')).toBeTruthy();
  });

  it('blocks Super Admin from Owner receiving pages and Owner from Admin review', async () => {
    render(
      <MemoryRouter>
        <OwnerBoothReceivingNumbersPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('Receiving Mobile Numbers unavailable')).toBeTruthy();
    cleanup();
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    render(
      <MemoryRouter>
        <SuperAdminBoothReceivingReviewPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('Booth Receiving Numbers unavailable')).toBeTruthy();
  });
});
