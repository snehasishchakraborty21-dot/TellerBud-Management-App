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
  LIVE_OWNER_PEER_CF_RECEIPT_NOTE,
  LIVE_OWNER_PEER_CF_SCOPE_LABEL,
  LIVE_OWNER_PEER_CF_SCOPE_NOTE,
  LIVE_OWNER_PEER_CF_SNAPSHOT_NOTE,
  LIVE_OWNER_PEER_CF_STATUS_NOTE,
  formatOwnerPeerCashFloatAgent,
  formatOwnerPeerCashFloatAmount,
  formatOwnerPeerCashFloatCompletedAt,
  formatOwnerPeerCashFloatPlacement,
  mapBusinessOwnerPeerCashFloatTxnError,
  ownerPeerCashFloatRequestTypeLabel,
  ownerPeerCashFloatUiStatusLabel,
} from '../../auth/businessOwnerPeerCashFloatTransactions';
import { listBusinessOwnerCompletedPeerCashFloatPage } from '../../services/businessOwnerPeerCashFloatTransactionsService';
import type {
  BusinessOwnerCompletedPeerCashFloatView,
  OwnerPeerCashFloatRequestType,
} from '../../types/businessOwnerPeerCashFloatTransactions';
import {
  DEFAULT_OWNER_PEER_CF_PAGE_SIZE,
  OWNER_PEER_CF_TYPE_CASH,
  OWNER_PEER_CF_TYPE_FLOAT,
} from '../../types/businessOwnerPeerCashFloatTransactions';

type TypeFilter = OwnerPeerCashFloatRequestType | 'ALL';

