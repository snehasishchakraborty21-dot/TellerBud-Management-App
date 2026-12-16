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
  LIVE_ADMIN_PEER_CF_BUSINESS_GATE_NOTE,
  LIVE_ADMIN_PEER_CF_RECEIPT_NOTE,
  LIVE_ADMIN_PEER_CF_SCOPE_LABEL,
  LIVE_ADMIN_PEER_CF_SCOPE_NOTE,
  LIVE_ADMIN_PEER_CF_SNAPSHOT_NOTE,
  LIVE_ADMIN_PEER_CF_STATUS_NOTE,
  adminPeerCashFloatRequestTypeLabel,
  adminPeerCashFloatUiStatusLabel,
  formatAdminPeerCashFloatAmount,
  formatAdminPeerCashFloatCompletedAt,
  mapAdminPeerCashFloatTxnError,
} from '../../auth/adminPeerCashFloatTransactions';
import {
  formatAdminNamedAgent,
  formatAdminNullableText,
  formatAdminPlacementNames,
} from '../../auth/adminNullableDisplay';
import { AdminEmptyBusinessDirectoryState } from '../common/AdminEmptyBusinessDirectoryState';
import { listAllAdminBusinesses } from '../../services/adminBusinessesService';
import { listAdminCompletedPeerCashFloatTransactionsPage } from '../../services/adminPeerCashFloatTransactionsService';
import type { AdminBusinessListItem } from '../../types/adminBusinesses';
import type {
  AdminCompletedPeerCashFloatView,
  AdminPeerCashFloatRequestType,
} from '../../types/adminPeerCashFloatTransactions';
import { DEFAULT_ADMIN_PEER_CF_PAGE_SIZE } from '../../types/adminPeerCashFloatTransactions';
import {
  OWNER_PEER_CF_TYPE_CASH,
  OWNER_PEER_CF_TYPE_FLOAT,
} from '../../types/businessOwnerPeerCashFloatTransactions';

const SA_PEER_CF_BUSINESS_STORAGE_KEY = 'sa_peer_cf_selected_business_id';

type TypeFilter = AdminPeerCashFloatRequestType | 'ALL';

/**
 * Live Firebase Super Admin completed Agent Liquidity directory.
 * Requires an explicit selected businessId from listAdminBusinesses
 * (requester-business scope). Never uses Owner peer CF callables.
 */
