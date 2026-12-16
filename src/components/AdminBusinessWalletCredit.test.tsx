/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const credit = vi.hoisted(() => vi.fn());
vi.mock('../services/adminBusinessWalletCreditService', () => ({
  creditBusinessWalletManually: credit,
}));

import { AdminBusinessWalletCredit } from './AdminBusinessWalletCredit';

afterEach(() => {
  cleanup();
  credit.mockReset();
});

describe('Super Admin business wallet manual credit', () => {
  it('validates, confirms, and shows only a persisted receipt', async () => {
    const refresh = vi.fn().mockResolvedValue(true);
    credit.mockResolvedValue({
      created: true,
      amount: '20.00',
      availableBalance: '120.00',
      ledgerEntryId: 'ledger-1',
    });
    render(<AdminBusinessWalletCredit businessId="TB-BIZ-000001"
      businessName="Acme" onCredited={refresh} />);
    fireEvent.click(screen.getByRole('button', { name: 'Credit wallet' }));
    fireEvent.change(screen.getByLabelText('Amount (ZMW)'), {
      target: { value: '5000.01' },
    });
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Manual funding' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review credit' }));
    expect(screen.getByRole('alert').textContent).toContain('maximum');
    expect(credit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Amount (ZMW)'), {
      target: { value: '20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review credit' }));
    expect(screen.getByText('ZMW 20.00').parentElement?.textContent)
      .toContain('TB-BIZ-000001');
    fireEvent.click(screen.getByRole('button', { name: 'Confirm credit' }));
    await waitFor(() => expect(screen.getByRole('status').textContent)
      .toContain('ledger-1'));
    expect(credit).toHaveBeenCalledWith(expect.objectContaining({
      businessId: 'TB-BIZ-000001',
      amount: '20.00',
      reason: 'Manual funding',
      idempotencyKey: expect.any(String),
    }));
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('reuses its key on an uncertain result retry', async () => {
    credit.mockRejectedValueOnce(new Error('Network error')).mockResolvedValueOnce({
      created: false, amount: '5.00', availableBalance: '5.00',
      ledgerEntryId: 'ledger-2',
    });
    render(<AdminBusinessWalletCredit businessId="TB-BIZ-000001"
      businessName="Acme" onCredited={vi.fn().mockResolvedValue(true)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Credit wallet' }));
    fireEvent.change(screen.getByLabelText('Amount (ZMW)'), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Manual funding' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review credit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm credit' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent)
      .toContain('Network error'));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm credit' }));
    await waitFor(() => expect(screen.getByRole('status').textContent)
      .toContain('ledger-2'));
    expect(credit.mock.calls[0][0].idempotencyKey)
      .toBe(credit.mock.calls[1][0].idempotencyKey);
  });
});
