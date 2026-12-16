import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, RefreshCw } from 'lucide-react';
import {
  mapBusinessOwnerCashFloatError,
  mapOwnerCashFloatToUiRequest,
} from '../auth/businessOwnerCashFloat';
import {
  CashFloatRequest,
  CashFloatFilters,
  CashFloatStatus,
  CashFloatStatusSummary,
  CashFloatSortField,
  CashFloatSortDirection,
} from '../types/admin';
import { adminService } from '../services/mockAdminService';
import { listAllBusinessOwnerCashFloatRequests } from '../services/businessOwnerCashFloatService';
import { CashFloatStatusStrip } from '../components/cash-float/CashFloatStatusStrip';
import { CashFloatFilterBar } from '../components/cash-float/CashFloatFilterBar';
import { CashFloatTable } from '../components/cash-float/CashFloatTable';
import { CashFloatPagination } from '../components/cash-float/CashFloatPagination';
import { CashFloatSummaryModal } from '../components/cash-float/CashFloatSummaryModal';
import { exportCashFloatRequestsToExcel } from '../utils/cashFloatExport';
import { useAuth } from '../context/AuthContext';
import { isLiveFirebaseBusinessAdminSession } from '../auth/liveOwnerSession';
import { BusinessAdminCashFloatRequestsMonitor } from '../components/cash-float/BusinessAdminCashFloatRequestsMonitor';

const EMPTY_SUMMARY: CashFloatStatusSummary = {
  all: 0,
  pendingReview: 0,
  approved: 0,
  processing: 0,
  fulfilled: 0,
  fulfilmentReported: 0,
  completed: 0,
  rejected: 0,
  cancelled: 0,
};

function summarizeLiveRequests(
  items: CashFloatRequest[]
): CashFloatStatusSummary {
  const summary: CashFloatStatusSummary = { ...EMPTY_SUMMARY, all: items.length };
  for (const item of items) {
    if (item.status === 'Pending Review') summary.pendingReview += 1;
    else if (item.status === 'Approved') summary.approved += 1;
    else if (item.status === 'Fulfilment Reported') {
      summary.fulfilmentReported += 1;
    } else if (item.status === 'Completed') summary.completed += 1;
    else if (item.status === 'Rejected') summary.rejected += 1;
  }
  return summary;
}

