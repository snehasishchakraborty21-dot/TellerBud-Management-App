import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminVendorTypeLabel,
  mapAdminVendorsError,
} from '../../auth/adminVendors';
import { listAdminVendorsPage } from '../../services/adminVendorsService';
import type { AdminVendorListItem } from '../../types/adminVendors';
import { DEFAULT_ADMIN_VENDORS_PAGE_SIZE } from '../../types/adminVendors';

/**
 * Live Super Admin Vendor directory — listAdminVendors only.
 * Server nextPageToken cursor; server-owned CASH_PICKUP_VENDORS catalog.
 * No Create/Edit/Activate/Archive, mock counts, or exports.
 */
export const LiveAdminVendorsDirectory: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);

  const [vendors, setVendors] = useState<AdminVendorListItem[]>([]);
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
      const page = await listAdminVendorsPage({
        pageSize: DEFAULT_ADMIN_VENDORS_PAGE_SIZE,
      });
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setVendors(page.vendors);
      setNextPageToken(page.nextPageToken);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setVendors([]);
      setNextPageToken(null);
      setError(mapAdminVendorsError(err).message);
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
      const page = await listAdminVendorsPage({
        pageSize: DEFAULT_ADMIN_VENDORS_PAGE_SIZE,
        pageToken: nextPageToken,
      });
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setVendors((prev) => {
        const seen = new Set(prev.map((v) => v.vendorCode));
        const merged = [...prev];
        for (const row of page.vendors) {
          if (!seen.has(row.vendorCode)) {
            seen.add(row.vendorCode);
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
      setError(mapAdminVendorsError(err).message);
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
    document.title = 'Vendors | TellerBud';
    setVendors([]);
    void loadFirstPage();
  }, [sessionKey, loadFirstPage]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-base font-bold text-[#102025]">Vendors</h1>
          <p className="text-xs text-gray-500 mt-1 max-w-2xl leading-relaxed">
            Live Firebase Super Admin catalog from server-owned{' '}
            <span className="font-semibold text-slate-700">
              CASH_PICKUP_VENDORS
            </span>
            . Shown fields are vendorCode, vendorName, vendorType, and
            catalogSource only — not Management mock statuses, TB-VND ids,
            volumes, or editable catalog controls.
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
        {loading && vendors.length === 0 ? (
          <div className="p-8 flex items-center justify-center gap-2 text-xs text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading Vendors…
          </div>
        ) : !loading && !error && vendors.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">
            No vendors are available on this catalog page.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Vendor code</th>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Catalog source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendors.map((row) => (
                  <tr
                    key={row.vendorCode}
                    className="hover:bg-slate-50/80 cursor-pointer"
                    onClick={() =>
                      navigate(
                        `/super-admin/configuration/vendors/${encodeURIComponent(row.vendorCode)}`
                      )
                    }
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-800">
                      {row.vendorCode}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.vendorName}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {adminVendorTypeLabel(row.vendorType)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      {row.catalogSource}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {nextPageToken ? (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={loadingMore || loading}
            className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-[#0D93AA] bg-white border border-[#0D93AA]/30 rounded-lg hover:bg-teal-50 disabled:opacity-50 cursor-pointer"
          >
            {loadingMore ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : null}
            Load more
          </button>
        </div>
      ) : null}
    </div>
  );
};
