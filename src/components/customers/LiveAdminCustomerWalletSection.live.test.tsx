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

const mockSummary = vi.fn();
const mockActivity = vi.fn();

vi.mock('../../services/adminCustomerWalletService', () => ({
  getAdminCustomerWalletSummary: (...args: unknown[]) => mockSummary(...args),
  listAdminCustomerWalletActivity: (...args: unknown[]) => mockActivity(...args),
}));

import { LiveAdminCustomerWalletSection } from './LiveAdminCustomerWalletSection';

function emptyActivity(overrides?: Record<string, unknown>) {
  return {
    customerId: 'uid-cus-001',
    walletProvisioningState: 'provisioned',
    activityStatus: 'ok',
    includesTestData: false,
    entries: [],
    nextPageToken: null,
    ...overrides,
  };
}

function renderSection(customerId = 'uid-cus-001', sessionKey = 'sa-1') {
  return render(
    <LiveAdminCustomerWalletSection
      customerId={customerId}
      sessionKey={sessionKey}
    />
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('LiveAdminCustomerWalletSection', () => {
  it('shows not provisioned without balances', async () => {
    mockSummary.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'not_provisioned',
      wallet: null,
    });
    mockActivity.mockResolvedValue(
      emptyActivity({ walletProvisioningState: 'not_provisioned' })
    );
    renderSection();
    await waitFor(() => {
      expect(screen.getByText('Wallet is not provisioned.')).toBeTruthy();
    });
    expect(screen.queryByText('Settled')).toBeNull();
    expect(screen.queryByText(/ZMW/)).toBeNull();
    expect(mockSummary).toHaveBeenCalledWith('uid-cus-001');
    expect(mockActivity).toHaveBeenCalledWith({
      customerId: 'uid-cus-001',
      pageSize: 20,
      pageToken: null,
    });
  });

  it('shows provisioned zero balances from the wallet response', async () => {
    mockSummary.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalance: '0.00',
        heldAmount: '0.00',
        availableAmount: '0.00',
      },
    });
    mockActivity.mockResolvedValue(emptyActivity());
    renderSection();
    await waitFor(() => {
      expect(screen.getByText('Settled')).toBeTruthy();
    });
    expect(screen.getAllByText('ZMW 0.00')).toHaveLength(3);
  });

  it('shows unavailable balances without inventing amounts', async () => {
    mockSummary.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'unavailable',
      wallet: null,
    });
    mockActivity.mockResolvedValue(
      emptyActivity({ walletProvisioningState: 'unavailable' })
    );
    renderSection();
    await waitFor(() => {
      expect(screen.getByText('Wallet balances are unavailable.')).toBeTruthy();
    });
    expect(screen.queryByText('Settled')).toBeNull();
    expect(screen.queryByText(/ZMW 0\.00/)).toBeNull();
  });

  it('shows No activity only for a complete empty ok history', async () => {
    mockSummary.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalance: '10.00',
        heldAmount: '0.00',
        availableAmount: '10.00',
      },
    });
    mockActivity.mockResolvedValue(emptyActivity());
    renderSection();
    await waitFor(() => {
      expect(screen.getByText('No activity')).toBeTruthy();
    });
    expect(screen.queryByText(/total/i)).toBeNull();
  });

  it('renders populated activity, unsupported placeholders, and test funding', async () => {
    mockSummary.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalance: '15.00',
        heldAmount: '2.00',
        availableAmount: '13.00',
      },
    });
    mockActivity.mockResolvedValue(
      emptyActivity({
        activityStatus: 'unsupported_wallet_activity',
        includesTestData: true,
        entries: [
          {
            entryId: 'e1',
            type: 'manual_credit',
            amount: '15.00',
            createdAt: '2026-12-18T08:00:00.000Z',
            reference: null,
            settledBalanceAfter: '15.00',
            heldAmountAfter: '0.00',
            availableAmountAfter: '15.00',
          },
          {
            entryId: 'e2',
            type: 'unsupported',
            amount: null,
            createdAt: '2026-12-18T07:00:00.000Z',
            reference: null,
            settledBalanceAfter: null,
            heldAmountAfter: null,
            availableAmountAfter: null,
          },
          {
            entryId: 'e3',
            type: 'test_data',
            amount: '5.00',
            createdAt: '2026-12-18T06:00:00.000Z',
            reference: null,
            settledBalanceAfter: '5.00',
            heldAmountAfter: '0.00',
            availableAmountAfter: '5.00',
          },
        ],
      })
    );
    renderSection();
    await waitFor(() => {
      expect(screen.getByText('Manual credit')).toBeTruthy();
    });
    expect(screen.getByText('Unsupported activity')).toBeTruthy();
    expect(screen.getAllByText('Test funding').length).toBeGreaterThan(0);
    expect(screen.getByText('Partial wallet history.')).toBeTruthy();
    expect(screen.getByText('Includes test funding.')).toBeTruthy();
    expect(screen.queryByText(/no transactions/i)).toBeNull();
    expect(screen.queryByText('No activity')).toBeNull();
    expect(screen.queryByText(/^Debit$/i)).toBeNull();
    const unsupportedRow = screen.getByText('Unsupported activity').closest('li');
    expect(unsupportedRow?.textContent).toContain('—');
    expect(unsupportedRow?.textContent).not.toMatch(/ZMW/);
  });

  it('paginates with the server cursor and keeps partial history across pages', async () => {
    mockSummary.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalance: '15.00',
        heldAmount: '0.00',
        availableAmount: '15.00',
      },
    });
    mockActivity
      .mockResolvedValueOnce(
        emptyActivity({
          activityStatus: 'unsupported_wallet_activity',
          nextPageToken: 'page-2',
          entries: [
            {
              entryId: 'e1',
              type: 'unsupported',
              amount: null,
              createdAt: '2026-12-18T08:00:00.000Z',
              reference: null,
              settledBalanceAfter: null,
              heldAmountAfter: null,
              availableAmountAfter: null,
            },
          ],
        })
      )
      .mockResolvedValueOnce(
        emptyActivity({
          activityStatus: 'ok',
          nextPageToken: null,
          entries: [
            {
              entryId: 'e2',
              type: 'hold_created',
              amount: '2.00',
              createdAt: '2026-12-18T07:00:00.000Z',
              reference: 'req-1',
              settledBalanceAfter: '15.00',
              heldAmountAfter: '2.00',
              availableAmountAfter: '13.00',
            },
          ],
        })
      );
    renderSection();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load more' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => {
      expect(screen.getByText('Hold created')).toBeTruthy();
    });
    expect(mockActivity).toHaveBeenLastCalledWith({
      customerId: 'uid-cus-001',
      pageSize: 20,
      pageToken: 'page-2',
    });
    expect(screen.getByText('Partial wallet history.')).toBeTruthy();
    expect(screen.queryByText(/2 entries|total/i)).toBeNull();
  });

  it('keeps a later-page partial history and test-data indicator', async () => {
    mockSummary.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalance: '15.00',
        heldAmount: '0.00',
        availableAmount: '15.00',
      },
    });
    mockActivity
      .mockResolvedValueOnce(
        emptyActivity({
          activityStatus: 'ok',
          includesTestData: true,
          nextPageToken: 'page-2',
          entries: [
            {
              entryId: 'e1',
              type: 'test_data',
              amount: '5.00',
              createdAt: '2026-12-18T08:00:00.000Z',
              reference: null,
              settledBalanceAfter: '5.00',
              heldAmountAfter: '0.00',
              availableAmountAfter: '5.00',
            },
          ],
        })
      )
      .mockResolvedValueOnce(
        emptyActivity({
          activityStatus: 'unsupported_wallet_activity',
          includesTestData: false,
          nextPageToken: null,
          entries: [
            {
              entryId: 'e2',
              type: 'manual_credit',
              amount: '10.00',
              createdAt: '2026-12-18T07:00:00.000Z',
              reference: null,
              settledBalanceAfter: '15.00',
              heldAmountAfter: '0.00',
              availableAmountAfter: '15.00',
            },
          ],
        })
      );
    renderSection();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load more' })).toBeTruthy();
    });
    expect(screen.getByText('Includes test funding.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => {
      expect(screen.getByText('Manual credit')).toBeTruthy();
    });
    expect(screen.getByText('Partial wallet history.')).toBeTruthy();
    expect(screen.getByText('Includes test funding.')).toBeTruthy();
    expect(screen.queryByText('No activity')).toBeNull();
    expect(screen.queryByText(/no transactions/i)).toBeNull();
  });

  it('does not call an empty incomplete page empty activity', async () => {
    mockSummary.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalance: '1.00',
        heldAmount: '0.00',
        availableAmount: '1.00',
      },
    });
    mockActivity.mockResolvedValue(
      emptyActivity({
        activityStatus: 'unsupported_wallet_activity',
        entries: [],
        nextPageToken: null,
      })
    );
    renderSection();
    await waitFor(() => {
      expect(screen.getByText('Partial wallet history.')).toBeTruthy();
    });
    expect(screen.queryByText('No activity')).toBeNull();
    expect(screen.queryByText(/no transactions/i)).toBeNull();
  });

  it('retries a wallet activity error without inventing rows', async () => {
    mockSummary.mockResolvedValue({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalance: '4.00',
        heldAmount: '0.00',
        availableAmount: '4.00',
      },
    });
    mockActivity
      .mockRejectedValueOnce({
        kind: 'service_unavailable',
        message:
          'Customer wallet is temporarily unavailable. Please try again shortly.',
      })
      .mockResolvedValueOnce(
        emptyActivity({
          entries: [
            {
              entryId: 'e1',
              type: 'manual_credit',
              amount: '4.00',
              createdAt: '2026-12-18T08:00:00.000Z',
              reference: null,
              settledBalanceAfter: '4.00',
              heldAmountAfter: '0.00',
              availableAmountAfter: '4.00',
            },
          ],
        })
      );
    renderSection();
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Retry activity' })
      ).toBeTruthy();
    });
    expect(screen.queryByText('Manual credit')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry activity' }));
    await waitFor(() => {
      expect(screen.getByText('Manual credit')).toBeTruthy();
    });
  });

  it('resets partial history when the customer route changes', async () => {
    mockSummary
      .mockResolvedValueOnce({
        customerId: 'uid-cus-001',
        walletProvisioningState: 'provisioned',
        wallet: {
          currency: 'ZMW',
          settledBalance: '1.00',
          heldAmount: '0.00',
          availableAmount: '1.00',
        },
      })
      .mockResolvedValueOnce({
        customerId: 'uid-cus-002',
        walletProvisioningState: 'provisioned',
        wallet: {
          currency: 'ZMW',
          settledBalance: '2.00',
          heldAmount: '0.00',
          availableAmount: '2.00',
        },
      });
    mockActivity
      .mockResolvedValueOnce(
        emptyActivity({
          activityStatus: 'unsupported_wallet_activity',
          includesTestData: true,
          entries: [
            {
              entryId: 'e1',
              type: 'unsupported',
              amount: null,
              createdAt: null,
              reference: null,
              settledBalanceAfter: null,
              heldAmountAfter: null,
              availableAmountAfter: null,
            },
          ],
        })
      )
      .mockResolvedValueOnce(emptyActivity({ customerId: 'uid-cus-002' }));
    const { rerender } = renderSection('uid-cus-001');
    await waitFor(() => {
      expect(screen.getByText('Partial wallet history.')).toBeTruthy();
    });
    rerender(
      <LiveAdminCustomerWalletSection
        customerId="uid-cus-002"
        sessionKey="sa-1"
      />
    );
    await waitFor(() => {
      expect(screen.getByText('No activity')).toBeTruthy();
    });
    expect(screen.queryByText('Partial wallet history.')).toBeNull();
    expect(screen.queryByText('Includes test funding.')).toBeNull();
  });

  it('retries a wallet summary error without inventing balances', async () => {
    mockSummary
      .mockRejectedValueOnce({
        kind: 'service_unavailable',
        message:
          'Customer wallet is temporarily unavailable. Please try again shortly.',
      })
      .mockResolvedValueOnce({
        customerId: 'uid-cus-001',
        walletProvisioningState: 'provisioned',
        wallet: {
          currency: 'ZMW',
          settledBalance: '1.00',
          heldAmount: '0.00',
          availableAmount: '1.00',
        },
      });
    mockActivity.mockResolvedValue(emptyActivity());
    renderSection();
    await waitFor(() => {
      expect(
        screen.getByText(
          'Customer wallet is temporarily unavailable. Please try again shortly.'
        )
      ).toBeTruthy();
    });
    expect(screen.queryByText('Settled')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry wallet' }));
    await waitFor(() => {
      expect(screen.getAllByText('ZMW 1.00').length).toBeGreaterThan(0);
    });
  });

  it('ignores a stale wallet response after the customer route changes', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockSummary
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockResolvedValueOnce({
        customerId: 'uid-cus-002',
        walletProvisioningState: 'provisioned',
        wallet: {
          currency: 'ZMW',
          settledBalance: '9.00',
          heldAmount: '0.00',
          availableAmount: '9.00',
        },
      });
    mockActivity.mockResolvedValue(
      emptyActivity({ customerId: 'uid-cus-002' })
    );
    const { rerender } = renderSection('uid-cus-001');
    rerender(
      <LiveAdminCustomerWalletSection
        customerId="uid-cus-002"
        sessionKey="sa-1"
      />
    );
    await waitFor(() => {
      expect(screen.getAllByText('ZMW 9.00').length).toBeGreaterThan(0);
    });
    resolveFirst({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalance: '99.00',
        heldAmount: '0.00',
        availableAmount: '99.00',
      },
    });
    await waitFor(() => {
      expect(screen.getAllByText('ZMW 9.00').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('ZMW 99.00')).toBeNull();
  });
});
