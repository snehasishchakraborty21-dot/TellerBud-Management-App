import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminCustomerDisplayName,
  adminCustomerRegistrationLabel,
  formatAdminCustomerTimestamp,
  mapAdminCustomersError,
} from '../../auth/adminCustomers';
import { listAdminCustomersPage } from '../../services/adminCustomersService';
import type { AdminCustomerListItem } from '../../types/adminCustomers';
import { DEFAULT_ADMIN_CUSTOMERS_PAGE_SIZE } from '../../types/adminCustomers';

/**
 * Live Super Admin Customer directory — listAdminCustomers only.
 * Server nextPageToken cursor; no invented totals or cross-page search.
 */
export const LiveAdminCustomersDirectory: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);

  const [customers, setCustomers] = useState<AdminCustomerListItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFirstPage = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoading(true);
    setError(null);
    setNextPageToken(null);
    try {
      const page = await listAdminCustomersPage({
        pageSize: DEFAULT_ADMIN_CUSTOMERS_PAGE_SIZE,
      });
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setCustomers(page.customers);
      setNextPageToken(page.nextPageToken);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setCustomers([]);
      setNextPageToken(null);
      setError(mapAdminCustomersError(err).message);
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setLoading(false);
      }
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextPageToken || loadingMore || loading) return;
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await listAdminCustomersPage({
        pageSize: DEFAULT_ADMIN_CUSTOMERS_PAGE_SIZE,
        pageToken: nextPageToken,
      });
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setCustomers((prev) => {
        const seen = new Set(prev.map((c) => c.customerId));
        const merged = [...prev];
        for (const row of page.customers) {
          if (!seen.has(row.customerId)) {
            seen.add(row.customerId);
            merged.push(row);
          }
        }
        return merged;
      });
      setNextPageToken(page.nextPageToken);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setError(mapAdminCustomersError(err).message);
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setLoadingMore(false);
      }
    }
  }, [nextPageToken, loadingMore, loading]);

  useEffect(() => {
    document.title = 'Customers | TellerBud';
    setCustomers([]);
    void loadFirstPage();
  }, [sessionKey, loadFirstPage]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-base font-bold text-[#102025]">Customers</h1>
          <p className="text-xs text-gray-500 mt-1 max-w-2xl leading-relaxed">
            Live Firebase Customer directory. Shown fields are saved or derived
            registration facts only — not wallet balances, activity counts, or
            identity document previews. Pagination uses the server cursor; this
            page does not invent a total Customer count.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadFirstPage()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
          />
          Refresh
        </button>
      </div>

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
            onClick={() => void loadFirstPage()}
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
            Loading Customers…
          </div>
        ) : !loading && !error && customers.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">
            No Customers with a verified phone are available in this directory
            page.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Verified phone</th>
                  <th className="px-4 py-3 font-semibold">Registration</th>
                  <th className="px-4 py-3 font-semibold">Phone verified</th>
                  <th className="px-4 py-3 font-semibold">Registration completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((row) => (
                  <tr
                    key={row.customerId}
                    className="hover:bg-slate-50/80 cursor-pointer"
                    onClick={() =>
                      navigate(
                        `/super-admin/people/customers/${encodeURIComponent(row.customerId)}`
                      )
                    }
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#0D93AA]/10 text-[#0D93AA] text-[11px] font-bold flex items-center justify-center shrink-0">
                          {row.avatarInitials}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">
                            {adminCustomerDisplayName(row)}
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono truncate">
                            {row.customerId}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      {row.phoneE164 || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                          row.registrationStatus === 'active' &&
                          row.registrationComplete
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-100'
                            : 'bg-amber-50 text-amber-900 border-amber-100'
                        }`}
                      >
                        {adminCustomerRegistrationLabel(row)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatAdminCustomerTimestamp(row.phoneVerifiedAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {row.registrationCompletedAt
                        ? formatAdminCustomerTimestamp(
                            row.registrationCompletedAt
                          )
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-t border-slate-100 bg-slate-50/50">
          <p className="text-[11px] text-slate-500">
            Loaded {customers.length} Customer
            {customers.length === 1 ? '' : 's'}
            {nextPageToken
              ? ' — use Load more for additional pages'
              : customers.length > 0
                ? ' — end of loaded pages'
                : ''}
            . No total directory count is available from the server.
          </p>
          <div className="flex items-center gap-2">
            <Link
              to="/super-admin/wallets/credit-customer-wallet"
              className="text-[11px] font-semibold text-[#0D93AA] hover:underline"
            >
              Credit Customer Wallet
            </Link>
            {nextPageToken && (
              <button
                type="button"
                onClick={() => void loadMore()}
                disabled={loadingMore || loading}
                className="inline-flex items-center gap-1.5 h-8 px-3 text-[11px] font-semibold text-white bg-[#0D93AA] rounded-lg hover:bg-[#0b8296] disabled:opacity-50 cursor-pointer"
              >
                {loadingMore && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                Load more
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
