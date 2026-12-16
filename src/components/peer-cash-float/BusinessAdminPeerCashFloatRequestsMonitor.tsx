import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
} from 'lucide-react';
import {
  LIVE_BA_PEER_CF_REQ_READ_ONLY_NOTE,
  LIVE_BA_PEER_CF_REQ_SCOPE_LABEL,
  LIVE_BA_PEER_CF_REQ_SCOPE_NOTE,
  baPeerCashFloatRequestTypeLabel,
  baPeerCashFloatStatusLabel,
  formatBaPeerCashFloatAgent,
  formatBaPeerCashFloatAmount,
  formatBaPeerCashFloatPlacement,
  mapBusinessAdminPeerCashFloatError,
} from '../../auth/businessAdminPeerCashFloat';
import { listBusinessAdminPeerCashFloatRequestsPage } from '../../services/businessAdminPeerCashFloatService';
import type {
  BaPeerCashFloatRequestStatus,
  BaPeerCashFloatRequestType,
  BusinessAdminPeerCashFloatRequestView,
} from '../../types/businessAdminPeerCashFloat';
import {
  BA_PEER_CF_REQ_STATUS_CANCELLED,
  BA_PEER_CF_REQ_STATUS_COMPLETED,
  BA_PEER_CF_REQ_STATUS_IN_PROGRESS,
  BA_PEER_CF_REQ_STATUS_MATCHED,
  BA_PEER_CF_REQ_STATUS_NO_AGENT,
  BA_PEER_CF_REQ_STATUS_SEARCHING,
  BA_PEER_CF_REQ_STATUS_TIMED_OUT,
  DEFAULT_BA_PEER_CF_REQ_PAGE_SIZE,
} from '../../types/businessAdminPeerCashFloat';
import { formatWithdrawalDate } from '../../utils/formatters';

type StatusFilter = BaPeerCashFloatRequestStatus | 'ALL';
type TypeFilter = BaPeerCashFloatRequestType | 'ALL';

export const BusinessAdminPeerCashFloatRequestsMonitor: React.FC = () => {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [requests, setRequests] = useState<
    BusinessAdminPeerCashFloatRequestView[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_BA_PEER_CF_REQ_PAGE_SIZE);

  const listRequestIdRef = useRef(0);

  const loadPage = useCallback(
    async (opts: {
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
    }) => {
      const requestId = ++listRequestIdRef.current;
      setIsLoading(true);
      setLoadError(null);
      try {
        const page = await listBusinessAdminPeerCashFloatRequestsPage({
          status: statusFilter === 'ALL' ? null : statusFilter,
          requestType: typeFilter === 'ALL' ? null : typeFilter,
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
        setLoadError(mapBusinessAdminPeerCashFloatError(err).message);
      } finally {
        if (requestId === listRequestIdRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [statusFilter, typeFilter, pageSize]
  );

  useEffect(() => {
    void loadPage({ pageToken: null, pageIndex: 0, replaceStack: true });
  }, [loadPage]);

  const resetCursors = () => {
    setPageIndex(0);
    setPageTokenStack([null]);
    setNextPageToken(null);
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    void loadPage({
      pageToken: pageTokenStack[pageIndex] ?? null,
      pageIndex,
    });
  };

  const openDetail = (requestId: string) => {
    navigate(
      `/business-owner/operations/agent-to-agent-liquidity/${encodeURIComponent(requestId)}`
    );
  };

  return (
    <div className="h-full flex flex-col min-h-0 gap-4">
      <div className="shrink-0 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-[#102025]">
              Agent-to-Agent Liquidity
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {LIVE_BA_PEER_CF_REQ_SCOPE_LABEL}{' '}
              {LIVE_BA_PEER_CF_REQ_READ_ONLY_NOTE}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              {LIVE_BA_PEER_CF_REQ_SCOPE_NOTE}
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

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="ba-peer-cf-req-status"
            >
              Status
            </label>
            <select
              id="ba-peer-cf-req-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as StatusFilter);
                resetCursors();
              }}
              aria-label="Agent Liquidity status filter"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
            >
              <option value="ALL">All statuses</option>
              <option value={BA_PEER_CF_REQ_STATUS_SEARCHING}>Searching</option>
              <option value={BA_PEER_CF_REQ_STATUS_MATCHED}>Matched</option>
              <option value={BA_PEER_CF_REQ_STATUS_IN_PROGRESS}>
                In progress
              </option>
              <option value={BA_PEER_CF_REQ_STATUS_COMPLETED}>Completed</option>
              <option value={BA_PEER_CF_REQ_STATUS_TIMED_OUT}>Timed out</option>
              <option value={BA_PEER_CF_REQ_STATUS_CANCELLED}>Cancelled</option>
              <option value={BA_PEER_CF_REQ_STATUS_NO_AGENT}>
                No Agent available
              </option>
            </select>
          </div>
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="ba-peer-cf-req-type"
            >
              Type
            </label>
            <select
              id="ba-peer-cf-req-type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as TypeFilter);
                resetCursors();
              }}
              aria-label="Agent Liquidity type filter"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
            >
              <option value="ALL">All types</option>
              <option value="cash">Cash</option>
              <option value="float">Float</option>
            </select>
          </div>
        </div>

        {loadError && (
          <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">
                Could not load Agent Liquidity requests
              </p>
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
                <th className="py-2.5 px-3.5">Type</th>
                <th className="py-2.5 px-3.5">Amount</th>
                <th className="py-2.5 px-3.5">Requester</th>
                <th className="py-2.5 px-3.5">Matched Agent</th>
                <th className="py-2.5 px-3.5">Placement</th>
                <th className="py-2.5 px-3.5">Created</th>
                <th className="py-2.5 px-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-gray-500">
                    Loading Agent Liquidity requests…
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center">
                    <h4 className="text-sm font-semibold text-gray-800">
                      No Agent Liquidity requests
                    </h4>
                    <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                      {LIVE_BA_PEER_CF_REQ_SCOPE_LABEL} Try another filter or
                      refresh.
                    </p>
                  </td>
                </tr>
              ) : (
                requests.map((row) => (
                  <tr
                    key={row.requestId}
                    className="hover:bg-cyan-50/20 cursor-pointer"
                    onClick={() => openDetail(row.requestId)}
                  >
                    <td className="py-3 px-3.5 font-mono font-semibold text-[#0D93AA]">
                      {row.requestId}
                    </td>
                    <td className="py-3 px-3.5">
                      {baPeerCashFloatStatusLabel(row.status)}
                    </td>
                    <td className="py-3 px-3.5">
                      {baPeerCashFloatRequestTypeLabel(row.requestType)}
                    </td>
                    <td className="py-3 px-3.5 font-mono">
                      {formatBaPeerCashFloatAmount(row)}
                    </td>
                    <td className="py-3 px-3.5 truncate max-w-[140px]">
                      {formatBaPeerCashFloatAgent(row.requester)}
                    </td>
                    <td className="py-3 px-3.5 truncate max-w-[140px]">
                      {formatBaPeerCashFloatAgent(row.matchedAgent)}
                    </td>
                    <td className="py-3 px-3.5 truncate max-w-[180px]">
                      {formatBaPeerCashFloatPlacement(row.requester)}
                    </td>
                    <td className="py-3 px-3.5 font-mono text-gray-600">
                      {formatWithdrawalDate(row.createdAt)}
                    </td>
                    <td
                      className="py-3 px-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openDetail(row.requestId)}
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
                Showing{' '}
                <strong className="text-gray-800">{requests.length}</strong> on
                this page
                {nextPageToken ? ' (more available)' : ''}
              </span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  resetCursors();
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
