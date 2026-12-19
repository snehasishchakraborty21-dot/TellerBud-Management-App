/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { systemSettingsService } from '../services/systemSettingsService';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { SystemSettingsPage } from './SystemSettingsPage';

const LINKS: Array<[string, string]> = [
  ['Vendors', '/super-admin/configuration/vendors'],
  ['Vendor Eligibility', '/super-admin/configuration/vendor-eligibility'],
  ['Service Modes', '/super-admin/configuration/service-modes'],
  ['Revenue Split', '/super-admin/configuration/revenue-split'],
  ['Provinces & Cities', '/super-admin/configuration/provinces-cities'],
  ['Devices', '/super-admin/configuration/devices'],
  ['Notifications', '/super-admin/configuration/notifications'],
];

const getSettings = vi.spyOn(systemSettingsService, 'getSettings');
const getHistory = vi.spyOn(systemSettingsService, 'getHistory');
const saveSettings = vi.spyOn(systemSettingsService, 'saveSettings');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.currentUser = { role: 'super_admin', authSource: 'firebase' };
});

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/super-admin/configuration/settings']}>
      <SystemSettingsPage />
    </MemoryRouter>
  );
}

describe('live Super Admin settings hub', () => {
  it('links only the live configuration screens', () => {
    const view = renderPage();
    expect(screen.getByRole('heading', { name: 'System Settings' })).toBeTruthy();
    const root = view.container.firstElementChild as HTMLElement | null;
    expect(root).toBeTruthy();
    expect(root?.className).toMatch(/\bw-full\b/);
    expect(root?.className).not.toMatch(/max-w-|mx-auto/);
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(LINKS.map(([label]) => label));
    for (const [label, path] of LINKS) {
      expect(screen.getByRole('link', { name: label }).getAttribute('href')).toBe(path);
    }
    expect(getSettings).not.toHaveBeenCalled();
    expect(getHistory).not.toHaveBeenCalled();
    expect(saveSettings).not.toHaveBeenCalled();
  });

  it('does not show demo writes, history, or security claims', () => {
    renderPage();
    expect(screen.queryByRole('button', { name: /Save Changes/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Edit Settings/i })).toBeNull();
    expect(screen.queryByText(/Provider Signature Verification/i)).toBeNull();
    expect(screen.queryByText(/Settings Change History/i)).toBeNull();
    expect(screen.queryByText(/^Enabled$/i)).toBeNull();
    for (const label of [
      'Platform settings',
      'Session policy',
      'Withdrawal controls',
      'Reconciliation',
      'Notification rules',
      'Change history',
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    expect(screen.getAllByText('Unavailable')).toHaveLength(6);
  });

  it('keeps the local demo settings page separate', () => {
    authState.currentUser = { role: 'super_admin', authSource: 'local' };
    renderPage();
    expect(getSettings).toHaveBeenCalled();
    expect(document.getElementById('system-settings-page-container')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Edit Settings/i })).toBeTruthy();
    expect(screen.getAllByText(/Provider Signature Verification/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Settings Change History/i).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: 'Vendors' })).toBeNull();
    expect(screen.queryByText('Unavailable')).toBeNull();
  });
});
