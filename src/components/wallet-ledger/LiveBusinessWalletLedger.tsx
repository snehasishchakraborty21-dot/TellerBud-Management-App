import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Copy,
  Download,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import {
  formatBusinessWalletLedgerDateTime,
  formatBusinessWalletLedgerNgweeAsZmw,
  isCanonicalBusinessWalletLedgerBusinessId,
  isValidCivilDate,
  validateLedgerDateRange,
} from '../../auth/businessWalletLedger';
import { isLiveFirebaseSuperAdminSession } from '../../auth/liveSuperAdminSession';
import {
  isLiveFirebaseBusinessAdminSession,
  isLiveFirebaseBusinessOwnerSession,
} from '../../auth/liveOwnerSession';
import { mapAdminBusinessesError } from '../../auth/adminBusinesses';
import { useAuth } from '../../context/AuthContext';
import { useBusinessWalletLedger } from '../../hooks/useBusinessWalletLedger';
import { useBusinessWalletLedgerSummary } from '../../hooks/useBusinessWalletLedgerSummary';
import { getAdminBusiness } from '../../services/adminBusinessesService';
import type { AdminBusinessListItem } from '../../types/adminBusinesses';
import type {
  BusinessWalletLedgerEntry,
  BusinessWalletLedgerRole,
} from '../../types/businessWalletLedger';
import {
  LiveSharedWalletBalanceCards,
  LiveSharedWalletBalanceSkeleton,
} from '../wallet/LiveSharedWalletBalanceCards';
import { AdminBusinessLedgerSelector } from './AdminBusinessLedgerSelector';
import { BusinessWalletLedgerDetailDrawer } from './BusinessWalletLedgerDetailDrawer';
import { BusinessWalletStatementDialog } from './BusinessWalletStatementDialog';

const amountClass =
  'font-mono font-semibold tracking-tight break-words [overflow-wrap:anywhere]';

function liveLedgerRole(
  user: ReturnType<typeof useAuth>['currentUser']
): BusinessWalletLedgerRole | null {
  if (isLiveFirebaseSuperAdminSession(user)) return 'super_admin';
  if (isLiveFirebaseBusinessOwnerSession(user)) return 'business_owner';
  if (isLiveFirebaseBusinessAdminSession(user)) return 'business_admin';
  return null;
}

function creditLabel(entry: BusinessWalletLedgerEntry): string {
  return entry.type === 'manual_credit'
    ? formatBusinessWalletLedgerNgweeAsZmw(entry.amountNgwee)
    : '—';
}

function availableAfterLabel(entry: BusinessWalletLedgerEntry): string {
  return entry.type === 'manual_credit'
    ? formatBusinessWalletLedgerNgweeAsZmw(entry.availableBalanceNgweeAfter)
    : '—';
}

