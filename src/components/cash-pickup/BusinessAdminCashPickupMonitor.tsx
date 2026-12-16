import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
} from 'lucide-react';
import {
  LIVE_BA_CASH_PICKUP_SCOPE_LABEL,
  formatBaCashPickupAssignment,
  mapBusinessAdminCashPickupError,
  baCashPickupHoldStateLabel,
  baCashPickupStatusLabel,
} from '../../auth/businessAdminCashPickup';
import {
  getBusinessAdminCashPickupRequest,
  listBusinessAdminCashPickupRequestsPage,
} from '../../services/businessAdminCashPickupService';
import type {
  BusinessAdminCashPickupRequestView,
  OwnerCashPickupMonitorStatus,
} from '../../types/businessAdminCashPickup';
import {
  DEFAULT_BA_CASH_PICKUP_PAGE_SIZE,
  BA_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
  BA_CASH_PICKUP_STATUS_COMPLETED,
} from '../../types/businessAdminCashPickup';
import { formatWithdrawalDate } from '../../utils/formatters';
import { BusinessAdminCashPickupDetailPanel } from './BusinessAdminCashPickupDetailPanel';

type StatusFilter = OwnerCashPickupMonitorStatus | 'ALL';

interface BusinessAdminCashPickupMonitorProps {
  /** Deep-link from BA notifications (`?id=` / `?ref=`). */
  initialRequestId?: string | null;
}

export const BusinessAdminCashPickupMonitor: React.FC<
  BusinessAdminCashPickupMonitorProps
