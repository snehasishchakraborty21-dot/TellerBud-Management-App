/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const {
  getBusinessOnboardingExecutiveAssignment,
  getBusinessOnboardingDraft,
  getBusinessOnboardingEvidence,
  saveBusinessOnboardingDraft,
  submitBusinessOnboardingForActivation,
  authState,
} = vi.hoisted(() => ({
  getBusinessOnboardingExecutiveAssignment: vi.fn(),
  getBusinessOnboardingDraft: vi.fn(),
  getBusinessOnboardingEvidence: vi.fn(async () => ({
    applicationId: 'V893uCTlD5iOkkk0Om0A',
    evidence: {},
  })),
  saveBusinessOnboardingDraft: vi.fn(),
  submitBusinessOnboardingForActivation: vi.fn(),
  authState: {
    currentUser: {
      role: 'executive' as const,
      authSource: 'firebase' as const,
      uid: 'exec-1',
    },
  },
}));

vi.mock('../services/businessOnboardingService', () => ({
  businessOnboardingService: {
    getApplicationById: () => null,
    saveOnboardingDraft: vi.fn(),
    submitOnboardingForActivation: vi.fn(),
    getApplications: () => [],
    subscribe: () => () => undefined,
  },
}));

vi.mock('../services/businessOnboardingExecutiveService', () => ({
  hasAuthenticatedExecutiveSession: vi.fn(async () => true),
  getBusinessOnboardingExecutiveAssignment,
  getBusinessOnboardingDraft,
  saveBusinessOnboardingDraft,
  submitBusinessOnboardingForActivation,
  listMyBusinessOnboardingAssignments: vi.fn(),
}));

