/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGetBusinessProfile = vi.fn();
const mockUpdateBusinessProfile = vi.fn();
const mockBaGetProfile = vi.fn();
const mockOwnerGetProfile = vi.fn();
const mockOwnerUpdateWithReconcile = vi.fn();

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getBusinessProfile: (...args: unknown[]) =>
      mockGetBusinessProfile(...args),
    updateBusinessProfile: (...args: unknown[]) =>
      mockUpdateBusinessProfile(...args),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../services/businessAdminBusinessProfileService', () => ({
  getBusinessAdminBusinessProfile: (...args: unknown[]) =>
    mockBaGetProfile(...args),
}));

vi.mock('../services/businessOwnerBusinessProfileService', () => ({
  getBusinessOwnerBusinessProfile: (...args: unknown[]) =>
    mockOwnerGetProfile(...args),
  updateBusinessOwnerBusinessProfileWithReconcile: (...args: unknown[]) =>
    mockOwnerUpdateWithReconcile(...args),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as
      | 'business_owner'
      | 'business_admin'
      | 'super_admin',
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    uid: 'owner-uid',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { BusinessProfilePage } from './BusinessProfilePage';
import { EditBusinessProfilePage } from './EditBusinessProfilePage';

const DEMO_PROFILE = {
  businessName: 'Lusaka Central Express Agency',
  businessId: 'BIZ-LUS-001',
  accountStatus: 'Active',
  businessType: 'Agency Banking',
  registrationNumber: 'PACRA-1',
  dateRegistered: '14 Jan 2023',
  logoInitials: 'LC',
  primaryContactPerson: 'Chileshe Mwamba',
  businessPhone: '+260 97 123 4567',
  businessEmail: 'info@lusakacentralagency.co.zm',
  streetAddress: 'Plot 4821, Cairo Road',
  area: 'CBD',
  city: 'Lusaka',
  province: 'Lusaka Province',
  country: 'Zambia',
  ownerName: 'Chileshe Mwamba',
  ownerId: 'USR-BO-001',
  ownerPhone: '+260 97 712 3456',
  ownerEmail: 'owner@example.com',
  accountRole: 'Business Owner',
  operatingCurrency: 'ZMW',
  timeZone: 'Africa/Lusaka',
  registeredAgents: 8,
  agentsOnline: 6,
  activeAgents: 6,
  accountCreationDate: '15 Jan 2023',
};

const BA_PROFILE = {
  businessId: 'TB-BIZ-009901',
  businessName: 'Live Agency',
  accountStatus: 'Active',
  businessType: null,
  registrationNumber: null,
  tradingName: null,
  legalBusinessName: null,
  dateRegistered: null,
  accountCreationDate: null,
  primaryContactPerson: null,
  businessPhone: null,
  businessEmail: null,
  streetAddress: null,
  area: null,
  city: null,
  province: null,
  country: null,
  operatingCurrency: null,
  timeZone: null,
  logoUrl: null,
  logoInitials: null,
  operatingCities: ['Lusaka'],
  cityLocations: { Lusaka: 'Main branch' },
  registeredAgentCount: 4,
  ownerPublicId: 'TB-BOO-000001',
  ownerName: 'Live Owner',
  ownerPhone: null,
  ownerEmail: null,
  ownerContactSource: 'onboarding_snapshot' as const,
  onboardingSnapshotNote:
    'Onboarding details may be older than the current business record.',
  onboardingApplicationId: null,
  updatedAt: null,
};

const OWNER_PROFILE = {
  ...BA_PROFILE,
  alternativePhone: null,
  logoInitials: 'LA',
  registeredAgentCount: 5,
  ownerContactSource: 'business_record' as const,
  addressContactSource: 'business_record' as const,
  onboardingSnapshotNote:
    'Onboarding details may be older than the current business record.',
  profileRevision: 0,
  profileUpdatedAt: null,
  primaryContactPerson: 'Live Contact',
  businessPhone: '+260971234567',
  businessEmail: 'live@agency.example',
  streetAddress: 'Plot 9',
  area: 'CBD',
  city: 'Lusaka',
  province: 'Lusaka Province',
};

function renderProfile(
  path = '/business-owner/people/business-profile'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/business-owner/people/business-profile"
          element={<BusinessProfilePage />}
        />
        <Route
          path="/business-owner/business-profile"
          element={<BusinessProfilePage />}
        />
        <Route
          path="/business-owner/people/business-profile/edit"
          element={<EditBusinessProfilePage />}
        />
        <Route
          path="/business-owner/business-profile/edit"
          element={<EditBusinessProfilePage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'business_owner',
    authSource: 'firebase',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    uid: 'owner-uid',
  };
  mockGetBusinessProfile.mockResolvedValue(DEMO_PROFILE);
  mockUpdateBusinessProfile.mockResolvedValue({
    success: true,
    profile: DEMO_PROFILE,
  });
  mockBaGetProfile.mockResolvedValue({ profile: BA_PROFILE });
  mockOwnerGetProfile.mockResolvedValue({ profile: OWNER_PROFILE });
  mockOwnerUpdateWithReconcile.mockResolvedValue({
    kind: 'updated',
    profile: {
      ...OWNER_PROFILE,
      profileRevision: 1,
      city: 'Ndola',
      profileUpdatedAt: '2026-12-08T12:00:00.000Z',
    },
  });
});

describe('BusinessProfilePage live Owner', () => {
  it('loads Owner profile with Edit and never calls mock/BA update', async () => {
    renderProfile('/business-owner/people/business-profile');
    await waitFor(() => {
      expect(screen.getByText('Live Agency')).toBeTruthy();
    });
    expect(mockOwnerGetProfile).toHaveBeenCalled();
    expect(mockBaGetProfile).not.toHaveBeenCalled();
    expect(mockGetBusinessProfile).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /^Edit$/i })).toBeTruthy();
    expect(
      screen.getByText(/Contact & address from the saved Business record/i)
    ).toBeTruthy();
    expect(screen.getByText('0')).toBeTruthy();
  });

  it('edits via Owner update callable and shows returned revision on read view', async () => {
    renderProfile('/business-owner/people/business-profile/edit');
    await waitFor(() => {
      expect(screen.getByText(/Expected revision 0/i)).toBeTruthy();
    });
    expect(
      screen.queryByRole('heading', { name: /^Edit Business Profile$/i })
    ).toBeNull();
    expect(mockOwnerGetProfile).toHaveBeenCalled();
    expect(mockGetBusinessProfile).not.toHaveBeenCalled();
    expect(mockUpdateBusinessProfile).not.toHaveBeenCalled();
    expect(screen.queryByText(/Upload Logo/i)).toBeNull();

    fireEvent.change(screen.getByLabelText(/^City$/i), {
      target: { value: 'Ndola' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(mockOwnerUpdateWithReconcile).toHaveBeenCalledWith(
        {
          expectedRevision: 0,
          changes: { city: 'Ndola' },
        },
        expect.objectContaining({ profileRevision: 0 })
      );
    });
    expect(mockUpdateBusinessProfile).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(
        screen.getByText(/Business profile updated \(revision 1\)/i)
      ).toBeTruthy();
    });
    await waitFor(() => {
      expect(screen.getByText('Ndola')).toBeTruthy();
    });
    expect(screen.getByText('Profile revision').parentElement?.textContent).toMatch(
      /1/
    );
  });

  it('keeps BA/Owner isolation on edit deep links', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      uid: 'ba-uid',
    };
    renderProfile('/business-owner/people/business-profile/edit');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Business Profile edit unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(mockOwnerGetProfile).not.toHaveBeenCalled();
    expect(mockOwnerUpdateWithReconcile).not.toHaveBeenCalled();
    expect(mockUpdateBusinessProfile).not.toHaveBeenCalled();
  });

  it('preserves demo profile edit for local Owner', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
      uid: 'demo-uid',
    };
    renderProfile('/business-owner/people/business-profile/edit');
    await waitFor(() => {
      expect(mockGetBusinessProfile).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(screen.getByText(/Edit Business Profile/i)).toBeTruthy();
    });
    expect(mockOwnerGetProfile).not.toHaveBeenCalled();
    expect(screen.getByText(/Upload Logo/i)).toBeTruthy();
  });

  it('clears demo when switching local → firebase Owner', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
      uid: 'demo-uid',
    };
    renderProfile();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Lusaka Central Express Agency' })
      ).toBeTruthy();
    });

    cleanup();
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      uid: 'owner-uid',
    };
    mockGetBusinessProfile.mockClear();
    renderProfile();
    await waitFor(() => {
      expect(screen.getByText('Live Agency')).toBeTruthy();
    });
    expect(mockGetBusinessProfile).not.toHaveBeenCalled();
    expect(mockOwnerGetProfile).toHaveBeenCalled();
  });
});

