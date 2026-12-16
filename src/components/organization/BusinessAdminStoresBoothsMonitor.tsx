import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
} from 'lucide-react';
import {
  LIVE_BA_STORES_READ_ONLY_NOTE,
  LIVE_BA_STORES_SCOPE_LABEL,
  formatBaStoreDeviceCount,
  mapBusinessAdminStoresError,
} from '../../auth/businessAdminStores';
import {
  LIVE_BA_BOOTHS_READ_ONLY_NOTE,
  formatBaBoothDeviceCount,
  mapBusinessAdminBoothsError,
} from '../../auth/businessAdminBooths';
import { listBusinessAdminStoresPage } from '../../services/businessAdminStoresService';
import { listBusinessAdminBoothsPage } from '../../services/businessAdminBoothsService';
import type {
  BusinessAdminStoreStatus,
  BusinessAdminStoreView,
} from '../../types/businessAdminStores';
import type {
  BusinessAdminBoothStatus,
  BusinessAdminBoothView,
} from '../../types/businessAdminBooths';
import {
  BA_STORE_STATUS_ACTIVE,
  BA_STORE_STATUS_INACTIVE,
  BA_STORE_STATUS_ARCHIVED,
  DEFAULT_BA_STORES_PAGE_SIZE,
} from '../../types/businessAdminStores';
import {
  BA_BOOTH_STATUS_ACTIVE,
  BA_BOOTH_STATUS_INACTIVE,
  BA_BOOTH_STATUS_ARCHIVED,
  DEFAULT_BA_BOOTHS_PAGE_SIZE,
} from '../../types/businessAdminBooths';

type StatusFilter = BusinessAdminStoreStatus | 'ALL';
type BoothStatusFilter = BusinessAdminBoothStatus | 'ALL';

