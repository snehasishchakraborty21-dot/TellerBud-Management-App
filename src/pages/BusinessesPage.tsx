import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  getBusinessSummary,
  filterAndSortBusinesses,
} from '../data/mockBusinessData';
import {
  BusinessRecord,
  BusinessFilters,
  BusinessQuickFilter,
  BusinessSortField,
  BusinessSortDirection,
} from '../types/business';
import { businessService } from '../services/businessService';
import {
  listAdminBusinessesPage,
  updateAdminBusinessStatusWithReconcile,
} from '../services/adminBusinessesService';
import {
  applyAdminBusinessListItemToUi,
  isStaleBusinessStatusError,
  mapAdminBusinessListItemToUi,
  mapAdminBusinessesError,
  mergeAdminBusinessesById,
} from '../auth/adminBusinesses';
import { useAuth } from '../context/AuthContext';
import { BusinessKPICards } from '../components/businesses/BusinessKPICards';
import { BusinessFilterBar } from '../components/businesses/BusinessFilterBar';
import { BusinessTable } from '../components/businesses/BusinessTable';
import { BusinessPagination } from '../components/businesses/BusinessPagination';
import type {
  AdminBusinessListStatus,
  AdminBusinessStatusActionResult,
} from '../types/adminBusinesses';
import { MAX_ADMIN_BUSINESSES_PAGE_SIZE } from '../types/adminBusinesses';

function resolveLiveDirectoryStatusFilter(
  status: string
): AdminBusinessListStatus | null {
  if (status === 'Active' || status === 'Suspended') return status;
  return null;
}

const DEFAULT_FILTERS: BusinessFilters = {
  search: '',
  quickFilter: 'ALL',
  status: 'ALL',
  province: 'ALL',
  walletState: 'ALL',
  fromDate: '',
  toDate: '',
};

