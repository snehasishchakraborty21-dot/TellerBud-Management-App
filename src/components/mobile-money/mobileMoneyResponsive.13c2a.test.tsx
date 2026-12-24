/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { BusinessOwnerMobileMoneyFilterBar } from './BusinessOwnerMobileMoneyFilterBar';
import { BusinessOwnerMobileMoneyTable } from './BusinessOwnerMobileMoneyTable';
import type { MobileMoneyTransaction } from '../../types/mobileMoney';

function sampleTx(
  overrides: Partial<MobileMoneyTransaction> = {}
): MobileMoneyTransaction {
  return {
    id: 'MMT-RESP-01',
    reference: 'TB-TXN-9089-LT',
    serviceChannel: 'Walk-In',
    transactionType: 'Liquidity Transfer',
    vendor: 'INDO',
    isRegisteredCustomer: true,
    customerId: 'TB-CUS-001024',
    customerName: 'Kelvin Phiri Float Fund With A Very Long Display Name',
    customerPhone: '+260 97 234 5678',
    agentId: 'TB-AGT-1024',
    agentName: 'Kelvin Phiri',
    agentPhone: '+260 97 234 5678',
    businessId: 'BIZ-LUS-001',
    businessName: 'Lusaka Central Express Agency Long Trading Name',
    amount: 15000,
    reservationCharge: 0,
    otherCharges: 0,
    customerTotal: 15000,
    principalProcessingMethod: 'Cash',
    customerConfirmationStatus: 'Not Required',
    agentConfirmationStatus: 'Confirmed',
    status: 'Completed',
    formattedDate: '25 Dec 2026, 11:35',
    postedAt: '2026-12-25T11:35:00+02:00',
    ...overrides,
  } as MobileMoneyTransaction;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('STEP 13C.2A Mobile Money responsive presentation', () => {
  it('keeps date labels, full-width inputs and action buttons in a wrapping layout', () => {
    const { container } = render(
      <BusinessOwnerMobileMoneyFilterBar
        dateFrom="2026-12-25"
        dateTo="2026-12-25"
        onDateRangeChange={vi.fn()}
        onExport={vi.fn()}
        onRefresh={vi.fn()}
      />
    );

    const fromInput = screen.getByLabelText('From Date (dd-mm-yyyy)');
    const toInput = screen.getByLabelText('To Date (dd-mm-yyyy)');
    expect(fromInput.className).toContain('w-full');
    expect(toInput.className).toContain('w-full');
    expect(fromInput.className).toContain('h-11');
    expect(fromInput.className).toContain('xl:h-[36px]');
    expect(fromInput.className).not.toContain('lg:h-[36px]');
    expect(screen.getByText('From Date')).toBeTruthy();
    expect(screen.getByText('To Date')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Export transactions to Excel' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Clear Date Range' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Refresh transactions' })).toBeTruthy();
    expect(container.querySelector('.flex.flex-col.gap-3')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Open From Date calendar' }).className
    ).toContain('h-11');
  });

  it('renders mobile transaction cards with Liquidity Transfer and Soon commission', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );

    render(
      <BusinessOwnerMobileMoneyTable
        transactions={[
          sampleTx(),
          sampleTx({
            id: 'MMT-RESP-02',
            reference: 'TB-TXN-9082',
            transactionType: 'Deposit',
            isRegisteredCustomer: false,
            customerId: undefined,
            customerName: 'Walk-In Customer',
            amount: 250.5,
          }),
        ]}
        isLoading={false}
        sortField="postedAt"
        sortDirection="desc"
        onSort={vi.fn()}
        onRowClick={vi.fn()}
      />
    );

    expect(screen.getByText('TB-TXN-9089-LT')).toBeTruthy();
    expect(screen.getByText('Liquidity Transfer')).toBeTruthy();
    expect(
      screen.getByText('Kelvin Phiri Float Fund With A Very Long Display Name')
    ).toBeTruthy();
    expect(screen.getByText('No TB ID')).toBeTruthy();
    expect(screen.getAllByLabelText('Commission, Soon').length).toBe(2);
    expect(screen.getAllByText('Coming Soon').length).toBe(2);
    expect(screen.getByRole('button', { name: 'View transaction TB-TXN-9089-LT' })).toBeTruthy();
    expect(document.querySelector('table.business-mobile-money-table')).toBeNull();
    expect(document.getElementById('bo-tx-card-TB-TXN-9089-LT')).toBeTruthy();
    const list = screen.getByRole('region', { name: 'Mobile Money Transactions List' });
    expect(list.className).toContain('overflow-x-hidden');
    expect(list.className).not.toContain('overflow-y-auto');
  });

  it('keeps the desktop table when the viewport is wide', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('1280'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );

    render(
      <BusinessOwnerMobileMoneyTable
        transactions={[sampleTx({ transactionType: 'Purchase', reference: 'TB-TXN-9085' })]}
        isLoading={false}
        sortField="postedAt"
        sortDirection="desc"
        onSort={vi.fn()}
        onRowClick={vi.fn()}
      />
    );

    expect(document.querySelector('table.business-mobile-money-table')).toBeTruthy();
    expect(document.getElementById('bo-tx-card-TB-TXN-9085')).toBeNull();
    expect(screen.getByText('Purchase')).toBeTruthy();
    expect(screen.getByLabelText('Commission, Soon')).toBeTruthy();
  });
});

describe('STEP 13C.2B desktop table containment', () => {
  it('allocates enough width for Liquidity Transfer, Commission and Balance headings', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('1280'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );

    render(
      <BusinessOwnerMobileMoneyTable
        transactions={[
          sampleTx({
            customerName:
              'Kelvin Phiri Float Fund With A Very Long Display Name',
          }),
        ]}
        isLoading={false}
        sortField="postedAt"
        sortDirection="desc"
        onSort={vi.fn()}
        onRowClick={vi.fn()}
      />
    );

    const table = document.querySelector('table.business-mobile-money-table');
    expect(table?.className).toContain('min-w-[960px]');
    expect(table?.className).not.toContain('min-w-[1080px]');
    const columns = Array.from(table?.querySelectorAll('col') || []);
    expect(columns[2]?.getAttribute('style')).toContain('12.5%');
    expect(columns[3]?.getAttribute('style')).toContain('8.5%');
    expect(columns[4]?.getAttribute('style')).toContain('12.5%');
    expect(columns[5]?.getAttribute('style')).toContain('9%');
    expect(columns[6]?.getAttribute('style')).toContain('10%');
    expect(columns[7]?.getAttribute('style')).toContain('11%');
    expect(columns[8]?.getAttribute('style')).toContain('9.5%');
    expect(columns[9]?.getAttribute('style')).toContain('8%');
    expect(screen.getByText('Liquidity Transfer')).toBeTruthy();
    expect(screen.getByText('Commission')).toBeTruthy();
    expect(screen.getByText('Balance (ZMW)')).toBeTruthy();
    expect(screen.getByText('Action')).toBeTruthy();
    const commissionHead = screen.getByText('Commission').closest('th');
    expect(commissionHead?.firstElementChild?.className).toContain('flex-wrap');
    expect(commissionHead?.querySelector('svg')).toBeTruthy();
    expect(
      screen.getByTitle('Kelvin Phiri Float Fund With A Very Long Display Name')
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'View transaction TB-TXN-9089-LT' })
    ).toBeTruthy();
  });
});
