/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LIVE_SUPER_ADMIN_LOCAL_ONBOARDING_SUBMIT_BLOCKED_MESSAGE } from '../auth/liveSuperAdminSession';

const STORAGE_KEY = 'tellerbud_business_onboarding_apps_v5';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'local' as string,
    uid: 'demo-sa',
    fullName: 'Demo Super Admin',
  },
}));

const mockFetchPage = vi.hoisted(() =>
  vi.fn(async (_input?: unknown) => ({
    applications: [],
    nextPageToken: null,
  }))
);
const mockFetchDetail = vi.hoisted(() => vi.fn((_applicationId?: unknown) => undefined));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../services/businessOnboardingAdminReadService', () => ({
  fetchOnboardingApplicationsPage: (input: unknown) => mockFetchPage(input),
  fetchOnboardingApplicationDetail: (applicationId: unknown) =>
    mockFetchDetail(applicationId),
}));

import { BusinessOnboardingPage } from './BusinessOnboardingPage';
import { WebsiteBusinessOwnerSignUpModal } from '../components/website/WebsiteBusinessOwnerSignUpModal';

function localDemoUser() {
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'local',
    uid: 'demo-sa',
    fullName: 'Demo Super Admin',
  };
}

function liveSuperAdmin() {
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
    uid: 'live-sa',
    fullName: 'Live Super Admin',
  };
}

function storedRaw(): string | null {
  return localStorage.getItem(STORAGE_KEY);
}

function fillLocalRegistration(businessName: string) {
  fireEvent.change(screen.getByPlaceholderText('e.g. Kabwe Mumba'), {
    target: { value: 'Gate Demo Owner' },
  });
  fireEvent.change(
    screen.getByPlaceholderText('e.g. Apex Commercial Distribution Ltd'),
    { target: { value: businessName } }
  );
  fireEvent.change(screen.getByPlaceholderText('+260 97 781 2940'), {
    target: { value: '+260970000099' },
  });
  fireEvent.change(
    screen.getByPlaceholderText(
      'e.g. Plot/Shop number, Street name, Commercial Area in Lusaka'
    ),
    { target: { value: 'Plot 1 Test Street' } }
  );
}

afterEach(() => {
  cleanup();
  localDemoUser();
  mockFetchPage.mockClear();
  mockFetchDetail.mockClear();
});

describe('live Super Admin local onboarding modal', () => {
  it('does not open the local registration modal and still loads the callable list', async () => {
    liveSuperAdmin();
    const before = storedRaw();
    render(
      <MemoryRouter>
        <BusinessOnboardingPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(LIVE_SUPER_ADMIN_LOCAL_ONBOARDING_SUBMIT_BLOCKED_MESSAGE)
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Website Sign Up Form/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Submit Request/i })).toBeNull();
    expect(screen.queryByText('Application Submitted Successfully!')).toBeNull();
    expect(mockFetchPage).toHaveBeenCalled();
    expect(storedRaw()).toBe(before);
  });

  it('lets a local demo session open the modal and submit locally', async () => {
    localDemoUser();
    render(
      <MemoryRouter>
        <BusinessOnboardingPage />
      </MemoryRouter>
    );

    fireEvent.click(
      await screen.findByRole('button', { name: /Website Sign Up Form/i })
    );
    fillLocalRegistration('Gate Demo Agency');
    const before = storedRaw();
    fireEvent.click(screen.getByRole('button', { name: /Submit Request/i }));

    expect(await screen.findByText('Application Submitted Successfully!')).toBeTruthy();
    const after = storedRaw();
    expect(after).not.toBe(before);
    expect(after).toContain('Gate Demo Agency');
    const saved = JSON.parse(after || '[]') as Array<{ id: string; websiteData?: { businessName?: string } }>;
    const created = saved.find((row) => row.websiteData?.businessName === 'Gate Demo Agency');
    expect(created?.id.startsWith('app_biz_onb_')).toBe(false);
  });

  it('does not write localStorage when the session becomes a live Super Admin while the modal is open', () => {
    localDemoUser();
    const view = render(
      <WebsiteBusinessOwnerSignUpModal isOpen onClose={() => undefined} />
    );
    fillLocalRegistration('Session Switch Agency');
    const before = storedRaw();

    liveSuperAdmin();
    view.rerender(
      <WebsiteBusinessOwnerSignUpModal isOpen onClose={() => undefined} />
    );

    expect(
      screen.getByRole('status').textContent
    ).toContain(LIVE_SUPER_ADMIN_LOCAL_ONBOARDING_SUBMIT_BLOCKED_MESSAGE);
    const submit = screen.getByRole('button', { name: /Submit Request/i }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    const form = document.querySelector('form');
    expect(form).toBeTruthy();
    fireEvent.submit(form as HTMLFormElement);

    expect(storedRaw()).toBe(before);
    expect(screen.queryByText('Application Submitted Successfully!')).toBeNull();
    expect(storedRaw() || '').not.toContain('Session Switch Agency');
  });
});
