import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Banknote,
  Copy,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  formatAdminCustomerWalletDirectoryCardAmount,
  formatAdminCustomerWalletListingAmount,
  formatAdminCustomerWalletTimestamp,
  mapAdminCustomerWalletError,
  adminCustomerWalletProvisioningLabel,
} from '../../auth/adminCustomerWallet';
import {
  adminCustomerWalletDirectoryDisplayName,
  adminCustomerWalletDirectoryInitials,
  adminCustomerWalletRegistrationStatusLabel,
  normalizeAdminCustomerWalletCustomerId,
  normalizeAdminCustomerWalletPhone,
} from '../../auth/adminCustomerWalletDirectory';
import { listAdminCustomerWallets } from '../../services/adminCustomerWalletService';
import type {
  AdminCustomerWalletDirectoryItem,
  AdminCustomerWalletSearchMode,
} from '../../types/adminCustomerWalletDirectory';
import { DEFAULT_ADMIN_CUSTOMER_WALLETS_PAGE_SIZE } from '../../types/adminCustomerWalletDirectory';

const DASH = '—';

function walletHref(customerId: string): string {
  return `/super-admin/wallets/customers/${encodeURIComponent(customerId)}`;
}

function directoryBalance(
  row: AdminCustomerWalletDirectoryItem,
  field: 'availableBalance' | 'settledBalance' | 'heldBalance'
): string {
  if (row.walletProvisioningState !== 'provisioned') return DASH;
  return formatAdminCustomerWalletListingAmount(row[field]);
}

function directoryCardBalance(
  row: AdminCustomerWalletDirectoryItem,
  field: 'availableBalance' | 'settledBalance' | 'heldBalance'
): string {
  return formatAdminCustomerWalletDirectoryCardAmount(
    row.walletProvisioningState,
    row.currency,
    row[field]
  );
}

function StatusBadge({
  label,
  tone,
}: {
  label: string;
  tone: 'neutral' | 'good' | 'warn' | 'muted';
}) {
  const classes =
    tone === 'good'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-100'
      : tone === 'warn'
        ? 'bg-amber-50 text-amber-900 border-amber-100'
        : tone === 'muted'
          ? 'bg-slate-50 text-slate-600 border-slate-200'
          : 'bg-slate-50 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${classes}`}
    >
      {label}
    </span>
  );
}

