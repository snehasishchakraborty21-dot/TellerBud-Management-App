import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { Banknote, CheckCircle2, ShieldAlert } from 'lucide-react';
import {
  CustomerWalletRecord,
  CustomerWalletSummary,
  CustomerWalletFilters,
  CustomerWalletSortField,
  CustomerWalletSortDirection,
  WalletAccountState,
  ReservationStateFilter,
  BalanceRangeFilter,
} from '../types/customerWallet';
import {
  calculateCustomerWalletSummary,
  filterAndSortCustomerWallets,
} from '../data/mockCustomerWalletData';
import { customerWalletService } from '../services/customerWalletService';
import { CustomerWalletKpiCards } from '../components/customerWallets/CustomerWalletKpiCards';
import { CustomerWalletFilterBar } from '../components/customerWallets/CustomerWalletFilterBar';
import { CustomerWalletTable } from '../components/customerWallets/CustomerWalletTable';
import { CustomerWalletPagination } from '../components/customerWallets/CustomerWalletPagination';

export const CustomerWalletsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  // Reactive wallet list from customerWalletService
  const [allWallets, setAllWallets] = useState<CustomerWalletRecord[]>(() =>
    customerWalletService.getWallets()
  );

  // Subscribe to updates in customerWalletService
  useEffect(() => {
    const unsubscribe = customerWalletService.subscribe(() => {
      setAllWallets(customerWalletService.getWallets());
    });
    return unsubscribe;
  }, []);

  // Toast notification state
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: 'success' | 'warning';
  } | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'warning' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  }, []);

  // Initialize filters from URL params if present
  const [filters, setFilters] = useState<CustomerWalletFilters>({
    search: searchParams.get('search') || '',
    walletState: (searchParams.get('state') as WalletAccountState | 'ALL') || 'ALL',
    reservationState:
      (searchParams.get('reservation') as ReservationStateFilter) || 'ALL',
    balanceRange: (searchParams.get('range') as BalanceRangeFilter) || 'ALL',
    updatedFrom: searchParams.get('from') || '',
    updatedTo: searchParams.get('to') || '',
    kpiFilter: (searchParams.get('kpi') as CustomerWalletFilters['kpiFilter']) || 'ALL',
  });

  // Sorting state
  const [sortField, setSortField] = useState<CustomerWalletSortField>('lastUpdated');
  const [sortDirection, setSortDirection] = useState<CustomerWalletSortDirection>('desc');

  // Pagination state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Data & UI states
  const [loading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Derived KPI summary from the exact canonical wallet records
  const summary: CustomerWalletSummary = useMemo(() => {
    return calculateCustomerWalletSummary(allWallets);
  }, [allWallets]);

  // Filtered and sorted customer wallets
  const filteredWallets = useMemo(() => {
    return filterAndSortCustomerWallets(allWallets, filters, {
      field: sortField,
      direction: sortDirection,
    });
  }, [allWallets, filters, sortField, sortDirection]);

  // Paginated records
  const paginatedWallets = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredWallets.slice(startIndex, startIndex + pageSize);
  }, [filteredWallets, currentPage, pageSize]);

  // Determine if any non-default filter is currently active
  const hasActiveFilters = useMemo(() => {
    return Boolean(
      filters.walletState !== 'ALL' ||
        filters.balanceRange !== 'ALL' ||
        filters.updatedFrom !== '' ||
        filters.updatedTo !== '' ||
        (filters.kpiFilter && filters.kpiFilter !== 'ALL')
    );
  }, [filters]);

  // Synchronize filter changes with searchParams
  const handleFilterChange = useCallback(
    (newFilters: Partial<CustomerWalletFilters>) => {
      setFilters((prev) => {
        const updated = { ...prev, ...newFilters };
        const params = new URLSearchParams();

        if (updated.search) params.set('search', updated.search);
        if (updated.walletState && updated.walletState !== 'ALL')
          params.set('state', updated.walletState);
        if (updated.reservationState && updated.reservationState !== 'ALL')
          params.set('reservation', updated.reservationState);
        if (updated.balanceRange && updated.balanceRange !== 'ALL')
          params.set('range', updated.balanceRange);
        if (updated.updatedFrom) params.set('from', updated.updatedFrom);
        if (updated.updatedTo) params.set('to', updated.updatedTo);
        if (updated.kpiFilter && updated.kpiFilter !== 'ALL')
          params.set('kpi', updated.kpiFilter);

        setSearchParams(params, { replace: true });
        return updated;
      });
      setCurrentPage(1);
    },
    [setSearchParams]
  );

  // Clear all filters
  const handleClearFilters = useCallback(() => {
    setFilters({
      search: '',
      walletState: 'ALL',
      reservationState: 'ALL',
      balanceRange: 'ALL',
      updatedFrom: '',
      updatedTo: '',
      kpiFilter: 'ALL',
    });
    setSearchParams(new URLSearchParams(), { replace: true });
    setCurrentPage(1);
  }, [setSearchParams]);

  // Handle KPI card click
  const handleSelectKpiFilter = useCallback(
    (kpi: CustomerWalletFilters['kpiFilter']) => {
      handleFilterChange({ kpiFilter: kpi });
    },
    [handleFilterChange]
  );

  // Sorting handler
  const handleSort = useCallback((field: CustomerWalletSortField) => {
    setSortField((currentField) => {
      if (currentField === field) {
        setSortDirection((prevDir) => (prevDir === 'asc' ? 'desc' : 'asc'));
        return currentField;
      }
      setSortDirection('desc');
      return field;
    });
    setCurrentPage(1);
  }, []);

  // Pagination handlers
  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);

  const handlePageSizeChange = useCallback((newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
  }, []);

  // Simulated refresh handler
  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    setError(null);
    setTimeout(() => {
      setAllWallets(customerWalletService.getWallets());
      setIsRefreshing(false);
      showToast('Customer wallets data refreshed successfully.');
    }, 450);
  }, [showToast]);

  // Navigate to dedicated full-width Customer Wallet Details route
  const handleViewDetails = useCallback(
    (walletId: string) => {
      navigate(`/super-admin/wallets/customers/${walletId}`, {
        state: { fromSearch: location.search },
      });
    },
    [navigate, location.search]
  );

  // Action: Suspend Wallet
  const handleSuspendWallet = useCallback(
    (walletId: string, reason: string) => {
      const success = customerWalletService.suspendWallet(walletId, reason);
      if (success) {
        showToast(`Wallet ${walletId} has been suspended.`, 'warning');
      }
    },
    [showToast]
  );

  // Action: Reactivate Wallet
  const handleReactivateWallet = useCallback(
    (walletId: string) => {
      const success = customerWalletService.reactivateWallet(walletId);
      if (success) {
        showToast(`Wallet ${walletId} has been reactivated successfully.`, 'success');
      }
    },
    [showToast]
  );

  return (
    <div
      id="customer-wallets-page-container"
      className="w-full flex-1 min-h-0 h-full flex flex-col gap-2.5 px-3 sm:px-6 pt-1.5 pb-3 overflow-hidden relative"
    >
      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold animate-in slide-in-from-bottom-3 duration-200 ${
            toastMessage.type === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          {toastMessage.type === 'warning' ? (
            <ShieldAlert size={16} className="text-amber-600 shrink-0" />
          ) : (
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* TOP FROZEN SECTION: KPI Cards + Compact Filter Bar */}
      <div
        id="frozen-customer-wallets-top-section"
        className="shrink-0 space-y-2.5 bg-[#FAFAFA]"
      >
        {/* Live credit entry — separate from mock listing balances */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-cyan-100 bg-cyan-50/40 px-3 py-2.5">
          <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
            <span className="font-semibold text-[#0D93AA]">Live action:</span> Credit a
            Firebase customer wallet by phone. Listing rows below remain mock/demo data
            and are not used as verified balances or customer IDs.
          </p>
          <button
            type="button"
            id="btn-credit-customer-wallet"
            onClick={() => navigate('/super-admin/wallets/credit-customer-wallet')}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-bold text-white bg-[#0D93AA] hover:bg-[#0b8296] rounded-lg shadow-2xs transition-colors shrink-0 whitespace-nowrap"
          >
            <Banknote size={14} />
            <span>Credit Customer Wallet</span>
          </button>
        </div>

        {/* 1. Compact KPI Cards */}
        <CustomerWalletKpiCards
          summary={summary}
          activeKpiFilter={filters.kpiFilter}
          onSelectKpiFilter={handleSelectKpiFilter}
        />

        {/* 2. Compact Filter Bar */}
        <CustomerWalletFilterBar
          filters={filters}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          onRefresh={handleRefresh}
          hasActiveFilters={hasActiveFilters}
          isRefreshing={isRefreshing}
          walletsToExport={filteredWallets}
        />
      </div>

      {/* MAIN TABLE SECTION WITH FROZEN THEAD & INTERNAL VERTICAL SCROLL */}
      <div className="flex-1 min-h-0 flex flex-col bg-white border border-gray-200/80 rounded-xl shadow-xs overflow-hidden w-full">
        {/* Scrollable Table Area */}
        <CustomerWalletTable
          wallets={paginatedWallets}
          loading={loading || isRefreshing}
          error={error}
          sortField={sortField}
          sortDirection={sortDirection}
          onSort={handleSort}
          onViewDetails={handleViewDetails}
          onSuspendWallet={handleSuspendWallet}
          onReactivateWallet={handleReactivateWallet}
          onRetry={handleRefresh}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={handleClearFilters}
        />

        {/* Sticky/Frozen Pagination Footer */}
        <div className="shrink-0 border-t border-gray-100 bg-white px-3 py-1">
          <CustomerWalletPagination
            currentPage={currentPage}
            totalItems={filteredWallets.length}
            itemsPerPage={pageSize}
            onPageChange={handlePageChange}
            onItemsPerPageChange={handlePageSizeChange}
          />
        </div>
      </div>
    </div>
  );
};