export const LiveBusinessWalletLedger: React.FC = () => {
  const { currentUser } = useAuth();
  const role = liveLedgerRole(currentUser);
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedBusiness, setSelectedBusiness] =
    useState<AdminBusinessListItem | null>(null);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [selectorOpen, setSelectorOpen] = useState(true);
  const [draftFrom, setDraftFrom] = useState('');
  const [draftTo, setDraftTo] = useState('');
  const [filterError, setFilterError] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] =
    useState<BusinessWalletLedgerEntry | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statementOpen, setStatementOpen] = useState(false);

  const sessionBusinessId = currentUser?.businessId?.trim() || '';
  const activeBusinessId =
    role === 'super_admin'
      ? selectedBusiness?.businessId || null
      : isCanonicalBusinessWalletLedgerBusinessId(sessionBusinessId)
        ? sessionBusinessId
        : null;

  const summary = useBusinessWalletLedgerSummary({
    role,
    businessId: activeBusinessId,
  });
  const ledger = useBusinessWalletLedger({
    role,
    businessId: activeBusinessId,
  });

  const businessName =
    role === 'super_admin'
      ? selectedBusiness?.name || ''
      : currentUser?.businessName?.trim() || 'Business';
  const businessStatus =
    role === 'super_admin'
      ? selectedBusiness?.status || summary.summary?.businessStatus || null
      : currentUser?.accountStatus === 'Active'
        ? 'Active'
        : currentUser?.accountStatus || null;

  useEffect(() => {
    setSelectedEntry(null);
    setDraftFrom('');
    setDraftTo('');
    setFilterError(null);
    setStatementOpen(false);
  }, [activeBusinessId, role, currentUser?.uid]);

  useEffect(() => {
    if (role !== 'super_admin') return;
    const raw = searchParams.get('businessId');
    if (!raw) return;
    if (!isCanonicalBusinessWalletLedgerBusinessId(raw)) {
      setSelectionError('businessId must be a canonical TB-BIZ-###### id.');
      return;
    }
    if (selectedBusiness?.businessId === raw.trim()) {
      setSelectorOpen(false);
      return;
    }
    let cancelled = false;
    void getAdminBusiness(raw.trim())
      .then((details) => {
        if (cancelled) return;
        setSelectedBusiness({
          businessId: details.business.businessId,
          name: details.business.name,
          status: details.business.status,
          ownerPublicId: details.business.ownerPublicId,
          ownerName: details.business.ownerName,
          ownerEmail: details.business.ownerEmail,
          onboardingApplicationId: details.business.onboardingApplicationId,
          logoInitials: details.business.logoInitials,
          activatedAt: details.business.activatedAt,
          createdAt: details.business.createdAt,
          updatedAt: details.business.updatedAt,
        });
        setSelectorOpen(false);
        setSelectionError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setSelectedBusiness(null);
        setSelectionError(mapAdminBusinessesError(err).message);
      });
    return () => {
      cancelled = true;
    };
  }, [role, searchParams, selectedBusiness?.businessId]);

  const handleSelectBusiness = useCallback(
    (business: AdminBusinessListItem) => {
      setSelectedBusiness(business);
      setSelectorOpen(false);
      setSelectionError(null);
      setSearchParams({ businessId: business.businessId }, { replace: true });
    },
    [setSearchParams]
  );

  const handleChangeBusiness = useCallback(() => {
    setSelectedBusiness(null);
    setSelectorOpen(true);
    setSelectedEntry(null);
    setStatementOpen(false);
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  const handleRefresh = useCallback(() => {
    summary.refresh();
    ledger.refresh();
  }, [ledger, summary]);

  const handleApply = () => {
    const fromDate = draftFrom.trim() || null;
    const toDate = draftTo.trim() || null;
    try {
      if (fromDate && !isValidCivilDate(fromDate)) {
        throw new Error('From Date must be a valid calendar date.');
      }
      if (toDate && !isValidCivilDate(toDate)) {
        throw new Error('To Date must be a valid calendar date.');
      }
      validateLedgerDateRange(fromDate, toDate);
      setFilterError(null);
      ledger.applyFilters({ fromDate, toDate });
    } catch (err) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: string }).message || '')
          : '';
      setFilterError(message || 'Invalid date filters.');
    }
  };

  const handleReset = () => {
    setDraftFrom('');
    setDraftTo('');
    setFilterError(null);
    ledger.resetFilters();
  };

  const filtersApplied = Boolean(
    ledger.appliedFilters.fromDate || ledger.appliedFilters.toDate
  );

  const summaryWalletState =
    summary.status === 'ready'
      ? summary.summary?.walletProvisioningState || null
      : null;
  const ledgerWalletState =
    ledger.status === 'ready' ? ledger.page?.walletProvisioningState || null : null;
  const walletNotProvisioned =
    summaryWalletState === 'not_provisioned' ||
    ledgerWalletState === 'not_provisioned';
  const walletUnavailable =
    summaryWalletState === 'unavailable' || ledgerWalletState === 'unavailable';

  const historyMessage = useMemo(() => {
    if (ledger.status !== 'ready' || !ledger.page) return null;
    if (ledger.page.walletProvisioningState === 'not_provisioned') {
      return summaryWalletState === 'not_provisioned'
        ? null
        : 'Wallet not provisioned';
    }
    if (ledger.page.walletProvisioningState === 'unavailable') {
      return summaryWalletState === 'unavailable' ? null : 'Wallet unavailable';
    }
    if (
      ledger.entries.length === 0 &&
      (ledger.page.ledgerStatus === 'incomplete_history' ||
        ledger.page.ledgerStatus === 'unsupported_ledger_activity')
    ) {
      return null;
    }
    if (ledger.entries.length === 0 && filtersApplied) {
      return 'No transactions found for the selected dates.';
    }
    if (ledger.entries.length === 0 && ledger.page.ledgerStatus === 'empty') {
      return 'No wallet transactions yet.';
    }
    if (ledger.entries.length === 0) {
      return filtersApplied
        ? 'No transactions found for the selected dates.'
        : 'No wallet transactions yet.';
    }
    return null;
  }, [
    filtersApplied,
    ledger.entries.length,
    ledger.page,
    ledger.status,
    summaryWalletState,
  ]);

  const copyReference = async (entryId: string) => {
    try {
      await navigator.clipboard.writeText(entryId);
      setCopiedId(entryId);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setCopiedId(null);
    }
  };

  if (!role) {
    return null;
  }

  return (
    <div
      id="live-wallet-ledger-page"
      className="h-full min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 lg:p-5 w-full max-w-none box-border"
    >
      <div className="w-full space-y-3 sm:space-y-4">
        {role === 'super_admin' && (selectorOpen || !selectedBusiness) ? (
          <AdminBusinessLedgerSelector
            selectedBusinessId={selectedBusiness?.businessId || null}
            onSelect={handleSelectBusiness}
            onClear={handleChangeBusiness}
          />
        ) : null}

        {role === 'super_admin' && !selectedBusiness ? (
          <div
            id="wallet-ledger-empty-selection"
            className="w-full bg-white border border-slate-200 rounded-xl px-4 py-4"
          >
            <p className="text-sm font-semibold text-slate-800">
              Select a Business to view its Wallet Ledger.
            </p>
            {selectionError ? (
              <p className="text-xs font-semibold text-red-700 mt-2">
                {selectionError}
              </p>
            ) : null}
          </div>
        ) : null}

        {activeBusinessId ? (
          <>
            <div
              id="wallet-ledger-identity-row"
              className="w-full bg-white border border-gray-100 rounded-xl px-3.5 sm:px-4 py-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 w-full sm:w-auto">
                <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-[#0D93AA]/15 text-[#0D93AA] flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold text-[#102025] break-words">
                      {businessName}
                    </p>
                    {businessStatus ? (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {businessStatus}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-gray-500 font-mono mt-0.5 whitespace-nowrap">
                    Business ID: {activeBusinessId}
                  </p>
                </div>
              </div>
              <div
                id="wallet-ledger-actions"
                className={`w-full sm:w-auto ${
                  role === 'super_admin'
                    ? 'flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center'
                    : 'flex flex-col gap-2 min-[390px]:grid min-[390px]:grid-cols-2 sm:flex sm:flex-row sm:flex-wrap sm:items-center'
                }`}
              >
                <button
                  id="download-wallet-statement-btn"
                  type="button"
                  onClick={() => setStatementOpen(true)}
                  className={`inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7D91] rounded-lg cursor-pointer whitespace-nowrap ${
                    role === 'super_admin' ? 'w-full sm:w-auto' : 'w-full sm:w-auto'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download Statement</span>
                </button>
                {role === 'super_admin' ? (
                  <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:w-auto">
                    <button
                      type="button"
                      onClick={handleChangeBusiness}
                      className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer whitespace-nowrap w-full sm:w-auto"
                    >
                      Change Business
                    </button>
                    <button
                      id="refresh-wallet-ledger-btn"
                      type="button"
                      onClick={handleRefresh}
                      disabled={
                        ledger.status === 'loading' ||
                        summary.status === 'loading' ||
                        ledger.isRefreshing ||
                        summary.isRefreshing
                      }
                      className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60 whitespace-nowrap w-full sm:w-auto"
                      aria-label="Refresh wallet ledger"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 text-slate-500 ${
                          ledger.isRefreshing || summary.isRefreshing
                            ? 'animate-spin'
                            : ''
                        }`}
                      />
                      <span>Refresh</span>
                    </button>
                  </div>
                ) : (
                  <button
                    id="refresh-wallet-ledger-btn"
                    type="button"
                    onClick={handleRefresh}
                    disabled={
                      ledger.status === 'loading' ||
                      summary.status === 'loading' ||
                      ledger.isRefreshing ||
                      summary.isRefreshing
                    }
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60 whitespace-nowrap w-full sm:w-auto"
                    aria-label="Refresh wallet ledger"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 text-slate-500 ${
                        ledger.isRefreshing || summary.isRefreshing
                          ? 'animate-spin'
                          : ''
                      }`}
                    />
                    <span>Refresh</span>
                  </button>
                )}
              </div>
            </div>

            {summary.status === 'loading' ? (
              <div role="status" aria-live="polite">
                <span className="sr-only">Loading wallet…</span>
                <LiveSharedWalletBalanceSkeleton />
              </div>
            ) : null}

            {summary.status === 'error' ? (
              <div className="w-full bg-white border border-slate-200 rounded-2xl shadow-xs px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5" />
                  <p className="text-sm font-semibold text-red-700">
                    {summary.error || 'Wallet unavailable'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={summary.refresh}
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7D91] rounded-lg cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : null}

            {summary.status === 'ready' &&
            summary.summary?.walletProvisioningState === 'not_provisioned' ? (
              <div className="w-full bg-white border border-slate-200 rounded-2xl shadow-xs px-4 py-4 flex items-center gap-3">
                <Wallet className="w-4 h-4 text-slate-500" />
                <p className="text-sm font-semibold text-slate-800">
                  Wallet not provisioned
                </p>
              </div>
            ) : null}

            {summary.status === 'ready' &&
            summary.summary?.walletProvisioningState === 'unavailable' ? (
              <div className="w-full bg-white border border-slate-200 rounded-2xl shadow-xs px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-800">
                  Wallet unavailable
                </p>
                <button
                  type="button"
                  onClick={summary.refresh}
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7D91] rounded-lg cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : null}

            {summary.status === 'ready' &&
            summary.summary?.walletProvisioningState === 'provisioned' &&
            summary.summary.wallet ? (
              <LiveSharedWalletBalanceCards
                availableBalanceNgwee={
                  summary.summary.wallet.availableBalanceNgwee
                }
                settledBalanceNgwee={summary.summary.wallet.settledBalanceNgwee}
                heldBalanceNgwee={summary.summary.wallet.heldBalanceNgwee}
              />
            ) : null}

            {!(walletNotProvisioned || walletUnavailable) ? (
            <div className="w-full bg-white border border-slate-200 rounded-xl shadow-xs p-3 sm:p-4">
              <div className="flex flex-col lg:flex-row lg:items-end gap-3">
                <label className="flex flex-col gap-1 min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    From Date
                  </span>
                  <input
                    id="wallet-ledger-from-date"
                    type="date"
                    value={draftFrom}
                    onChange={(event) => setDraftFrom(event.target.value)}
                    className="h-9 px-2.5 text-xs border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="flex flex-col gap-1 min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    To Date
                  </span>
                  <input
                    id="wallet-ledger-to-date"
                    type="date"
                    value={draftTo}
                    onChange={(event) => setDraftTo(event.target.value)}
                    className="h-9 px-2.5 text-xs border border-slate-200 rounded-lg"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleApply}
                    className="inline-flex items-center h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7D91] rounded-lg cursor-pointer"
                  >
                    Apply
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center h-9 px-3 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              </div>
              {filterError ? (
                <p className="text-xs font-semibold text-red-700 mt-2">
                  {filterError}
                </p>
              ) : null}
            </div>
            ) : null}

            {ledger.status === 'loading' &&
            !(walletNotProvisioned || walletUnavailable) ? (
              <div
                id="wallet-ledger-history-skeleton"
                className="w-full bg-white border border-slate-200 rounded-xl p-4 space-y-2"
                role="status"
              >
                <span className="sr-only">Loading transaction history…</span>
                <div className="h-8 bg-slate-100 animate-pulse rounded" />
                <div className="h-8 bg-slate-100 animate-pulse rounded" />
                <div className="h-8 bg-slate-100 animate-pulse rounded" />
              </div>
            ) : null}

            {ledger.status === 'error' ? (
              <div className="w-full bg-white border border-slate-200 rounded-2xl shadow-xs px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm font-semibold text-red-700">
                  Transaction history unavailable
                </p>
                <button
                  type="button"
                  onClick={ledger.refresh}
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7D91] rounded-lg cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : null}

            {ledger.status === 'ready' &&
            ledger.page &&
            (walletNotProvisioned || walletUnavailable) &&
            historyMessage ? (
              <div className="w-full bg-white border border-slate-200 rounded-xl px-4 py-4 text-sm font-semibold text-slate-800">
                {historyMessage}
              </div>
            ) : null}

            {ledger.status === 'ready' &&
            ledger.page &&
            !(walletNotProvisioned || walletUnavailable) ? (
              <>
                {ledger.page.ledgerStatus === 'incomplete_history' ? (
                  <div className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                    Transaction history may be incomplete.
                  </div>
                ) : null}
                {ledger.page.ledgerStatus === 'unsupported_ledger_activity' ? (
                  <div className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                    Some transaction records are unavailable.
                  </div>
                ) : null}

                {historyMessage ? (
                  <div className="w-full bg-white border border-slate-200 rounded-xl px-4 py-6 text-sm font-semibold text-slate-800">
                    {historyMessage}
                  </div>
                ) : ledger.entries.length > 0 ? (
                  <>
                    <div className="hidden lg:block w-full bg-white border border-slate-200 rounded-xl shadow-xs overflow-x-auto">
                      <table className="w-full text-left">
                        <thead className="bg-slate-50 border-b border-slate-200">
                          <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            <th className="px-3 py-2">Date & Time</th>
                            <th className="px-3 py-2">Reference ID</th>
                            <th className="px-3 py-2">Transaction Type</th>
                            <th className="px-3 py-2 text-right">Credit (ZMW)</th>
                            <th className="px-3 py-2 text-right">Debit (ZMW)</th>
                            <th className="px-3 py-2 text-right">
                              Available Balance After (ZMW)
                            </th>
                            <th className="px-3 py-2">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ledger.entries.map((entry) => (
                            <tr
                              key={entry.entryId}
                              className="border-b border-slate-100 text-xs"
                            >
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                {formatBusinessWalletLedgerDateTime(
                                  entry.createdAt
                                )}
                              </td>
                              <td className="px-3 py-2.5">
                                <button
                                  type="button"
                                  onClick={() => void copyReference(entry.entryId)}
                                  className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-700 hover:text-[#0D93AA] cursor-pointer break-all"
                                  aria-label={`Copy reference ${entry.entryId}`}
                                >
                                  {entry.entryId}
                                  <Copy className="w-3 h-3 shrink-0" />
                                </button>
                                {copiedId === entry.entryId ? (
                                  <span className="ml-1 text-[10px] text-emerald-700">
                                    Copied
                                  </span>
                                ) : null}
                              </td>
                              <td className="px-3 py-2.5">
                                <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-100">
                                  {entry.type === 'manual_credit'
                                    ? 'Manual Credit'
                                    : 'Unavailable'}
                                </span>
                              </td>
                              <td
                                className={`${amountClass} px-3 py-2.5 text-right text-teal-700`}
                              >
                                {creditLabel(entry)}
                              </td>
                              <td className={`${amountClass} px-3 py-2.5 text-right`}>
                                —
                              </td>
                              <td
                                className={`${amountClass} px-3 py-2.5 text-right text-[#102025]`}
                              >
                                {availableAfterLabel(entry)}
                              </td>
                              <td className="px-3 py-2.5">
                                {entry.type === 'manual_credit' ||
                                entry.type === 'unsupported' ? (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedEntry(entry)}
                                    className="inline-flex items-center h-8 px-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
                                  >
                                    View
                                  </button>
                                ) : null}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="lg:hidden space-y-2">
                      {ledger.entries.map((entry) => (
                        <article
                          key={entry.entryId}
                          className="w-full bg-white border border-slate-200 rounded-xl p-3 shadow-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-600">
                              {formatBusinessWalletLedgerDateTime(entry.createdAt)}
                            </p>
                            <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-100">
                              {entry.type === 'manual_credit'
                                ? 'Manual Credit'
                                : 'Unavailable'}
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-slate-600 break-all mt-1">
                            {entry.entryId}
                          </p>
                          <p
                            className={`${amountClass} text-sm text-teal-700 mt-2`}
                          >
                            {creditLabel(entry)}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-1">
                            Available after {availableAfterLabel(entry)}
                          </p>
                          <button
                            type="button"
                            onClick={() => setSelectedEntry(entry)}
                            className="mt-2 inline-flex items-center h-8 px-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
                          >
                            View
                          </button>
                        </article>
                      ))}
                    </div>
                  </>
                ) : null}

                {ledger.loadMoreError ? (
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold text-red-700">
                      {ledger.loadMoreError}
                    </p>
                    <button
                      type="button"
                      onClick={ledger.retryLoadMore}
                      className="text-xs font-semibold text-[#0D93AA] cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                ) : null}

                {ledger.hasMore ? (
                  <button
                    type="button"
                    onClick={ledger.loadMore}
                    disabled={ledger.isLoadingMore}
                    className="inline-flex items-center h-9 px-3 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                  >
                    {ledger.isLoadingMore ? 'Loading…' : 'Load More'}
                  </button>
                ) : null}
              </>
            ) : null}
          </>
        ) : null}
      </div>

      {selectedEntry && activeBusinessId ? (
        <BusinessWalletLedgerDetailDrawer
          entry={selectedEntry}
          role={role}
          businessName={businessName}
          businessId={activeBusinessId}
          onClose={() => setSelectedEntry(null)}
        />
      ) : null}

      {statementOpen && activeBusinessId && role ? (
        <BusinessWalletStatementDialog
          open={statementOpen}
          role={role}
          businessId={activeBusinessId}
          businessName={businessName}
          onClose={() => setStatementOpen(false)}
        />
      ) : null}
    </div>
  );
};
