import {
  LIVE_SUPER_ADMIN_MOCK_CUSTOMERS_BLOCKED_MESSAGE,
  refuseLiveSuperAdminMockCustomersRead,
} from '../auth/liveSuperAdminSession';
import type { AuthenticatedUser } from '../types/auth';
import type {
  CustomerFilters,
  CustomerRecord,
  CustomerSortDirection,
  CustomerSortField,
  CustomerSummary,
} from '../types/customer';
import type { CustomerProfileData } from '../types/customerProfile';
import {
  MOCK_REGISTERED_CUSTOMERS,
  filterAndSortCustomers,
  getCustomerById as getMockCustomerById,
  getCustomerRegisteredPhone as getMockCustomerRegisteredPhone,
  getCustomerSummary as getMockCustomerSummary,
} from '../data/mockCustomerData';
import {
  getCustomerProfileData as getMockCustomerProfileData,
  getCustomerRequestsList as getMockCustomerRequestsList,
  getCustomerTransactionsList as getMockCustomerTransactionsList,
  logCustomerAuditEvent as logMockCustomerAuditEvent,
} from '../data/mockCustomerProfileData';
import type { CustomerAuditEvent } from '../types/customerProfile';
import type { PickupRequest } from '../types/admin';
import type { MobileMoneyTransaction } from '../types/mobileMoney';

export type CustomerDirectorySession =
  | Pick<AuthenticatedUser, 'role' | 'authSource'>
  | null
  | undefined;

/** Thrown when live Firebase Super Admin hits mock Customer directory accessors. */
export class CustomerDirectoryUnavailableError extends Error {
  readonly blocked = true as const;
  readonly code = 'customer_directory_unavailable' as const;

  constructor(
    message: string = LIVE_SUPER_ADMIN_MOCK_CUSTOMERS_BLOCKED_MESSAGE
  ) {
    super(message);
    this.name = 'CustomerDirectoryUnavailableError';
  }
}

function assertReadable(session: CustomerDirectorySession): void {
  const blocked = refuseLiveSuperAdminMockCustomersRead(session);
  if (blocked) {
    throw new CustomerDirectoryUnavailableError(blocked.error);
  }
}

export function isCustomerDirectoryUnavailableError(
  err: unknown
): err is CustomerDirectoryUnavailableError {
  return (
    err instanceof CustomerDirectoryUnavailableError ||
    (!!err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code?: string }).code === 'customer_directory_unavailable')
  );
}

/**
 * Prototype Customer directory accessors.
 * Live Firebase Super Admin sessions are refused — never return [] / null as
 * if the directory were empty or the customer missing.
 * Does not call walletCreditService or Customer-app callables.
 */
class CustomerDirectoryService {
  listCustomers(session?: CustomerDirectorySession): CustomerRecord[] {
    assertReadable(session);
    return [...MOCK_REGISTERED_CUSTOMERS];
  }

  getCustomerSummary(session?: CustomerDirectorySession): CustomerSummary {
    assertReadable(session);
    return getMockCustomerSummary(MOCK_REGISTERED_CUSTOMERS);
  }

  searchCustomers(
    filters: CustomerFilters,
    sort: { field: CustomerSortField; direction: CustomerSortDirection },
    session?: CustomerDirectorySession
  ): CustomerRecord[] {
    assertReadable(session);
    return filterAndSortCustomers(MOCK_REGISTERED_CUSTOMERS, filters, sort);
  }

  /** Rows for CSV/Excel export — blocked in live SA (never empty “success”). */
  getCustomersForExport(
    filters: CustomerFilters,
    sort: { field: CustomerSortField; direction: CustomerSortDirection },
    session?: CustomerDirectorySession
  ): CustomerRecord[] {
    return this.searchCustomers(filters, sort, session);
  }

  getCustomerById(
    id: string,
    session?: CustomerDirectorySession
  ): CustomerRecord | undefined {
    assertReadable(session);
    return getMockCustomerById(id);
  }

  getCustomerProfile(
    customerId: string,
    session?: CustomerDirectorySession
  ): CustomerProfileData | null {
    assertReadable(session);
    return getMockCustomerProfileData(customerId);
  }

  getCustomerRequests(
    customer: CustomerRecord,
    session?: CustomerDirectorySession
  ): PickupRequest[] {
    assertReadable(session);
    return getMockCustomerRequestsList(customer);
  }

  getCustomerTransactions(
    customer: CustomerRecord,
    session?: CustomerDirectorySession
  ): MobileMoneyTransaction[] {
    assertReadable(session);
    return getMockCustomerTransactionsList(customer);
  }

  getCustomerRegisteredPhone(
    customerId: string,
    customerName?: string,
    session?: CustomerDirectorySession
  ): string {
    assertReadable(session);
    return getMockCustomerRegisteredPhone(customerId, customerName);
  }

  logAuditEvent(
    event: Omit<CustomerAuditEvent, 'id' | 'timestamp'>,
    session?: CustomerDirectorySession
  ): CustomerAuditEvent {
    assertReadable(session);
    return logMockCustomerAuditEvent(event);
  }
}

export const customerDirectoryService = new CustomerDirectoryService();
