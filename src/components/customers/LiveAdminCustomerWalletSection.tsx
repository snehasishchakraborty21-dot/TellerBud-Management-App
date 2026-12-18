import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { formatAdminCustomerTimestamp } from '../../auth/adminCustomers';
import {
  adminCustomerWalletActivityLabel,
  formatAdminCustomerWalletZmw,
  isAdminCustomerWalletTestFunding,
  mapAdminCustomerWalletError,
} from '../../auth/adminCustomerWallet';
import {
  getAdminCustomerWalletSummary,
  listAdminCustomerWalletActivity,
} from '../../services/adminCustomerWalletService';
import type {
  AdminCustomerWalletActivityItem,
  GetAdminCustomerWalletSummaryResponse,
} from '../../types/adminCustomerWallet';
import { DEFAULT_ADMIN_CUSTOMER_WALLET_ACTIVITY_PAGE_SIZE } from '../../types/adminCustomerWallet';

export interface LiveAdminCustomerWalletSectionProps {
  customerId: string;
  sessionKey: string;
}

function BalanceFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className="text-xs font-semibold text-slate-800">{value}</p>
    </div>
  );
}

function ActivityRow({ entry }: { entry: AdminCustomerWalletActivityItem }) {
  const unsupported = entry.type === 'unsupported';
  return (
    <li className="py-2.5 border-b border-slate-100 last:border-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-800">
            {adminCustomerWalletActivityLabel(entry.type)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {formatAdminCustomerTimestamp(entry.createdAt)}
          </p>
          {entry.reference ? (
            <p className="text-[10px] font-mono text-slate-400 mt-0.5 break-all">
              {entry.reference}
            </p>
          ) : null}
        </div>
        <p className="text-xs font-semibold text-slate-800 shrink-0">
          {unsupported || entry.amount === null
            ? '—'
            : formatAdminCustomerWalletZmw(entry.amount)}
        </p>
      </div>
      {isAdminCustomerWalletTestFunding(entry.type) ? (
        <p className="text-[10px] text-slate-500 mt-1">Test funding</p>
      ) : null}
    </li>
  );
}

/**
 * Read-only live Super Admin wallet summary and activity for one directory customer.
 * Independent of Customer detail loading. Never uses mock wallet data.
 */
export const LiveAdminCustomerWalletSection: React.FC<
  LiveAdminCustomerWalletSectionProps
> = ({ customerId, sessionKey }) => {
  const summaryRequestIdRef = useRef(0);
  const activityRequestIdRef = useRef(0);
  const customerIdRef = useRef(customerId);
  const sessionKeyRef = useRef(sessionKey);
  customerIdRef.current = customerId;
  sessionKeyRef.current = sessionKey;

  const [summary, setSummary] =
    useState<GetAdminCustomerWalletSummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [entries, setEntries] = useState<AdminCustomerWalletActivityItem[]>(
    []
  );
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [activityStatusOk, setActivityStatusOk] = useState(true);
  const [partialHistory, setPartialHistory] = useState(false);
  const [includesTestData, setIncludesTestData] = useState(false);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityLoadingMore, setActivityLoadingMore] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [activityLoaded, setActivityLoaded] = useState(false);

  const loadSummary = useCallback(async () => {
    const requestId = ++summaryRequestIdRef.current;
    const idAtStart = customerIdRef.current.trim();
    const keyAtStart = sessionKeyRef.current;
    const isCurrent = () =>
      requestId === summaryRequestIdRef.current &&
      idAtStart === customerIdRef.current.trim() &&
      keyAtStart === sessionKeyRef.current;

    setSummaryLoading(true);
    setSummaryError(null);
    setSummary(null);

    try {
      const result = await getAdminCustomerWalletSummary(idAtStart);
      if (!isCurrent()) return;
      setSummary(result);
    } catch (err) {
      if (!isCurrent()) return;
      setSummaryError(mapAdminCustomerWalletError(err).message);
    } finally {
      if (isCurrent()) setSummaryLoading(false);
    }
  }, []);

  const loadActivity = useCallback(async (pageToken?: string | null) => {
    const requestId = ++activityRequestIdRef.current;
    const idAtStart = customerIdRef.current.trim();
    const keyAtStart = sessionKeyRef.current;
    const appending = Boolean(pageToken);
    const isCurrent = () =>
      requestId === activityRequestIdRef.current &&
      idAtStart === customerIdRef.current.trim() &&
      keyAtStart === sessionKeyRef.current;

    if (appending) {
      setActivityLoadingMore(true);
    } else {
      setActivityLoading(true);
      setActivityError(null);
      setEntries([]);
      setNextPageToken(null);
      setActivityLoaded(false);
      setActivityStatusOk(true);
      setPartialHistory(false);
      setIncludesTestData(false);
    }

    try {
      const page = await listAdminCustomerWalletActivity({
        customerId: idAtStart,
        pageSize: DEFAULT_ADMIN_CUSTOMER_WALLET_ACTIVITY_PAGE_SIZE,
        pageToken: pageToken ?? null,
      });
      if (!isCurrent()) return;
      setEntries((current) =>
        appending ? [...current, ...page.entries] : page.entries
      );
      setNextPageToken(page.nextPageToken);
      setActivityStatusOk(
        (current) => current && page.activityStatus === 'ok'
      );
      setPartialHistory(
        (current) =>
          current || page.activityStatus === 'unsupported_wallet_activity'
      );
      setIncludesTestData((current) => current || page.includesTestData);
      setActivityLoaded(true);
      setActivityError(null);
    } catch (err) {
      if (!isCurrent()) return;
      setActivityError(mapAdminCustomerWalletError(err).message);
    } finally {
      if (isCurrent()) {
        setActivityLoading(false);
        setActivityLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    summaryRequestIdRef.current += 1;
    activityRequestIdRef.current += 1;
    setPartialHistory(false);
    setIncludesTestData(false);
    setActivityStatusOk(true);
    void loadSummary();
    void loadActivity(null);
  }, [customerId, sessionKey, loadSummary, loadActivity]);

  const showNoActivity =
    activityLoaded &&
    !activityLoading &&
    !activityError &&
    entries.length === 0 &&
    activityStatusOk &&
    nextPageToken === null &&
    !partialHistory &&
    !includesTestData;

  return (
    <section className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-slate-900">Wallet</h2>
        <button
          type="button"
          onClick={() => {
            void loadSummary();
            void loadActivity(null);
          }}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh wallet
        </button>
      </div>

      {summaryLoading ? (
        <p className="text-xs text-slate-500 inline-flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Loading wallet…
        </p>
      ) : null}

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
        <p className="text-xs text-slate-600">Wallet is not provisioned.</p>
      ) : null}

      {!summaryLoading &&
      !summaryError &&
      summary &&
      (summary.walletProvisioningState === 'unavailable' ||
        (summary.walletProvisioningState === 'provisioned' &&
          !summary.wallet)) ? (
        <p className="text-xs text-slate-600">
          Wallet balances are unavailable.
        </p>
      ) : null}

      {!summaryLoading &&
      !summaryError &&
      summary?.walletProvisioningState === 'provisioned' &&
      summary.wallet ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <BalanceFact
            label="Settled"
            value={formatAdminCustomerWalletZmw(summary.wallet.settledBalance)}
          />
          <BalanceFact
            label="Held"
            value={formatAdminCustomerWalletZmw(summary.wallet.heldAmount)}
          />
          <BalanceFact
            label="Available"
            value={formatAdminCustomerWalletZmw(summary.wallet.availableAmount)}
          />
        </div>
      ) : null}

      <div className="pt-2 border-t border-slate-100 space-y-3">
        <h3 className="text-xs font-bold text-slate-800">Wallet activity</h3>

        {partialHistory ? (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-xl p-3 leading-relaxed">
            Partial wallet history.
          </p>
        ) : null}

        {includesTestData ? (
          <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-100 rounded-xl p-3 leading-relaxed">
            Includes test funding.
          </p>
        ) : null}

        {activityLoading ? (
          <p className="text-xs text-slate-500 inline-flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Loading wallet activity…
          </p>
        ) : null}

        {!activityLoading && activityError ? (
          <div role="alert" className="space-y-2">
            <p className="text-xs text-red-700">{activityError}</p>
            <button
              type="button"
              onClick={() =>
                void loadActivity(entries.length > 0 ? nextPageToken : null)
              }
              className="text-xs font-semibold text-[#0D93AA]"
            >
              Retry activity
            </button>
          </div>
        ) : null}

        {showNoActivity ? (
          <p className="text-xs text-slate-500">No activity</p>
        ) : null}

        {!activityLoading && entries.length > 0 ? (
          <ul>
            {entries.map((entry) => (
              <ActivityRow key={entry.entryId} entry={entry} />
            ))}
          </ul>
        ) : null}

        {!activityLoading && !activityError && nextPageToken ? (
          <button
            type="button"
            disabled={activityLoadingMore}
            onClick={() => void loadActivity(nextPageToken)}
            className="text-xs font-semibold text-[#0D93AA] disabled:opacity-60"
          >
            {activityLoadingMore ? 'Loading more…' : 'Load more'}
          </button>
        ) : null}
      </div>
    </section>
  );
};