export const OwnerPeerCashFloatTransactionsMonitor: React.FC = () => {
  const navigate = useNavigate();
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [transactions, setTransactions] = useState<
    BusinessOwnerCompletedPeerCashFloatView[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_OWNER_PEER_CF_PAGE_SIZE);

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
        const page = await listBusinessOwnerCompletedPeerCashFloatPage({
          requestType: typeFilter === 'ALL' ? null : typeFilter,
          fromDate: fromDate.trim() || null,
          toDate: toDate.trim() || null,
          pageSize,
          pageToken: opts.pageToken,
        });
        if (requestId !== listRequestIdRef.current) return;
        setTransactions(page.transactions);
        setNextPageToken(page.nextPageToken);
        setPageIndex(opts.pageIndex);
        if (opts.replaceStack) setPageTokenStack([opts.pageToken]);
      } catch (err) {
        if (requestId !== listRequestIdRef.current) return;
        setTransactions([]);
        setNextPageToken(null);
        setLoadError(mapBusinessOwnerPeerCashFloatTxnError(err).message);
      } finally {
        if (requestId === listRequestIdRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [typeFilter, fromDate, toDate, pageSize]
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
      `/business-owner/transactions/all/${encodeURIComponent(requestId)}?source=peer_liquidity`
    );
  };

  return (
    <div className="h-full flex flex-col min-h-0 gap-4">
      <div className="shrink-0 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-[#102025]">
              Completed Agent Liquidity
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {LIVE_OWNER_PEER_CF_SCOPE_NOTE}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              {LIVE_OWNER_PEER_CF_STATUS_NOTE}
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
              htmlFor="owner-peer-cf-type"
            >
              Type
            </label>
            <select
              id="owner-peer-cf-type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as TypeFilter);
                resetCursors();
              }}
              aria-label="Completed Agent Liquidity Cash/Float type filter"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
            >
              <option value="ALL">All types</option>
              <option value={OWNER_PEER_CF_TYPE_CASH}>Cash</option>
              <option value={OWNER_PEER_CF_TYPE_FLOAT}>Float</option>
            </select>
          </div>
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="owner-peer-cf-from"
            >
              From (Lusaka)
            </label>
            <input
              id="owner-peer-cf-from"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                resetCursors();
              }}
              aria-label="Completed Agent Liquidity from date filter (Africa/Lusaka)"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA]"
            />
          </div>
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="owner-peer-cf-to"
            >
              To (Lusaka)
            </label>
            <input
              id="owner-peer-cf-to"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                resetCursors();
              }}
              aria-label="Completed Agent Liquidity to date filter (Africa/Lusaka)"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA]"
            />
          </div>
        </div>

        <p className="text-[11px] text-gray-400">
          {LIVE_OWNER_PEER_CF_SNAPSHOT_NOTE}
        </p>
        <p className="text-[11px] text-gray-400">
          {LIVE_OWNER_PEER_CF_RECEIPT_NOTE}
        </p>
        <p className="text-[11px] text-gray-400">
          Scope: {LIVE_OWNER_PEER_CF_SCOPE_LABEL}. Searching, matched,
          in-progress, and cancelled requests are not listed here.
        </p>

        {loadError && (
          <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">
                Could not load completed Agent Liquidity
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
                <th className="py-2.5 px-3.5">Completed</th>
                <th className="py-2.5 px-3.5">Type</th>
                <th className="py-2.5 px-3.5">Vendor</th>
                <th className="py-2.5 px-3.5">Amount</th>
                <th className="py-2.5 px-3.5">Requester</th>
                <th className="py-2.5 px-3.5">Matched Agent</th>
                <th className="py-2.5 px-3.5">Status</th>
                <th className="py-2.5 px-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-gray-500">
                    Loading completed Agent Liquidity…
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center">
                    <h4 className="text-sm font-semibold text-gray-800">
                      No completed Agent Liquidity transactions
                    </h4>
                    <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                      {LIVE_OWNER_PEER_CF_SCOPE_LABEL}. Try another Cash/Float
                      type or Lusaka date range, or refresh.
                    </p>
                  </td>
                </tr>
              ) : (
                transactions.map((row) => (
                  <tr
                    key={row.transactionId}
                    className="hover:bg-cyan-50/20 cursor-pointer"
                    onClick={() => openDetail(row.requestId)}
                  >
                    <td className="py-3 px-3.5 font-mono text-[11px] text-[#0D93AA]">
                      {row.requestId}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      {formatOwnerPeerCashFloatCompletedAt(row.completedAt)}
                    </td>
                    <td className="py-3 px-3.5">
                      {ownerPeerCashFloatRequestTypeLabel(row.requestType)}
                    </td>
                    <td className="py-3 px-3.5">
                      {row.requestType === OWNER_PEER_CF_TYPE_FLOAT &&
                      row.vendorName
                        ? row.vendorName
                        : '—'}
                    </td>
                    <td className="py-3 px-3.5 font-semibold text-gray-900">
                      {formatOwnerPeerCashFloatAmount(row)}
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-gray-900">
                        {formatOwnerPeerCashFloatAgent(row.requester)}
                      </div>
                      <div className="font-mono text-[11px] text-gray-500">
                        {row.requester.publicAgentId}
                      </div>
                      <div className="text-[11px] text-gray-400 truncate max-w-[160px]">
                        {formatOwnerPeerCashFloatPlacement(row.requester)}
                      </div>
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-gray-900">
                        {formatOwnerPeerCashFloatAgent(row.matchedAgent)}
                      </div>
                      <div className="font-mono text-[11px] text-gray-500">
                        {row.matchedAgent.publicAgentId}
                      </div>
                      <div className="text-[11px] text-gray-400 truncate max-w-[160px]">
                        {formatOwnerPeerCashFloatPlacement(row.matchedAgent)}
                      </div>
                    </td>
                    <td className="py-3 px-3.5">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-emerald-50 text-emerald-800 border-emerald-200">
                        {ownerPeerCashFloatUiStatusLabel()}
                      </span>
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

        {(transactions.length > 0 || nextPageToken || pageIndex > 0) && (
          <div className="shrink-0 border-t border-gray-200 px-3 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
            <div className="flex items-center gap-3">
              <span>
                Showing{' '}
                <strong className="text-gray-800">{transactions.length}</strong>{' '}
                on this page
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
