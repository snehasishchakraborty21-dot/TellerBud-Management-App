import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Copy,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminBusinessWalletProvisioningLabel,
  formatAdminBusinessWalletCardNgwee,
  formatAdminBusinessWalletDirectoryTimestamp,
  formatAdminBusinessWalletListingNgwee,
  mapAdminBusinessWalletDirectoryError,
  normalizeAdminBusinessWalletBusinessId,
} from '../../auth/adminBusinessWalletDirectory';
import { listAdminBusinessWallets } from '../../services/adminBusinessWalletDirectoryService';
import type { AdminBusinessWalletDirectoryItem } from '../../types/adminBusinessWalletDirectory';
import type {
  AdminBusinessWalletProvisioningFilter,
  AdminBusinessWalletStatusFilter,
} from '../../types/adminBusinessWalletDirectory';
import { DEFAULT_ADMIN_BUSINESS_WALLETS_PAGE_SIZE } from '../../types/adminBusinessWalletDirectory';

const DASH = '—';

function walletHref(businessId: string): string {
  return `/super-admin/wallets/business-agent/${encodeURIComponent(businessId)}`;
}

function directoryBalance(
  row: AdminBusinessWalletDirectoryItem,
  field: 'availableBalanceNgwee' | 'settledBalanceNgwee' | 'heldBalanceNgwee'
): string {
  if (row.walletProvisioningState !== 'provisioned') return DASH;
  return formatAdminBusinessWalletListingNgwee(row[field]);
}