export const BusinessesPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') || '';
  const { currentUser } = useAuth();

  const liveDirectory =
    currentUser?.role === 'super_admin' &&
    currentUser.authSource === 'firebase';
  const sessionKey = `${currentUser?.uid || ''}|${liveDirectory ? 'sa' : 'local'}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const navState = location.state as
    | {
        filters?: BusinessFilters;
        sortField?: BusinessSortField;
        sortDirection?: BusinessSortDirection;
        currentPage?: number;
      }
    | undefined;

  const [businesses, setBusinesses] = useState<BusinessRecord[]>(() =>
    liveDirectory ? [] : businessService.getBusinesses()
  );
  const [loading, setLoading] = useState(liveDirectory);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [refreshFailedAfterWrite, setRefreshFailedAfterWrite] = useState(false);
  const [isRetryRefreshing, setIsRetryRefreshing] = useState(false);

  const [filters, setFilters] = useState<BusinessFilters>(
    navState?.filters || DEFAULT_FILTERS
  );

  const [sortField, setSortField] = useState<BusinessSortField>(
    navState?.sortField || 'registeredDateIso'
  );
  const [sortDirection, setSortDirection] = useState<BusinessSortDirection>(
    navState?.sortDirection || 'desc'
  );

  const [currentPage, setCurrentPage] = useState(navState?.currentPage || 1);
  const [pageSize, setPageSize] = useState(10);

  const statusFilterRef = useRef(filters.status);
  statusFilterRef.current = filters.status;
  const pageSizeRef = useRef(pageSize);
  pageSizeRef.current = pageSize;

  const loadLiveFirstPage = useCallback(async (opts?: { quiet?: boolean }) => {
    const quiet = opts?.quiet === true;
    if (!quiet) {
      setLoading(true);
      setIsRefreshing(true);
      setError(null);
    }
    try {
      const status = resolveLiveDirectoryStatusFilter(statusFilterRef.current);
      const page = await listAdminBusinessesPage({
        pageSize: Math.min(
          pageSizeRef.current,
          MAX_ADMIN_BUSINESSES_PAGE_SIZE
        ),
        pageToken: null,
        status,
      });
      setBusinesses(page.businesses.map(mapAdminBusinessListItemToUi));
      setNextPageToken(page.nextPageToken);
      if (!quiet) setCurrentPage(1);
      setError(null);
      setRefreshFailedAfterWrite(false);
      return true;
    } catch (err) {
      if (!quiet) {
        setBusinesses([]);
        setNextPageToken(null);
        setError(mapAdminBusinessesError(err).message);
      }
      return false;
    } finally {
      if (!quiet) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  const loadLiveMore = useCallback(async () => {
    if (!nextPageToken || isLoadingMore || loading) return;
    setIsLoadingMore(true);
    setError(null);
    try {
      const status = resolveLiveDirectoryStatusFilter(statusFilterRef.current);
      const page = await listAdminBusinessesPage({
        pageSize: Math.min(
          pageSizeRef.current,
          MAX_ADMIN_BUSINESSES_PAGE_SIZE
        ),
        pageToken: nextPageToken,
        status,
      });
      const mapped = page.businesses.map(mapAdminBusinessListItemToUi);
      setBusinesses((prev) => mergeAdminBusinessesById(prev, mapped));
      setNextPageToken(page.nextPageToken);
    } catch (err) {
      setError(mapAdminBusinessesError(err).message);
    } finally {
      setIsLoadingMore(false);
    }
  }, [nextPageToken, isLoadingMore, loading]);

  // Mock path: subscribe to local businessService
  useEffect(() => {
    if (liveDirectory) return;
    const update = () => {
      setBusinesses(businessService.getBusinesses());
    };
    update();
    const unsub = businessService.subscribe(update);
    return () => unsub();
  }, [liveDirectory]);

  // Live path: reload when status filter or page size changes
  useEffect(() => {
    if (!liveDirectory) return;
    void loadLiveFirstPage();
  }, [liveDirectory, filters.status, pageSize, loadLiveFirstPage]);

  const hasMoreServerPages = liveDirectory && Boolean(nextPageToken);

  const summary = useMemo(() => {
    return getBusinessSummary(businesses);
  }, [businesses]);

  const handleSelectQuickFilter = useCallback(
    (quickFilter: BusinessQuickFilter) => {
      if (
        liveDirectory &&
        (quickFilter === 'AGENTS' ||
          quickFilter === 'ONLINE' ||
          quickFilter === 'PENDING_TOPUPS')
      ) {
        return;
      }
      setFilters((prev) => {
        if (quickFilter === 'ALL') {
          return { ...prev, quickFilter: 'ALL', status: 'ALL' };
        }
        if (quickFilter === 'ACTIVE') {
          return {
            ...prev,
            quickFilter: prev.quickFilter === 'ACTIVE' ? 'ALL' : 'ACTIVE',
            status: prev.quickFilter === 'ACTIVE' ? 'ALL' : 'Active',
          };
        }
        return {
          ...prev,
          quickFilter: prev.quickFilter === quickFilter ? 'ALL' : quickFilter,
        };
      });
      setCurrentPage(1);
    },
    [liveDirectory]
  );

  const handleFilterChange = useCallback(
    <K extends keyof BusinessFilters>(key: K, value: BusinessFilters[K]) => {
      setFilters((prev) => {
        const next = { ...prev, [key]: value };
        if (key === 'status') {
          if (value === 'Active') {
            next.quickFilter = 'ACTIVE';
          } else if (next.quickFilter === 'ACTIVE' && value !== 'Active') {
            next.quickFilter = 'ALL';
          }
          if (
            liveDirectory &&
            value !== 'ALL' &&
            value !== 'Active' &&
            value !== 'Suspended'
          ) {
            next.status = 'ALL';
            next.quickFilter = 'ALL';
          }
        }
        if (liveDirectory && key === 'walletState') {
          next.walletState = 'ALL';
        }
        return next;
      });
      setCurrentPage(1);
    },
    [liveDirectory]
  );

  const handleClearFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setSortField('registeredDateIso');
    setSortDirection('desc');
    setCurrentPage(1);
    if (searchParams.has('search')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('search');
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleRefresh = useCallback(() => {
    if (liveDirectory) {
      void loadLiveFirstPage();
      return;
    }
    setIsRefreshing(true);
    setError(null);
    setBusinesses(businessService.getBusinesses());
    setTimeout(() => {
      setIsRefreshing(false);
    }, 400);
  }, [liveDirectory, loadLiveFirstPage]);

  const applyReturnedStatusToList = useCallback(
    (businessId: string, listItem: Parameters<typeof applyAdminBusinessListItemToUi>[1]) => {
      setBusinesses((prev) =>
        prev.map((row) =>
          row.id === businessId
            ? applyAdminBusinessListItemToUi(row, listItem)
            : row
        )
      );
    },
    []
  );

  const runLiveStatusChange = useCallback(
    async (
      business: BusinessRecord,
      target: 'Active' | 'Suspended',
      reason: string
    ): Promise<AdminBusinessStatusActionResult> => {
      const keyAtStart = sessionKeyRef.current;
      const expectedStatus =
        business.status === 'Active' || business.status === 'Suspended'
          ? business.status
          : null;
      if (!expectedStatus) {
        return {
          ok: false,
          error: {
            kind: 'invalid_argument',
            message: 'Business status must be Active or Suspended.',
          },
        };
      }
      const result = await updateAdminBusinessStatusWithReconcile({
        businessId: business.id,
        status: target,
        expectedStatus,
        reason,
      });
      if (keyAtStart !== sessionKeyRef.current) {
        return {
          ok: false,
          error: {
            kind: 'unauthenticated',
            message: 'Session changed. Status action was discarded.',
          },
        };
      }
      if (result.ok === false) {
        const failed = result;
        if (isStaleBusinessStatusError(failed.error) || failed.needsRefresh) {
          await loadLiveFirstPage({ quiet: true });
          return {
            ok: false as const,
            error: failed.error,
            stale: isStaleBusinessStatusError(failed.error) || failed.stale,
            needsRefresh: true,
          };
        }
        return failed;
      }
      applyReturnedStatusToList(business.id, result.business);
      const refreshed = await loadLiveFirstPage({ quiet: true });
      if (keyAtStart !== sessionKeyRef.current) {
        return {
          ok: false,
          error: {
            kind: 'unauthenticated',
            message: 'Session changed. Status action was discarded.',
          },
        };
      }
      if (!refreshed) {
        setRefreshFailedAfterWrite(true);
        return {
          ...result,
          refreshFailed: true,
        };
      }
      return result;
    },
    [applyReturnedStatusToList, loadLiveFirstPage]
  );

  const handleSuspendBusiness = useCallback(
    async (
      business: BusinessRecord,
      reason: string
    ): Promise<AdminBusinessStatusActionResult | void> => {
      if (!liveDirectory) {
        businessService.updateBusinessStatus(
          business.id,
          'Suspended',
          reason ||
            'Administrative suspension requested from All Businesses page.'
        );
        setBusinesses(businessService.getBusinesses());
        return;
      }
      return runLiveStatusChange(business, 'Suspended', reason);
    },
    [liveDirectory, runLiveStatusChange]
  );

  const handleReactivateBusiness = useCallback(
    async (
      business: BusinessRecord,
      reason: string
    ): Promise<AdminBusinessStatusActionResult | void> => {
      if (!liveDirectory) {
        businessService.updateBusinessStatus(
          business.id,
          'Active',
          reason ||
            'Administrative reactivation requested from All Businesses page.'
        );
        setBusinesses(businessService.getBusinesses());
        return;
      }
      return runLiveStatusChange(business, 'Active', reason);
    },
    [liveDirectory, runLiveStatusChange]
  );

  const handleRetryRefreshAfterWrite = useCallback(async () => {
    setIsRetryRefreshing(true);
    try {
      const ok = await loadLiveFirstPage({ quiet: true });
      if (ok) setRefreshFailedAfterWrite(false);
    } finally {
      setIsRetryRefreshing(false);
    }
  }, [loadLiveFirstPage]);

  const handleSort = useCallback(
    (field: BusinessSortField) => {
      if (sortField === field) {
        setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortField(field);
        setSortDirection(
          field === 'registeredDateIso'
            ? 'desc'
            : field === 'name'
              ? 'asc'
              : 'desc'
        );
      }
      setCurrentPage(1);
    },
    [sortField]
  );

  const handleOpenDetails = useCallback(
    (business: BusinessRecord) => {
      navigate(`/super-admin/people/businesses/${business.id}`, {
        state: {
          from: location.pathname + location.search,
          filters: { ...filters, search: urlSearch },
          sortField,
          sortDirection,
          currentPage,
        },
      });
    },
    [
      navigate,
      location.pathname,
      location.search,
      filters,
      urlSearch,
      sortField,
      sortDirection,
      currentPage,
    ]
  );

  const hasActiveFilters = useMemo(() => {
    return (
      filters.quickFilter !== 'ALL' ||
      filters.status !== 'ALL' ||
      (!liveDirectory && filters.walletState !== 'ALL') ||
      Boolean(urlSearch.trim())
    );
  }, [filters, urlSearch, liveDirectory]);

  const clientFilters: BusinessFilters = useMemo(() => {
    if (!liveDirectory) {
      return { ...filters, search: urlSearch };
    }
    // Status Active/Suspended applied server-side; do not re-filter loaded rows.
    // Search / remaining quick filters apply to loaded records only.
    return {
      ...filters,
      search: urlSearch,
      status: 'ALL',
      walletState: 'ALL',
      quickFilter:
        filters.quickFilter === 'ACTIVE' || filters.quickFilter === 'ALL'
          ? 'ALL'
          : filters.quickFilter,
    };
  }, [filters, urlSearch, liveDirectory]);

  const filteredBusinesses = useMemo(() => {
    return filterAndSortBusinesses(businesses, clientFilters, {
      field: sortField,
      direction: sortDirection,
    });
  }, [businesses, clientFilters, sortField, sortDirection]);

  const paginatedBusinesses = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredBusinesses.slice(start, start + pageSize);
  }, [filteredBusinesses, currentPage, pageSize]);

  const loadedScopeLabel = liveDirectory
    ? hasMoreServerPages
      ? `${businesses.length}+ loaded businesses`
      : `${businesses.length} loaded businesses`
    : null;

  const loadedScopeHint = liveDirectory
    ? `Search and export apply to loaded businesses only${
        hasMoreServerPages ? ' — use Load more for additional pages' : ''
      }. API status filter supports Active and Suspended.`
    : null;

  return (
    <div
      className={
        liveDirectory
          ? 'p-4 sm:p-6 lg:p-8 space-y-4 pb-16 w-full'
          : 'p-4 sm:p-6 lg:p-8 space-y-4 max-w-7xl mx-auto pb-16 w-full'
      }
    >
      {liveDirectory ? (
        <h1 className="text-base font-bold text-[#102025]">Businesses</h1>
      ) : null}
      <section aria-label="Business Metrics Summary">
        <BusinessKPICards
          summary={summary}
          activeFilter={filters.quickFilter}
          statusFilter={filters.status}
          onSelectFilter={handleSelectQuickFilter}
          loadedScopeLabel={loadedScopeLabel}
          liveDirectory={liveDirectory}
        />
      </section>

      <section aria-label="Business Filters">
        <BusinessFilterBar
          filters={filters}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          onRefresh={handleRefresh}
          isFiltered={hasActiveFilters}
          isRefreshing={isRefreshing || loading}
          businessesToExport={filteredBusinesses}
          liveDirectory={liveDirectory}
          loadedScopeHint={loadedScopeHint}
        />
      </section>

      <section aria-label="Businesses Table">
        <BusinessTable
          businesses={paginatedBusinesses}
          loading={loading}
          error={error}
          sortField={sortField}
          sortDirection={sortDirection}
          onSort={handleSort}
          onViewDetails={handleOpenDetails}
          onSuspendBusiness={handleSuspendBusiness}
          onReactivateBusiness={handleReactivateBusiness}
          onRetry={handleRefresh}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={handleClearFilters}
          liveDirectory={liveDirectory}
          viewDetailsEnabled
          refreshFailedAfterWrite={refreshFailedAfterWrite}
          onRetryRefreshAfterWrite={() => void handleRetryRefreshAfterWrite()}
          isRetryRefreshing={isRetryRefreshing}
          sessionKey={sessionKey}
        />
      </section>

      <section aria-label="Pagination">
        <BusinessPagination
          currentPage={currentPage}
          totalItems={filteredBusinesses.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          hasMoreServerPages={hasMoreServerPages}
          onLoadMore={() => void loadLiveMore()}
          isLoadingMore={isLoadingMore}
          loadedScopeSuffix={
            liveDirectory
              ? hasMoreServerPages
                ? 'loaded — more available'
                : 'loaded'
              : null
          }
        />
      </section>
    </div>
  );
};