function CopyCustomerId({ customerId }: { customerId: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0D93AA] cursor-pointer"
      aria-label={`Copy Customer ID ${customerId}`}
      title={customerId}
      onClick={() => {
        void navigator.clipboard?.writeText(customerId).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      <Copy className="w-3 h-3" aria-hidden="true" />
      <span className="sr-only">{copied ? 'Copied' : 'Copy Customer ID'}</span>
      {copied ? <span aria-hidden="true">Copied</span> : null}
    </button>
  );
}

function CustomerIdentity({
  row,
}: {
  row: AdminCustomerWalletDirectoryItem;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <div className="w-8 h-8 rounded-full bg-[#0D93AA]/10 text-[#0D93AA] text-[11px] font-bold flex items-center justify-center shrink-0">
        {adminCustomerWalletDirectoryInitials(row)}
      </div>
      <div>
        <p className="font-semibold text-slate-900">
          {adminCustomerWalletDirectoryDisplayName(row)}
        </p>
        <div className="flex items-center gap-1.5">
          <p
            className={`text-[10px] font-mono text-slate-500 ${
              row.customerId.length > 32
                ? 'truncate max-w-[16rem]'
                : 'whitespace-nowrap'
            }`}
            title={row.customerId}
          >
            {row.customerId}
          </p>
          <CopyCustomerId customerId={row.customerId} />
        </div>
      </div>
    </div>
  );
}

/**
 * Live Super Admin Customer Wallets directory.
 * One listAdminCustomerWallets request per page or exact lookup.
 */
export const LiveAdminCustomerWalletsDirectory: React.FC = () => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);
  const loadingMoreRef = useRef(false);

  const [customers, setCustomers] = useState<AdminCustomerWalletDirectoryItem[]>(
    []
  );
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchActive, setSearchActive] = useState(false);

  const [searchMode, setSearchMode] =
    useState<AdminCustomerWalletSearchMode>('phone');
  const [phoneLocal, setPhoneLocal] = useState('');
  const [customerIdQuery, setCustomerIdQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const applyPage = (
    pageCustomers: AdminCustomerWalletDirectoryItem[],
    token: string | null,
    append: boolean
  ) => {
    setCustomers((prev) => {
      const base = append ? prev : [];
      const seen = new Set(base.map((row) => row.customerId));
      const merged = [...base];
      for (const row of pageCustomers) {
        if (!seen.has(row.customerId)) {
          seen.add(row.customerId);
          merged.push(row);
        }
      }
      return merged;
    });
    setNextPageToken(token);
  };

  const loadDirectoryPage = useCallback(
    async (pageToken: string | null, append: boolean) => {
      const requestId = ++requestIdRef.current;
      const keyAtStart = sessionKeyRef.current;
      if (append) {
        if (loadingMoreRef.current) return;
        loadingMoreRef.current = true;
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
        setNextPageToken(null);
      }
      try {
        const page = await listAdminCustomerWallets({
          pageSize: DEFAULT_ADMIN_CUSTOMER_WALLETS_PAGE_SIZE,
          ...(pageToken ? { pageToken } : {}),
        });
        if (
          requestId !== requestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        if (append && pageToken && page.nextPageToken === pageToken) {
          setError('Customer wallet directory cannot continue this page.');
          setNextPageToken(null);
          return;
        }
        applyPage(page.customers, page.nextPageToken, append);
        setError(null);
      } catch (err) {
        if (
          requestId !== requestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        if (!append) {
          setCustomers([]);
          setNextPageToken(null);
        }
        setError(mapAdminCustomerWalletError(err).message);
      } finally {
        if (
          requestId === requestIdRef.current &&
          keyAtStart === sessionKeyRef.current
        ) {
          setLoading(false);
          setLoadingMore(false);
          loadingMoreRef.current = false;
        }
      }
    },
    []
  );

  const restoreDirectory = useCallback(() => {
    setSearchActive(false);
    setSearchError(null);
    setSearchMode('phone');
    setPhoneLocal('');
    setCustomerIdQuery('');
    void loadDirectoryPage(null, false);
  }, [loadDirectoryPage]);

  const handleSearch = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setSearchError(null);
    setError(null);

    let payload: { customerId: string } | { phoneE164: string };
    if (searchMode === 'phone') {
      const normalized = normalizeAdminCustomerWalletPhone(phoneLocal);
      if (normalized.ok === false) {
        setSearchError(normalized.message);
        return;
      }
      payload = { phoneE164: normalized.phoneE164 };
    } else {
      const normalized = normalizeAdminCustomerWalletCustomerId(customerIdQuery);
      if (normalized.ok === false) {
        setSearchError(normalized.message);
        return;
      }
      payload = { customerId: normalized.customerId };
    }

    setSearchLoading(true);
    try {
      const page = await listAdminCustomerWallets(payload);
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setSearchActive(true);
      setCustomers(page.customers);
      setNextPageToken(null);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setSearchActive(true);
      setCustomers([]);
      setNextPageToken(null);
      setSearchError(mapAdminCustomerWalletError(err).message);
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setSearchLoading(false);
        setLoading(false);
      }
    }
  }, [searchMode, phoneLocal, customerIdQuery]);

  useEffect(() => {
    document.title = 'Customer Wallets | TellerBud';
    setCustomers([]);
    setSearchActive(false);
    setSearchError(null);
    void loadDirectoryPage(null, false);
  }, [sessionKey, loadDirectoryPage]);

  const showEmptyDirectory =
    !loading && !error && !searchActive && customers.length === 0 && !nextPageToken;
  const showEmptyScan =
    !loading && !error && customers.length === 0 && Boolean(nextPageToken);

  return (
    <div
      id="live-customer-wallets-directory"
      className="p-3 sm:p-5 lg:p-4 xl:p-6 space-y-3 w-full min-h-0 overflow-y-auto"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setSearchActive(false);
            setSearchError(null);
            void loadDirectoryPage(null, false);
          }}
          disabled={loading || searchLoading}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
          />
          Refresh
        </button>
        <Link
          id="btn-credit-customer-wallet"
          to="/super-admin/wallets/credit-customer-wallet"
          className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 text-xs font-bold text-white bg-[#0D93AA] hover:bg-[#0b8296] rounded-lg"
        >
          <Banknote size={14} />
          Credit Customer Wallet
        </Link>
      </div>

      <form
        className="bg-white border border-gray-100 rounded-xl shadow-sm p-4 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSearch();
        }}
      >
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setSearchMode('phone');
              setSearchError(null);
              if (searchActive) restoreDirectory();
            }}
            className={`h-9 px-3 text-xs font-semibold rounded-lg border cursor-pointer ${
              searchMode === 'phone'
                ? 'bg-[#0D93AA] text-white border-[#0D93AA]'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            Mobile Number
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchMode('customerId');
              setSearchError(null);
              if (searchActive) restoreDirectory();
            }}
            className={`h-9 px-3 text-xs font-semibold rounded-lg border cursor-pointer ${
              searchMode === 'customerId'
                ? 'bg-[#0D93AA] text-white border-[#0D93AA]'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            Customer ID
          </button>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          {searchMode === 'phone' ? (
            <div className="flex flex-1 min-w-0 h-10 border border-slate-200 rounded-lg overflow-hidden bg-white">
              <span className="inline-flex items-center px-3 text-xs font-semibold text-slate-600 bg-slate-50 border-r border-slate-200 shrink-0">
                +260
              </span>
              <label className="sr-only" htmlFor="customer-wallet-phone-lookup">
                Mobile Number
              </label>
              <input
                id="customer-wallet-phone-lookup"
                value={phoneLocal}
                onChange={(event) => {
                  const raw = event.target.value;
                  const compact = raw.trim();
                  if (compact.startsWith('+260')) {
                    setPhoneLocal(compact.slice(4));
                    return;
                  }
                  if (/^260\d{9}$/.test(compact.replace(/\s/g, ''))) {
                    setPhoneLocal(compact.replace(/\s/g, '').slice(3));
                    return;
                  }
                  setPhoneLocal(raw);
                }}
                placeholder="9 local digits"
                inputMode="tel"
                autoComplete="off"
                className="flex-1 min-w-0 h-10 px-3 text-sm border-0 outline-none"
              />
            </div>
          ) : (
            <>
              <label className="sr-only" htmlFor="customer-wallet-id-lookup">
                Customer ID
              </label>
              <input
                id="customer-wallet-id-lookup"
                value={customerIdQuery}
                onChange={(event) => setCustomerIdQuery(event.target.value)}
                placeholder="Customer ID"
                autoComplete="off"
                className="flex-1 min-w-0 h-10 px-3 text-sm border border-slate-200 rounded-lg"
              />
            </>
          )}
          <div className="flex gap-2 shrink-0">
            <button
              type="submit"
              disabled={searchLoading}
              className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 h-10 px-4 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg hover:bg-[#0b8296] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {searchLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              Search
            </button>
            <button
              type="button"
              onClick={restoreDirectory}
              className="inline-flex flex-1 sm:flex-none items-center justify-center h-10 px-4 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              Clear
            </button>
          </div>
        </div>
      </form>
      {searchError ? (
        <p role="alert" className="text-xs text-red-700">
          {searchError}
        </p>
      ) : null}

      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800"
        >
          <div className="flex items-start gap-2 flex-1">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadDirectoryPage(null, false)}
            className="text-xs font-bold text-[#0D93AA] cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <div className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
        {loading && customers.length === 0 ? (
          <div className="p-8 flex items-center justify-center gap-2 text-xs text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading Customer Wallets…
          </div>
        ) : showEmptyDirectory ? (
          <div className="p-8 text-center text-xs text-gray-500">
            No Customers with a verified phone are available on this directory
            page.
          </div>
        ) : showEmptyScan ? (
          <div className="p-8 text-center text-xs text-gray-500">
            No customers were returned on this directory scan.
          </div>
        ) : searchActive && customers.length === 0 && !searchError ? (
          <div className="p-8 text-center text-xs text-gray-500">
            Customer not found.
          </div>
        ) : searchActive && customers.length === 0 ? (
          <div className="p-8" />
        ) : (
          <>
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-2 py-2.5 font-semibold min-w-[14.5rem]">
                      Customer
                    </th>
                    <th className="px-2 py-2.5 font-semibold whitespace-nowrap">
                      Registered Mobile
                    </th>
                    <th className="px-2 py-2.5 font-semibold">
                      Registration Status
                    </th>
                    <th className="px-2 py-2.5 font-semibold">Wallet Status</th>
                    <th className="px-2 py-2.5 font-semibold text-right whitespace-nowrap">
                      Available (ZMW)
                    </th>
                    <th className="px-2 py-2.5 font-semibold text-right whitespace-nowrap">
                      Settled (ZMW)
                    </th>
                    <th className="px-2 py-2.5 font-semibold text-right whitespace-nowrap">
                      Held (ZMW)
                    </th>
                    <th className="px-2 py-2.5 font-semibold whitespace-nowrap">
                      Last Updated
                    </th>
                    <th className="px-2 py-2.5 font-semibold whitespace-nowrap">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customers.map((row) => (
                    <tr
                      key={row.customerId}
                      className="group hover:bg-slate-50/80"
                    >
                      <td className="px-2 py-2.5 min-w-[14.5rem]">
                        <CustomerIdentity row={row} />
                      </td>
                      <td className="px-2 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                        {row.phoneE164}
                      </td>
                      <td className="px-2 py-2.5">
                        <StatusBadge
                          label={adminCustomerWalletRegistrationStatusLabel(
                            row.registrationStatus
                          )}
                          tone={
                            row.registrationStatus === 'active' ? 'good' : 'warn'
                          }
                        />
                      </td>
                      <td className="px-2 py-2.5">
                        <StatusBadge
                          label={adminCustomerWalletProvisioningLabel(
                            row.walletProvisioningState
                          )}
                          tone={
                            row.walletProvisioningState === 'provisioned'
                              ? 'good'
                              : row.walletProvisioningState === 'unavailable'
                                ? 'warn'
                                : 'muted'
                          }
                        />
                      </td>
                      <td className="px-2 py-2.5 font-mono text-right tabular-nums whitespace-nowrap">
                        {directoryBalance(row, 'availableBalance')}
                      </td>
                      <td className="px-2 py-2.5 font-mono text-right tabular-nums whitespace-nowrap">
                        {directoryBalance(row, 'settledBalance')}
                      </td>
                      <td className="px-2 py-2.5 font-mono text-right tabular-nums whitespace-nowrap">
                        {directoryBalance(row, 'heldBalance')}
                      </td>
                      <td className="px-2 py-2.5 whitespace-nowrap text-slate-600">
                        {formatAdminCustomerWalletTimestamp(row.walletUpdatedAt)}
                      </td>
                      <td className="px-2 py-2.5 whitespace-nowrap">
                        <Link
                          to={walletHref(row.customerId)}
                          className="inline-flex items-center h-8 px-2.5 text-[11px] font-semibold text-white bg-[#0D93AA] rounded-lg hover:bg-[#0b8296] whitespace-nowrap"
                        >
                          View Wallet
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:hidden divide-y divide-slate-100">
              {customers.map((row) => (
                <article key={row.customerId} className="p-3.5 space-y-2.5">
                  <CustomerIdentity row={row} />
                  <dl className="grid grid-cols-2 gap-2 text-xs">
                    <div className="col-span-2">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Registered mobile
                      </dt>
                      <dd className="font-mono text-slate-700">{row.phoneE164}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Registration
                      </dt>
                      <dd>
                        <StatusBadge
                          label={adminCustomerWalletRegistrationStatusLabel(
                            row.registrationStatus
                          )}
                          tone={
                            row.registrationStatus === 'active' ? 'good' : 'warn'
                          }
                        />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Wallet
                      </dt>
                      <dd>
                        <StatusBadge
                          label={adminCustomerWalletProvisioningLabel(
                            row.walletProvisioningState
                          )}
                          tone={
                            row.walletProvisioningState === 'provisioned'
                              ? 'good'
                              : row.walletProvisioningState === 'unavailable'
                                ? 'warn'
                                : 'muted'
                          }
                        />
                      </dd>
                    </div>
                    <div className="col-span-2 rounded-lg bg-[#001A41] px-3 py-2">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                        Available Balance
                      </dt>
                      <dd className="font-mono text-sm font-bold text-white tabular-nums break-words">
                        {directoryCardBalance(row, 'availableBalance')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Settled Balance
                      </dt>
                      <dd className="font-mono tabular-nums break-words">
                        {directoryCardBalance(row, 'settledBalance')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Held Balance
                      </dt>
                      <dd className="font-mono tabular-nums break-words">
                        {directoryCardBalance(row, 'heldBalance')}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Last updated
                      </dt>
                      <dd>
                        {formatAdminCustomerWalletTimestamp(row.walletUpdatedAt)}
                      </dd>
                    </div>
                  </dl>
                  <Link
                    to={walletHref(row.customerId)}
                    className="inline-flex items-center justify-center w-full h-10 px-3 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg hover:bg-[#0b8296] whitespace-nowrap"
                  >
                    View Wallet
                  </Link>
                </article>
              ))}
            </div>
          </>
        )}

        {!searchActive ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-t border-slate-100 bg-slate-50/50">
            <p className="text-[11px] text-slate-500">
              Loaded {customers.length} Customer
              {customers.length === 1 ? '' : 's'}
              {nextPageToken
                ? ' — use Load more for additional pages'
                : customers.length > 0
                  ? ' — end of loaded pages'
                  : ''}
              .
            </p>
            {nextPageToken ? (
              <button
                type="button"
                onClick={() => void loadDirectoryPage(nextPageToken, true)}
                disabled={loadingMore || loading}
                className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-[11px] font-semibold text-white bg-[#0D93AA] rounded-lg hover:bg-[#0b8296] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Load more
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
};