function applyClientFilters(
  items: CashFloatRequest[],
  filters: CashFloatFilters
): CashFloatRequest[] {
  const search = filters.search.trim().toLowerCase();
  return items.filter((item) => {
    if (filters.status !== 'ALL' && item.status !== filters.status) return false;
    if (filters.requestType !== 'ALL' && item.requestType !== filters.requestType) {
      return false;
    }
    if (filters.fromDate) {
      const day = item.requestedAt.slice(0, 10);
      if (day < filters.fromDate) return false;
    }
    if (filters.toDate) {
      const day = item.requestedAt.slice(0, 10);
      if (day > filters.toDate) return false;
    }
    if (search) {
      const hay = [
        item.reference,
        item.agentName,
        item.agentId,
        item.businessName,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}

function sortRequests(
  items: CashFloatRequest[],
  field: CashFloatSortField,
  direction: CashFloatSortDirection
): CashFloatRequest[] {
  const sorted = [...items];
  sorted.sort((a, b) => {
    let cmp = 0;
    if (field === 'requestedAt') {
      cmp = a.requestedAt.localeCompare(b.requestedAt);
    } else if (field === 'amount') {
      cmp = a.amount - b.amount;
    } else {
      cmp = a.status.localeCompare(b.status);
    }
    return direction === 'asc' ? cmp : -cmp;
  });
  return sorted;
}

export const CashFloatRequestsPage: React.FC = () => {
  const { currentUser } = useAuth();

  if (isLiveFirebaseBusinessAdminSession(currentUser)) {
    return <LiveBaCashFloatRequestsPage />;
  }

  return <CashFloatRequestsPageBody />;
};

/** Live Business Admin: BA list/get callables only — never Owner mutations or mock. */
const LiveBaCashFloatRequestsPage: React.FC = () => {
  useEffect(() => {
    document.title = 'Cash / Float Requests | TellerBud';
  }, []);

  return (
    <div className="h-full min-h-0 p-3 sm:p-4 lg:p-5">
      <BusinessAdminCashFloatRequestsMonitor />
    </div>
  );
};

const CashFloatRequestsPageBody: React.FC = () => {
  const { currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tableContainerRef = useRef<HTMLDivElement>(null);

  const liveOwnerCashFloat =
    currentUser?.role === 'business_owner' &&
    currentUser.authSource === 'firebase';

  const [allRequests, setAllRequests] = useState<CashFloatRequest[]>([]);
  const [summary, setSummary] = useState<CashFloatStatusSummary>({
    all: 18,
    pendingReview: 5,
    approved: 3,
    processing: 2,
    fulfilled: 5,
    fulfilmentReported: 0,
    completed: 0,
    rejected: 2,
    cancelled: 1,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filters, setFilters] = useState<CashFloatFilters>(() => {
    const statusParam = searchParams.get('status') as CashFloatStatus | null;
    const fromDateParam = searchParams.get('from') || '';
    const toDateParam = searchParams.get('to') || '';
    const liveStatuses: CashFloatStatus[] = [
      'Pending Review',
      'Approved',
      'Fulfilment Reported',
      'Completed',
      'Rejected',
    ];
    const mockStatuses: CashFloatStatus[] = [
      'Pending Review',
      'Approved',
      'Processing',
      'Fulfilled',
      'Rejected',
      'Cancelled',
    ];
    const allowed = liveOwnerCashFloat ? liveStatuses : mockStatuses;

    return {
      search: '',
      status:
        statusParam && allowed.includes(statusParam) ? statusParam : 'ALL',
      requestType: 'ALL',
      fromDate: fromDateParam,
      toDate: toDateParam,
    };
  });

  const [sortField, setSortField] = useState<CashFloatSortField>('requestedAt');
  const [sortDirection, setSortDirection] =
    useState<CashFloatSortDirection>('desc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [selectedRequest, setSelectedRequest] =
    useState<CashFloatRequest | null>(null);

  const highlightedRef = searchParams.get('reference');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      if (liveOwnerCashFloat) {
        const liveItems = await listAllBusinessOwnerCashFloatRequests();
        const mapped = liveItems.map((item) =>
          mapOwnerCashFloatToUiRequest(
            item,
            currentUser?.businessName || item.businessId
          )
        );
        setAllRequests(mapped);
        setSummary(summarizeLiveRequests(mapped));
      } else {
        const businessScope =
          currentUser?.role === 'business_owner'
            ? currentUser.businessName
            : undefined;
        const response = await adminService.getCashFloatRequests(
          filters,
          {
            field: sortField,
            direction: sortDirection,
          },
          businessScope,
          {
            role: currentUser?.role,
            authSource: currentUser?.authSource,
          }
        );
        setAllRequests(response.items);
        setSummary(response.summary);
      }
    } catch (err) {
      console.error('Failed to load Cash/Float requests:', err);
      if (liveOwnerCashFloat) {
        const mapped = mapBusinessOwnerCashFloatError(err);
        setLoadError(mapped.message);
        setAllRequests([]);
        setSummary({ ...EMPTY_SUMMARY });
      }
    } finally {
      setIsLoading(false);
    }
  }, [
    liveOwnerCashFloat,
    filters,
    sortField,
    sortDirection,
    currentUser?.role,
    currentUser?.authSource,
    currentUser?.businessName,
  ]);

  useEffect(() => {
    loadData();
    if (liveOwnerCashFloat) return;
    const unsubscribe = adminService.subscribe(() => {
      loadData();
    });
    return () => unsubscribe();
  }, [loadData, liveOwnerCashFloat]);

  const updateUrlParams = useCallback(
    (newFilters: CashFloatFilters) => {
      const params = new URLSearchParams();
      if (newFilters.status !== 'ALL') params.set('status', newFilters.status);
      if (newFilters.fromDate) params.set('from', newFilters.fromDate);
      if (newFilters.toDate) params.set('to', newFilters.toDate);
      if (highlightedRef) params.set('reference', highlightedRef);
      setSearchParams(params, { replace: true });
    },
    [setSearchParams, highlightedRef]
  );

  const handleStatusTabSelect = (status: CashFloatStatus | 'ALL') => {
    const updated: CashFloatFilters = { ...filters, status };
    setFilters(updated);
    setCurrentPage(1);
    updateUrlParams(updated);
  };

  const handleDateRangeChange = (from?: string, to?: string) => {
    const updated: CashFloatFilters = {
      ...filters,
      fromDate: from || '',
      toDate: to || '',
    };
    setFilters(updated);
    setCurrentPage(1);
    updateUrlParams(updated);
  };

  const handleClearDateRange = () => {
    handleDateRangeChange(undefined, undefined);
  };

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await loadData();
    } finally {
      setTimeout(() => {
        setIsRefreshing(false);
      }, 400);
    }
  };

  const visibleRequests = useMemo(() => {
    if (!liveOwnerCashFloat) return allRequests;
    return sortRequests(
      applyClientFilters(allRequests, filters),
      sortField,
      sortDirection
    );
  }, [
    allRequests,
    filters,
    sortField,
    sortDirection,
    liveOwnerCashFloat,
  ]);

  const visibleSummary = useMemo(() => {
    if (!liveOwnerCashFloat) return summary;
    // Status strip counts are from the full live set; date/search only affect table.
    if (!filters.fromDate && !filters.toDate && !filters.search.trim()) {
      return summary;
    }
    return summarizeLiveRequests(
      applyClientFilters(allRequests, {
        ...filters,
        status: 'ALL',
      })
    );
  }, [liveOwnerCashFloat, summary, allRequests, filters]);

  const handleExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const businessScope =
        currentUser?.role === 'business_owner'
          ? currentUser.businessName
          : undefined;
      exportCashFloatRequestsToExcel(
        visibleRequests,
        filters.status,
        filters.fromDate,
        filters.toDate,
        businessScope,
        {
          role: currentUser?.role,
          authSource: currentUser?.authSource,
        }
      );
    } catch (err) {
      console.error('Failed to export Cash/Float requests:', err);
    } finally {
      setTimeout(() => {
        setIsExporting(false);
      }, 500);
    }
  };

  const handleSort = (field: CashFloatSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const totalPages = Math.ceil(visibleRequests.length / pageSize) || 1;
  const paginatedRequests = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return visibleRequests.slice(startIndex, startIndex + pageSize);
  }, [visibleRequests, currentPage, pageSize]);

  return (
    <div className="h-full flex flex-col min-h-0 md:overflow-hidden overflow-y-auto p-3 sm:p-4 lg:p-5 gap-3 sm:gap-4">
      {liveOwnerCashFloat && loadError && (
        <div className="shrink-0 flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div className="flex-1 space-y-2">
            <p>{loadError}</p>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing || isLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-red-200 rounded-lg text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          </div>
        </div>
      )}

      <div className="shrink-0">
        <CashFloatStatusStrip
          activeStatus={filters.status}
          onSelectStatus={handleStatusTabSelect}
          summary={visibleSummary}
          liveDecisionStatusesOnly={liveOwnerCashFloat}
        />
      </div>

      <div className="shrink-0">
        <CashFloatFilterBar
          dateFrom={filters.fromDate}
          dateTo={filters.toDate}
          onDateRangeChange={handleDateRangeChange}
          onExport={handleExport}
          onRefresh={handleRefresh}
          isRefreshing={isRefreshing || isLoading}
          isExporting={isExporting}
        />
      </div>

      <div className="flex-1 min-h-0 flex flex-col bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
        <div
          ref={tableContainerRef}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-auto relative"
        >
          <CashFloatTable
            requests={paginatedRequests}
            sortField={sortField}
            sortDirection={sortDirection}
            onSort={handleSort}
            onView={(req) => setSelectedRequest(req)}
            highlightedReference={highlightedRef}
            isLoading={isLoading}
            isFilteredByDate={Boolean(filters.fromDate || filters.toDate)}
            onClearDateRange={handleClearDateRange}
          />
        </div>

        <div className="shrink-0 border-t border-gray-100 bg-white">
          <CashFloatPagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={visibleRequests.length}
            pageSize={pageSize}
            onPageChange={(page) => setCurrentPage(page)}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      <CashFloatSummaryModal
        request={selectedRequest}
        onClose={() => setSelectedRequest(null)}
      />
    </div>
  );
};
