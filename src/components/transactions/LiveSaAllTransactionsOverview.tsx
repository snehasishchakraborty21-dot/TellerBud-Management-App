import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, Download, Eye, RefreshCw } from 'lucide-react';
import {
  adminAllTxnKpiAmountLabel,
  canGetAdminAllTransactionsBusinessKpis,
} from '../../auth/adminAllTransactionsBusinessKpis';
import {
  buildAdminAllTransactionsSearch,
  canListAdminAllTransactionsBusinessRows,
  mapAdminAllTxnRowsError,
} from '../../auth/adminAllTransactionsBusinessRows';
import {
  areLiveAdminAllTransactionsBusinessKpiStatusCardsDisplayed,
  areLiveAdminAllTransactionsBusinessKpisEnabled,
} from '../../config/liveAdminAllTransactionsBusinessKpis';
import type { AdminAllTxnKpiCountMetric } from '../../types/adminAllTransactionsBusinessKpis';
import { useAuth } from '../../context/AuthContext';
import {
  LiveSaCompletedTransactionsKpiCards,
  LIVE_SA_COMPLETED_KPI_NOT_APPLICABLE_TITLE,
  LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
  LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE,
} from './LiveSaCompletedTransactionsKpiCards';
import { getAdminAllTransactionsBusinessKpis } from '../../services/adminAllTransactionsBusinessKpisService';
import { listAdminAllTransactionsBusinessRowsPage } from '../../services/adminAllTransactionsBusinessRowsService';
import type {
  AdminAllTransactionsBusinessRow,
  AdminAllTransactionsSource,
  AdminAllTxnAmountMetric,
  AdminAllTxnBusinessStatus,
  AdminAllTxnCountMetric,
  AdminAllTxnRequestType,
  AdminAllTxnWalkInType,
} from '../../types/adminAllTransactionsBusinessRows';
import {
  ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_WALK_IN,
  DEFAULT_ADMIN_ALL_TXN_PAGE_SIZE,
} from '../../types/adminAllTransactionsBusinessRows';
import {
  AdminAllTxnExportError,
  buildAdminAllTransactionsExportFile,
  collectAdminAllTransactionsExportReport,
  downloadAdminAllTransactionsExportFile,
  type AdminAllTxnExportFilterSnapshot,
  type AdminAllTxnExportFormat,
} from '../../utils/adminAllTransactionsBusinessRowsExport';

const SOURCE_OPTIONS: Array<{
  value: AdminAllTransactionsSource;
  label: string;
}> = [
  { value: ADMIN_ALL_TXN_SOURCE_CASH_PICKUP, label: 'Cash Pickup' },
  { value: ADMIN_ALL_TXN_SOURCE_WALK_IN, label: 'Walk-In' },
  {
    value: ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
    label: 'Agent Liquidity',
  },
  {
    value: ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
    label: 'Owner Cash/Float',
  },
];

const STATUS_ENTERED_DATE_TITLE =
  'Current stored status entered during the selected Africa/Lusaka dates';

function formatCount(metric: AdminAllTxnCountMetric): string {
  return metric.state === 'complete' ? String(metric.count) : '—';
}

function formatKpiStatusCount(metric: AdminAllTxnKpiCountMetric): string {
  if (!areLiveAdminAllTransactionsBusinessKpiStatusCardsDisplayed()) {
    return LIVE_SA_COMPLETED_KPI_UNAVAILABLE;
  }
  return metric.state === 'complete'
    ? String(metric.count)
    : LIVE_SA_COMPLETED_KPI_UNAVAILABLE;
}

function kpiStatusTitle(metric: AdminAllTxnKpiCountMetric): string | undefined {
  if (!areLiveAdminAllTransactionsBusinessKpiStatusCardsDisplayed()) {
    return LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE;
  }
  if (metric.state === 'complete') return undefined;
  if (metric.state === 'not_applicable') {
    return LIVE_SA_COMPLETED_KPI_NOT_APPLICABLE_TITLE;
  }
  return LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE;
}