vi.mock('../services/businessOnboardingEvidenceService', () => ({
  acceptBusinessOnboardingTerms: vi.fn(),
  getBusinessOnboardingEvidence,
  getBusinessOnboardingEvidenceImage: vi.fn(),
  saveBusinessOnboardingSignature: vi.fn(),
  uploadBusinessOnboardingNrc: vi.fn(),
  uploadBusinessOnboardingOwnerLivePhoto: vi.fn(),
  uploadBusinessOnboardingPacraDocument: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { TabletPhysicalOnboardingPage } from './TabletPhysicalOnboardingPage';

const websiteData = {
  ownerFullName: 'AB',
  businessName: 'ASCO Global Solutions',
  email: 'owner@example.com',
  phone: '+260970000001',
  operatingCities: ['Lusaka'],
  cityLocations: { Lusaka: 'Cairo Road' },
  numberOfAgents: 4,
  selectedProviders: ['Airtel Money'],
  submittedAt: '2026-12-01T12:00:00.000Z',
  additionalInformation: null,
};

const assignment = {
  applicationId: 'V893uCTlD5iOkkk0Om0A',
  status: 'Onboarding in Progress',
  appointment: {
    executiveId: 'TB-EMP-000010',
    executiveName: 'Field Executive',
    scheduledOnboardingDate: '2026-12-12T08:00:00.000Z',
    assignedAt: '2026-12-11T10:00:00.000Z',
    status: 'Scheduled',
  },
  correctionNotes: null,
  businessId: 'TB-BIZ-000042',
  businessOwnerId: 'TB-BOO-000042',
  websiteData,
};

function renderTablet() {
  return render(
    <MemoryRouter
      initialEntries={[
        `/executive/assignments/${assignment.applicationId}/tablet`,
      ]}
    >
      <Routes>
        <Route
          path="/executive/assignments/:id/tablet"
          element={<TabletPhysicalOnboardingPage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  getBusinessOnboardingExecutiveAssignment.mockReset();
  getBusinessOnboardingDraft.mockReset();
  getBusinessOnboardingEvidence.mockClear();
  saveBusinessOnboardingDraft.mockReset();
  submitBusinessOnboardingForActivation.mockReset();
});

describe('TabletPhysicalOnboarding live Executive Step 1 prefill', () => {
  it('prefills Step 1 and header from assignment website + businessId when draft is empty', async () => {
    getBusinessOnboardingExecutiveAssignment.mockResolvedValue(assignment);
    getBusinessOnboardingDraft.mockResolvedValue({
      applicationId: assignment.applicationId,
      revision: 0,
      savedAt: null,
      draft: {},
    });

    renderTablet();

    await waitFor(() => {
      expect(screen.getByDisplayValue('ASCO Global Solutions')).toBeTruthy();
    });
    expect(screen.getByDisplayValue('AB')).toBeTruthy();
    expect(screen.getByDisplayValue('+260970000001')).toBeTruthy();
    expect(screen.getByDisplayValue('owner@example.com')).toBeTruthy();
    expect(screen.getByDisplayValue('4')).toBeTruthy();
    expect(screen.getByText(/TB-BIZ-000042/)).toBeTruthy();
    expect(screen.queryByText(/TB-BIZ-Pending/)).toBeNull();
    const titles = screen.getAllByRole('heading', { level: 1 });
    expect(titles).toHaveLength(1);
    expect(titles[0].textContent).toBe('ASCO Global Solutions');
    const page = document.getElementById('executive-tablet-page');
    expect(page?.className).toContain('w-full');
    expect(page?.className).not.toContain('max-w-5xl');
    expect(page?.className).not.toContain('mx-auto');
    expect(screen.getByText(/Onboarding in Progress/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save Draft' })).toBeTruthy();
  });

  it('reload keeps saved draft values over website snapshot', async () => {
    getBusinessOnboardingExecutiveAssignment.mockResolvedValue(assignment);
    getBusinessOnboardingDraft.mockResolvedValue({
      applicationId: assignment.applicationId,
      revision: 2,
      savedAt: '2026-12-11T15:00:00.000Z',
      draft: {
        legalBusinessName: 'Corrected Legal Name',
        ownerFullLegalName: 'Corrected Owner',
        numberOfAgents: 2,
        ownerPhone: '+260971111111',
        ownerEmail: 'corrected@example.com',
        businessContactPhone: '+260971111111',
        businessEmailAddress: 'corrected@example.com',
        operatingCities: ['Ndola'],
      },
    });

    renderTablet();

    await waitFor(() => {
      expect(screen.getByDisplayValue('Corrected Legal Name')).toBeTruthy();
    });
    expect(screen.getByDisplayValue('Corrected Owner')).toBeTruthy();
    expect(screen.getByDisplayValue('+260971111111')).toBeTruthy();
    expect(screen.getByDisplayValue('corrected@example.com')).toBeTruthy();
    expect(screen.getByDisplayValue('2')).toBeTruthy();
    expect(screen.getByDisplayValue('Ndola')).toBeTruthy();
    expect(screen.getByText(/TB-BIZ-000042/)).toBeTruthy();
  });

  it('Step 1 → Step 2 continues with empty PACRA via partial draft save (no empty pacra in patch)', async () => {
    getBusinessOnboardingExecutiveAssignment.mockResolvedValue(assignment);
    getBusinessOnboardingDraft.mockResolvedValue({
      applicationId: assignment.applicationId,
      revision: 0,
      savedAt: null,
      draft: {},
    });
    saveBusinessOnboardingDraft.mockImplementation(async (input) => {
      // Service builds draftPatch internally; assert the tablet draft omits blanks
      // by reusing the same builder the service uses.
      const {
        buildEditableDraftPatch,
      } = await import('../auth/businessOnboardingExecutive');
      const patch = buildEditableDraftPatch(input.draft);
      expect(patch.pacraRegistrationNumber).toBeUndefined();
      expect(patch.ownerNrcNumber).toBeUndefined();
      expect(patch.legalBusinessName).toBe('ASCO Global Solutions');
      return {
        applicationId: assignment.applicationId,
        revision: input.expectedRevision + 1,
        savedAt: '2026-12-11T16:00:00.000Z',
      };
    });

    renderTablet();
    await waitFor(() => {
      expect(screen.getByDisplayValue('ASCO Global Solutions')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Continue to Step 2/i }));

    await waitFor(() => {
      expect(saveBusinessOnboardingDraft).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Continue to Step 3/i })
      ).toBeTruthy();
    });
    expect(
      screen.queryByText(/pacraRegistrationNumber must be a non-empty string/i)
    ).toBeNull();
  });

  it('keeps one title and full width when the Executive assignment fails to load', async () => {
    getBusinessOnboardingExecutiveAssignment.mockRejectedValue({
      kind: 'not_found',
      message: 'This onboarding assignment was not found.',
    });

    renderTablet();
    await waitFor(() => {
      expect(
        screen.getByText('This onboarding assignment was not found.')
      ).toBeTruthy();
    });
    const titles = screen.getAllByRole('heading', { name: 'Tablet Onboarding' });
    expect(titles).toHaveLength(1);
    const page = document.getElementById('executive-tablet-page');
    expect(page?.className).toContain('w-full');
    expect(page?.className).not.toContain('max-w-md');
    expect(
      screen.getByRole('button', { name: 'Back to My Assignments' })
    ).toBeTruthy();
  });

  it('blocks leaving Step 2 without PACRA (final registration gate on tablet)', async () => {
    getBusinessOnboardingExecutiveAssignment.mockResolvedValue(assignment);
    getBusinessOnboardingDraft.mockResolvedValue({
      applicationId: assignment.applicationId,
      revision: 1,
      savedAt: '2026-12-11T16:00:00.000Z',
      draft: {
        legalBusinessName: 'ASCO Global Solutions',
        ownerFullLegalName: 'AB',
        currentStep: 2,
      },
    });
    saveBusinessOnboardingDraft.mockResolvedValue({
      applicationId: assignment.applicationId,
      revision: 2,
      savedAt: '2026-12-11T16:05:00.000Z',
    });

    renderTablet();
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Continue to Step 3/i })
      ).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Continue to Step 3/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Please enter the official PACRA registration number/i)
      ).toBeTruthy();
    });
    expect(saveBusinessOnboardingDraft).not.toHaveBeenCalled();
    expect(submitBusinessOnboardingForActivation).not.toHaveBeenCalled();
  });
});