describe('BusinessProfilePage live Business Admin', () => {
  it('loads BA profile without Owner update path or edit controls', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      uid: 'ba-uid',
    };
    renderProfile('/business-owner/business-profile');
    await waitFor(() => {
      expect(screen.getByText('Live Agency')).toBeTruthy();
    });
    expect(mockBaGetProfile).toHaveBeenCalled();
    expect(mockOwnerGetProfile).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /^Edit$/i })).toBeNull();
  });
});

function expectProfileWidth(id: string) {
  const page = document.getElementById(id);
  expect(page).toBeTruthy();
  expect(page?.className).toContain('w-full');
  expect(page?.className).not.toContain('max-w-4xl');
  expect(document.querySelector('.max-w-xl')).toBeNull();
  expect(document.querySelector('.max-w-4xl')).toBeNull();
}

describe('Business Profile live title and width', () => {
  it('covers Owner profile loading, error, and populated states on both aliases', async () => {
    let resolveProfile: (value: unknown) => void = () => undefined;
    mockOwnerGetProfile.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveProfile = resolve;
        })
    );
    renderProfile('/business-owner/people/business-profile');
    expect(screen.getByText(/Loading Business Profile/i)).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: /^Business Profile$/i })
    ).toBeNull();
    expectProfileWidth('business-profile-page');

    resolveProfile({ profile: OWNER_PROFILE });
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Live Agency' })).toBeTruthy();
    });
    expect(
      screen.getAllByRole('heading', { name: 'Live Agency' })
    ).toHaveLength(1);
    expectProfileWidth('business-profile-page');

    cleanup();
    mockOwnerGetProfile.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Business Profile is temporarily unavailable.',
    });
    renderProfile('/business-owner/business-profile');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Business Profile unavailable/i })
      ).toBeTruthy();
    });
    expect(
      screen.getAllByRole('heading', { name: /Business Profile unavailable/i })
    ).toHaveLength(1);
    expectProfileWidth('business-profile-page');
  });

  it('covers Business Admin profile loading, error, and populated states', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      uid: 'ba-uid',
    };
    let resolveProfile: (value: unknown) => void = () => undefined;
    mockBaGetProfile.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveProfile = resolve;
        })
    );
    renderProfile('/business-owner/people/business-profile');
    expect(screen.getByText(/Loading Business Profile/i)).toBeTruthy();
    expectProfileWidth('business-profile-page');

    resolveProfile({ profile: BA_PROFILE });
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Live Agency' })).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: /^Edit$/i })).toBeNull();
    expectProfileWidth('business-profile-page');

    cleanup();
    mockBaGetProfile.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Business Profile is temporarily unavailable.',
    });
    renderProfile('/business-owner/business-profile');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Business Profile unavailable/i })
      ).toBeTruthy();
    });
    expect(
      screen.getAllByRole('heading', { name: /Business Profile unavailable/i })
    ).toHaveLength(1);
    expectProfileWidth('business-profile-page');
  });

  it('covers Owner edit loading, error, populated, and Business Admin unavailable', async () => {
    let resolveProfile: (value: unknown) => void = () => undefined;
    mockOwnerGetProfile.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveProfile = resolve;
        })
    );
    renderProfile('/business-owner/people/business-profile/edit');
    expect(screen.getByText(/Loading Business Profile for edit/i)).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: /^Edit Business Profile$/i })
    ).toBeNull();
    expectProfileWidth('edit-business-profile-page');

    resolveProfile({ profile: OWNER_PROFILE });
    await waitFor(() => {
      expect(screen.getByText(/Expected revision 0/i)).toBeTruthy();
    });
    expect(
      screen.queryByRole('heading', { name: /^Edit Business Profile$/i })
    ).toBeNull();
    expect(
      screen.getByText(/Only contact and address fields can be saved/i)
    ).toBeTruthy();
    expectProfileWidth('edit-business-profile-page');

    cleanup();
    mockOwnerGetProfile.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Business Profile is temporarily unavailable.',
    });
    renderProfile('/business-owner/business-profile/edit');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Business Profile edit unavailable/i,
        })
      ).toBeTruthy();
    });
    expectProfileWidth('edit-business-profile-page');

    cleanup();
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      uid: 'ba-uid',
    };
    renderProfile('/business-owner/people/business-profile/edit');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Business Profile edit unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/Owner profile mutation callables are not used/i)
    ).toBeTruthy();
    expectProfileWidth('edit-business-profile-page');
    expect(mockOwnerGetProfile).toHaveBeenCalledTimes(2);
  });
});