> = ({ initialRequestId = null }) => {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [requests, setRequests] = useState<BusinessAdminCashPickupRequestView[]>(
    []
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_BA_CASH_PICKUP_PAGE_SIZE);

  const [selectedId, setSelectedId] = useState<string | null>(
    initialRequestId
  );
  const [detail, setDetail] =
    useState<BusinessAdminCashPickupRequestView | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailRefreshing, setDetailRefreshing] = useState(false);

  const listRequestIdRef = useRef(0);
  const detailRequestIdRef = useRef(0);
  const appliedInitialIdRef = useRef<string | null>(null);

  const loadPage = useCallback(
    async (opts: {
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
      quiet?: boolean;
    }) => {
      const requestId = ++listRequestIdRef.current;
      if (!opts.quiet) setIsLoading(true);
      setLoadError(null);
      try {
        const page = await listBusinessAdminCashPickupRequestsPage({
          status: statusFilter === 'ALL' ? null : statusFilter,
          pageSize,
          pageToken: opts.pageToken,
        });
        if (requestId !== listRequestIdRef.current) return;
        setRequests(page.requests);
        setNextPageToken(page.nextPageToken);
        setPageIndex(opts.pageIndex);
        if (opts.replaceStack) setPageTokenStack([opts.pageToken]);
      } catch (err) {
        if (requestId !== listRequestIdRef.current) return;
        setRequests([]);
        setNextPageToken(null);
        setLoadError(mapBusinessAdminCashPickupError(err).message);
      } finally {
        if (requestId === listRequestIdRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [statusFilter, pageSize]
  );

  useEffect(() => {
    void loadPage({ pageToken: null, pageIndex: 0, replaceStack: true });
  }, [loadPage]);

  useEffect(() => {
    const id = initialRequestId?.trim() || null;
    if (!id) return;
    if (appliedInitialIdRef.current === id) return;
    appliedInitialIdRef.current = id;
    setSelectedId(id);
  }, [initialRequestId]);

  const loadDetail = useCallback(async (requestId: string) => {
    const seq = ++detailRequestIdRef.current;
    setDetailLoading(true);
    setDetailError(null);
    try {
      const res = await getBusinessAdminCashPickupRequest(requestId);
      if (seq !== detailRequestIdRef.current) return;
      setDetail(res.request);
    } catch (err) {
      if (seq !== detailRequestIdRef.current) return;
      setDetailError(mapBusinessAdminCashPickupError(err).message);
      // Missing/foreign/legacy: never keep a list row as authoritative detail.
      setDetail(null);
    } finally {
      if (seq === detailRequestIdRef.current) {
        setDetailLoading(false);
        setDetailRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      setDetailError(null);
      return;
    }
    void loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    void loadPage({
      pageToken: pageTokenStack[pageIndex] ?? null,
      pageIndex,
    });
  };

  const handleStatusChange = (next: StatusFilter) => {
    setStatusFilter(next);
    setPageIndex(0);
    setPageTokenStack([null]);
    setNextPageToken(null);
    setSelectedId(null);
  };

  if (selectedId) {
    return (
      <BusinessAdminCashPickupDetailPanel
        request={detail}
        loading={detailLoading && !detail}
        error={detailError}
        onBack={() => setSelectedId(null)}
        onRefresh={() => {
          setDetailRefreshing(true);
          void loadDetail(selectedId);
        }}
        isRefreshing={detailRefreshing}
      />
    );
  }

  return (
    <div className="h-full flex flex-col min-h-0 gap-4">
      <div className="shrink-0 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-[#102025]">
              Assigned Cash Pickup
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {LIVE_BA_CASH_PICKUP_SCOPE_LABEL} Unassigned / “Finding an Agent”
              requests are not shown — they are outside Business Admin scope.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing || isLoading}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#0D93AA]' : ''}`}
            />
            Refresh
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="owner-cash-pickup-status">
            Status filter
          </label>
          <select
            id="owner-cash-pickup-status"
            value={statusFilter}
            onChange={(e) =>
              handleStatusChange(e.target.value as StatusFilter)
            }
            aria-label="Cash Pickup status filter"
            className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
          >
            <option value="ALL">All assigned & completed</option>
            <option value={BA_CASH_PICKUP_STATUS_AGENT_ASSIGNED}>
              Agent assigned
            </option>
            <option value={BA_CASH_PICKUP_STATUS_COMPLETED}>
              Completed
            </option>
          </select>
        </div>

        {loadError && (
          <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Could not load Cash Pickup requests</p>
              <p className="mt-0.5">{loadError}</p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              className="underline font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden flex flex-col">
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-[#F9FAFB] shadow-[0_1px_0_0_#E5E7EB]">
              <tr className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                <th className="py-2.5 px-3.5">Reference</th>
                <th className="py-2.5 px-3.5">Status</th>
                <th className="py-2.5 px-3.5">Amount</th>
                <th className="py-2.5 px-3.5">Vendor</th>
                <th className="py-2.5 px-3.5">Assignment</th>
                <th className="py-2.5 px-3.5">Hold</th>
                <th className="py-2.5 px-3.5">Assigned</th>
                <th className="py-2.5 px-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-gray-500">
                    Loading assigned Cash Pickup requests…
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center">
                    <h4 className="text-sm font-semibold text-gray-800">
                      No assigned Cash Pickup requests
                    </h4>
                    <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                      {LIVE_BA_CASH_PICKUP_SCOPE_LABEL}. Try another status filter
                      or refresh. Unassigned requests are never listed here.
                    </p>
                  </td>
                </tr>
              ) : (
                requests.map((row) => (
                  <tr
                    key={row.requestId}
                    className="hover:bg-cyan-50/20 cursor-pointer"
                    onClick={() => setSelectedId(row.requestId)}
                  >
                    <td className="py-3 px-3.5 font-mono font-semibold text-[#0D93AA]">
                      {row.requestId}
                    </td>
                    <td className="py-3 px-3.5">
                      {baCashPickupStatusLabel(row.status)}
                    </td>
                    <td className="py-3 px-3.5 font-mono">
                      ZMW {row.amount}
                    </td>
                    <td className="py-3 px-3.5 truncate max-w-[140px]">
                      {row.vendorName}
                    </td>
                    <td className="py-3 px-3.5 truncate max-w-[200px]">
                      {formatBaCashPickupAssignment(row.assigned)}
                    </td>
                    <td className="py-3 px-3.5">
                      {baCashPickupHoldStateLabel(row.holdState)}
                    </td>
                    <td className="py-3 px-3.5 font-mono text-gray-600">
                      {formatWithdrawalDate(row.assigned.assignedAt)}
                    </td>
                    <td
                      className="py-3 px-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(row.requestId)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D93AA] cursor-pointer"
                        aria-label={`View ${row.requestId}`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {(requests.length > 0 || nextPageToken || pageIndex > 0) && (
          <div className="shrink-0 border-t border-gray-200 px-3 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
            <div className="flex items-center gap-3">
              <span>
                Showing <strong className="text-gray-800">{requests.length}</strong>{' '}
                on this page
                {nextPageToken ? ' (more available)' : ''}
              </span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPageIndex(0);
                  setPageTokenStack([null]);
                  setNextPageToken(null);
                }}
                aria-label="Rows per page"
                className="px-2 py-1 border border-gray-200 rounded-lg text-xs font-semibold cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pageIndex <= 0 || isLoading}
                onClick={() => {
                  const prev = pageIndex - 1;
                  void loadPage({
                    pageToken: pageTokenStack[prev] ?? null,
                    pageIndex: prev,
                  });
                }}
                className="px-2.5 py-1.5 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </button>
              <span className="px-2 font-semibold text-gray-700">
                Page {pageIndex + 1}
              </span>
              <button
                type="button"
                disabled={!nextPageToken || isLoading}
                onClick={() => {
                  const next = pageIndex + 1;
                  setPageTokenStack((prev) => {
                    const stack = prev.slice(0, pageIndex + 1);
                    stack.push(nextPageToken);
                    return stack;
                  });
                  void loadPage({
                    pageToken: nextPageToken,
                    pageIndex: next,
                  });
                }}
                className="px-2.5 py-1.5 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer flex items-center gap-1"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
