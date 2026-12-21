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
import { MemoryRouter } from 'react-router-dom';

const mockWalletForRole = vi.fn();
const mockLogout = vi.fn();

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as string,
    authSource: 'firebase' as const,
    uid: 'owner-uid',
    businessId: 'TB-BIZ-000001',
    businessName: 'Live Agency',
    accountStatus: 'Active',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: authState.currentUser,
    logout: mockLogout,
  }),
}));

vi.mock('../../services/sharedBusinessWalletSummaryService', () => ({
  getSharedBusinessWalletSummaryForRole: (...args: unknown[]) =>
    mockWalletForRole(...args),
}));

import { LiveSharedGlobalWalletOverview } from './LiveSharedGlobalWalletOverview';
import { LiveSharedWalletDashboardCard } from './LiveSharedWalletDashboardCard';

const BUSINESS_A = {
  walletProvisioningState: 'provisioned' as const,
  wallet: {
    currency: 'ZMW' as const,
    settledBalanceNgwee: 150000,
    heldBalanceNgwee: 20000,
    availableBalanceNgwee: 130000,
  },
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'business_owner',
    authSource: 'firebase',
    uid: 'owner-uid',
    businessId: 'TB-BIZ-000001',
    businessName: 'Live Agency',
    accountStatus: 'Active',
  };
  mockWalletForRole.mockResolvedValue(BUSINESS_A);
});

