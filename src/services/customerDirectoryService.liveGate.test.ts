import { describe, expect, it } from 'vitest';
import { LIVE_SUPER_ADMIN_MOCK_CUSTOMERS_BLOCKED_MESSAGE } from '../auth/liveSuperAdminSession';
import {
  CustomerDirectoryUnavailableError,
  customerDirectoryService,
  isCustomerDirectoryUnavailableError,
} from './customerDirectoryService';

const liveSa = { role: 'super_admin' as const, authSource: 'firebase' as const };
const demoSa = { role: 'super_admin' as const, authSource: 'local' as const };
const liveOwner = {
  role: 'business_owner' as const,
  authSource: 'firebase' as const,
};

const emptyFilters = {
  search: '',
  quickFilter: 'ALL' as const,
  accountStatus: 'ALL' as const,
  requestState: 'ALL' as const,
  withdrawalState: 'ALL' as const,
  fromDate: '',
  toDate: '',
};

describe('customerDirectoryService live Super Admin gate', () => {
  it('throws unavailable for list/get/search/export/summary — not empty directory', () => {
    expect(() => customerDirectoryService.listCustomers(liveSa)).toThrow(
      CustomerDirectoryUnavailableError
    );
    expect(() => customerDirectoryService.getCustomerSummary(liveSa)).toThrow(
      CustomerDirectoryUnavailableError
    );
    expect(() =>
      customerDirectoryService.searchCustomers(
        emptyFilters,
        { field: 'registeredDateIso', direction: 'desc' },
        liveSa
      )
    ).toThrow(CustomerDirectoryUnavailableError);
    expect(() =>
      customerDirectoryService.getCustomersForExport(
        emptyFilters,
        { field: 'name', direction: 'asc' },
        liveSa
      )
    ).toThrow(CustomerDirectoryUnavailableError);
    expect(() =>
      customerDirectoryService.getCustomerById('TB-CUS-001021', liveSa)
    ).toThrow(CustomerDirectoryUnavailableError);
    expect(() =>
      customerDirectoryService.getCustomerProfile('TB-CUS-001021', liveSa)
    ).toThrow(CustomerDirectoryUnavailableError);
    expect(() =>
      customerDirectoryService.getCustomerRegisteredPhone(
        'TB-CUS-001021',
        undefined,
        liveSa
      )
    ).toThrow(CustomerDirectoryUnavailableError);

    try {
      customerDirectoryService.listCustomers(liveSa);
    } catch (err) {
      expect(isCustomerDirectoryUnavailableError(err)).toBe(true);
      expect((err as Error).message).toBe(
        LIVE_SUPER_ADMIN_MOCK_CUSTOMERS_BLOCKED_MESSAGE
      );
      expect(Array.isArray(err)).toBe(false);
    }
  });

  it('preserves demo Super Admin directory reads', () => {
    const list = customerDirectoryService.listCustomers(demoSa);
    expect(list.length).toBeGreaterThan(0);
    const summary = customerDirectoryService.getCustomerSummary(demoSa);
    expect(summary.totalCustomers).toBe(list.length);
    expect(
      customerDirectoryService.getCustomerById(list[0].id, demoSa)
    ).toBeTruthy();
    const profile = customerDirectoryService.getCustomerProfile(
      list[0].id,
      demoSa
    );
    expect(profile?.customer.id).toBe(list[0].id);
  });

  it('does not gate Owner/BA Firebase sessions at this Super Admin boundary', () => {
    expect(customerDirectoryService.listCustomers(liveOwner).length).toBeGreaterThan(
      0
    );
  });

  it('blocks audit mutation for live Super Admin', () => {
    expect(() =>
      customerDirectoryService.logAuditEvent(
        {
          action: 'test',
          actor: 'Admin',
          reason: 'x',
          customerId: 'TB-CUS-001021',
          customerName: 'Demo',
        },
        liveSa
      )
    ).toThrow(CustomerDirectoryUnavailableError);
  });
});
