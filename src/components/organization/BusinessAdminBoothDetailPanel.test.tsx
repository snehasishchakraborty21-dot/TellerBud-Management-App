/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

const mockGetBooth = vi.fn();

vi.mock('../../services/businessAdminBoothsService', () => ({
  getBusinessAdminBooth: (...args: unknown[]) => mockGetBooth(...args),
}));

import { BusinessAdminBoothDetailPanel } from './BusinessAdminBoothDetailPanel';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('BusinessAdminBoothDetailPanel status handling', () => {
  it('shows Booth unavailable when the saved status cannot be read', async () => {
    mockGetBooth.mockRejectedValue({
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminBooth response.',
    });
    render(
      <BusinessAdminBoothDetailPanel
        storeId="TB-STR-000001"
        boothId="TB-BTH-000001"
        onBack={() => undefined}
      />
    );
    await waitFor(() => {
      expect(screen.getByText('Booth unavailable')).toBeTruthy();
    });
    expect(
      screen.getByText('Invalid getBusinessAdminBooth response.')
    ).toBeTruthy();
    expect(screen.queryByText('Active')).toBeNull();
  });
});
