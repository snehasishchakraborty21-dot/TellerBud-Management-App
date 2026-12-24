import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Banknote,
  Copy,
  Loader2,
  RefreshCw,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminCustomerDisplayName } from '../../auth/adminCustomers';
import { mapAdminCustomersError } from '../../auth/adminCustomers';
import {
  adminCustomerWalletActivityClassification,
  adminCustomerWalletActivityCredit,
  adminCustomerWalletActivityDebit,
  adminCustomerWalletActivityHeldChange,
  adminCustomerWalletActivityLabel,
  adminCustomerWalletProvisioningLabel,
  formatAdminCustomerWalletListingAmount,
  formatAdminCustomerWalletTimestamp,
  formatAdminCustomerWalletZmwOrDash,
  mapAdminCustomerWalletError,
} from '../../auth/adminCustomerWallet';
import { adminCustomerWalletRegistrationStatusLabel } from '../../auth/adminCustomerWalletDirectory';
import { getAdminCustomer } from '../../services/adminCustomersService';
import {
  getAdminCustomerWalletSummary,
  listAdminCustomerWalletActivity,
} from '../../services/adminCustomerWalletService';
import type { AdminCustomerListItem } from '../../types/adminCustomers';
import type {
  AdminCustomerWalletActivityItem,
  GetAdminCustomerWalletSummaryResponse,
} from '../../types/adminCustomerWallet';
import { DEFAULT_ADMIN_CUSTOMER_WALLET_ACTIVITY_PAGE_SIZE } from '../../types/adminCustomerWallet';
import {
  LiveAdminCustomerWalletBalanceCards,
  LiveAdminCustomerWalletBalanceSkeleton,
} from './LiveAdminCustomerWalletBalanceCards';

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

