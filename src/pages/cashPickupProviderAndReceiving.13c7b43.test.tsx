/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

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
import { getNavigationConfigForRole } from '../config/navigation';

function clickLastButton(name: string) {
  const buttons = screen.getAllByRole('button', { name });
  fireEvent.click(buttons[buttons.length - 1]);
}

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
  updatedAtIso: '2026-12-26T00:00:00.000Z',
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

describe('STEP 13C.7B.4.3 portal pages', () => {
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
  });

  it('renders the Super Admin provider directory from callable data', async () => {
    listProviders.mockResolvedValue([
      {
        vendorType: 'mno',
        vendorName: 'MTN',
        vendorCode: 'MTN-ZM',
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
      },
    ]);
    enrich.mockImplementation(async (items) => items);
    render(
      <MemoryRouter>
        <SuperAdminProviderConfigurationPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('Provider Configuration')).toBeTruthy();
    expect(await screen.findByText('MTN')).toBeTruthy();
    expect(screen.getAllByText('Not configured').length).toBeGreaterThan(0);
  });

  it('saves a Manual In-App USSD draft without approving it', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: draftConfig,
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
    expect(await screen.findByDisplayValue('Manual In-App USSD')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalled());
    expect(saveProvider.mock.calls[0][0].draft.agentExecutionMethod).toBe(
      'agent_manual_in_app_ussd'
    );
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('shows masked Owner receiving numbers and blocks Business Admin', async () => {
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
        submittedAtIso: '2026-12-26T00:00:00.000Z',
        verifiedAtIso: null,
        rejectionReason: null,
      },
    ]);
    render(
      <MemoryRouter>
        <OwnerBoothReceivingNumbersPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('*********222')).toBeTruthy();
    expect(screen.queryByText('+260977000222')).toBeNull();

    cleanup();
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    render(
      <MemoryRouter>
        <OwnerBoothReceivingNumbersPage />
      </MemoryRouter>
    );
    expect(
      await screen.findByText('Receiving Mobile Numbers unavailable')
    ).toBeTruthy();
  });

  it('registers an MNO mobile number through review before submit', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    getOwnerAccount.mockRejectedValue({ kind: 'not_found', message: 'missing' });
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
    await waitFor(() =>
      expect((screen.getByLabelText('Provider') as HTMLSelectElement).disabled).toBe(false)
    );
    fireEvent.change(screen.getByLabelText('Provider'), {
      target: { value: 'MTN-ZM' },
    });
    fireEvent.change(screen.getByLabelText('Receiving mobile number'), {
      target: { value: '0977000222' },
    });
    await waitFor(() =>
      expect((screen.getByRole('button', { name: 'Review' }) as HTMLButtonElement).disabled).toBe(
        false
      )
    );
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(await screen.findByText(/Receiving mobile number:/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    await waitFor(() => expect(submitOwnerAccount).toHaveBeenCalled());
    expect(submitOwnerAccount.mock.calls[0][0].destinationType).toBe('msisdn');
    expect(submitOwnerAccount.mock.calls[0][0].destinationValue).toBe('+260977000222');
  });

  it('shows Super Admin receiving review without ownership-verification claims', async () => {
    listAdminAccounts.mockResolvedValue([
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
        destinationType: null,
        maskedDestination: '*********222',
        submittedAtIso: '2026-12-26T00:00:00.000Z',
        verifiedAtIso: null,
        rejectionReason: null,
      },
    ]);
    render(
      <MemoryRouter>
        <SuperAdminBoothReceivingReviewPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('*********222')).toBeTruthy();
    expect(screen.queryByText('+260977000222')).toBeNull();

    getAdminAccount.mockResolvedValue({
      businessId: 'TB-BIZ-000001',
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
      vendorCode: 'ZANACO-ZM',
      vendorName: 'Zanaco',
      displayName: null,
      version: 1,
      verifiedVersion: 1,
      submissionStatus: 'submitted',
      verificationStatus: 'verified',
      suspensionStatus: 'active',
      destinationType: 'bank_account',
      destinationValue: '1234567890',
      verifiedDestinationValue: '1234567890',
      maskedDestination: '*******890',
      submittedAtIso: '2026-12-26T00:00:00.000Z',
      verifiedAtIso: '2026-12-26T00:00:00.000Z',
      rejectionReason: null,
      history: [],
      ownershipIndependentlyVerified: false,
    });
    cleanup();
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
    expect(screen.getAllByText(/1234567890/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByText(/independently verified/i)).toBeNull();
  });

  it('keeps receiving-number navigation off Business Admin and Executive', () => {
    const owner = getNavigationConfigForRole('business_owner', false, 'firebase');
    const admin = getNavigationConfigForRole('business_admin', false, 'firebase');
    const executive = getNavigationConfigForRole('executive', false, 'firebase');
    expect(
      owner.flatMap((g) => g.items).some((item) => item.id === 'receiving-numbers')
    ).toBe(true);
    expect(
      admin.flatMap((g) => g.items).some((item) => item.id === 'receiving-numbers')
    ).toBe(false);
    expect(
      executive.flatMap((g) => g.items).some((item) => item.id === 'receiving-numbers')
    ).toBe(false);
  });

  it('keeps Customer and Agent methods independent and requires official confirmation', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...draftConfig,
        customerExecutionMethod: 'customer_native_dialler',
        agentExecutionMethod: 'none',
        executionMethod: 'customer_native_dialler',
        officiallyConfirmed: true,
        customerProcedure: {
          officiallyConfirmed: true,
          amountRepresentation: 'integer_ngwee',
          destinationRepresentation: 'e164',
        },
        ussd: {
          officiallyConfirmed: true,
          template: '*123*{destination}*{amount}#',
          placeholders: ['destination', 'amount'],
        },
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
    expect(await screen.findByDisplayValue('Customer Phone Dialler')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Agent execution method'), {
      target: { value: 'agent_manual_in_app_ussd' },
    });
    expect(screen.getByDisplayValue('Customer Phone Dialler')).toBeTruthy();
    expect(screen.getByLabelText('Official USSD template')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saveProvider).toHaveBeenCalled());
    expect(saveProvider.mock.calls[0][0].draft.customerExecutionMethod).toBe(
      'customer_native_dialler'
    );
    expect(saveProvider.mock.calls[0][0].draft.agentExecutionMethod).toBe(
      'agent_manual_in_app_ussd'
    );
    expect(reviewProvider).not.toHaveBeenCalled();
  });

  it('requires confirmation before provider approval and activation', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: draftConfig,
      history: [],
    });
    reviewProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      version: 1,
      approvalStatus: 'approved',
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
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    expect(screen.getByText('Approve Provider Configuration?')).toBeTruthy();
    expect(screen.getAllByText('MTN').length).toBeGreaterThan(0);
    clickLastButton('Approve');
    await waitFor(() => expect(reviewProvider).toHaveBeenCalled());
    expect(reviewProvider.mock.calls[0][0]).toMatchObject({
      vendorCode: 'MTN-ZM',
      expectedVersion: 1,
      action: 'approve',
    });

    cleanup();
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...draftConfig,
        approvalStatus: 'approved',
        activationStatus: 'disabled',
      },
      history: [],
    });
    reviewProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      version: 1,
      approvalStatus: 'approved',
      activationStatus: 'enabled',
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
    fireEvent.click(await screen.findByRole('button', { name: 'Activate' }));
    expect(screen.getByText('Activate Provider?')).toBeTruthy();
    clickLastButton('Activate');
    await waitFor(() =>
      expect(reviewProvider.mock.calls.at(-1)?.[0]).toMatchObject({ action: 'activate' })
    );
  });

  it('collects a rejection reason and ignores duplicate review clicks', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: draftConfig,
      history: [],
    });
    let release: (() => void) | undefined;
    reviewProvider.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = () =>
            resolve({
              vendorCode: 'MTN-ZM',
              version: 1,
              approvalStatus: 'rejected',
              activationStatus: 'disabled',
            });
        })
    );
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
    fireEvent.click(await screen.findByRole('button', { name: 'Reject' }));
    expect(screen.getByText('Reject Provider Configuration?')).toBeTruthy();
    expect(screen.getByLabelText('Reason for Rejection')).toBeTruthy();
    const dialogReject = () => {
      const buttons = screen.getAllByRole('button', { name: 'Reject' });
      return buttons[buttons.length - 1] as HTMLButtonElement;
    };
    expect(dialogReject().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Reason for Rejection'), {
      target: { value: '   ' },
    });
    expect(dialogReject().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Reason for Rejection'), {
      target: { value: 'Template is incomplete' },
    });
    fireEvent.click(dialogReject());
    fireEvent.click(dialogReject());
    await waitFor(() => expect(reviewProvider).toHaveBeenCalledTimes(1));
    release?.();
  });

  it('shows a version conflict without claiming success', async () => {
    getProvider.mockResolvedValue({
      vendorCode: 'MTN-ZM',
      configuration: draftConfig,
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
    expect(
      await screen.findByText(
        'This record was updated by someone else. Reload the latest version before trying again.'
      )
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload Latest Version' })).toBeTruthy();
    expect(screen.queryByText('Approve Provider Configuration?')).toBeNull();
  });

  it('registers a Bank receiving destination as a mobile number', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
    };
    getOwnerAccount.mockRejectedValue({ kind: 'not_found', message: 'missing' });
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
    fireEvent.change(screen.getByLabelText('Provider type'), {
      target: { value: 'bank' },
    });
    await waitFor(() =>
      expect((screen.getByLabelText('Provider') as HTMLSelectElement).disabled).toBe(false)
    );
    fireEvent.change(screen.getByLabelText('Provider'), {
      target: { value: 'ZANACO-ZM' },
    });
    fireEvent.change(screen.getByLabelText('Receiving mobile number'), {
      target: { value: '0977000222' },
    });
    await waitFor(() =>
      expect((screen.getByRole('button', { name: 'Review' }) as HTMLButtonElement).disabled).toBe(
        false
      )
    );
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(await screen.findByText(/Receiving mobile number:/)).toBeTruthy();
    expect(screen.queryByLabelText(/bank account/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    await waitFor(() => expect(submitOwnerAccount).toHaveBeenCalled());
    expect(submitOwnerAccount.mock.calls[0][0].vendorCode).toBe('ZANACO-ZM');
    expect(submitOwnerAccount.mock.calls[0][0].destinationType).toBe('msisdn');
    expect(submitOwnerAccount.mock.calls[0][0].destinationValue).toBe('+260977000222');
  });

  it('blocks Executive access and Owner approval of receiving numbers', async () => {
    authState.currentUser = {
      role: 'executive',
      authSource: 'firebase',
    };
    render(
      <MemoryRouter>
        <OwnerBoothReceivingNumbersPage />
      </MemoryRouter>
    );
    expect(
      await screen.findByText('Receiving Mobile Numbers unavailable')
    ).toBeTruthy();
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
    expect(
      await screen.findByText('Booth Receiving Numbers unavailable')
    ).toBeTruthy();
  });

  it('approves a pending mobile number only after confirmation', async () => {
    getAdminAccount.mockResolvedValue({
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
      submittedAtIso: '2026-12-26T00:00:00.000Z',
      verifiedAtIso: null,
      rejectionReason: null,
      history: [],
      ownershipIndependentlyVerified: false,
    });
    reviewAdminAccount.mockResolvedValue({
      verificationStatus: 'verified',
      version: 1,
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
    expect(await screen.findByText(/\+260 97 700 0222/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(screen.getByText('Approve Receiving Mobile Number?')).toBeTruthy();
    clickLastButton('Approve');
    await waitFor(() => expect(reviewAdminAccount).toHaveBeenCalled());
    expect(reviewAdminAccount.mock.calls[0][0]).toMatchObject({
      action: 'approve',
      expectedVersion: 1,
    });
  });

  it('shows backend unavailable instead of a fabricated directory', async () => {
    listProviders.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Provider configuration is unavailable.',
    });
    render(
      <MemoryRouter>
        <SuperAdminProviderConfigurationPage />
      </MemoryRouter>
    );
    expect(
      await screen.findByText('Provider configuration is unavailable.')
    ).toBeTruthy();
    expect(screen.queryByText('MTN')).toBeNull();
  });
});