export const AdminPeerCashFloatTransactionsMonitor: React.FC = () => {
  const navigate = useNavigate();
  const [businesses, setBusinesses] = useState<AdminBusinessListItem[]>([]);
  const [businessesLoading, setBusinessesLoading] = useState(true);
  const [businessesError, setBusinessesError] = useState<string | null>(null);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>(() => {
    try {
      return sessionStorage.getItem(SA_PEER_CF_BUSINESS_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [transactions, setTransactions] = useState<
    AdminCompletedPeerCashFloatView[]
  >([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PEER_CF_PAGE_SIZE);

  const directoryEmpty =
    !businessesLoading && !businessesError && businesses.length === 0;

  const listRequestIdRef = useRef(0);
  const selectedBusinessIdRef = useRef(selectedBusinessId);
  selectedBusinessIdRef.current = selectedBusinessId;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setBusinessesLoading(true);
      setBusinessesError(null);
      try {
        const rows = await listAllAdminBusinesses();
        if (cancelled) return;
        setBusinesses(rows);
        if (
          selectedBusinessId &&
          !rows.some((b) => b.businessId === selectedBusinessId)
        ) {
          setSelectedBusinessId('');
          try {
            sessionStorage.removeItem(SA_PEER_CF_BUSINESS_STORAGE_KEY);
          } catch {
            /* ignore */
          }
        }
      } catch (err) {
        if (cancelled) return;
        setBusinesses([]);
        setBusinessesError(
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message?: string }).message)
            : 'Unable to load Business directory.'
        );
      } finally {
        if (!cancelled) setBusinessesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadPage = useCallback(
    async (opts: {
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
      businessId: string;
    }) => {
      if (!opts.businessId) {
        setTransactions([]);
        setNextPageToken(null);
        setLoadError(null);
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }
      const requestId = ++listRequestIdRef.current;
      const businessIdAtStart = opts.businessId;
      setIsLoading(true);
      setLoadError(null);
      try {
        const page = await listAdminCompletedPeerCashFloatTransactionsPage({
          businessId: opts.businessId,
          requestType: typeFilter === 'ALL' ? null : typeFilter,
          fromDate: fromDate.trim() || null,
          toDate: toDate.trim() || null,
          pageSize,
          pageToken: opts.pageToken,
        });
        if (requestId !== listRequestIdRef.current) return;
        if (selectedBusinessIdRef.current !== businessIdAtStart) return;
        setTransactions(page.transactions);
        setNextPageToken(page.nextPageToken);
        setPageIndex(opts.pageIndex);
        if (opts.replaceStack) setPageTokenStack([opts.pageToken]);
      } catch (err) {
        if (requestId !== listRequestIdRef.current) return;
        if (selectedBusinessIdRef.current !== businessIdAtStart) return;
        setTransactions([]);
        setNextPageToken(null);
        setLoadError(mapAdminPeerCashFloatTxnError(err).message);
      } finally {
        if (
          requestId === listRequestIdRef.current &&
          selectedBusinessIdRef.current === businessIdAtStart
        ) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [typeFilter, fromDate, toDate, pageSize]
  );

  useEffect(() => {
    if (!selectedBusinessId) {
      listRequestIdRef.current += 1;
      setTransactions([]);
      setNextPageToken(null);
      setPageIndex(0);
      setPageTokenStack([null]);
      setLoadError(null);
      setIsLoading(false);
      return;
    }
    void loadPage({
      pageToken: null,
      pageIndex: 0,
      replaceStack: true,
      businessId: selectedBusinessId,
    });
  }, [selectedBusinessId, loadPage]);

  const resetCursors = () => {
    setPageIndex(0);
    setPageTokenStack([null]);
    setNextPageToken(null);
  };

  const handleBusinessChange = (nextId: string) => {
    listRequestIdRef.current += 1;
    setSelectedBusinessId(nextId);
    setTransactions([]);
    setNextPageToken(null);
    setPageIndex(0);
    setPageTokenStack([null]);
    setLoadError(null);
    try {
      if (nextId) {
        sessionStorage.setItem(SA_PEER_CF_BUSINESS_STORAGE_KEY, nextId);
      } else {
        sessionStorage.removeItem(SA_PEER_CF_BUSINESS_STORAGE_KEY);
      }
    } catch {
      /* ignore */
    }
  };

  const handleRefresh = () => {
    if (!selectedBusinessId) return;
    setIsRefreshing(true);
    void loadPage({
      pageToken: pageTokenStack[pageIndex] ?? null,
      pageIndex,
      businessId: selectedBusinessId,
    });
  };

  const openDetail = (requestId: string) => {
    if (!selectedBusinessId) return;
    navigate(
      `/super-admin/transactions/all/${encodeURIComponent(requestId)}?businessId=${encodeURIComponent(selectedBusinessId)}&source=peer_liquidity`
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
              {LIVE_ADMIN_PEER_CF_SCOPE_NOTE}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              {LIVE_ADMIN_PEER_CF_STATUS_NOTE}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={
              !selectedBusinessId ||
              isRefreshing ||
              isLoading ||
              businessesLoading
            }
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#0D93AA]' : ''}`}
            />
            Refresh
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[220px] flex-1">
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="admin-peer-cf-business"
            >
              Business
            </label>
            <select
              id="admin-peer-cf-business"
              value={selectedBusinessId}
              onChange={(e) => handleBusinessChange(e.target.value)}
              disabled={businessesLoading || directoryEmpty}
              aria-label="Completed Agent Liquidity Business selector"
              className="w-full h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer disabled:opacity-60"
            >
              <option value="">
                {businessesLoading
                  ? 'Loading businesses…'
                  : 'Select a Business…'}
              </option>
              {businesses.map((b) => (
                <option key={b.businessId} value={b.businessId}>
                  {b.name} ({b.businessId})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="admin-peer-cf-type"
            >
              Type
            </label>
            <select
              id="admin-peer-cf-type"
              value={typeFilter}
              disabled={!selectedBusinessId}
              onChange={(e) => {
                setTypeFilter(e.target.value as TypeFilter);
                resetCursors();
              }}
              aria-label="Completed Agent Liquidity Cash/Float type filter"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer disabled:opacity-60"
            >
              <option value="ALL">All types</option>
              <option value={OWNER_PEER_CF_TYPE_CASH}>Cash</option>
              <option value={OWNER_PEER_CF_TYPE_FLOAT}>Float</option>
            </select>
          </div>
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="admin-peer-cf-from"
            >
              From (Lusaka)
            </label>
            <input
              id="admin-peer-cf-from"
              type="date"
              value={fromDate}
              disabled={!selectedBusinessId}
              onChange={(e) => {
                setFromDate(e.target.value);
                resetCursors();
              }}
              aria-label="Completed Agent Liquidity from date filter (Africa/Lusaka)"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] disabled:opacity-60"
            />
          </div>
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="admin-peer-cf-to"
            >
              To (Lusaka)
            </label>
            <input
              id="admin-peer-cf-to"
              type="date"
              value={toDate}
              disabled={!selectedBusinessId}
              onChange={(e) => {
                setToDate(e.target.value);
                resetCursors();
              }}
              aria-label="Completed Agent Liquidity to date filter (Africa/Lusaka)"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] disabled:opacity-60"
            />
          </div>
        </div>

        <p className="text-[11px] text-gray-400">
          {LIVE_ADMIN_PEER_CF_BUSINESS_GATE_NOTE}
        </p>
        <p className="text-[11px] text-gray-400">
          {LIVE_ADMIN_PEER_CF_SNAPSHOT_NOTE}
        </p>
        <p className="text-[11px] text-gray-400">
          {LIVE_ADMIN_PEER_CF_RECEIPT_NOTE}
        </p>
        <p className="text-[11px] text-gray-400">
          Scope: {LIVE_ADMIN_PEER_CF_SCOPE_LABEL}. Searching, matched,
          in-progress, and cancelled requests are not listed here. This tab
          never loads mock Agent Liquidity records, fees, exports, reversals, or
          settlement actions.
        </p>

        {directoryEmpty && (
          <AdminEmptyBusinessDirectoryState purpose="Completed Agent Liquidity is listed for one selected requester Business only." />
        )}

        {!selectedBusinessId && !businessesLoading && !directoryEmpty && (
          <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl">
            <h2 className="text-sm font-bold text-[#102025]">
              Select a Business
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              {LIVE_ADMIN_PEER_CF_BUSINESS_GATE_NOTE}
            </p>
          </div>
        )}

        {businessesError && (
          <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{businessesError}</p>
          </div>
        )}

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
              {!selectedBusinessId ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-gray-500">
                    {directoryEmpty
                      ? 'No Businesses available. Completed Agent Liquidity cannot be loaded until a Business exists in the directory.'
                      : 'Select a Business to load completed Agent Liquidity…'}
                  </td>
                </tr>
              ) : isLoading ? (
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
                      {LIVE_ADMIN_PEER_CF_SCOPE_LABEL}. Try another Cash/Float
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
                      {formatAdminPeerCashFloatCompletedAt(row.completedAt)}
                    </td>
                    <td className="py-3 px-3.5">
                      {adminPeerCashFloatRequestTypeLabel(row.requestType)}
                    </td>
                    <td className="py-3 px-3.5">
                      {row.vendorName?.trim()
                        ? row.vendorName
                        : formatAdminNullableText(row.vendorName)}
                    </td>
                    <td className="py-3 px-3.5 font-semibold text-gray-900">
                      {formatAdminPeerCashFloatAmount(row)}
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-gray-900">
                        {formatAdminNamedAgent(row.requester)}
                      </div>
                      <div className="font-mono text-[11px] text-gray-500">
                        {row.requester.publicAgentId}
                      </div>
                      <div className="text-[11px] text-gray-400 truncate max-w-[160px]">
                        {formatAdminPlacementNames(row.requester)}
                      </div>
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-gray-900">
                        {formatAdminNamedAgent(row.matchedAgent)}
                      </div>
                      <div className="font-mono text-[11px] text-gray-500">
                        {row.matchedAgent.publicAgentId}
                      </div>
                      <div className="text-[11px] text-gray-400 truncate max-w-[160px]">
                        {formatAdminPlacementNames(row.matchedAgent)}
                      </div>
                    </td>
                    <td className="py-3 px-3.5">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-emerald-50 text-emerald-800 border-emerald-200">
                        {adminPeerCashFloatUiStatusLabel()}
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

        {selectedBusinessId &&
          (transactions.length > 0 || nextPageToken || pageIndex > 0) && (
            <div className="shrink-0 border-t border-gray-200 px-3 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
              <div className="flex items-center gap-3">
                <span>
                  Showing{' '}
                  <strong className="text-gray-800">
                    {transactions.length}
                  </strong>{' '}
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
                      businessId: selectedBusinessId,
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
                      businessId: selectedBusinessId,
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