function CopyReference({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0D93AA] cursor-pointer shrink-0"
      aria-label={`Copy ${label}`}
      title={value}
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      <Copy className="w-3 h-3" aria-hidden="true" />
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

function ActivityReferences({
  entry,
  compact = false,
}: {
  entry: AdminCustomerWalletActivityItem;
  compact?: boolean;
}) {
  return (
    <div className={`space-y-1 min-w-0 ${compact ? '' : 'max-w-[16rem]'}`}>
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        Transaction reference
      </p>
      <div className="flex items-start gap-1.5 min-w-0">
        <p
          className="font-mono text-[11px] text-slate-700 break-all"
          title={entry.entryId}
        >
          {entry.entryId}
        </p>
        <CopyReference value={entry.entryId} label="transaction reference" />
      </div>
      {entry.reference ? (
        <>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Related request reference
          </p>
          <div className="flex items-start gap-1.5 min-w-0">
            <p
              className="font-mono text-[11px] text-slate-600 break-all"
              title={entry.reference}
            >
              {entry.reference}
            </p>
            <CopyReference
              value={entry.reference}
              label="related request reference"
            />
          </div>
        </>
      ) : null}
    </div>
  );
}

function ActivityDetailModal({
  entry,
  onClose,
}: {
  entry: AdminCustomerWalletActivityItem;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-3 sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-4 sm:p-5 space-y-3 shadow-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-wallet-activity-detail-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h3
            id="customer-wallet-activity-detail-title"
            className="text-sm font-bold text-[#102025]"
          >
            Transaction details
          </h3>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Close transaction details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact
            label="Transaction reference"
            value={entry.entryId}
            copyValue={entry.entryId}
          />
          <Fact
            label="Transaction type"
            value={adminCustomerWalletActivityLabel(entry.type)}
          />
          <Fact
            label="Date and time"
            value={formatAdminCustomerWalletTimestamp(entry.createdAt)}
          />
          <Fact
            label="Transaction amount"
            value={formatAdminCustomerWalletZmwOrDash(entry.amount)}
          />
          <Fact
            label="Classification"
            value={adminCustomerWalletActivityClassification(entry.type)}
          />
          <Fact
            label="Held balance movement"
            value={adminCustomerWalletActivityHeldChange(entry) || '—'}
          />
          <Fact
            label="Settled balance after"
            value={formatAdminCustomerWalletZmwOrDash(entry.settledBalanceAfter)}
          />
          <Fact
            label="Held balance after"
            value={formatAdminCustomerWalletZmwOrDash(entry.heldAmountAfter)}
          />
          <Fact
            label="Available balance after"
            value={formatAdminCustomerWalletZmwOrDash(
              entry.availableAmountAfter
            )}
          />
          {entry.reference ? (
            <Fact
              label="Related request reference"
              value={entry.reference}
              copyValue={entry.reference}
            />
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center justify-center h-9 px-4 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg"
        >
          Close
        </button>
      </div>
    </div>
  );
}

export const LiveAdminCustomerWalletDetail: React.FC = () => {
  const { walletId } = useParams<{ walletId: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const customerId = (walletId || '').trim();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  const customerIdRef = useRef(customerId);
  sessionKeyRef.current = sessionKey;
  customerIdRef.current = customerId;

  const customerRequestIdRef = useRef(0);
  const summaryRequestIdRef = useRef(0);
  const activityRequestIdRef = useRef(0);

  const [customer, setCustomer] = useState<AdminCustomerListItem | null>(null);
  const [customerLoading, setCustomerLoading] = useState(true);
  const [customerError, setCustomerError] = useState<string | null>(null);
  const [customerNotFound, setCustomerNotFound] = useState(false);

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
  const [selectedEntry, setSelectedEntry] =
    useState<AdminCustomerWalletActivityItem | null>(null);

  const isCurrent = (
    requestId: number,
    requestRef: React.MutableRefObject<number>,
    idAtStart: string,
    keyAtStart: string
  ) =>
    requestId === requestRef.current &&
    idAtStart === customerIdRef.current.trim() &&
    keyAtStart === sessionKeyRef.current;

  const loadCustomer = useCallback(async () => {
    const requestId = ++customerRequestIdRef.current;
    const idAtStart = customerIdRef.current.trim();
    const keyAtStart = sessionKeyRef.current;
    setCustomerLoading(true);
    setCustomerError(null);
    setCustomerNotFound(false);
    setCustomer(null);

    if (!idAtStart) {
      setCustomerNotFound(true);
      setCustomerLoading(false);
      return;
    }

    try {
      const result = await getAdminCustomer(idAtStart);
      if (
        !isCurrent(
          requestId,
          customerRequestIdRef,
          idAtStart,
          keyAtStart
        )
      ) {
        return;
      }
      if (result.customer.customerId !== idAtStart) {
        setCustomerNotFound(true);
        return;
      }
      setCustomer(result.customer);
    } catch (err) {
      if (
        !isCurrent(
          requestId,
          customerRequestIdRef,
          idAtStart,
          keyAtStart
        )
      ) {
        return;
      }
      const mapped = mapAdminCustomersError(err);
      if (mapped.kind === 'not_found') {
        setCustomerNotFound(true);
      } else {
        setCustomerError(mapped.message);
      }
    } finally {
      if (
        isCurrent(
          requestId,
          customerRequestIdRef,
          idAtStart,
          keyAtStart
        )
      ) {
        setCustomerLoading(false);
      }
    }
  }, []);

  const loadSummary = useCallback(async () => {
    const requestId = ++summaryRequestIdRef.current;
    const idAtStart = customerIdRef.current.trim();
    const keyAtStart = sessionKeyRef.current;
    setSummaryLoading(true);
    setSummaryError(null);
    setSummary(null);

    if (!idAtStart) {
      setSummaryLoading(false);
      return;
    }

    try {
      const result = await getAdminCustomerWalletSummary(idAtStart);
      if (
        !isCurrent(requestId, summaryRequestIdRef, idAtStart, keyAtStart)
      ) {
        return;
      }
      setSummary(result);
    } catch (err) {
      if (
        !isCurrent(requestId, summaryRequestIdRef, idAtStart, keyAtStart)
      ) {
        return;
      }
      setSummaryError(mapAdminCustomerWalletError(err).message);
    } finally {
      if (
        isCurrent(requestId, summaryRequestIdRef, idAtStart, keyAtStart)
      ) {
        setSummaryLoading(false);
      }
    }
  }, []);

  const loadActivity = useCallback(async (pageToken?: string | null) => {
    const requestId = ++activityRequestIdRef.current;
    const idAtStart = customerIdRef.current.trim();
    const keyAtStart = sessionKeyRef.current;
    const appending = Boolean(pageToken);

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
      setSelectedEntry(null);
    }

    if (!idAtStart) {
      setActivityLoading(false);
      setActivityLoadingMore(false);
      return;
    }

    try {
      const page = await listAdminCustomerWalletActivity({
        customerId: idAtStart,
        pageSize: DEFAULT_ADMIN_CUSTOMER_WALLET_ACTIVITY_PAGE_SIZE,
        pageToken: pageToken ?? null,
      });
      if (
        !isCurrent(requestId, activityRequestIdRef, idAtStart, keyAtStart)
      ) {
        return;
      }
      setEntries((current) => {
        const base = appending ? current : [];
        const seen = new Set(base.map((row) => row.entryId));
        const merged = [...base];
        for (const row of page.entries) {
          if (!seen.has(row.entryId)) {
            seen.add(row.entryId);
            merged.push(row);
          }
        }
        return merged;
      });
      if (appending && pageToken && page.nextPageToken === pageToken) {
        setActivityError('Customer wallet activity cannot continue this page.');
        setNextPageToken(null);
        return;
      }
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
      if (
        !isCurrent(requestId, activityRequestIdRef, idAtStart, keyAtStart)
      ) {
        return;
      }
      setActivityError(mapAdminCustomerWalletError(err).message);
    } finally {
      if (
        isCurrent(requestId, activityRequestIdRef, idAtStart, keyAtStart)
      ) {
        setActivityLoading(false);
        setActivityLoadingMore(false);
      }
    }
  }, []);

  const refreshAll = useCallback(() => {
    void loadCustomer();
    void loadSummary();
    void loadActivity(null);
  }, [loadCustomer, loadSummary, loadActivity]);

  useEffect(() => {
    document.title = 'Customer Wallet | TellerBud';
    customerRequestIdRef.current += 1;
    summaryRequestIdRef.current += 1;
    activityRequestIdRef.current += 1;
    setPartialHistory(false);
    setIncludesTestData(false);
    setActivityStatusOk(true);
    setSelectedEntry(null);
    void loadCustomer();
    void loadSummary();
    void loadActivity(null);
  }, [customerId, sessionKey, loadCustomer, loadSummary, loadActivity]);

  const showNoActivity =
    activityLoaded &&
    !activityLoading &&
    !activityError &&
    entries.length === 0 &&
    activityStatusOk &&
    nextPageToken === null &&
    !partialHistory &&
    !includesTestData;

  const undatedActivity = entries.some((entry) => !entry.createdAt);

  const walletStatusLabel = summary
    ? adminCustomerWalletProvisioningLabel(summary.walletProvisioningState)
    : '—';

  if (customerNotFound) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 space-y-4 w-full">
        <div className="bg-white border border-gray-200/80 rounded-xl p-8 text-center shadow-xs">
          <h1 className="text-base font-bold text-[#102025] mb-2">
            Customer not found
          </h1>
          <p className="text-xs text-slate-500 mb-4 break-all">
            {customerId || '—'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/super-admin/wallets/customers')}
            className="inline-flex items-center justify-center h-9 px-4 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg"
          >
            Back to Customer Wallets
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      id="live-customer-wallet-detail"
      className="p-4 sm:p-6 lg:p-8 space-y-4 w-full pb-12"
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
        {customer ? (
          <Link
            to={`/super-admin/people/customers/${encodeURIComponent(customer.customerId)}`}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg whitespace-nowrap"
          >
            <UserRound className="w-3.5 h-3.5" />
            View Customer Profile
          </Link>
        ) : null}
        <Link
          to="/super-admin/wallets/credit-customer-wallet"
          className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 text-xs font-bold text-white bg-[#0D93AA] hover:bg-[#0b8296] rounded-lg whitespace-nowrap"
        >
          <Banknote size={14} />
          Credit Customer Wallet
        </Link>
      </div>

      {customerLoading ? (
        <p className="text-xs text-slate-500 inline-flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Loading customer…
        </p>
      ) : null}

      {customerError ? (
        <div role="alert" className="space-y-2">
          <p className="text-xs text-red-700 inline-flex items-start gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            {customerError}
          </p>
          <button
            type="button"
            onClick={() => void loadCustomer()}
            className="text-xs font-semibold text-[#0D93AA]"
          >
            Retry customer
          </button>
        </div>
      ) : null}

      {customer ? (
        <section className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Fact
            label="Customer name"
            value={adminCustomerDisplayName(customer)}
          />
          <Fact
            label="Customer ID"
            value={customer.customerId}
            copyValue={customer.customerId}
          />
          <Fact
            label="Registered mobile"
            value={customer.phoneE164 || '—'}
          />
          <Fact
            label="Registration status"
            value={adminCustomerWalletRegistrationStatusLabel(
              customer.registrationStatus
            )}
          />
          <Fact label="Wallet status" value={walletStatusLabel} />
          <Fact
            label="Currency"
            value={summary?.wallet?.currency || '—'}
          />
        </section>
      ) : null}

      {summaryLoading ? <LiveAdminCustomerWalletBalanceSkeleton /> : null}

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
        <LiveAdminCustomerWalletBalanceCards
          availableAmount={summary.wallet.availableAmount}
          settledBalance={summary.wallet.settledBalance}
          heldAmount={summary.wallet.heldAmount}
        />
      ) : null}

      <section className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900">
          Transaction history
        </h2>

        {partialHistory ? (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-xl p-3">
            Partial wallet history.
          </p>
        ) : null}

        {includesTestData ? (
          <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-100 rounded-xl p-3">
            Includes test funding.
          </p>
        ) : null}

        {undatedActivity ? (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-xl p-3">
            Some activity is missing a date.
          </p>
        ) : null}

        {activityLoading ? (
          <p className="text-xs text-slate-500 inline-flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Loading transaction history…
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
                      Held Change (ZMW)
                    </th>
                    <th className="px-3 py-2 font-semibold text-right">
                      Available After (ZMW)
                    </th>
                    <th className="px-3 py-2 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map((entry) => (
                    <tr key={entry.entryId}>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {formatAdminCustomerWalletTimestamp(entry.createdAt)}
                      </td>
                      <td className="px-3 py-2">
                        <ActivityReferences entry={entry} />
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {adminCustomerWalletActivityLabel(entry.type)}
                      </td>
                      <td className="px-3 py-2 font-mono text-right tabular-nums whitespace-nowrap">
                        {formatAdminCustomerWalletListingAmount(
                          adminCustomerWalletActivityCredit(entry)
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono text-right tabular-nums whitespace-nowrap">
                        {formatAdminCustomerWalletListingAmount(
                          adminCustomerWalletActivityDebit(entry)
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono text-right tabular-nums whitespace-nowrap">
                        {adminCustomerWalletActivityHeldChange(entry) || '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-right tabular-nums whitespace-nowrap">
                        {formatAdminCustomerWalletListingAmount(
                          entry.availableAmountAfter
                        )}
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
              {entries.map((entry) => (
                <article
                  key={entry.entryId}
                  className="border border-slate-100 rounded-xl p-3 space-y-2"
                >
                  <p className="text-xs font-semibold text-slate-800">
                    {adminCustomerWalletActivityLabel(entry.type)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatAdminCustomerWalletTimestamp(entry.createdAt)}
                  </p>
                  <ActivityReferences entry={entry} compact />
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Credit (ZMW)
                      </p>
                      <p className="font-mono tabular-nums">
                        {formatAdminCustomerWalletListingAmount(
                          adminCustomerWalletActivityCredit(entry)
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Debit (ZMW)
                      </p>
                      <p className="font-mono tabular-nums">
                        {formatAdminCustomerWalletListingAmount(
                          adminCustomerWalletActivityDebit(entry)
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Held change (ZMW)
                      </p>
                      <p className="font-mono tabular-nums">
                        {adminCustomerWalletActivityHeldChange(entry) || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Available after (ZMW)
                      </p>
                      <p className="font-mono tabular-nums">
                        {formatAdminCustomerWalletListingAmount(
                          entry.availableAmountAfter
                        )}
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
      </section>

      {selectedEntry ? (
        <ActivityDetailModal
          entry={selectedEntry}
          onClose={() => setSelectedEntry(null)}
        />
      ) : null}
    </div>
  );
};
