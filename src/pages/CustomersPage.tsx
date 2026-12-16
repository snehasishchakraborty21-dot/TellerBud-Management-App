import React, { useState, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CustomerSummary,
  CustomerFilters,
  CustomerQuickFilter,
  CustomerSortField,
  CustomerSortDirection,
  CustomerAccountStatus,
} from '../types/customer';
import { CustomerSummaryCards } from '../components/customers/CustomerSummaryCards';
import { CustomerFilterBar } from '../components/customers/CustomerFilterBar';
import { CustomerTable } from '../components/customers/CustomerTable';
import { CustomerPagination } from '../components/customers/CustomerPagination';
import { LiveAdminCustomersDirectory } from '../components/customers/LiveAdminCustomersDirectory';
import { useAuth } from '../context/AuthContext';
import { isLiveFirebaseSuperAdminSession } from '../auth/liveSuperAdminSession';
import { customerDirectoryService } from '../services/customerDirectoryService';

const EMPTY_SUMMARY: CustomerSummary = {
  totalCustomers: 0,
  activeAccounts: 0,
  activeRequests: 0,
  pendingWithdrawals: 0,
  recoverySupport: 0,
};

const DemoCustomersPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState<CustomerFilters>({
    search: '',
    quickFilter: (searchParams.get('quickFilter') as CustomerQuickFilter) || 'ALL',
    accountStatus: (searchParams.get('status') as CustomerAccountStatus | 'ALL') || 'ALL',
    requestState: (searchParams.get('requestState') as 'ALL' | 'HAS_ACTIVE' | 'NO_ACTIVE') || 'ALL',
    withdrawalState: (searchParams.get('withdrawalState') as 'ALL' | 'HAS_PENDING' | 'NO_PENDING') || 'ALL',
    fromDate: searchParams.get('fromDate') || '',
    toDate: searchParams.get('toDate') || '',
  });

  const [sortField, setSortField] = useState<CustomerSortField>('registeredDateIso');
  const [sortDirection, setSortDirection] = useState<CustomerSortDirection>('desc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [loading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error] = useState<string | null>(null);

  const session = currentUser
    ? { role: currentUser.role, authSource: currentUser.authSource }
    : null;

  const summary: CustomerSummary = useMemo(() => {
    try {
      return customerDirectoryService.getCustomerSummary(session);
    } catch {
      return EMPTY_SUMMARY;
    }
  }, [session?.role, session?.authSource]);

  const filteredCustomers = useMemo(() => {
    try {
      return customerDirectoryService.searchCustomers(
        filters,
        { field: sortField, direction: sortDirection },
        session
      );
    } catch {
      return [];
    }
  }, [filters, sortField, sortDirection, session?.role, session?.authSource]);

  const paginatedCustomers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCustomers.slice(start, start + pageSize);
  }, [filteredCustomers, currentPage, pageSize]);

  const isFiltered = useMemo(() => {
    return (
      filters.quickFilter !== 'ALL' ||
      filters.accountStatus !== 'ALL' ||
      filters.requestState !== 'ALL' ||
      filters.withdrawalState !== 'ALL' ||
      Boolean(filters.fromDate) ||
      Boolean(filters.toDate)
    );
  }, [filters]);

  const updateUrlParams = useCallback((newFilters: CustomerFilters) => {
    const params = new URLSearchParams();
    if (newFilters.quickFilter !== 'ALL') params.set('quickFilter', newFilters.quickFilter);
    if (newFilters.accountStatus !== 'ALL') params.set('status', newFilters.accountStatus);
    if (newFilters.requestState !== 'ALL') params.set('requestState', newFilters.requestState);
    if (newFilters.withdrawalState !== 'ALL') params.set('withdrawalState', newFilters.withdrawalState);
    if (newFilters.fromDate) params.set('fromDate', newFilters.fromDate);
    if (newFilters.toDate) params.set('toDate', newFilters.toDate);
    setSearchParams(params, { replace: true });
  }, [setSearchParams]);

  const handleFilterChange = <K extends keyof CustomerFilters>(
    key: K,
    value: CustomerFilters[K]
  ) => {
    setFilters((prev) => {
      const updated = { ...prev, [key]: value };
      updateUrlParams(updated);
      return updated;
    });
    setCurrentPage(1);
  };

  const handleSelectQuickFilter = (quickFilter: CustomerQuickFilter) => {
    setFilters((prev) => {
      const newFilter = prev.quickFilter === quickFilter && quickFilter !== 'ALL' ? 'ALL' : quickFilter;
      const updated = { ...prev, quickFilter: newFilter };
      updateUrlParams(updated);
      return updated;
    });
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    const reset: CustomerFilters = {
      search: '',
      quickFilter: 'ALL',
      accountStatus: 'ALL',
      requestState: 'ALL',
      withdrawalState: 'ALL',
      fromDate: '',
      toDate: '',
    };
    setFilters(reset);
    setSortField('registeredDateIso');
    setSortDirection('desc');
    updateUrlParams(reset);
    setCurrentPage(1);
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
    }, 400);
  };

  const handleSort = (field: CustomerSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'registeredDateIso' ? 'desc' : (field === 'name' || field === 'phone' ? 'asc' : 'desc'));
    }
    setCurrentPage(1);
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-5 max-w-7xl mx-auto w-full">
      <CustomerSummaryCards
        summary={summary}
        activeFilter={filters.quickFilter}
        onSelectFilter={handleSelectQuickFilter}
        isFiltered={isFiltered}
      />

      <CustomerFilterBar
        filters={filters}
        onFilterChange={handleFilterChange}
        onClearFilters={handleClearFilters}
        onRefresh={handleRefresh}
        isFiltered={isFiltered}
        isRefreshing={isRefreshing}
        customersToExport={filteredCustomers}
      />

      <div className="flex flex-col bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden w-full">
        <CustomerTable
          customers={paginatedCustomers}
          loading={loading || isRefreshing}
          error={error}
          sortField={sortField}
          sortDirection={sortDirection}
          onSort={handleSort}
          onRetry={handleRefresh}
          hasActiveFilters={isFiltered}
        />

        <CustomerPagination
          currentPage={currentPage}
          totalItems={filteredCustomers.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={handlePageSizeChange}
        />
      </div>
    </div>
  );
};

export const CustomersPage: React.FC = () => {
  const { currentUser } = useAuth();
  if (isLiveFirebaseSuperAdminSession(currentUser)) {
    return <LiveAdminCustomersDirectory />;
  }
  return <DemoCustomersPage />;
};
