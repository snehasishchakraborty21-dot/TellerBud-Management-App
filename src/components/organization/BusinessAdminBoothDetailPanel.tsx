import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import {
  LIVE_BA_BOOTHS_READ_ONLY_NOTE,
  formatBaBoothDeviceCount,
  mapBusinessAdminBoothsError,
} from '../../auth/businessAdminBooths';
import { LIVE_BA_STORES_SCOPE_LABEL } from '../../auth/businessAdminStores';
import { getBusinessAdminBooth } from '../../services/businessAdminBoothsService';
import type { BusinessAdminBoothView } from '../../types/businessAdminBooths';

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
  boothId: string;
  onBack: () => void;
}

export const BusinessAdminBoothDetailPanel: React.FC<Props> = ({
  storeId,
  boothId,
  onBack,
}) => {
  const [booth, setBooth] = useState<BusinessAdminBoothView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [parentMismatch, setParentMismatch] = useState(false);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    setParentMismatch(false);
    try {
      const res = await getBusinessAdminBooth({ storeId, boothId });
      if (requestId !== requestIdRef.current) return;
      if (res.booth.storeId !== storeId) {
        setBooth(null);
        setParentMismatch(true);
        setError(
          'This booth does not belong to the selected store. Refresh or return to Stores & Booths.'
        );
        return;
      }
      setBooth(res.booth);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setBooth(null);
      setError(mapBusinessAdminBoothsError(err).message);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [storeId, boothId]);

  useEffect(() => {
    requestIdRef.current += 1;
    setBooth(null);
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500">Loading booth detail…</p>
      </div>
    );
  }

  if (!booth || parentMismatch) {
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
          <h3 className="text-sm font-bold text-gray-900">Booth unavailable</h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {error ||
              'This booth was not found for your Business, or cannot be shown from the allowlisted Business Admin read.'}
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
          {LIVE_BA_STORES_SCOPE_LABEL}. {LIVE_BA_BOOTHS_READ_ONLY_NOTE}
        </p>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 p-5 space-y-4">
        <div>
          <h1 className="text-lg font-bold text-gray-900">{booth.boothName}</h1>
          <p className="font-mono text-xs text-[#0D93AA] mt-0.5">
            {booth.boothId}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Status">{booth.status}</Fact>
          <Fact label="Booth number">{booth.boothNumber}</Fact>
          <Fact label="Parent store">
            {booth.storeName || booth.storeId}
            <div className="font-mono text-[11px] font-medium text-gray-500 mt-0.5">
              {booth.storeId}
            </div>
          </Fact>
          <Fact label="Device placement count">
            {formatBaBoothDeviceCount(booth)}
          </Fact>
          <Fact label="Assigned staff">
            {booth.assignedStaffNames.length > 0
              ? booth.assignedStaffNames.join(', ')
              : '—'}
          </Fact>
          <Fact label="Version">{booth.version}</Fact>
        </div>
      </div>
    </div>
  );
};
