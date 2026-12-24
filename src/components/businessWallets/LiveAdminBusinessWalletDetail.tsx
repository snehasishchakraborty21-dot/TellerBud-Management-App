import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  Copy,
  Download,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminBusinessWalletProvisioningLabel,
  formatAdminBusinessWalletDirectoryTimestamp,
  isCanonicalAdminBusinessWalletBusinessId,
} from '../../auth/adminBusinessWalletDirectory';
import { mapAdminBusinessesError } from '../../auth/adminBusinesses';
import {
  formatBusinessWalletLedgerDateTime,
  formatBusinessWalletLedgerNgweeAsZmw,
  isValidCivilDate,
  validateLedgerDateRange,
} from '../../auth/businessWalletLedger';
import {
  getAdminBusiness,
  getAdminBusinessWalletSummary,
} from '../../services/adminBusinessesService';
import type {
  AdminBusinessDetails,
  GetAdminBusinessWalletSummaryResponse,
} from '../../types/adminBusinesses';
import type { BusinessWalletLedgerEntry } from '../../types/businessWalletLedger';
import { useBusinessWalletLedger } from '../../hooks/useBusinessWalletLedger';
import { AdminBusinessWalletCredit } from '../AdminBusinessWalletCredit';
import {
  LiveSharedWalletBalanceCards,
  LiveSharedWalletBalanceSkeleton,
} from '../wallet/LiveSharedWalletBalanceCards';
import { BusinessWalletLedgerDetailDrawer } from '../wallet-ledger/BusinessWalletLedgerDetailDrawer';
import { BusinessWalletStatementDialog } from '../wallet-ledger/BusinessWalletStatementDialog';

const DASH = '—';
const amountClass =
  'font-mono font-semibold tracking-tight break-words [overflow-wrap:anywhere]';