export const BusinessAdminStoresBoothsMonitor: React.FC = () => {
  const navigate = useNavigate();

  const [storeStatus, setStoreStatus] = useState<StatusFilter>('ALL');
  const [stores, setStores] = useState<BusinessAdminStoreView[]>([]);
  const [storesLoading, setStoresLoading] = useState(true);
  const [storesRefreshing, setStoresRefreshing] = useState(false);
  const [storesError, setStoresError] = useState<string | null>(null);
  const [storePageTokenStack, setStorePageTokenStack] = useState<
    Array<string | null>
  >([null]);
  const [storeNextPageToken, setStoreNextPageToken] = useState<string | null>(
    null
  );
  const [storePageIndex, setStorePageIndex] = useState(0);
  const [storePageSize, setStorePageSize] = useState(DEFAULT_BA_STORES_PAGE_SIZE);
  const storeRequestIdRef = useRef(0);

  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [boothStatus, setBoothStatus] = useState<BoothStatusFilter>('ALL');
  const [booths, setBooths] = useState<BusinessAdminBoothView[]>([]);
  const [boothsLoading, setBoothsLoading] = useState(false);
  const [boothsRefreshing, setBoothsRefreshing] = useState(false);
  const [boothsError, setBoothsError] = useState<string | null>(null);
  const [boothPageTokenStack, setBoothPageTokenStack] = useState<
    Array<string | null>
  >([null]);
  const [boothNextPageToken, setBoothNextPageToken] = useState<string | null>(
    null
  );
  const [boothPageIndex, setBoothPageIndex] = useState(0);
  const [boothPageSize, setBoothPageSize] = useState(DEFAULT_BA_BOOTHS_PAGE_SIZE);
  const boothRequestIdRef = useRef(0);

  const selectedStore =
    stores.find((s) => s.storeId === selectedStoreId) || null;

  const resetStoreCursors = () => {
    setStorePageIndex(0);
    setStorePageTokenStack([null]);
    setStoreNextPageToken(null);
  };

  const clearBoothState = useCallback(() => {
    boothRequestIdRef.current += 1;
    setBooths([]);
    setBoothsError(null);
    setBoothPageIndex(0);
    setBoothPageTokenStack([null]);
    setBoothNextPageToken(null);
    setBoothsLoading(false);
    setBoothsRefreshing(false);
  }, []);

  const loadStores = useCallback(
    async (opts: {
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
    }) => {
      const requestId = ++storeRequestIdRef.current;
      setStoresLoading(true);
      setStoresError(null);
      try {
        const page = await listBusinessAdminStoresPage({
          status: storeStatus === 'ALL' ? null : storeStatus,
          pageSize: storePageSize,
          pageToken: opts.pageToken,
        });
        if (requestId !== storeRequestIdRef.current) return;
        setStores(page.stores);
        setStoreNextPageToken(page.nextPageToken);
        setStorePageIndex(opts.pageIndex);
        if (opts.replaceStack) setStorePageTokenStack([opts.pageToken]);
        // Drop selection if it is not on the current page.
        setSelectedStoreId((prev) => {
          if (!prev) return prev;
          return page.stores.some((s) => s.storeId === prev) ? prev : null;
        });
      } catch (err) {
        if (requestId !== storeRequestIdRef.current) return;
        setStores([]);
        setStoreNextPageToken(null);
        setSelectedStoreId(null);
        setStoresError(mapBusinessAdminStoresError(err).message);
      } finally {
        if (requestId === storeRequestIdRef.current) {
          setStoresLoading(false);
          setStoresRefreshing(false);
        }
      }
    },
    [storeStatus, storePageSize]
  );

  const loadBooths = useCallback(
    async (opts: {
      storeId: string;
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
    }) => {
      const requestId = ++boothRequestIdRef.current;
      setBoothsLoading(true);
      setBoothsError(null);
      try {
        const page = await listBusinessAdminBoothsPage({
          storeId: opts.storeId,
          status: boothStatus === 'ALL' ? null : boothStatus,
          pageSize: boothPageSize,
          pageToken: opts.pageToken,
        });
        if (requestId !== boothRequestIdRef.current) return;
        setBooths(page.booths);
        setBoothNextPageToken(page.nextPageToken);
        setBoothPageIndex(opts.pageIndex);
        if (opts.replaceStack) setBoothPageTokenStack([opts.pageToken]);
      } catch (err) {
        if (requestId !== boothRequestIdRef.current) return;
        setBooths([]);
        setBoothNextPageToken(null);
        setBoothsError(mapBusinessAdminBoothsError(err).message);
      } finally {
        if (requestId === boothRequestIdRef.current) {
          setBoothsLoading(false);
          setBoothsRefreshing(false);
        }
      }
    },
    [boothStatus, boothPageSize]
  );

  useEffect(() => {
    void loadStores({ pageToken: null, pageIndex: 0, replaceStack: true });
  }, [loadStores]);

  useEffect(() => {
    if (!selectedStoreId) {
      clearBoothState();
      return;
    }
    void loadBooths({
      storeId: selectedStoreId,
      pageToken: null,
      pageIndex: 0,
      replaceStack: true,
    });
  }, [selectedStoreId, loadBooths, clearBoothState]);

  return (
    <div className="h-full flex flex-col min-h-0 gap-4 overflow-hidden">
      <div className="shrink-0 space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-[#102025]">
              Stores & Booths
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {LIVE_BA_STORES_SCOPE_LABEL}. {LIVE_BA_STORES_READ_ONLY_NOTE}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              {LIVE_BA_BOOTHS_READ_ONLY_NOTE}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setStoresRefreshing(true);
              void loadStores({
                pageToken: storePageTokenStack[storePageIndex] ?? null,
                pageIndex: storePageIndex,
              });
              if (selectedStoreId) {
                setBoothsRefreshing(true);
                void loadBooths({
                  storeId: selectedStoreId,
                  pageToken: boothPageTokenStack[boothPageIndex] ?? null,
                  pageIndex: boothPageIndex,
                });
              }
            }}
            disabled={storesRefreshing || storesLoading}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${storesRefreshing || boothsRefreshing ? 'animate-spin text-[#0D93AA]' : ''}`}
            />
            Refresh
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-2 gap-4 overflow-hidden">
        {/* Stores */}
        <div className="min-h-0 flex flex-col gap-2 overflow-hidden">
          <div className="shrink-0 flex flex-wrap items-end gap-2">
            <div>
              <label
                className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
                htmlFor="ba-store-status"
              >
                Store status
              </label>
              <select
                id="ba-store-status"
                value={storeStatus}
                onChange={(e) => {
                  setStoreStatus(e.target.value as StatusFilter);
                  resetStoreCursors();
                  setSelectedStoreId(null);
                  clearBoothState();
                }}
                aria-label="Store status filter"
                className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium cursor-pointer"
              >
                <option value="ALL">All statuses</option>
                <option value={BA_STORE_STATUS_ACTIVE}>Active</option>
                <option value={BA_STORE_STATUS_INACTIVE}>Inactive</option>
                <option value={BA_STORE_STATUS_ARCHIVED}>Archived</option>
              </select>
            </div>
          </div>

          {storesError && (
            <div className="shrink-0 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">Could not load stores</p>
                <p className="mt-0.5">{storesError}</p>
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col">
            <div className="flex-1 min-h-0 overflow-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-[#F9FAFB]">
                  <tr className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                    <th className="py-2.5 px-3">Store</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Devices</th>
                    <th className="py-2.5 px-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {storesLoading ? (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-gray-500">
                        Loading stores…
                      </td>
                    </tr>
                  ) : stores.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-gray-500">
                        No stores found
                      </td>
                    </tr>
                  ) : (
                    stores.map((row) => (
                      <tr
                        key={row.storeId}
                        className={`cursor-pointer ${
                          selectedStoreId === row.storeId
                            ? 'bg-cyan-50/60'
                            : 'hover:bg-cyan-50/20'
                        }`}
                        onClick={() => setSelectedStoreId(row.storeId)}
                      >
                        <td className="py-3 px-3">
                          <div className="font-semibold text-gray-900">
                            {row.storeName}
                          </div>
                          <div className="font-mono text-[11px] text-gray-500">
                            {row.storeId}
                          </div>
                        </td>
                        <td className="py-3 px-3">{row.status}</td>
                        <td className="py-3 px-3">
                          {formatBaStoreDeviceCount(row.assignedDeviceCount)}
                        </td>
                        <td
                          className="py-3 px-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/business-owner/organization/stores/${row.storeId}`
                              )
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D93AA] cursor-pointer"
                            aria-label={`View store ${row.storeId}`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {(stores.length > 0 || storeNextPageToken || storePageIndex > 0) && (
              <div className="shrink-0 border-t border-gray-200 px-3 py-2 flex items-center justify-between text-xs text-gray-500">
                <span>
                  Showing <strong>{stores.length}</strong> on this page
                  {storeNextPageToken ? ' (more available)' : ''}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={storePageIndex <= 0 || storesLoading}
                    onClick={() => {
                      const prev = storePageIndex - 1;
                      void loadStores({
                        pageToken: storePageTokenStack[prev] ?? null,
                        pageIndex: prev,
                      });
                    }}
                    className="px-2 py-1 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-1 font-semibold">
                    {storePageIndex + 1}
                  </span>
                  <button
                    type="button"
                    disabled={!storeNextPageToken || storesLoading}
                    onClick={() => {
                      const next = storePageIndex + 1;
                      setStorePageTokenStack((prev) => {
                        const stack = prev.slice(0, storePageIndex + 1);
                        stack.push(storeNextPageToken);
                        return stack;
                      });
                      void loadStores({
                        pageToken: storeNextPageToken,
                        pageIndex: next,
                      });
                    }}
                    className="px-2 py-1 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Booths for selected store */}
        <div className="min-h-0 flex flex-col gap-2 overflow-hidden">
          <div className="shrink-0 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Booths
              </p>
              <p className="text-xs text-gray-600">
                {selectedStore
                  ? `${selectedStore.storeName} (${selectedStore.storeId})`
                  : 'Select a store to load booths'}
              </p>
            </div>
            {selectedStoreId && (
              <select
                value={boothStatus}
                onChange={(e) => {
                  setBoothStatus(e.target.value as BoothStatusFilter);
                  setBoothPageIndex(0);
                  setBoothPageTokenStack([null]);
                  setBoothNextPageToken(null);
                }}
                aria-label="Booth status filter"
                className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium cursor-pointer"
              >
                <option value="ALL">All booth statuses</option>
                <option value={BA_BOOTH_STATUS_ACTIVE}>Active</option>
                <option value={BA_BOOTH_STATUS_INACTIVE}>Inactive</option>
                <option value={BA_BOOTH_STATUS_ARCHIVED}>Archived</option>
              </select>
            )}
          </div>

          {boothsError && (
            <div className="shrink-0 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">Could not load booths</p>
                <p className="mt-0.5">{boothsError}</p>
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col">
            <div className="flex-1 min-h-0 overflow-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-[#F9FAFB]">
                  <tr className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                    <th className="py-2.5 px-3">Booth</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Devices</th>
                    <th className="py-2.5 px-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {!selectedStoreId ? (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-gray-400">
                        Select a store
                      </td>
                    </tr>
                  ) : boothsLoading ? (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-gray-500">
                        Loading booths…
                      </td>
                    </tr>
                  ) : booths.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-gray-500">
                        No booths found for this store
                      </td>
                    </tr>
                  ) : (
                    booths.map((row) => (
                      <tr key={row.boothId} className="hover:bg-cyan-50/20">
                        <td className="py-3 px-3">
                          <div className="font-semibold text-gray-900">
                            {row.boothName}
                          </div>
                          <div className="font-mono text-[11px] text-gray-500">
                            {row.boothId}
                          </div>
                        </td>
                        <td className="py-3 px-3">{row.status}</td>
                        <td className="py-3 px-3">
                          {formatBaBoothDeviceCount(row)}
                        </td>
                        <td className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/business-owner/organization/stores/${row.storeId}/booths/${row.boothId}`
                              )
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D93AA] cursor-pointer"
                            aria-label={`View booth ${row.boothId}`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {selectedStoreId &&
              (booths.length > 0 ||
                boothNextPageToken ||
                boothPageIndex > 0) && (
                <div className="shrink-0 border-t border-gray-200 px-3 py-2 flex items-center justify-between text-xs text-gray-500">
                  <span>
                    Showing <strong>{booths.length}</strong> on this page
                    {boothNextPageToken ? ' (more available)' : ''}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={boothPageIndex <= 0 || boothsLoading}
                      onClick={() => {
                        const prev = boothPageIndex - 1;
                        void loadBooths({
                          storeId: selectedStoreId,
                          pageToken: boothPageTokenStack[prev] ?? null,
                          pageIndex: prev,
                        });
                      }}
                      className="px-2 py-1 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-1 font-semibold">
                      {boothPageIndex + 1}
                    </span>
                    <button
                      type="button"
                      disabled={!boothNextPageToken || boothsLoading}
                      onClick={() => {
                        const next = boothPageIndex + 1;
                        setBoothPageTokenStack((prev) => {
                          const stack = prev.slice(0, boothPageIndex + 1);
                          stack.push(boothNextPageToken);
                          return stack;
                        });
                        void loadBooths({
                          storeId: selectedStoreId,
                          pageToken: boothNextPageToken,
                          pageIndex: next,
                        });
                      }}
                      className="px-2 py-1 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
          </div>
        </div>
      </div>
    </div>
  );
};