describe('LiveSharedGlobalWalletOverview', () => {
  it('shows a compact loading state without a zero balance', async () => {
    let resolveWallet: (value: unknown) => void = () => undefined;
    mockWalletForRole.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveWallet = resolve;
        })
    );
    render(<LiveSharedGlobalWalletOverview />);
    expect(screen.getByText(/Loading wallet/i)).toBeTruthy();
    expect(screen.queryByText('ZMW 0.00')).toBeNull();
    resolveWallet(BUSINESS_A);
    await waitFor(() => expect(screen.getByText('ZMW 1,300.00')).toBeTruthy());
  });

  it('shows genuine zero balances', async () => {
    mockWalletForRole.mockResolvedValue({
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalanceNgwee: 0,
        heldBalanceNgwee: 0,
        availableBalanceNgwee: 0,
      },
    });
    render(<LiveSharedGlobalWalletOverview />);
    await waitFor(() => {
      expect(screen.getAllByText('ZMW 0.00').length).toBe(3);
    });
    expect(screen.queryByText(/unavailable/i)).toBeNull();
    expect(screen.getByRole('button', { name: /Refresh wallet balances/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('shows not provisioned and unavailable states', async () => {
    mockWalletForRole.mockResolvedValueOnce({
      walletProvisioningState: 'not_provisioned',
      wallet: null,
    });
    const { rerender } = render(<LiveSharedGlobalWalletOverview />);
    await waitFor(() => {
      expect(screen.getByText('Wallet not provisioned')).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /Refresh wallet balances/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.queryByText('ZMW 0.00')).toBeNull();

    mockWalletForRole.mockResolvedValueOnce({
      walletProvisioningState: 'unavailable',
      wallet: null,
    });
    authState.currentUser = {
      ...authState.currentUser,
      uid: 'owner-uid-2',
    };
    rerender(<LiveSharedGlobalWalletOverview />);
    await waitFor(() => {
      expect(screen.getByText('Wallet unavailable')).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Refresh wallet balances/i })
    ).toBeNull();
    expect(screen.queryByText('ZMW 1,300.00')).toBeNull();
    expect(screen.queryByText('ZMW 0.00')).toBeNull();
  });

  it('shows a connection error with one Retry and no Refresh', async () => {
    mockWalletForRole.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Wallet summary is temporarily unavailable.',
    });
    render(<LiveSharedGlobalWalletOverview />);
    await waitFor(() => {
      expect(
        screen.getByText('Wallet summary is temporarily unavailable.')
      ).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Refresh wallet balances/i })
    ).toBeNull();
    expect(screen.queryByText('ZMW 0.00')).toBeNull();
  });

  it('shows large amounts and supports refresh', async () => {
    mockWalletForRole.mockResolvedValue({
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalanceNgwee: 125000000,
        heldBalanceNgwee: 0,
        availableBalanceNgwee: 125000000,
      },
    });
    render(<LiveSharedGlobalWalletOverview />);
    await waitFor(() => {
      expect(screen.getAllByText('ZMW 1,250,000.00').length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getByRole('button', { name: /Refresh wallet balances/i }));
    await waitFor(() => expect(mockWalletForRole).toHaveBeenCalledTimes(2));
    expect(document.getElementById('global-wallet-available-card')?.className).toContain(
      'bg-[#001A41]'
    );
    expect(screen.queryByRole('heading', { name: /Global Wallet/i })).toBeNull();
  });

  it('renders exceptionally large valid amounts without truncation', async () => {
    mockWalletForRole.mockResolvedValue({
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalanceNgwee: 12500000099,
        heldBalanceNgwee: 0,
        availableBalanceNgwee: 12500000099,
      },
    });
    render(<LiveSharedGlobalWalletOverview />);
    await waitFor(() => {
      expect(screen.getAllByText('ZMW 125,000,000.99').length).toBeGreaterThan(0);
    });
    expect(document.body.innerHTML).not.toMatch(/truncate|text-ellipsis/);
  });

  it('clears a previous Business balance when identity changes', async () => {
    const { rerender } = render(<LiveSharedGlobalWalletOverview />);
    await waitFor(() => expect(screen.getByText('ZMW 1,300.00')).toBeTruthy());

    let resolveNext: (value: unknown) => void = () => undefined;
    mockWalletForRole.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveNext = resolve;
        })
    );
    authState.currentUser = {
      ...authState.currentUser,
      businessId: 'TB-BIZ-000002',
    };
    rerender(<LiveSharedGlobalWalletOverview />);
    expect(screen.queryByText('ZMW 1,300.00')).toBeNull();
    resolveNext({
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalanceNgwee: 80000,
        heldBalanceNgwee: 5000,
        availableBalanceNgwee: 75000,
      },
    });
    await waitFor(() => expect(screen.getByText('ZMW 750.00')).toBeTruthy());
  });

  it('ignores a stale response after logout', async () => {
    let resolveWallet: (value: unknown) => void = () => undefined;
    mockWalletForRole.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveWallet = resolve;
        })
    );
    const { rerender } = render(<LiveSharedGlobalWalletOverview />);
    authState.currentUser = {
      ...authState.currentUser,
      role: '',
      uid: '',
      businessId: '',
      businessName: '',
    };
    rerender(<LiveSharedGlobalWalletOverview />);
    resolveWallet(BUSINESS_A);
    await waitFor(() => {
      expect(screen.queryByText('ZMW 1,300.00')).toBeNull();
    });
  });

  it('clears balances and follows session recovery on authorization failure', async () => {
    mockWalletForRole.mockRejectedValue({
      kind: 'permission',
      message: 'This account is not authorised to view the Shared Global Wallet.',
      code: 'permission-denied',
    });
    render(<LiveSharedGlobalWalletOverview />);
    await waitFor(() => {
      expect(mockLogout).toHaveBeenCalled();
    });
    expect(screen.queryByText('ZMW 1,300.00')).toBeNull();
    expect(screen.queryByText('ZMW 0.00')).toBeNull();
  });

  it('prevents duplicate concurrent refresh requests', async () => {
    let resolveWallet: (value: unknown) => void = () => undefined;
    mockWalletForRole.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveWallet = resolve;
        })
    );
    render(<LiveSharedGlobalWalletOverview />);
    fireEvent.click(screen.getByRole('button', { name: /Refresh wallet balances/i }));
    expect(mockWalletForRole).toHaveBeenCalledTimes(1);
    resolveWallet(BUSINESS_A);
    await waitFor(() => expect(screen.getByText('ZMW 1,300.00')).toBeTruthy());
  });

  it('issues a follow-up wallet request when refresh arrives during an in-flight load', async () => {
    const resolvers: Array<(value: unknown) => void> = [];
    mockWalletForRole.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve);
        })
    );
    const { rerender } = render(
      <MemoryRouter>
        <LiveSharedWalletDashboardCard refreshNonce={0} />
      </MemoryRouter>
    );
    expect(mockWalletForRole).toHaveBeenCalledTimes(1);
    rerender(
      <MemoryRouter>
        <LiveSharedWalletDashboardCard refreshNonce={1} />
      </MemoryRouter>
    );
    resolvers[0](BUSINESS_A);
    await waitFor(() => expect(mockWalletForRole).toHaveBeenCalledTimes(2));
    resolvers[1]({
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalanceNgwee: 160000,
        heldBalanceNgwee: 10000,
        availableBalanceNgwee: 150000,
      },
    });
    await waitFor(() => expect(screen.getByText('ZMW 1,500.00')).toBeTruthy());
  });

  it('does not logout a newer session when a previous wallet request fails authorization', async () => {
    let rejectFirst: (reason?: unknown) => void = () => undefined;
    mockWalletForRole.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectFirst = reject;
        })
    );
    const { rerender } = render(<LiveSharedGlobalWalletOverview />);
    mockWalletForRole.mockResolvedValueOnce({
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalanceNgwee: 80000,
        heldBalanceNgwee: 5000,
        availableBalanceNgwee: 75000,
      },
    });
    authState.currentUser = {
      ...authState.currentUser,
      uid: 'owner-uid-next',
      businessId: 'TB-BIZ-000002',
    };
    rerender(<LiveSharedGlobalWalletOverview />);
    rejectFirst({
      kind: 'permission',
      message: 'This account is not authorised to view the Shared Global Wallet.',
      code: 'permission-denied',
    });
    await waitFor(() => expect(screen.getByText('ZMW 750.00')).toBeTruthy());
    expect(mockLogout).not.toHaveBeenCalled();
    expect(screen.queryByText('ZMW 1,300.00')).toBeNull();
  });
});

describe('LiveSharedWalletDashboardCard', () => {
  it('shows the available balance and keeps dashboard navigation available', async () => {
    render(
      <MemoryRouter>
        <LiveSharedWalletDashboardCard />
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByText('ZMW 1,300.00')).toBeTruthy());
    expect(screen.getByText('Global Wallet Balance')).toBeTruthy();
    expect(screen.queryByText(/145,?900/)).toBeNull();
    fireEvent.click(screen.getByText('Global Wallet Balance'));
  });

  it('keeps a compact error with Retry and never substitutes zero', async () => {
    mockWalletForRole.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Wallet summary is temporarily unavailable.',
    });
    render(
      <MemoryRouter>
        <LiveSharedWalletDashboardCard />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByText('Wallet summary is temporarily unavailable.')
      ).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    expect(screen.queryByText('ZMW 0.00')).toBeNull();
  });
});
