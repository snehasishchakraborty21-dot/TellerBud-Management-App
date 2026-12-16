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
  LIVE_ADMIN_CP_TXN_BUSINESS_GATE_NOTE,
  LIVE_ADMIN_CP_TXN_FEE_NOTE,
  LIVE_ADMIN_CP_TXN_OTHER_SOURCES_NOTE,
  LIVE_ADMIN_CP_TXN_SCOPE_LABEL,
  LIVE_ADMIN_CP_TXN_SNAPSHOT_NOTE,
  LIVE_ADMIN_CP_TXN_STATUS_NOTE,
  adminCashPickupTxnTransactionTypeLabel,
  adminCashPickupTxnUiStatusLabel,
  formatAdminCashPickupTxnAmount,
  formatAdminCashPickupTxnCompletedAt,
  mapAdminCashPickupTxnError,
} from '../../auth/adminCashPickupTransactions';
import {
  formatAdminCashPickupAgentName,
  formatAdminCashPickupAssignmentUnavailable,
  formatAdminNullableText,
} from '../../auth/adminNullableDisplay';
import { listAllAdminBusinesses } from '../../services/adminBusinessesService';
import { listAdminCompletedCashPickupTransactionsPage } from '../../services/adminCashPickupTransactionsService';
import { AdminEmptyBusinessDirectoryState } from '../common/AdminEmptyBusinessDirectoryState';
import type { AdminBusinessListItem } from '../../types/adminBusinesses';
import type { AdminCompletedCashPickupTransactionView } from '../../types/adminCashPickupTransactions';
import { DEFAULT_ADMIN_CP_TXN_PAGE_SIZE } from '../../types/adminCashPickupTransactions';

const SA_CP_TXN_BUSINESS_STORAGE_KEY = 'sa_cp_txn_selected_business_id';

/**
 * Live Firebase Super Admin completed Cash Pickup directory.
 * Requires an explicit selected businessId from listAdminBusinesses.
 */