function directoryCardBalance(
  row: AdminBusinessWalletDirectoryItem,
  field: 'availableBalanceNgwee' | 'settledBalanceNgwee' | 'heldBalanceNgwee'
): string {
  return formatAdminBusinessWalletCardNgwee(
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

function CopyBusinessId({ businessId }: { businessId: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0D93AA] cursor-pointer"
      aria-label={`Copy Business ID ${businessId}`}
      title={businessId}
      onClick={() => {
        void navigator.clipboard?.writeText(businessId).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      <Copy className="w-3 h-3" aria-hidden="true" />
      <span className="sr-only">{copied ? 'Copied' : 'Copy Business ID'}</span>
      {copied ? <span aria-hidden="true">Copied</span> : null}
    </button>
  );
}

function BusinessIdentity({ row }: { row: AdminBusinessWalletDirectoryItem }) {
  return (
    <div className="min-w-0">
      <p className="font-semibold text-slate-900 break-words">{row.name}</p>
      <div className="flex items-center gap-1.5">
        <p
          className="text-[10px] font-mono text-slate-500 whitespace-nowrap"
          title={row.businessId}
        >
          {row.businessId}
        </p>
        <CopyBusinessId businessId={row.businessId} />
      </div>
    </div>
  );
}

function OwnerIdentity({ row }: { row: AdminBusinessWalletDirectoryItem }) {
  return (
    <div className="min-w-0">
      <p className="text-slate-800 break-words">{row.ownerName || DASH}</p>
      <p className="text-[10px] font-mono text-slate-500 whitespace-nowrap">
        {row.ownerPublicId || DASH}
      </p>
    </div>
  );
}

/**
 * Live Super Admin Business Global Wallets directory.
 * One listAdminBusinessWallets request per page or exact lookup.
 */
export const LiveAdminBusinessWalletsDirectory: React.FC = () => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);
  const loadingMoreRef = useRef(false);
  const statusFilterRef = useRef<AdminBusinessWalletStatusFilter>('ALL');
  const walletFilterRef = useRef<AdminBusinessWalletProvisioningFilter>('ALL');

  const [businesses, setBusinesses] = useState<
    AdminBusinessWalletDirectoryItem[]
  >([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchActive, setSearchActive] = useState(false);

  const [businessIdQuery, setBusinessIdQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] =
    useState<AdminBusinessWalletStatusFilter>('ALL');
  const [walletFilter, setWalletFilter] =
    useState<AdminBusinessWalletProvisioningFilter>('ALL');

  const applyPage = (
    pageBusinesses: AdminBusinessWalletDirectoryItem[],
    token: string | null,
    append: boolean
  ) => {
    setBusinesses((prev) => {
      const base = append ? prev : [];
      const seen = new Set(base.map((row) => row.businessId));
      const merged = [...base];
      for (const row of pageBusinesses) {
        if (!seen.has(row.businessId)) {
          seen.add(row.businessId);
          merged.push(row);
        }
      }
      return merged;
    });
    setNextPageToken(token);
  };

  const loadDirectoryPage = useCallback(
    async (
      pageToken: string | null,
      append: boolean,
      filters?: {
        status: AdminBusinessWalletStatusFilter;
        wallet: AdminBusinessWalletProvisioningFilter;
      }
    ) => {
      const requestId = ++requestIdRef.current;
      const keyAtStart = sessionKeyRef.current;
      const status = filters?.status ?? statusFilterRef.current;
      const wallet = filters?.wallet ?? walletFilterRef.current;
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
        const page = await listAdminBusinessWallets({
          pageSize: DEFAULT_ADMIN_BUSINESS_WALLETS_PAGE_SIZE,
          ...(pageToken ? { pageToken } : {}),
          ...(status !== 'ALL' ? { status } : {}),
          ...(wallet !== 'ALL' ? { walletProvisioningState: wallet } : {}),
        });
        if (
          requestId !== requestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        if (append && pageToken && page.nextPageToken === pageToken) {
          setError('Business wallet directory cannot continue this page.');
          setNextPageToken(null);
          return;
        }
        applyPage(page.businesses, page.nextPageToken, append);
        setError(null);
      } catch (err) {
        if (
          requestId !== requestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        if (!append) {
          setBusinesses([]);
          setNextPageToken(null);
        }
        setError(mapAdminBusinessWalletDirectoryError(err).message);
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
    setBusinessIdQuery('');
    setStatusFilter('ALL');
    setWalletFilter('ALL');
    statusFilterRef.current = 'ALL';
    walletFilterRef.current = 'ALL';
    void loadDirectoryPage(null, false, { status: 'ALL', wallet: 'ALL' });
  }, [loadDirectoryPage]);

  const handleSearch = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setSearchError(null);
    setError(null);

    const normalized = normalizeAdminBusinessWalletBusinessId(businessIdQuery);
    if (normalized.ok === false) {
      setSearchError(normalized.message);
      return;
    }

    setSearchLoading(true);
    try {
      const page = await listAdminBusinessWallets({
        businessId: normalized.businessId,
      });
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setSearchActive(true);
      setBusinesses(page.businesses);
      setNextPageToken(null);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setSearchActive(true);
      setBusinesses([]);
      setNextPageToken(null);
      setSearchError(mapAdminBusinessWalletDirectoryError(err).message);
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setSearchLoading(false);
        setLoading(false);
      }
    }
  }, [businessIdQuery]);

  const handleRefresh = useCallback(() => {
    if (searchActive) {
      void handleSearch();
      return;
    }
    void loadDirectoryPage(null, false);
  }, [handleSearch, loadDirectoryPage, searchActive]);

  useEffect(() => {
    document.title = 'Business Global Wallets | TellerBud';
    setBusinesses([]);
    setSearchActive(false);
    setSearchError(null);
    void loadDirectoryPage(null, false);
  }, [sessionKey, loadDirectoryPage]);

  const filtersActive = statusFilter !== 'ALL' || walletFilter !== 'ALL';
  const showEmptyDirectory =
    !loading &&
    !error &&
    !searchActive &&
    businesses.length === 0 &&
    !nextPageToken &&
    !filtersActive;
  const showEmptyFilters =
    !loading &&
    !error &&
    !searchActive &&
    businesses.length === 0 &&
    !nextPageToken &&
    filtersActive;
  const showEmptyScan =
    !loading &&
    !error &&
    !searchActive &&
    businesses.length === 0 &&
    Boolean(nextPageToken);

  return (
    <div
      id="live-business-wallets-directory"
      className="p-3 sm:p-5 lg:p-4 xl:p-6 space-y-3 w-full min-h-0 overflow-y-auto overflow-x-hidden"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2">
        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading || searchLoading}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
          />
          Refresh
        </button>
      </div>

      <form
        className="bg-white border border-gray-100 rounded-xl shadow-sm p-4 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSearch();
        }}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor="business-wallet-id-lookup">
            Business ID
          </label>
          <input
            id="business-wallet-id-lookup"
            value={businessIdQuery}
            onChange={(event) => setBusinessIdQuery(event.target.value)}
            placeholder="TB-BIZ-123456"
            autoComplete="off"
            aria-label="Business ID"
            className="flex-1 min-w-0 h-11 min-h-11 px-3 text-sm border border-slate-200 rounded-lg"
          />
          <div className="flex gap-2 shrink-0">
            <button
              type="submit"
              disabled={searchLoading}
              className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 h-11 min-h-11 px-4 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg hover:bg-[#0b8296] disabled:opacity-50 cursor-pointer whitespace-nowrap"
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
              className="inline-flex flex-1 sm:flex-none items-center justify-center h-11 min-h-11 px-4 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Business Status
            </span>
            <select
              id="business-wallet-status-filter"
              value={statusFilter}
              onChange={(event) => {
                const next = event.target
                  .value as AdminBusinessWalletStatusFilter;
                setStatusFilter(next);
                statusFilterRef.current = next;
                setSearchActive(false);
                setSearchError(null);
                void loadDirectoryPage(null, false, {
                  status: next,
                  wallet: walletFilterRef.current,
                });
              }}
              className="h-11 min-h-11 px-3 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="ALL">All Businesses</option>
              <option value="Active">Active</option>
              <option value="Suspended">Suspended</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Wallet Status
            </span>
            <select
              id="business-wallet-provisioning-filter"
              value={walletFilter}
              onChange={(event) => {
                const next = event.target
                  .value as AdminBusinessWalletProvisioningFilter;
                setWalletFilter(next);
                walletFilterRef.current = next;
                setSearchActive(false);
                setSearchError(null);
                void loadDirectoryPage(null, false, {
                  status: statusFilterRef.current,
                  wallet: next,
                });
              }}
              className="h-11 min-h-11 px-3 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="ALL">All Wallets</option>
              <option value="provisioned">Provisioned</option>
              <option value="not_provisioned">Not Provisioned</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </label>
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
        {loading && businesses.length === 0 ? (
          <div className="p-8 flex items-center justify-center gap-2 text-xs text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading Business Wallets…
          </div>
        ) : showEmptyDirectory ? (
          <div className="p-8 text-center text-xs text-gray-500">
            No Business wallets are available on this directory page.
          </div>
        ) : showEmptyFilters ? (
          <div className="p-8 text-center text-xs text-gray-500">
            No matching Business wallets.
          </div>
        ) : showEmptyScan ? (
          <div className="p-8 text-center text-xs text-gray-500">
            No businesses on this scan. Load more to continue.
          </div>
        ) : searchActive && businesses.length === 0 && !searchError ? (
          <div className="p-8 text-center text-xs text-gray-500">
            Business not found.
          </div>
        ) : searchActive && businesses.length === 0 ? (
          <div className="p-8" />
        ) : (
          <>
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-2 py-2.5 font-semibold min-w-[12rem]">
                      Business
                    </th>
                    <th className="px-2 py-2.5 font-semibold min-w-[8.5rem]">
                      Business Owner
                    </th>
                    <th className="px-2 py-2.5 font-semibold">
                      Business Status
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
                    <th className="px-2 py-2.5 font-semibold whitespace-nowrap min-w-[9.75rem]">
                      Last Updated
                    </th>
                    <th className="px-2 py-2.5 font-semibold whitespace-nowrap">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {businesses.map((row) => (
                    <tr
                      key={row.businessId}
                      className="group hover:bg-slate-50/80"
                    >
                      <td className="px-2 py-2.5 min-w-[12rem]">
                        <BusinessIdentity row={row} />
                      </td>
                      <td className="px-2 py-2.5">
                        <OwnerIdentity row={row} />
                      </td>
                      <td className="px-2 py-2.5">
                        <StatusBadge
                          label={row.status}
                          tone={row.status === 'Active' ? 'good' : 'warn'}
                        />
                      </td>
                      <td className="px-2 py-2.5">
                        <StatusBadge
                          label={adminBusinessWalletProvisioningLabel(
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
                        {directoryBalance(row, 'availableBalanceNgwee')}
                      </td>
                      <td className="px-2 py-2.5 font-mono text-right tabular-nums whitespace-nowrap">
                        {directoryBalance(row, 'settledBalanceNgwee')}
                      </td>
                      <td className="px-2 py-2.5 font-mono text-right tabular-nums whitespace-nowrap">
                        {directoryBalance(row, 'heldBalanceNgwee')}
                      </td>
                      <td className="px-2 py-2.5 whitespace-nowrap text-slate-600 min-w-[9.75rem]">
                        {formatAdminBusinessWalletDirectoryTimestamp(
                          row.walletUpdatedAt
                        )}
                      </td>
                      <td className="px-2 py-2.5 whitespace-nowrap">
                        <Link
                          to={walletHref(row.businessId)}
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
              {businesses.map((row) => (
                <article key={row.businessId} className="p-3.5 space-y-2.5">
                  <BusinessIdentity row={row} />
                  <OwnerIdentity row={row} />
                  <dl className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Business Status
                      </dt>
                      <dd>
                        <StatusBadge
                          label={row.status}
                          tone={row.status === 'Active' ? 'good' : 'warn'}
                        />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Wallet Status
                      </dt>
                      <dd>
                        <StatusBadge
                          label={adminBusinessWalletProvisioningLabel(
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
                      <dd className="font-mono text-sm font-bold text-white tabular-nums break-words whitespace-normal">
                        {directoryCardBalance(row, 'availableBalanceNgwee')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Settled Balance
                      </dt>
                      <dd className="font-mono tabular-nums break-words whitespace-normal">
                        {directoryCardBalance(row, 'settledBalanceNgwee')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Held Balance
                      </dt>
                      <dd className="font-mono tabular-nums break-words whitespace-normal">
                        {directoryCardBalance(row, 'heldBalanceNgwee')}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Last Updated
                      </dt>
                      <dd>
                        {formatAdminBusinessWalletDirectoryTimestamp(
                          row.walletUpdatedAt
                        )}
                      </dd>
                    </div>
                  </dl>
                  <Link
                    to={walletHref(row.businessId)}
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
              {businesses.length === 1
                ? '1 business loaded'
                : `${businesses.length} businesses loaded`}
              {nextPageToken && businesses.length === 0
                ? '. Load more to continue.'
                : ''}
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
