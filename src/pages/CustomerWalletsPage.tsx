import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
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
import { useAuth } from '../context/AuthContext';
import {
  isLiveFirebaseSession,
  LIVE_PORTAL_MOCK_CUSTOMER_WALLET_READ_BLOCKED_MESSAGE,
  LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE,
} from '../auth/liveFinancialSession';

export const CustomerWalletsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { currentUser } = useAuth();
  const liveFirebaseSession = isLiveFirebaseSession(currentUser);

  // Reactive wallet list from customerWalletService (demo only)
  const [allWallets, setAllWallets] = useState<CustomerWalletRecord[]>(() =>
    liveFirebaseSession ? [] : customerWalletService.getWallets(currentUser)
  );

  // Subscribe to updates in customerWalletService
  useEffect(() => {
    if (liveFirebaseSession) {
      document.title = 'Customer Wallets Unavailable | TellerBud';
      setAllWallets([]);
      return;
    }
    document.title = 'Customer Wallets | TellerBud Admin';
    setAllWallets(customerWalletService.getWallets(currentUser));
    const unsubscribe = customerWalletService.subscribe(() => {
      setAllWallets(customerWalletService.getWallets(currentUser));
    });
    return unsubscribe;
  }, [liveFirebaseSession, currentUser]);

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
        const next = { ...prev, ...newFilters };
        const params = new URLSearchParams();
        if (next.search) params.set('search', next.search);
        if (next.walletState && next.walletState !== 'ALL')
          params.set('state', next.walletState);
        if (next.reservationState && next.reservationState !== 'ALL')
          params.set('reservation', next.reservationState);
        if (next.balanceRange && next.balanceRange !== 'ALL')
          params.set('range', next.balanceRange);
        if (next.updatedFrom) params.set('from', next.updatedFrom);
        if (next.updatedTo) params.set('to', next.updatedTo);
        if (next.kpiFilter && next.kpiFilter !== 'ALL') params.set('kpi', next.kpiFilter);
        setSearchParams(params, { replace: true });
        return next;
      });
      setCurrentPage(1);
    },
    [setSearchParams]
  );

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
    setSearchParams({}, { replace: true });
    setCurrentPage(1);
  }, [setSearchParams]);

  const handleSelectKpiFilter = useCallback(
    (kpi: CustomerWalletFilters['kpiFilter']) => {
      handleFilterChange({ kpiFilter: kpi || 'ALL' });
    },
    [handleFilterChange]
  );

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

  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);

  const handlePageSizeChange = useCallback((newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
  }, []);

  const handleRefresh = useCallback(() => {
    if (liveFirebaseSession) return;
    setIsRefreshing(true);
    setError(null);
    setTimeout(() => {
      setAllWallets(customerWalletService.getWallets(currentUser));
      setIsRefreshing(false);
      showToast('Customer wallets data refreshed successfully.');
    }, 450);
  }, [showToast, liveFirebaseSession, currentUser]);

  const handleViewDetails = useCallback(
    (walletId: string) => {
      navigate(`/super-admin/wallets/customers/${walletId}`, {
        state: { fromSearch: location.search },
      });
    },
    [navigate, location.search]
  );

  const handleSuspendWallet = useCallback(
    (walletId: string, reason: string) => {
      if (liveFirebaseSession) {
        showToast(LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE, 'warning');
        return;
      }
      const success = customerWalletService.suspendWallet(
        walletId,
        reason,
        currentUser?.fullName || 'Sililo Lubinda (Admin)',
        currentUser
      );
      if (success) {
        showToast(`Wallet ${walletId} has been suspended.`, 'warning');
      }
    },
    [showToast, liveFirebaseSession, currentUser]
  );

  const handleReactivateWallet = useCallback(
    (walletId: string) => {
      if (liveFirebaseSession) {
        showToast(LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE, 'warning');
        return;
      }
      const success = customerWalletService.reactivateWallet(
        walletId,
        currentUser?.fullName || 'Sililo Lubinda (Admin)',
        currentUser
      );
      if (success) {
        showToast(`Wallet ${walletId} has been reactivated successfully.`, 'success');
      }
    },
    [showToast, liveFirebaseSession, currentUser]
  );

  if (liveFirebaseSession) {
    return (
      <div className="h-full min-h-0 p-3 sm:p-4 lg:p-5">
        <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-3 max-w-xl">
          <h1 className="text-base font-bold text-[#102025]">
            Customer Wallets unavailable
          </h1>
          <p className="text-xs text-gray-600 leading-relaxed">
            {LIVE_PORTAL_MOCK_CUSTOMER_WALLET_READ_BLOCKED_MESSAGE}
          </p>
          <p className="text-xs text-gray-600 leading-relaxed">
            Mock directories, KPI totals, balances, ledger history, withdrawal
            history, funding history, charts, and CSV exports are blocked in live
            sessions.
          </p>
          <Link
            id="btn-credit-customer-wallet"
            to="/super-admin/wallets/credit-customer-wallet"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-bold text-white bg-[#0D93AA] hover:bg-[#0b8296] rounded-lg shadow-2xs transition-colors"
          >
            <Banknote size={14} />
            <span>Credit Customer Wallet</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      id="customer-wallets-page-container"
      className="w-full flex-1 min-h-0 h-full flex flex-col gap-2.5 px-3 sm:px-6 pt-1.5 pb-3 overflow-hidden relative"
    >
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

      <div
        id="frozen-customer-wallets-top-section"
        className="shrink-0 space-y-2.5 bg-[#FAFAFA]"
      >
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

        <CustomerWalletKpiCards
          summary={summary}
          activeKpiFilter={filters.kpiFilter}
          onSelectKpiFilter={handleSelectKpiFilter}
        />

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

      <div className="flex-1 min-h-0 flex flex-col bg-white border border-gray-200/80 rounded-xl shadow-xs overflow-hidden w-full">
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