export const AdminCashPickupTransactionsMonitor: React.FC = () => {
  const navigate = useNavigate();
  const [businesses, setBusinesses] = useState<AdminBusinessListItem[]>([]);
  const [businessesLoading, setBusinessesLoading] = useState(true);
  const [businessesError, setBusinessesError] = useState<string | null>(null);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>(() => {
    try {
      return sessionStorage.getItem(SA_CP_TXN_BUSINESS_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [transactions, setTransactions] = useState<
    AdminCompletedCashPickupTransactionView[]
  >([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_CP_TXN_PAGE_SIZE);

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
            sessionStorage.removeItem(SA_CP_TXN_BUSINESS_STORAGE_KEY);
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
        const page = await listAdminCompletedCashPickupTransactionsPage({
          businessId: opts.businessId,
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
        setLoadError(mapAdminCashPickupTxnError(err).message);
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
    [fromDate, toDate, pageSize]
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
        sessionStorage.setItem(SA_CP_TXN_BUSINESS_STORAGE_KEY, nextId);
      } else {
        sessionStorage.removeItem(SA_CP_TXN_BUSINESS_STORAGE_KEY);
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
      `/super-admin/transactions/all/${encodeURIComponent(requestId)}?businessId=${encodeURIComponent(selectedBusinessId)}&source=cash_pickup`
    );
  };

  return (
    <div className="h-full flex flex-col min-h-0 gap-4">
      <div className="shrink-0 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-[#102025]">
              Completed Cash Pickup
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {LIVE_ADMIN_CP_TXN_SCOPE_LABEL}. {LIVE_ADMIN_CP_TXN_STATUS_NOTE}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              {LIVE_ADMIN_CP_TXN_OTHER_SOURCES_NOTE}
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
              htmlFor="admin-cp-txn-business"
            >
              Business
            </label>
            <select
              id="admin-cp-txn-business"
              value={selectedBusinessId}
              onChange={(e) => handleBusinessChange(e.target.value)}
              disabled={businessesLoading || directoryEmpty}
              aria-label="Completed Cash Pickup Business selector"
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
              htmlFor="admin-cp-txn-from"
            >
              From (Lusaka)
            </label>
            <input
              id="admin-cp-txn-from"
              type="date"
              value={fromDate}
              disabled={!selectedBusinessId}
              onChange={(e) => {
                setFromDate(e.target.value);
                resetCursors();
              }}
              aria-label="Completed Cash Pickup from date filter (Africa/Lusaka)"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] disabled:opacity-60"
            />
          </div>
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="admin-cp-txn-to"
            >
              To (Lusaka)
            </label>
            <input
              id="admin-cp-txn-to"
              type="date"
              value={toDate}
              disabled={!selectedBusinessId}
              onChange={(e) => {
                setToDate(e.target.value);
                resetCursors();
              }}
              aria-label="Completed Cash Pickup to date filter (Africa/Lusaka)"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] disabled:opacity-60"
            />
          </div>
        </div>

        <p className="text-[11px] text-gray-400">
          {LIVE_ADMIN_CP_TXN_BUSINESS_GATE_NOTE}
        </p>
        <p className="text-[11px] text-gray-400">
          {LIVE_ADMIN_CP_TXN_SNAPSHOT_NOTE}
        </p>
        <p className="text-[11px] text-gray-400">{LIVE_ADMIN_CP_TXN_FEE_NOTE}</p>

        {directoryEmpty && (
          <AdminEmptyBusinessDirectoryState purpose="Completed Cash Pickup is listed for one selected Business only." />
        )}

        {!selectedBusinessId && !businessesLoading && !directoryEmpty && (
          <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl">
            <h2 className="text-sm font-bold text-[#102025]">
              Select a Business
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              {LIVE_ADMIN_CP_TXN_BUSINESS_GATE_NOTE}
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
                Could not load completed Cash Pickup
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
                <th className="py-2.5 px-3.5">Request reference</th>
                <th className="py-2.5 px-3.5">Completed</th>
                <th className="py-2.5 px-3.5">Type</th>
                <th className="py-2.5 px-3.5">Vendor</th>
                <th className="py-2.5 px-3.5">Principal</th>
                <th className="py-2.5 px-3.5">Agent snapshot</th>
                <th className="py-2.5 px-3.5">Assignment snapshot</th>
                <th className="py-2.5 px-3.5">Status</th>
                <th className="py-2.5 px-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {!selectedBusinessId ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-gray-500">
                    {directoryEmpty
                      ? 'No Businesses available. Completed Cash Pickup cannot be loaded until a Business exists in the directory.'
                      : 'Select a Business to load completed Cash Pickup…'}
                  </td>
                </tr>
              ) : isLoading ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-gray-500">
                    Loading completed Cash Pickup…
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center">
                    <h4 className="text-sm font-semibold text-gray-800">
                      No completed Cash Pickup transactions
                    </h4>
                    <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                      {LIVE_ADMIN_CP_TXN_SCOPE_LABEL}. Try another Lusaka date
                      range, or refresh.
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
                      {formatAdminCashPickupTxnCompletedAt(row.completedAt)}
                    </td>
                    <td className="py-3 px-3.5">
                      {adminCashPickupTxnTransactionTypeLabel(
                        row.transactionType
                      )}
                    </td>
                    <td className="py-3 px-3.5">
                      {formatAdminNullableText(row.vendorName)}
                    </td>
                    <td className="py-3 px-3.5 font-semibold text-gray-900">
                      {formatAdminCashPickupTxnAmount(row)}
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-gray-900">
                        {formatAdminCashPickupAgentName(row.assigned)}
                      </div>
                      <div className="font-mono text-[11px] text-gray-500">
                        {row.assigned.publicAgentId}
                      </div>
                    </td>
                    <td className="py-3 px-3.5 truncate max-w-[200px]">
                      {formatAdminCashPickupAssignmentUnavailable(row.assigned)}
                    </td>
                    <td className="py-3 px-3.5">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-emerald-50 text-emerald-800 border-emerald-200">
                        {adminCashPickupTxnUiStatusLabel()}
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