function Fact({
  label,
  value,
  copyValue,
}: {
  label: string;
  value: string;
  copyValue?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-0.5 min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <div className="flex items-start gap-2 min-w-0">
        <p className="text-xs text-slate-800 break-all" title={value}>
          {value}
        </p>
        {copyValue ? (
          <button
            type="button"
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0D93AA] cursor-pointer shrink-0"
            aria-label={`Copy ${label}`}
            onClick={() => {
              void navigator.clipboard?.writeText(copyValue).then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
              });
            }}
          >
            <Copy className="w-3 h-3" aria-hidden="true" />
            {copied ? 'Copied' : 'Copy'}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function creditLabel(entry: BusinessWalletLedgerEntry): string {
  return entry.type === 'manual_credit'
    ? formatBusinessWalletLedgerNgweeAsZmw(entry.amountNgwee).replace(
        /^ZMW\s+/,
        ''
      )
    : DASH;
}

function availableAfterLabel(entry: BusinessWalletLedgerEntry): string {
  return entry.type === 'manual_credit'
    ? formatBusinessWalletLedgerNgweeAsZmw(
        entry.availableBalanceNgweeAfter
      ).replace(/^ZMW\s+/, '')
    : DASH;
}

export const LiveAdminBusinessWalletDetail: React.FC = () => {
  const params = useParams<{ businessId?: string; walletId?: string }>();
  const { currentUser } = useAuth();
  const rawId = (params.businessId || params.walletId || '').trim();
  const businessId = isCanonicalAdminBusinessWalletBusinessId(rawId)
    ? rawId
    : '';
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  const businessIdRef = useRef(businessId);
  sessionKeyRef.current = sessionKey;
  businessIdRef.current = businessId;

  const businessRequestIdRef = useRef(0);
  const summaryRequestIdRef = useRef(0);

  const [business, setBusiness] = useState<AdminBusinessDetails | null>(null);
  const [businessLoading, setBusinessLoading] = useState(true);
  const [businessError, setBusinessError] = useState<string | null>(null);
  const [businessNotFound, setBusinessNotFound] = useState(false);

  const [summary, setSummary] =
    useState<GetAdminBusinessWalletSummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [summaryRefreshing, setSummaryRefreshing] = useState(false);
  const [summaryStale, setSummaryStale] = useState(false);

  const [draftFrom, setDraftFrom] = useState('');
  const [draftTo, setDraftTo] = useState('');
  const [filterError, setFilterError] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] =
    useState<BusinessWalletLedgerEntry | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statementOpen, setStatementOpen] = useState(false);
  const [showCredit, setShowCredit] = useState(false);

  const ledger = useBusinessWalletLedger({
    role: business ? 'super_admin' : null,
    businessId: business?.businessId || null,
  });

  const isCurrent = (
    requestId: number,
    requestRef: React.MutableRefObject<number>,
    idAtStart: string,
    keyAtStart: string
  ) =>
    requestId === requestRef.current &&
    idAtStart === businessIdRef.current.trim() &&
    keyAtStart === sessionKeyRef.current;

  const loadBusiness = useCallback(async () => {
    const requestId = ++businessRequestIdRef.current;
    const idAtStart = businessIdRef.current.trim();
    const keyAtStart = sessionKeyRef.current;
    setBusinessLoading(true);
    setBusinessError(null);
    setBusinessNotFound(false);
    setBusiness(null);

    if (!idAtStart) {
      setBusinessNotFound(true);
      setBusinessLoading(false);
      return;
    }

    try {
      const result = await getAdminBusiness(idAtStart);
      if (
        !isCurrent(requestId, businessRequestIdRef, idAtStart, keyAtStart)
      ) {
        return;
      }
      if (result.business.businessId !== idAtStart) {
        setBusinessNotFound(true);
        return;
      }
      setBusiness(result.business);
    } catch (err) {
      if (
        !isCurrent(requestId, businessRequestIdRef, idAtStart, keyAtStart)
      ) {
        return;
      }
      const mapped = mapAdminBusinessesError(err);
      if (mapped.kind === 'not_found' || mapped.kind === 'invalid_argument') {
        setBusinessNotFound(true);
      } else {
        setBusinessError(mapped.message);
      }
    } finally {
      if (
        isCurrent(requestId, businessRequestIdRef, idAtStart, keyAtStart)
      ) {
        setBusinessLoading(false);
      }
    }
  }, []);

  const loadSummary = useCallback(async () => {
    const requestId = ++summaryRequestIdRef.current;
    const idAtStart = businessIdRef.current.trim();
    const keyAtStart = sessionKeyRef.current;
    setSummaryLoading(true);
    setSummaryError(null);
    setSummary(null);
    setSummaryRefreshing(false);
    setSummaryStale(false);

    if (!idAtStart) {
      setSummaryLoading(false);
      return;
    }

    try {
      const result = await getAdminBusinessWalletSummary(idAtStart);
      if (
        !isCurrent(requestId, summaryRequestIdRef, idAtStart, keyAtStart)
      ) {
        return;
      }
      setSummary(result);
      setSummaryStale(false);
    } catch (err) {
      if (
        !isCurrent(requestId, summaryRequestIdRef, idAtStart, keyAtStart)
      ) {
        return;
      }
      setSummaryError(mapAdminBusinessesError(err).message);
    } finally {
      if (
        isCurrent(requestId, summaryRequestIdRef, idAtStart, keyAtStart)
      ) {
        setSummaryLoading(false);
      }
    }
  }, []);

  const refreshAll = useCallback(() => {
    void loadBusiness();
    void loadSummary();
    ledger.refresh();
  }, [ledger, loadBusiness, loadSummary]);

  useEffect(() => {
    document.title = 'Business Wallet | TellerBud';
    businessRequestIdRef.current += 1;
    summaryRequestIdRef.current += 1;
    setSelectedEntry(null);
    setDraftFrom('');
    setDraftTo('');
    setFilterError(null);
    setStatementOpen(false);
    setShowCredit(false);
    setSummaryRefreshing(false);
    setSummaryStale(false);
    void loadBusiness();
  }, [businessId, sessionKey, loadBusiness]);

  useEffect(() => {
    if (!business) {
      summaryRequestIdRef.current += 1;
      setSummary(null);
      setSummaryError(null);
      setSummaryRefreshing(false);
      setSummaryStale(false);
      setSummaryLoading(Boolean(businessId) && businessLoading);
      return;
    }
    void loadSummary();
  }, [business, businessId, businessLoading, loadSummary]);

  const walletNotProvisioned =
    summary?.walletProvisioningState === 'not_provisioned' ||
    ledger.page?.walletProvisioningState === 'not_provisioned';
  const walletUnavailable =
    summary?.walletProvisioningState === 'unavailable' ||
    ledger.page?.walletProvisioningState === 'unavailable';

  const canCredit =
    business?.status === 'Active' &&
    summary?.walletProvisioningState === 'provisioned' &&
    Boolean(summary.wallet);

  const filtersApplied = Boolean(
    ledger.appliedFilters.fromDate || ledger.appliedFilters.toDate
  );

  const showNoActivity =
    ledger.status === 'ready' &&
    Boolean(ledger.page) &&
    ledger.entries.length === 0 &&
    ledger.page?.ledgerStatus === 'empty' &&
    ledger.page.nextPageToken === null &&
    !filtersApplied &&
    !walletNotProvisioned &&
    !walletUnavailable;

  const copyReference = async (entryId: string) => {
    try {
      await navigator.clipboard.writeText(entryId);
      setCopiedId(entryId);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setCopiedId(null);
    }
  };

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
      setFilterError(
        err instanceof Error ? err.message : 'Invalid date range.'
      );
    }
  };

  const handleReset = () => {
    setDraftFrom('');
    setDraftTo('');
    setFilterError(null);
    ledger.resetFilters();
  };

  const refreshAfterCredit = async (): Promise<boolean> => {
    const requestId = ++summaryRequestIdRef.current;
    const idAtStart = businessIdRef.current.trim();
    const keyAtStart = sessionKeyRef.current;
    if (!idAtStart) return false;
    setSummaryRefreshing(true);
    try {
      const [nextBusiness, nextSummary] = await Promise.all([
        getAdminBusiness(idAtStart),
        getAdminBusinessWalletSummary(idAtStart),
      ]);
      if (
        !isCurrent(requestId, summaryRequestIdRef, idAtStart, keyAtStart)
      ) {
        return false;
      }
      setBusiness(nextBusiness.business);
      setSummary(nextSummary);
      setSummaryError(null);
      setSummaryStale(false);
      ledger.refresh();
      return true;
    } catch {
      if (
        !isCurrent(requestId, summaryRequestIdRef, idAtStart, keyAtStart)
      ) {
        return false;
      }
      setSummaryStale(true);
      return false;
    } finally {
      if (
        isCurrent(requestId, summaryRequestIdRef, idAtStart, keyAtStart)
      ) {
        setSummaryRefreshing(false);
      }
    }
  };

  const walletStatusLabel = useMemo(() => {
    if (!summary) return DASH;
    return adminBusinessWalletProvisioningLabel(
      summary.walletProvisioningState
    );
  }, [summary]);

  if (businessNotFound) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 space-y-4 w-full">
        <div className="bg-white border border-gray-200/80 rounded-xl p-8 text-center shadow-xs">
          <h1 className="text-base font-bold text-[#102025] mb-2">
            Business not found
          </h1>
          <p className="text-xs text-slate-500 break-all">
            {rawId || DASH}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      id="live-business-wallet-detail"
      className="p-4 sm:p-6 lg:p-8 space-y-4 w-full pb-12 overflow-x-hidden"
    >
      <div className="flex flex-col sm:flex-row flex-wrap gap-2 sm:justify-end">
        <button
          type="button"
          onClick={refreshAll}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
        {business ? (
          <Link
            to={`/super-admin/people/businesses/${encodeURIComponent(business.businessId)}`}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg whitespace-nowrap"
          >
            <Building2 className="w-3.5 h-3.5" />
            View Business Profile
          </Link>
        ) : null}
        {canCredit ? (
          <button
            type="button"
            onClick={() => {
              setShowCredit(true);
              window.setTimeout(() => {
                const target = document.getElementById(
                  'admin-business-wallet-credit'
                );
                if (target && typeof target.scrollIntoView === 'function') {
                  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              }, 0);
            }}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 text-xs font-bold text-white bg-[#0D93AA] hover:bg-[#0b8296] rounded-lg whitespace-nowrap"
          >
            Credit Business Wallet
          </button>
        ) : null}
        {business ? (
          <button
            type="button"
            onClick={() => setStatementOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download Statement
          </button>
        ) : null}
        {business ? (
          <Link
            to={`/super-admin/wallets/ledger?businessId=${encodeURIComponent(business.businessId)}`}
            className="inline-flex items-center justify-center h-10 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg whitespace-nowrap"
          >
            View Ledger
          </Link>
        ) : null}
      </div>

      {businessLoading ? (
        <p className="text-xs text-slate-500 inline-flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Loading business…
        </p>
      ) : null}

      {businessError ? (
        <div role="alert" className="space-y-2">
          <p className="text-xs text-red-700 inline-flex items-start gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            {businessError}
          </p>
          <button
            type="button"
            onClick={() => void loadBusiness()}
            className="text-xs font-semibold text-[#0D93AA]"
          >
            Retry business
          </button>
        </div>
      ) : null}

      {business ? (
        <section className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Fact label="Business name" value={business.name} />
          <Fact
            label="Business ID"
            value={business.businessId}
            copyValue={business.businessId}
          />
          <Fact label="Business Owner" value={business.ownerName || DASH} />
          <Fact
            label="Public Owner ID"
            value={business.ownerPublicId || DASH}
          />
          <Fact label="Business status" value={business.status || DASH} />
          <Fact label="Wallet status" value={walletStatusLabel} />
          <Fact
            label="Currency"
            value={summary?.wallet?.currency || DASH}
          />
          <Fact
            label="Wallet last updated"
            value={formatAdminBusinessWalletDirectoryTimestamp(
              summary?.wallet?.updatedAt
            )}
          />
          <Fact
            label="Last wallet activity"
            value={formatAdminBusinessWalletDirectoryTimestamp(
              summary?.wallet?.lastWalletActivityAt
            )}
          />
        </section>
      ) : null}

      {summaryLoading ? <LiveSharedWalletBalanceSkeleton /> : null}

      {!summaryLoading && summaryError ? (
        <div role="alert" className="space-y-2">
          <p className="text-xs text-red-700 inline-flex items-start gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            {summaryError}
          </p>
          <button
            type="button"
            onClick={() => void loadSummary()}
            className="text-xs font-semibold text-[#0D93AA]"
          >
            Retry wallet
          </button>
        </div>
      ) : null}

      {!summaryLoading &&
      !summaryError &&
      summary?.walletProvisioningState === 'not_provisioned' ? (
        <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-xl p-4">
          Wallet is not provisioned.
        </p>
      ) : null}

      {!summaryLoading &&
      !summaryError &&
      summary &&
      (summary.walletProvisioningState === 'unavailable' ||
        (summary.walletProvisioningState === 'provisioned' &&
          !summary.wallet)) ? (
        <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-xl p-4">
          Wallet balances are unavailable.
        </p>
      ) : null}

      {!summaryLoading &&
      !summaryError &&
      summary?.walletProvisioningState === 'provisioned' &&
      summary.wallet ? (
        <div className="space-y-2">
          {summaryRefreshing ? (
            <p className="text-xs text-slate-600" role="status">
              Refreshing wallet balances. Displayed amounts may be out of date
              until refresh completes.
            </p>
          ) : null}
          {summaryStale ? (
            <p className="text-xs text-amber-700" role="status">
              Displayed wallet balances may be stale. Refresh the wallet
              summary. The recorded credit remains successful.
            </p>
          ) : null}
          <LiveSharedWalletBalanceCards
            availableBalanceNgwee={summary.wallet.availableBalanceNgwee}
            settledBalanceNgwee={summary.wallet.settledBalanceNgwee}
            heldBalanceNgwee={summary.wallet.heldBalanceNgwee}
          />
        </div>
      ) : null}

      {showCredit && canCredit && business ? (
        <div id="admin-business-wallet-credit">
          <AdminBusinessWalletCredit
            key={business.businessId}
            businessId={business.businessId}
            businessName={business.name}
            onCredited={refreshAfterCredit}
          />
        </div>
      ) : null}

      <section className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900">
          Transaction history
        </h2>

        {!(walletNotProvisioned || walletUnavailable) ? (
          <div className="flex flex-col lg:flex-row lg:items-end gap-3">
            <label className="flex flex-col gap-1 min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                From Date
              </span>
              <input
                id="business-wallet-from-date"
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
                id="business-wallet-to-date"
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
        ) : null}
        {filterError ? (
          <p className="text-xs font-semibold text-red-700">{filterError}</p>
        ) : null}

        {ledger.page?.ledgerStatus === 'incomplete_history' ? (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-xl p-3">
            Transaction history may be incomplete.
          </p>
        ) : null}
        {ledger.page?.ledgerStatus === 'unsupported_ledger_activity' ? (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-xl p-3">
            Some transaction records are unavailable.
          </p>
        ) : null}

        {ledger.status === 'loading' ? (
          <p className="text-xs text-slate-500 inline-flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Loading transaction history…
          </p>
        ) : null}

        {ledger.status === 'error' ? (
          <div role="alert" className="space-y-2">
            <p className="text-xs text-red-700">
              {ledger.error || 'Transaction history unavailable'}
            </p>
            <button
              type="button"
              onClick={ledger.refresh}
              className="text-xs font-semibold text-[#0D93AA]"
            >
              Retry activity
            </button>
          </div>
        ) : null}

        {showNoActivity ? (
          <p className="text-xs text-slate-500">No activity</p>
        ) : null}

        {walletNotProvisioned && ledger.status === 'ready' ? (
          <p className="text-xs text-slate-500">Wallet not provisioned</p>
        ) : null}
        {walletUnavailable && ledger.status === 'ready' ? (
          <p className="text-xs text-slate-500">Wallet unavailable</p>
        ) : null}

        {filtersApplied &&
        ledger.status === 'ready' &&
        ledger.entries.length === 0 &&
        !showNoActivity &&
        !walletNotProvisioned &&
        !walletUnavailable ? (
          <p className="text-xs text-slate-500">
            No transactions found for the selected dates.
          </p>
        ) : null}

        {ledger.status === 'ready' && ledger.entries.length > 0 ? (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Date & Time</th>
                    <th className="px-3 py-2 font-semibold">
                      Transaction Reference
                    </th>
                    <th className="px-3 py-2 font-semibold">Transaction Type</th>
                    <th className="px-3 py-2 font-semibold text-right">
                      Credit (ZMW)
                    </th>
                    <th className="px-3 py-2 font-semibold text-right">
                      Debit (ZMW)
                    </th>
                    <th className="px-3 py-2 font-semibold text-right">
                      Available After (ZMW)
                    </th>
                    <th className="px-3 py-2 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledger.entries.map((entry) => (
                    <tr key={entry.entryId}>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {formatBusinessWalletLedgerDateTime(entry.createdAt)}
                      </td>
                      <td className="px-3 py-2">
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
                      <td className="px-3 py-2 whitespace-nowrap">
                        {entry.type === 'manual_credit'
                          ? 'Manual Credit'
                          : 'Unavailable'}
                      </td>
                      <td
                        className={`${amountClass} px-3 py-2 text-right tabular-nums whitespace-nowrap`}
                      >
                        {creditLabel(entry)}
                      </td>
                      <td
                        className={`${amountClass} px-3 py-2 text-right tabular-nums whitespace-nowrap`}
                      >
                        {DASH}
                      </td>
                      <td
                        className={`${amountClass} px-3 py-2 text-right tabular-nums whitespace-nowrap`}
                      >
                        {availableAfterLabel(entry)}
                      </td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => setSelectedEntry(entry)}
                          className="inline-flex items-center h-8 px-2 text-[11px] font-semibold text-[#0D93AA] cursor-pointer whitespace-nowrap"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden space-y-3">
              {ledger.entries.map((entry) => (
                <article
                  key={entry.entryId}
                  className="border border-slate-100 rounded-xl p-3 space-y-2"
                >
                  <p className="text-xs font-semibold text-slate-800">
                    {entry.type === 'manual_credit'
                      ? 'Manual Credit'
                      : 'Unavailable'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatBusinessWalletLedgerDateTime(entry.createdAt)}
                  </p>
                  <p className="font-mono text-[11px] text-slate-600 break-all">
                    {entry.entryId}
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Credit (ZMW)
                      </p>
                      <p className="font-mono tabular-nums">
                        {creditLabel(entry)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Debit (ZMW)
                      </p>
                      <p className="font-mono tabular-nums">{DASH}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Available after (ZMW)
                      </p>
                      <p className="font-mono tabular-nums">
                        {availableAfterLabel(entry)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedEntry(entry)}
                    className="inline-flex items-center justify-center w-full h-9 text-[11px] font-semibold text-[#0D93AA] cursor-pointer"
                  >
                    View Details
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
              className="text-xs font-semibold text-[#0D93AA]"
            >
              Retry
            </button>
          </div>
        ) : null}

        {ledger.hasMore ? (
          <button
            type="button"
            disabled={ledger.isLoadingMore}
            onClick={ledger.loadMore}
            className="text-xs font-semibold text-[#0D93AA] disabled:opacity-60"
          >
            {ledger.isLoadingMore ? 'Loading more…' : 'Load more'}
          </button>
        ) : null}
      </section>

      {selectedEntry && businessId ? (
        <BusinessWalletLedgerDetailDrawer
          entry={selectedEntry}
          role="super_admin"
          businessName={business?.name || ''}
          businessId={businessId}
          onClose={() => setSelectedEntry(null)}
        />
      ) : null}

      {statementOpen && business ? (
        <BusinessWalletStatementDialog
          open={statementOpen}
          role="super_admin"
          businessId={business.businessId}
          businessName={business.name}
          onClose={() => setStatementOpen(false)}
        />
      ) : null}
    </div>
  );
};