function formatAmount(metric: AdminAllTxnAmountMetric): string {
  if (metric.state !== 'complete') return '—';
  return `ZMW ${Number(metric.amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatRegisteredAgents(
  metric: AdminAllTransactionsBusinessRow['registeredAgentCount']
): string {
  if (metric.state !== 'complete') return '—';
  return metric.count === 1 ? '1 Agent' : `${metric.count} Agents`;
}

export const LiveSaAllTransactionsOverview: React.FC<{
  initialSource?: AdminAllTransactionsSource;
  initialFromDate?: string;
  initialToDate?: string;
  initialTransactionType?: AdminAllTxnWalkInType | null;
  initialRequestType?: AdminAllTxnRequestType | null;
}> = ({
  initialSource = ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  initialFromDate = '',
  initialToDate = '',
  initialTransactionType = null,
  initialRequestType = null,
}) => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const [source, setSource] = useState<AdminAllTransactionsSource>(initialSource);
  const [fromDate, setFromDate] = useState(initialFromDate);
  const [toDate, setToDate] = useState(initialToDate);
  const [transactionType, setTransactionType] = useState<
    AdminAllTxnWalkInType | 'ALL'
  >(initialTransactionType ?? 'ALL');
  const [requestType, setRequestType] = useState<AdminAllTxnRequestType | 'ALL'>(
    initialRequestType ?? 'ALL'
  );
  const [status, setStatus] = useState<AdminAllTxnBusinessStatus | 'ALL'>('ALL');
  const [rows, setRows] = useState<AdminAllTransactionsBusinessRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize] = useState(DEFAULT_ADMIN_ALL_TXN_PAGE_SIZE);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [kpiCountDisplay, setKpiCountDisplay] = useState(
    LIVE_SA_COMPLETED_KPI_UNAVAILABLE
  );
  const [kpiAmountDisplay, setKpiAmountDisplay] = useState(
    LIVE_SA_COMPLETED_KPI_UNAVAILABLE
  );
  const [kpiAmountLabel, setKpiAmountLabel] = useState(
    adminAllTxnKpiAmountLabel(initialSource)
  );
  const [kpiTotalDisplay, setKpiTotalDisplay] = useState(
    LIVE_SA_COMPLETED_KPI_UNAVAILABLE
  );
  const [kpiPendingDisplay, setKpiPendingDisplay] = useState(
    LIVE_SA_COMPLETED_KPI_UNAVAILABLE
  );
  const [kpiFailedDisplay, setKpiFailedDisplay] = useState(
    LIVE_SA_COMPLETED_KPI_UNAVAILABLE
  );
  const [kpiTotalTitle, setKpiTotalTitle] = useState<string | undefined>(
    LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE
  );
  const [kpiPendingTitle, setKpiPendingTitle] = useState<string | undefined>(
    LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE
  );
  const [kpiFailedTitle, setKpiFailedTitle] = useState<string | undefined>(
    LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE
  );
  const [kpiAmountTitle, setKpiAmountTitle] = useState<string | undefined>(
    LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE
  );
  const requestIdRef = useRef(0);
  const kpiRequestIdRef = useRef(0);
  const exportInFlightRef = useRef(false);
  const filtersRef = useRef({
    source,
    fromDate,
    toDate,
    transactionType,
    requestType,
    status,
  });
  const sessionKeyRef = useRef('');
  filtersRef.current = {
    source,
    fromDate,
    toDate,
    transactionType,
    requestType,
    status,
  };
  const sessionKey = currentUser
    ? `${currentUser.uid}|${currentUser.role}|${currentUser.authSource || ''}`
    : '';
  sessionKeyRef.current = sessionKey;

  const datesReady = canListAdminAllTransactionsBusinessRows({
    fromDate,
    toDate,
  });
  const dateError =
    fromDate && toDate && !datesReady
      ? fromDate > toDate
        ? 'From date must be on or before To date.'
        : 'Date range must be at most 93 days.'
      : null;

  const resetPagination = () => {
    setPageIndex(0);
    setPageTokenStack([null]);
    setNextPageToken(null);
  };

  const loadPage = useCallback(
    async (opts: { pageToken: string | null; pageIndex: number }) => {
      if (!canListAdminAllTransactionsBusinessRows({ fromDate, toDate })) {
        requestIdRef.current += 1;
        setRows([]);
        setNextPageToken(null);
        setLoadError(null);
        setIsLoading(false);
        return;
      }
      const requestId = ++requestIdRef.current;
      setIsLoading(true);
      setLoadError(null);
      try {
        const page = await listAdminAllTransactionsBusinessRowsPage({
          source,
          fromDate,
          toDate,
          transactionType:
            source === ADMIN_ALL_TXN_SOURCE_WALK_IN && transactionType !== 'ALL'
              ? transactionType
              : null,
          requestType:
            (source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
              source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT) &&
            requestType !== 'ALL'
              ? requestType
              : null,
          status: status === 'ALL' ? null : status,
          pageSize,
          pageToken: opts.pageToken,
        });
        if (requestId !== requestIdRef.current) return;
        setRows(page.businesses);
        setNextPageToken(page.nextPageToken);
        setPageIndex(opts.pageIndex);
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        setRows([]);
        setNextPageToken(null);
        setLoadError(mapAdminAllTxnRowsError(err).message);
      } finally {
        if (requestId === requestIdRef.current) setIsLoading(false);
      }
    },
    [source, fromDate, toDate, transactionType, requestType, status, pageSize]
  );

  useEffect(() => {
    resetPagination();
    void loadPage({ pageToken: null, pageIndex: 0 });
  }, [loadPage]);

  const resetKpis = () => {
    setKpiCountDisplay(LIVE_SA_COMPLETED_KPI_UNAVAILABLE);
    setKpiAmountDisplay(LIVE_SA_COMPLETED_KPI_UNAVAILABLE);
    setKpiAmountLabel(adminAllTxnKpiAmountLabel(source));
    setKpiTotalDisplay(LIVE_SA_COMPLETED_KPI_UNAVAILABLE);
    setKpiPendingDisplay(LIVE_SA_COMPLETED_KPI_UNAVAILABLE);
    setKpiFailedDisplay(LIVE_SA_COMPLETED_KPI_UNAVAILABLE);
    setKpiTotalTitle(LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE);
    setKpiPendingTitle(LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE);
    setKpiFailedTitle(LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE);
    setKpiAmountTitle(LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE);
  };

  const loadKpis = useCallback(async () => {
    if (
      !areLiveAdminAllTransactionsBusinessKpisEnabled() ||
      !canGetAdminAllTransactionsBusinessKpis({ fromDate, toDate })
    ) {
      kpiRequestIdRef.current += 1;
      resetKpis();
      return;
    }
    const requestId = ++kpiRequestIdRef.current;
    const sessionKey = sessionKeyRef.current;
    resetKpis();
    try {
      const result = await getAdminAllTransactionsBusinessKpis({
        source,
        fromDate,
        toDate,
        transactionType:
          source === ADMIN_ALL_TXN_SOURCE_WALK_IN && transactionType !== 'ALL'
            ? transactionType
            : null,
        requestType:
          (source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
            source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT) &&
          requestType !== 'ALL'
            ? requestType
            : null,
        status: status === 'ALL' ? null : status,
      });
      if (requestId !== kpiRequestIdRef.current) return;
      if (sessionKeyRef.current !== sessionKey) return;
      setKpiAmountLabel(result.amountLabel);
      setKpiTotalDisplay(formatKpiStatusCount(result.totalTransactions));
      setKpiPendingDisplay(formatKpiStatusCount(result.pendingOrProcessing));
      setKpiFailedDisplay(formatKpiStatusCount(result.failedOrCancelled));
      setKpiTotalTitle(kpiStatusTitle(result.totalTransactions));
      setKpiPendingTitle(kpiStatusTitle(result.pendingOrProcessing));
      setKpiFailedTitle(kpiStatusTitle(result.failedOrCancelled));
      setKpiCountDisplay(formatCount(result.sourceCount));
      setKpiAmountDisplay(formatAmount(result.sourceAmount));
      setKpiAmountTitle(
        result.sourceAmount.state === 'complete'
          ? undefined
          : LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE
      );
    } catch {
      if (requestId !== kpiRequestIdRef.current) return;
      if (sessionKeyRef.current !== sessionKey) return;
      resetKpis();
    }
  }, [
    source,
    fromDate,
    toDate,
    transactionType,
    requestType,
    status,
    sessionKey,
  ]);

  useEffect(() => {
    void loadKpis();
  }, [loadKpis]);

  const countHeader =
    source === ADMIN_ALL_TXN_SOURCE_WALK_IN ? 'Recorded' : 'Completed';

  const currentExportSnapshot = (): AdminAllTxnExportFilterSnapshot => ({
    source: filtersRef.current.source,
    fromDate: filtersRef.current.fromDate,
    toDate: filtersRef.current.toDate,
    transactionType:
      filtersRef.current.source === ADMIN_ALL_TXN_SOURCE_WALK_IN &&
      filtersRef.current.transactionType !== 'ALL'
        ? filtersRef.current.transactionType
        : null,
    requestType:
      (filtersRef.current.source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
        filtersRef.current.source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT) &&
      filtersRef.current.requestType !== 'ALL'
        ? filtersRef.current.requestType
        : null,
    status:
      filtersRef.current.status === 'ALL' ? null : filtersRef.current.status,
  });

  const exportReady = Boolean(source) && datesReady && !isExporting;

  const runExport = async (format: AdminAllTxnExportFormat) => {
    if (!datesReady || !source || exportInFlightRef.current) return;
    const snapshot = currentExportSnapshot();
    const sessionKey = sessionKeyRef.current;
    exportInFlightRef.current = true;
    setIsExporting(true);
    setExportMenuOpen(false);
    setExportError(null);
    setExportProgress(`Exporting ${format.toUpperCase()}…`);
    try {
      const report = await collectAdminAllTransactionsExportReport({
        snapshot,
        sessionKey,
        getSessionKey: () => sessionKeyRef.current,
        getCurrentSnapshot: currentExportSnapshot,
        onProgress: ({ pages, businesses }) => {
          setExportProgress(
            `Exporting ${format.toUpperCase()}… page ${pages}, ${businesses} Business${
              businesses === 1 ? '' : 'es'
            }`
          );
        },
      });
      if (sessionKeyRef.current !== sessionKey) {
        throw new AdminAllTxnExportError(
          'session_changed',
          'Export stopped because the signed-in session changed. Sign in again and retry. No file was downloaded.'
        );
      }
      if (
        currentExportSnapshot().source !== snapshot.source ||
        currentExportSnapshot().fromDate !== snapshot.fromDate ||
        currentExportSnapshot().toDate !== snapshot.toDate ||
        currentExportSnapshot().transactionType !== snapshot.transactionType ||
        currentExportSnapshot().requestType !== snapshot.requestType ||
        currentExportSnapshot().status !== snapshot.status
      ) {
        throw new AdminAllTxnExportError(
          'filters_changed',
          'Export stopped because the filters changed. Start Export again. No file was downloaded.'
        );
      }
      const file = buildAdminAllTransactionsExportFile(report, format);
      downloadAdminAllTransactionsExportFile(file);
    } catch (err) {
      const message =
        err instanceof AdminAllTxnExportError
          ? err.message
          : 'Export stopped. Try again. No file was downloaded.';
      setExportError(message);
    } finally {
      exportInFlightRef.current = false;
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const openRow = (row: AdminAllTransactionsBusinessRow) => {
    const query = buildAdminAllTransactionsSearch({
      source,
      businessId: row.businessId,
      fromDate,
      toDate,
      transactionType:
        source === ADMIN_ALL_TXN_SOURCE_WALK_IN && transactionType !== 'ALL'
          ? transactionType
          : null,
      requestType:
        (source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
          source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT) &&
        requestType !== 'ALL'
          ? requestType
          : null,
    });
    navigate(`/super-admin/transactions/all?${query}`);
  };

  return (
    <div className="h-full flex flex-col min-h-0 md:overflow-hidden overflow-y-auto p-3 sm:p-4 lg:p-5 gap-3 sm:gap-4 max-w-[1720px] w-full mx-auto">
      <LiveSaCompletedTransactionsKpiCards
        sourceCountDisplay={kpiCountDisplay}
        sourceAmountDisplay={kpiAmountDisplay}
        completedLabel={countHeader}
        amountLabel={kpiAmountLabel}
        totalDisplay={kpiTotalDisplay}
        pendingDisplay={kpiPendingDisplay}
        failedDisplay={kpiFailedDisplay}
        totalTitle={kpiTotalTitle}
        pendingTitle={kpiPendingTitle}
        failedTitle={kpiFailedTitle}
        amountTitle={kpiAmountTitle}
      />
      <div className="shrink-0 bg-white border border-gray-200/90 rounded-xl p-2.5 sm:p-3 shadow-2xs">
        <div className="flex flex-wrap lg:flex-nowrap items-end gap-2.5">
          <div className="min-w-[220px] flex-1">
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="sa-all-txn-source"
            >
              Source
            </label>
            <select
              id="sa-all-txn-source"
              value={source}
              onChange={(e) => {
                setSource(e.target.value as AdminAllTransactionsSource);
                setTransactionType('ALL');
                setRequestType('ALL');
              }}
              aria-label="All Transactions source"
              className="w-full h-9 px-3 text-xs bg-slate-50/70 border border-slate-200 rounded-lg font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
            >
              {SOURCE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          {source === ADMIN_ALL_TXN_SOURCE_WALK_IN ? (
            <div>
              <label
                className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
                htmlFor="sa-all-txn-walkin-type"
              >
                Walk-In type
              </label>
              <select
                id="sa-all-txn-walkin-type"
                value={transactionType}
                onChange={(e) =>
                  setTransactionType(e.target.value as AdminAllTxnWalkInType | 'ALL')
                }
                aria-label="Walk-In transaction type"
                className="h-9 px-3 text-xs bg-slate-50/70 border border-slate-200 rounded-lg font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
              >
                <option value="ALL">All Walk-In types</option>
                <option value="deposit">Deposit</option>
                <option value="withdrawal">Withdrawal</option>
                <option value="purchase">Purchase</option>
              </select>
            </div>
          ) : null}
          {source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
          source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT ? (
            <div>
              <label
                className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
                htmlFor="sa-all-txn-request-type"
              >
                Cash/Float type
              </label>
              <select
                id="sa-all-txn-request-type"
                value={requestType}
                onChange={(e) =>
                  setRequestType(e.target.value as AdminAllTxnRequestType | 'ALL')
                }
                aria-label="Cash/Float request type"
                className="h-9 px-3 text-xs bg-slate-50/70 border border-slate-200 rounded-lg font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
              >
                <option value="ALL">All Cash/Float types</option>
                <option value="cash">Cash</option>
                <option value="float">Float</option>
              </select>
            </div>
          ) : null}
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="sa-all-txn-status"
            >
              Business account status
            </label>
            <select
              id="sa-all-txn-status"
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as AdminAllTxnBusinessStatus | 'ALL')
              }
              aria-label="Business account status"
              className="h-9 px-3 text-xs bg-slate-50/70 border border-slate-200 rounded-lg font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
            >
              <option value="ALL">All Business statuses</option>
              <option value="Active">Active</option>
              <option value="Suspended">Suspended</option>
            </select>
          </div>
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="sa-all-txn-from"
            >
              From (status entered, Lusaka)
            </label>
            <input
              id="sa-all-txn-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="All Transactions from date (Africa/Lusaka)"
              title={STATUS_ENTERED_DATE_TITLE}
              className="h-9 px-3 text-xs bg-slate-50/70 border border-slate-200 rounded-lg font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA]"
            />
          </div>
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="sa-all-txn-to"
            >
              To (status entered, Lusaka)
            </label>
            <input
              id="sa-all-txn-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="All Transactions to date (Africa/Lusaka)"
              title={STATUS_ENTERED_DATE_TITLE}
              className="h-9 px-3 text-xs bg-slate-50/70 border border-slate-200 rounded-lg font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA]"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              resetPagination();
              void loadPage({ pageToken: null, pageIndex: 0 });
              void loadKpis();
            }}
            disabled={!datesReady || isLoading}
            className="inline-flex items-center gap-1 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer disabled:opacity-60 ml-auto"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#0D93AA]' : ''}`}
            />
            Refresh
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                if (!exportReady) return;
                setExportMenuOpen((open) => !open);
              }}
              disabled={!exportReady}
              aria-haspopup="menu"
              aria-expanded={exportMenuOpen}
              aria-label="Export"
              className="inline-flex items-center gap-1 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0b7f93] rounded-lg cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" />
              {isExporting ? 'Exporting…' : 'Export'}
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {exportMenuOpen && !isExporting ? (
              <div
                role="menu"
                aria-label="Export format"
                className="absolute right-0 mt-1 w-36 bg-white border border-slate-200 rounded-lg shadow-md z-20 py-1"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void runExport('pdf')}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  PDF
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void runExport('csv')}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  CSV
                </button>
              </div>
            ) : null}
          </div>
        </div>
        {exportProgress ? (
          <div className="mt-2 text-xs font-semibold text-slate-600" aria-live="polite">
            {exportProgress}
          </div>
        ) : null}
      </div>

      {dateError ? (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
          {dateError}
        </div>
      ) : null}

      {exportError ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sa-all-txn-export-error-title"
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/30 p-4"
        >
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-lg p-4">
            <h2
              id="sa-all-txn-export-error-title"
              className="text-sm font-semibold text-slate-900"
            >
              Export stopped
            </h2>
            <p className="mt-2 text-xs text-slate-600">{exportError}</p>
            <button
              type="button"
              onClick={() => setExportError(null)}
              className="mt-4 h-8 px-3 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      ) : null}

      {loadError ? (
        <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
          <div className="flex-1">
            <p className="font-semibold">Could not load All Transactions</p>
            <p className="mt-0.5">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadPage({ pageToken: pageTokenStack[pageIndex] ?? null, pageIndex })}
            className="underline font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="flex-1 min-h-0 bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden flex flex-col">
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-[#F9FAFB] shadow-[0_1px_0_0_#E5E7EB]">
              <tr className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                <th className="py-2.5 px-3.5">Business</th>
                <th className="py-2.5 px-3.5">Owner</th>
                <th className="py-2.5 px-3.5">Registered Agents</th>
                <th className="py-2.5 px-3.5">{countHeader}</th>
                <th className="py-2.5 px-3.5">Amount</th>
                <th className="py-2.5 px-3.5">Status</th>
                <th className="py-2.5 px-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {!datesReady ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500">
                    <h2 className="text-sm font-semibold text-gray-800">
                      Select From and To dates
                    </h2>
                  </td>
                </tr>
              ) : isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500">
                    Loading Businesses…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500">
                    No Businesses available
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.businessId}>
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-slate-900">{row.name}</div>
                      <div className="text-[11px] text-slate-500">{row.businessId}</div>
                    </td>
                    <td className="py-3 px-3.5 text-slate-700">
                      {row.ownerName || '—'}
                    </td>
                    <td className="py-3 px-3.5 text-slate-700">
                      {formatRegisteredAgents(row.registeredAgentCount)}
                    </td>
                    <td className="py-3 px-3.5 text-slate-700">
                      {formatCount(row.sourceCount)}
                    </td>
                    <td className="py-3 px-3.5 text-slate-700">
                      {formatAmount(row.sourceAmount)}
                    </td>
                    <td className="py-3 px-3.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          row.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-3 px-3.5">
                      <button
                        type="button"
                        onClick={() => openRow(row)}
                        className="inline-flex items-center gap-1 text-[#0D93AA] font-semibold cursor-pointer"
                      >
                        <Eye size={14} />
                        View Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="shrink-0 flex items-center justify-between px-3.5 py-2.5 border-t border-gray-100 text-xs text-slate-600">
          <span>
            {datesReady && !isLoading
              ? `${rows.length} Business${rows.length === 1 ? '' : 'es'} on this page`
              : ' '}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageIndex === 0 || isLoading}
              onClick={() => {
                const nextIndex = pageIndex - 1;
                void loadPage({
                  pageToken: pageTokenStack[nextIndex] ?? null,
                  pageIndex: nextIndex,
                });
              }}
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 disabled:opacity-50"
              aria-label="Previous Business page"
            >
              <ChevronLeft size={16} />
            </button>
            <span>Page {pageIndex + 1}</span>
            <button
              type="button"
              disabled={!nextPageToken || isLoading}
              onClick={() => {
                if (!nextPageToken) return;
                const nextIndex = pageIndex + 1;
                setPageTokenStack((stack) => {
                  const next = stack.slice(0, nextIndex);
                  next[nextIndex] = nextPageToken;
                  return next;
                });
                void loadPage({
                  pageToken: nextPageToken,
                  pageIndex: nextIndex,
                });
              }}
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 disabled:opacity-50"
              aria-label="Next Business page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
