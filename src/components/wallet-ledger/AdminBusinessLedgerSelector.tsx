import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { mapAdminBusinessesError } from '../../auth/adminBusinesses';
import {
  getAdminBusiness,
  listAdminBusinessesPage,
} from '../../services/adminBusinessesService';
import type { AdminBusinessListItem } from '../../types/adminBusinesses';
import {
  ADMIN_BUSINESS_ID_PATTERN,
  DEFAULT_ADMIN_BUSINESSES_PAGE_SIZE,
} from '../../types/adminBusinesses';

export const AdminBusinessLedgerSelector: React.FC<{
  selectedBusinessId: string | null;
  onSelect: (business: AdminBusinessListItem) => void;
  onClear: () => void;
}> = ({ selectedBusinessId, onSelect, onClear }) => {
  const [search, setSearch] = useState('');
  const [businesses, setBusinesses] = useState<AdminBusinessListItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const loadFirstPage = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const page = await listAdminBusinessesPage({
        pageSize: DEFAULT_ADMIN_BUSINESSES_PAGE_SIZE,
        pageToken: null,
      });
      if (requestId !== requestIdRef.current) return;
      setBusinesses(page.businesses);
      setNextPageToken(page.nextPageToken);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setBusinesses([]);
      setNextPageToken(null);
      setError(mapAdminBusinessesError(err).message);
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFirstPage();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadFirstPage]);

  const loadMore = async () => {
    if (!nextPageToken || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await listAdminBusinessesPage({
        pageSize: DEFAULT_ADMIN_BUSINESSES_PAGE_SIZE,
        pageToken: nextPageToken,
      });
      setBusinesses((prev) => {
        const seen = new Set(prev.map((item) => item.businessId));
        return [
          ...prev,
          ...page.businesses.filter((item) => !seen.has(item.businessId)),
        ];
      });
      setNextPageToken(page.nextPageToken);
    } catch (err) {
      setError(mapAdminBusinessesError(err).message);
    } finally {
      setLoadingMore(false);
    }
  };

  const lookupCanonical = async () => {
    const trimmed = search.trim();
    if (!ADMIN_BUSINESS_ID_PATTERN.test(trimmed)) return;
    setError(null);
    try {
      const details = await getAdminBusiness(trimmed);
      onSelect({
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
    } catch (err) {
      setError(mapAdminBusinessesError(err).message);
    }
  };

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return businesses;
    return businesses.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.businessId.toLowerCase().includes(query)
    );
  }, [businesses, search]);

  return (
    <div
      id="wallet-ledger-business-selector"
      className="w-full bg-white border border-slate-200 rounded-xl shadow-xs p-3 sm:p-4 space-y-3"
    >
      <div className="flex flex-col sm:flex-row gap-2">
        <label className="relative flex-1 min-w-0">
          <span className="sr-only">Search Business</span>
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="wallet-ledger-business-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void lookupCanonical();
              }
            }}
            placeholder="Search loaded Businesses or enter Business ID"
            className="w-full h-9 pl-9 pr-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0D93AA]"
          />
        </label>
        {selectedBusinessId ? (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center justify-center h-9 px-3 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            Change Business
          </button>
        ) : null}
      </div>

      {error ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => void loadFirstPage()}
            className="text-xs font-semibold text-[#0D93AA] cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="h-24 rounded-lg bg-slate-100 animate-pulse" aria-hidden="true" />
      ) : (
        <ul className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-lg">
          {filtered.length === 0 ? (
            <li className="px-3 py-3 text-xs text-slate-500">
              Select a Business to view its Wallet Ledger.
            </li>
          ) : (
            filtered.map((item) => (
              <li key={item.businessId}>
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className={`w-full text-left px-3 py-2.5 hover:bg-slate-50 cursor-pointer ${
                    selectedBusinessId === item.businessId ? 'bg-cyan-50' : ''
                  }`}
                >
                  <p className="text-sm font-semibold text-[#102025] break-words">
                    {item.name}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                    {item.businessId}
                    {item.status ? ` · ${item.status}` : ''}
                  </p>
                </button>
              </li>
            ))
          )}
        </ul>
      )}

      {nextPageToken ? (
        <button
          type="button"
          onClick={() => void loadMore()}
          disabled={loadingMore}
          className="inline-flex items-center h-8 px-3 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer disabled:opacity-60"
        >
          {loadingMore ? 'Loading…' : 'Load More'}
        </button>
      ) : null}
    </div>
  );
};
