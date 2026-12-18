/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'sa-uid-1',
    fullName: 'Live Admin',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

const mockGetCustomer = vi.fn();
const mockSummary = vi.fn();
const mockActivity = vi.fn();
const mockGetCustomerProfile = vi.fn();
const mockWalletLookup = vi.fn();
const mockCredit = vi.fn();

vi.mock('../../services/adminCustomersService', () => ({
  getAdminCustomer: (...args: unknown[]) => mockGetCustomer(...args),
}));

vi.mock('../../services/adminCustomerWalletService', () => ({
  getAdminCustomerWalletSummary: (...args: unknown[]) => mockSummary(...args),
  listAdminCustomerWalletActivity: (...args: unknown[]) => mockActivity(...args),
}));

vi.mock('../../services/customerDirectoryService', () => ({
  customerDirectoryService: {
    getCustomerProfile: (...args: unknown[]) => mockGetCustomerProfile(...args),
  },
}));

vi.mock('../../services/walletCreditService', () => ({
  walletCreditService: {
    lookupCustomerForWalletCredit: (...args: unknown[]) =>
      mockWalletLookup(...args),
    creditCustomerWallet: (...args: unknown[]) => mockCredit(...args),
  },
}));

vi.mock('../../services/customerWalletService', () => ({
  customerWalletService: {
    getCustomerWalletById: vi.fn(),
  },
}));

import { CustomerProfilePage } from '../../pages/CustomerProfilePage';

const liveCustomer = {
  customerId: 'uid-cus-001',
  firstName: 'Mwape',
  lastName: 'Banda',
  customerName: 'Mwape Banda',
  phoneE164: '+260971234567',
  phoneVerified: true,
  phoneVerifiedAt: '2026-03-01T10:00:00.000Z',
  registrationStatus: 'active' as const,
  registrationComplete: true,
  registrationCompletedAt: '2026-03-01T11:00:00.000Z',
  country: 'ZM',
  nrcSubmitted: true,
  selfieSubmitted: true,
  passcodeSaved: true,
  securityQuestionsSaved: true,
  termsAcceptedVersion: 'v1',
  privacyAcceptedVersion: 'v1',
  policiesAcceptedAt: null,
  profileUpdatedAt: null,
  avatarInitials: 'MB',
};

function renderProfile(path = '/super-admin/people/customers/uid-cus-001') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/people/customers/:id"
          element={<CustomerProfilePage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
    uid: 'sa-uid-1',
    fullName: 'Live Admin',
  };
});

describe('Live Super Admin customer wallet on detail', () => {
  it('keeps the customer record when the wallet summary fails and does not credit', async () => {
    mockGetCustomer.mockResolvedValue({ customer: liveCustomer });
    mockSummary.mockRejectedValue({
      kind: 'service_unavailable',
      message:
        'Customer wallet is temporarily unavailable. Please try again shortly.',
    });
    mockActivity.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'unavailable',
      activityStatus: 'ok',
      includesTestData: false,
      entries: [],
      nextPageToken: null,
    });

    renderProfile();
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Mwape Banda' })).toBeTruthy();
    });
    await waitFor(() => {
      expect(mockSummary).toHaveBeenCalledWith('uid-cus-001');
      expect(mockActivity).toHaveBeenCalledWith({
        customerId: 'uid-cus-001',
        pageSize: 20,
        pageToken: null,
      });
      expect(
        screen.getByText(
          'Customer wallet is temporarily unavailable. Please try again shortly.'
        )
      ).toBeTruthy();
    });
    expect(screen.getByText('Verified phone')).toBeTruthy();
    expect(screen.getByText('+260971234567')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Open Credit Customer Wallet' })
    ).toBeTruthy();
    expect(mockCredit).not.toHaveBeenCalled();
    expect(mockWalletLookup).not.toHaveBeenCalled();
    expect(screen.queryByText(/Suspend/i)).toBeNull();
    expect(screen.getByText(/Account actions unavailable/i)).toBeTruthy();
  });

  it('does not call live wallet reads or mock wallet fallback for a demo Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      uid: 'demo-sa',
      fullName: 'Demo Admin',
    };
    mockGetCustomerProfile.mockReturnValue(null);
    renderProfile('/super-admin/people/customers/TB-CUS-001021');
    await waitFor(() => {
      expect(mockGetCustomerProfile).toHaveBeenCalled();
    });
    expect(mockGetCustomer).not.toHaveBeenCalled();
    expect(mockSummary).not.toHaveBeenCalled();
    expect(mockActivity).not.toHaveBeenCalled();
  });

  it('does not use mock wallet data for a live Super Admin session', async () => {
    mockGetCustomer.mockResolvedValue({ customer: liveCustomer });
    mockSummary.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'not_provisioned',
      wallet: null,
    });
    mockActivity.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'not_provisioned',
      activityStatus: 'ok',
      includesTestData: false,
      entries: [],
      nextPageToken: null,
    });
    renderProfile();
    await waitFor(() => {
      expect(screen.getByText('Wallet is not provisioned.')).toBeTruthy();
    });
    expect(mockGetCustomerProfile).not.toHaveBeenCalled();
    expect(screen.queryByText(/ZMW 500/)).toBeNull();
  });

  it('does not load live customer wallet reads for a non-Super-Admin role', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      uid: 'owner-uid-1',
      fullName: 'Live Owner',
    };
    mockGetCustomerProfile.mockReturnValue(null);
    renderProfile();
    await waitFor(() => {
      expect(mockGetCustomerProfile).toHaveBeenCalled();
    });
    expect(mockGetCustomer).not.toHaveBeenCalled();
    expect(mockSummary).not.toHaveBeenCalled();
    expect(mockActivity).not.toHaveBeenCalled();
    expect(mockCredit).not.toHaveBeenCalled();
  });
});
