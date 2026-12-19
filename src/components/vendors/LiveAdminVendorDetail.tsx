import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminVendorTypeLabel,
  mapAdminVendorsError,
} from '../../auth/adminVendors';
import { getAdminVendor } from '../../services/adminVendorsService';
import type { AdminVendorDetails } from '../../types/adminVendors';

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className="text-xs text-slate-800 break-all">{value}</p>
    </div>
  );
}

/**
 * Live Super Admin Vendor detail — getAdminVendor only.
 * Never substitutes a list row or mock Vendor.
 */
export const LiveAdminVendorDetail: React.FC = () => {
  const { vendorId } = useParams<{ vendorId: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);

  const vendorCode = decodeURIComponent((vendorId || '').trim());

  const [vendor, setVendor] = useState<AdminVendorDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoading(true);
    setError(null);
    setNotFound(false);
    setVendor(null);

    if (!vendorCode) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    try {
      const result = await getAdminVendor(vendorCode);
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      if (result.vendor.vendorCode !== vendorCode) {
        setNotFound(true);
        return;
      }
      setVendor(result.vendor);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      const mapped = mapAdminVendorsError(err);
      if (mapped.kind === 'not_found') {
        setNotFound(true);
        setError(null);
      } else {
        setError(mapped.message);
      }
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setLoading(false);
      }
    }
  }, [vendorCode]);

  useEffect(() => {
    document.title = 'Vendor Details | TellerBud';
    void load();
  }, [sessionKey, vendorCode, load]);

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 w-full flex items-center justify-center gap-2 text-xs text-gray-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading vendor…
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 w-full">
        <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-3 shadow-sm">
          <h1 className="text-base font-bold text-[#102025]">Vendor not found</h1>
          {vendorCode ? (
            <p className="text-[11px] font-mono text-slate-400 break-all">
              vendorCode: {vendorCode}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => navigate('/super-admin/configuration/vendors')}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (error || !vendor) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 w-full">
        <div
          role="alert"
          className="bg-white border border-red-100 rounded-2xl p-6 space-y-3 shadow-sm"
        >
          <div className="flex items-start gap-2 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{error || 'Unable to load vendor.'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('/super-admin/configuration/vendors')}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full px-4 sm:px-6 py-6 pb-16">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/super-admin/configuration/vendors')}
            className="mt-1 p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
            aria-label="Back to Vendors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-[#102025]">
              {vendor.vendorName}
            </h1>
            <p className="text-[11px] font-mono text-slate-400 truncate">
              {vendor.vendorCode}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <section className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900">Catalog facts</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Fact label="Vendor code" value={vendor.vendorCode} />
          <Fact label="Vendor name" value={vendor.vendorName} />
          <Fact
            label="Vendor type"
            value={adminVendorTypeLabel(vendor.vendorType)}
          />
          <Fact label="Catalog source" value={vendor.catalogSource} />
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          Catalog membership is separate from eligibility. Open{' '}
          <Link
            to={`/super-admin/configuration/vendor-eligibility?vendorCode=${encodeURIComponent(vendor.vendorCode)}`}
            className="font-semibold text-[#0D93AA] underline"
          >
            Vendor Eligibility
          </Link>{' '}
          for the five dimensions.
        </p>
      </section>
    </div>
  );
};
