import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import {
  LIVE_BA_STORES_READ_ONLY_NOTE,
  LIVE_BA_STORES_SCOPE_LABEL,
  formatBaStoreDeviceCount,
  mapBusinessAdminStoresError,
} from '../../auth/businessAdminStores';
import { getBusinessAdminStore } from '../../services/businessAdminStoresService';
import type { BusinessAdminStoreView } from '../../types/businessAdminStores';

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
      <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
        {label}
      </span>
      <div className="text-xs font-semibold text-gray-900">{children}</div>
    </div>
  );
}

interface Props {
  storeId: string;
  onBack: () => void;
}

export const BusinessAdminStoreDetailPanel: React.FC<Props> = ({
  storeId,
  onBack,
}) => {
  const [store, setStore] = useState<BusinessAdminStoreView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await getBusinessAdminStore(storeId);
      if (requestId !== requestIdRef.current) return;
      setStore(res.store);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setStore(null);
      setError(mapBusinessAdminStoresError(err).message);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [storeId]);

  useEffect(() => {
    requestIdRef.current += 1;
    setStore(null);
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500">Loading store detail…</p>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Stores & Booths
        </button>
        <div className="text-center space-y-2 py-6">
          <h3 className="text-sm font-bold text-gray-900">Store unavailable</h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {error ||
              'This store was not found for your Business, or cannot be shown from the allowlisted Business Admin read.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setIsRefreshing(true);
              void load();
            }}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Stores & Booths
        </button>
        <button
          type="button"
          onClick={() => {
            setIsRefreshing(true);
            void load();
          }}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
          />
          Refresh
        </button>
      </div>
      <div className="flex items-start gap-2.5 p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#0D93AA]" />
        <p>
          {LIVE_BA_STORES_SCOPE_LABEL}. {LIVE_BA_STORES_READ_ONLY_NOTE}
        </p>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 p-5 space-y-4">
        <div>
          <h1 className="text-lg font-bold text-gray-900">{store.storeName}</h1>
          <p className="font-mono text-xs text-[#0D93AA] mt-0.5">
            {store.storeId}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Status">{store.status}</Fact>
          <Fact label="Store number / code">
            {store.storeNumber} · {store.storeCode}
          </Fact>
          <Fact label="Location">
            {[store.cityName, store.province].filter(Boolean).join(', ') || '—'}
          </Fact>
          <Fact label="Address">{store.physicalAddress || '—'}</Fact>
          <Fact label="Booth count">
            {store.boothCount === null ? '—' : store.boothCount}
          </Fact>
          <Fact label="Device placement count">
            {formatBaStoreDeviceCount(store.assignedDeviceCount)}
          </Fact>
          <Fact label="Version">{store.version}</Fact>
        </div>
      </div>
    </div>
  );
};
