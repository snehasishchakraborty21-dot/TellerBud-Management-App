/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const getApplicationById = vi.fn((_id: string) => ({
  id: 'APP-MOCK-001',
  status: 'In Progress',
  websiteData: {
    phone: '260971234567',
    email: 'owner@example.com',
    operatingCities: ['Lusaka'],
    numberOfAgents: 2,
  },
  executiveAssignment: {
    executiveId: 'TB-EMP-000001',
    executiveName: 'Mock Executive',
  },
  digitalOnboarding: null,
}));

const saveOnboardingDraft = vi.fn();
const submitOnboardingForActivation = vi.fn(() => ({ success: true }));

vi.mock('../services/businessOnboardingService', () => ({
  businessOnboardingService: {
    getApplicationById: (id: string) => getApplicationById(id),
    saveOnboardingDraft: () => saveOnboardingDraft(),
    submitOnboardingForActivation: () => submitOnboardingForActivation(),
    getApplications: () => [],
    subscribe: () => () => undefined,
  },
}));

vi.mock('../services/businessOnboardingExecutiveService', () => ({
  hasAuthenticatedExecutiveSession: vi.fn(async () => false),
  getBusinessOnboardingExecutiveAssignment: vi.fn(),
  getBusinessOnboardingDraft: vi.fn(),
  saveBusinessOnboardingDraft: vi.fn(),
  submitBusinessOnboardingForActivation: vi.fn(),
}));

vi.mock('../services/businessOnboardingEvidenceService', () => ({
  acceptBusinessOnboardingTerms: vi.fn(),
  getBusinessOnboardingEvidence: vi.fn(),
  getBusinessOnboardingEvidenceImage: vi.fn(),
  saveBusinessOnboardingSignature: vi.fn(),
  uploadBusinessOnboardingNrc: vi.fn(),
  uploadBusinessOnboardingOwnerLivePhoto: vi.fn(),
  uploadBusinessOnboardingPacraDocument: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'sa-live-1',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { AdminHeader } from '../components/admin/AdminHeader';
import { TabletPhysicalOnboardingPage } from './TabletPhysicalOnboardingPage';

afterEach(() => {
  cleanup();
  getApplicationById.mockClear();
  saveOnboardingDraft.mockClear();
  submitOnboardingForActivation.mockClear();
});

describe('TabletPhysicalOnboarding live Super Admin guard', () => {
  it('blocks mock preview bootstrap for live Firebase Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      uid: 'sa-live-1',
    };

    render(
      <MemoryRouter
        initialEntries={[
          '/super-admin/people/business-onboarding/APP-MOCK-001/tablet-onboarding',
        ]}
      >
        <AdminHeader
          pageTitle="Tablet Physical Onboarding"
          onToggleMobileSidebar={() => undefined}
          notifications={[]}
          onMarkNotificationRead={() => undefined}
          onMarkAllNotificationsRead={() => undefined}
        />
        <Routes>
          <Route
            path="/super-admin/people/business-onboarding/:id/tablet-onboarding"
            element={<TabletPhysicalOnboardingPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Mock tablet onboarding preview is not available/i)
      ).toBeTruthy();
    });
    expect(getApplicationById).not.toHaveBeenCalled();
    expect(saveOnboardingDraft).not.toHaveBeenCalled();
    expect(submitOnboardingForActivation).not.toHaveBeenCalled();
    const titles = screen.getAllByRole('heading', {
      name: 'Tablet Physical Onboarding',
    });
    expect(titles).toHaveLength(1);
    const page = document.getElementById('executive-tablet-page');
    expect(page?.className).toContain('w-full');
    expect(page?.className).not.toContain('max-w-md');
    expect(page?.className).not.toContain('mx-auto');
  });
});
