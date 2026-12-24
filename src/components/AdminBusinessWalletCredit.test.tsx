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

  it('rejects empty, zero, negative, extra-decimal, invalid, and over-limit amounts', async () => {
    render(<AdminBusinessWalletCredit businessId="TB-BIZ-000001"
      businessName="Acme" onCredited={vi.fn().mockResolvedValue(true)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Credit wallet' }));
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Manual funding' },
    });

    const form = screen.getByRole('button', { name: 'Review credit' }).closest('form');
    fireEvent.submit(form!);
    expect(screen.getByRole('alert').textContent).toMatch(/amount/i);

    const cases = ['0', '0.00', '-1', '1.234', 'abc', '5000.01'];
    for (const value of cases) {
      fireEvent.change(screen.getByLabelText('Amount (ZMW)'), {
        target: { value },
      });
      fireEvent.submit(form!);
      expect(screen.getByRole('alert')).toBeTruthy();
      expect(credit).not.toHaveBeenCalled();
    }
  });

  it('requires a reason and accepts the ZMW 5,000.00 boundary', async () => {
    render(<AdminBusinessWalletCredit businessId="TB-BIZ-000001"
      businessName="Acme" onCredited={vi.fn().mockResolvedValue(true)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Credit wallet' }));
    fireEvent.change(screen.getByLabelText('Amount (ZMW)'), {
      target: { value: '5000.00' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: 'Review credit' }).closest('form')!
    );
    expect(screen.getByRole('alert').textContent).toMatch(/reason/i);
    expect(credit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Boundary funding' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review credit' }));
    expect(screen.getByText('ZMW 5000.00')).toBeTruthy();
    expect(document.body.textContent).toContain('Acme');
    expect(document.body.textContent).toContain('TB-BIZ-000001');
  });

  it('does not submit when confirmation is cancelled or edited', async () => {
    render(<AdminBusinessWalletCredit businessId="TB-BIZ-000001"
      businessName="Acme" onCredited={vi.fn().mockResolvedValue(true)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Credit wallet' }));
    fireEvent.change(screen.getByLabelText('Amount (ZMW)'), {
      target: { value: '10' },
    });
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Manual funding' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review credit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(credit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Review credit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(credit).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Credit wallet' })).toBeTruthy();
  });

  it('prevents duplicate confirmation while a credit is in flight', async () => {
    let resolveCredit: ((value: unknown) => void) | undefined;
    credit.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCredit = resolve;
        })
    );
    render(<AdminBusinessWalletCredit businessId="TB-BIZ-000001"
      businessName="Acme" onCredited={vi.fn().mockResolvedValue(true)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Credit wallet' }));
    fireEvent.change(screen.getByLabelText('Amount (ZMW)'), {
      target: { value: '10' },
    });
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Manual funding' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review credit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm credit' }));
    fireEvent.click(screen.getByRole('button', { name: /Crediting/i }));
    expect(credit).toHaveBeenCalledTimes(1);
    resolveCredit?.({
      created: true,
      amount: '10.00',
      availableBalance: '10.00',
      ledgerEntryId: 'ledger-3',
    });
    await waitFor(() => expect(screen.getByRole('status').textContent)
      .toContain('ledger-3'));
  });

  it('keeps a recorded credit from inviting a duplicate after refresh failure', async () => {
    credit.mockResolvedValue({
      created: true,
      amount: '10.00',
      availableBalance: '10.00',
      ledgerEntryId: 'ledger-4',
    });
    render(<AdminBusinessWalletCredit businessId="TB-BIZ-000001"
      businessName="Acme" onCredited={vi.fn().mockResolvedValue(false)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Credit wallet' }));
    fireEvent.change(screen.getByLabelText('Amount (ZMW)'), {
      target: { value: '10' },
    });
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Manual funding' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review credit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm credit' }));
    await waitFor(() => expect(screen.getByRole('status').textContent)
      .toContain('ledger-4'));
    expect(screen.getByText(/credit was recorded/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Confirm credit' })).toBeNull();
    expect(credit).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(credit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Confirm credit' })).toBeNull();
  });

  it('resets credit form and confirmation when the Business identity changes', async () => {
    const refresh = vi.fn().mockResolvedValue(true);
    const { rerender } = render(
      <AdminBusinessWalletCredit
        key="TB-BIZ-000001"
        businessId="TB-BIZ-000001"
        businessName="Acme"
        onCredited={refresh}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Credit wallet' }));
    fireEvent.change(screen.getByLabelText('Amount (ZMW)'), {
      target: { value: '10' },
    });
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Manual funding' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review credit' }));
    expect(screen.getByRole('button', { name: 'Confirm credit' })).toBeTruthy();

    rerender(
      <AdminBusinessWalletCredit
        key="TB-BIZ-000002"
        businessId="TB-BIZ-000002"
        businessName="Beta"
        onCredited={refresh}
      />
    );
    expect(screen.queryByRole('button', { name: 'Confirm credit' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Credit wallet' })).toBeTruthy();
    expect(screen.queryByText('TB-BIZ-000001')).toBeNull();
  });
});
