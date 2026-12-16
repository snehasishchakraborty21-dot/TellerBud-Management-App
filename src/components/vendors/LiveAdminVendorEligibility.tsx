import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminVendorEligibilityStatusLabel,
  adminVendorTypeLabel,
  mapAdminVendorsError,
} from '../../auth/adminVendors';
import { listAllAdminBusinesses } from '../../services/adminBusinessesService';
import {
  getAdminVendorEligibility,
  listAdminVendorsPage,
} from '../../services/adminVendorsService';
import type { AdminBusinessListItem } from '../../types/adminBusinesses';
import type {
  AdminVendorEligibility,
  AdminVendorEligibilityStatus,
  AdminVendorListItem,
} from '../../types/adminVendors';
import { MAX_ADMIN_VENDORS_PAGE_SIZE } from '../../types/adminVendors';

const SA_VENDOR_ELIGIBILITY_BUSINESS_KEY =
  'sa_vendor_eligibility_selected_business_id';
const SA_VENDOR_ELIGIBILITY_VENDOR_KEY =
  'sa_vendor_eligibility_selected_vendor_code';

function statusTone(status: AdminVendorEligibilityStatus): string {
  switch (status) {
    case 'eligible':
      return 'bg-teal-50 text-teal-800 border-teal-200';
    case 'ineligible':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case 'unavailable':
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

function DimensionCard({
  title,
  subtitle,
  status,
  reason,
  extra,
}: {
  title: string;
  subtitle: string;
  status: AdminVendorEligibilityStatus;
  reason: string | null;
  extra?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xs font-bold text-[#102025]">{title}</h2>
          <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
            {subtitle}
          </p>
        </div>
        <span
          className={`shrink-0 inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusTone(status)}`}
        >
          {adminVendorEligibilityStatusLabel(status)}
        </span>
      </div>
      {reason ? (
        <p className="text-[11px] text-slate-600 leading-relaxed">{reason}</p>
      ) : null}
      {extra}
    </div>
  );
}

async function listAllAdminVendors(): Promise<AdminVendorListItem[]> {
  const all: AdminVendorListItem[] = [];
  const seen = new Set<string>();
  let pageToken: string | null = null;
  // Catalog is small; bound pages so a bad cursor cannot spin forever.
  for (let pageCount = 0; pageCount < 20; pageCount += 1) {
    const page = await listAdminVendorsPage({
      pageSize: MAX_ADMIN_VENDORS_PAGE_SIZE,
      pageToken,
    });
    for (const row of page.vendors) {
      if (!seen.has(row.vendorCode)) {
        seen.add(row.vendorCode);
        all.push(row);
      }
    }
    if (!page.nextPageToken) break;
    pageToken = page.nextPageToken;
  }
  return all;
}

/**
 * Live Super Admin Vendor Eligibility — getAdminVendorEligibility only.
 * Five distinct dimensions; businessApprovedProvider needs an explicit Business.
 * Read-only — never calls setBusinessCashPickupProviderApprovals.
 */
export const LiveAdminVendorEligibility: React.FC = () => {
  const { currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);

  const [vendors, setVendors] = useState<AdminVendorListItem[]>([]);
  const [vendorsLoading, setVendorsLoading] = useState(true);
  const [vendorsError, setVendorsError] = useState<string | null>(null);

  const [businesses, setBusinesses] = useState<AdminBusinessListItem[]>([]);
  const [businessesLoading, setBusinessesLoading] = useState(true);
  const [businessesError, setBusinessesError] = useState<string | null>(null);

  const [selectedVendorCode, setSelectedVendorCode] = useState<string>(() => {
    const fromQuery = (searchParams.get('vendorCode') || '').trim();
    if (fromQuery) return fromQuery;
    try {
      return sessionStorage.getItem(SA_VENDOR_ELIGIBILITY_VENDOR_KEY) || '';
    } catch {
      return '';
    }
  });
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>(() => {
    const fromQuery = (searchParams.get('businessId') || '').trim();
    if (fromQuery) return fromQuery;
    try {
      return sessionStorage.getItem(SA_VENDOR_ELIGIBILITY_BUSINESS_KEY) || '';
    } catch {
      return '';
    }
  });

  const [eligibility, setEligibility] =
    useState<AdminVendorEligibility | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedVendorCodeRef = useRef(selectedVendorCode);
  selectedVendorCodeRef.current = selectedVendorCode;
  const selectedBusinessIdRef = useRef(selectedBusinessId);
  selectedBusinessIdRef.current = selectedBusinessId;

  useEffect(() => {
    document.title = 'Vendor Eligibility | TellerBud';
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setVendorsLoading(true);
      setVendorsError(null);
      try {
        const rows = await listAllAdminVendors();
        if (cancelled) return;
        setVendors(rows);
        if (
          selectedVendorCode &&
          !rows.some((v) => v.vendorCode === selectedVendorCode)
        ) {
          requestIdRef.current += 1;
          setSelectedVendorCode('');
          setEligibility(null);
          try {
            sessionStorage.removeItem(SA_VENDOR_ELIGIBILITY_VENDOR_KEY);
          } catch {
            /* ignore */
          }
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete('vendorCode');
          setSearchParams(nextParams, { replace: true });
        }
      } catch (err) {
        if (cancelled) return;
        setVendors([]);
        setVendorsError(mapAdminVendorsError(err).message);
      } finally {
        if (!cancelled) setVendorsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setBusinessesLoading(true);
      setBusinessesError(null);
      try {
        const rows = await listAllAdminBusinesses();
        if (cancelled) return;
        setBusinesses(rows);
        if (
          selectedBusinessId &&
          !rows.some((b) => b.businessId === selectedBusinessId)
        ) {
          requestIdRef.current += 1;
          setSelectedBusinessId('');
          try {
            sessionStorage.removeItem(SA_VENDOR_ELIGIBILITY_BUSINESS_KEY);
          } catch {
            /* ignore */
          }
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete('businessId');
          setSearchParams(nextParams, { replace: true });
        }
      } catch (err) {
        if (cancelled) return;
        setBusinesses([]);
        setBusinessesError(
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message?: string }).message)
            : 'Unable to load Business directory.'
        );
      } finally {
        if (!cancelled) setBusinessesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

  const loadEligibility = useCallback(async () => {
    const vendorCode = selectedVendorCodeRef.current.trim();
    if (!vendorCode) {
      setEligibility(null);
      setError(null);
      setLoading(false);
      return;
    }
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    const businessIdAtStart = selectedBusinessIdRef.current.trim() || null;
    setLoading(true);
    setError(null);
    try {
      const result = await getAdminVendorEligibility({
        vendorCode,
        businessId: businessIdAtStart,
      });
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current ||
        selectedVendorCodeRef.current.trim() !== vendorCode ||
        (selectedBusinessIdRef.current.trim() || null) !== businessIdAtStart
      ) {
        return;
      }
      setEligibility(result.eligibility);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setEligibility(null);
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

  useEffect(() => {
    void loadEligibility();
  }, [sessionKey, selectedVendorCode, selectedBusinessId, loadEligibility]);

  const onVendorChange = (vendorCode: string) => {
    requestIdRef.current += 1;
    setSelectedVendorCode(vendorCode);
    setEligibility(null);
    try {
      if (vendorCode) {
        sessionStorage.setItem(SA_VENDOR_ELIGIBILITY_VENDOR_KEY, vendorCode);
      } else {
        sessionStorage.removeItem(SA_VENDOR_ELIGIBILITY_VENDOR_KEY);
      }
    } catch {
      /* ignore */
    }
    const nextParams = new URLSearchParams(searchParams);
    if (vendorCode) nextParams.set('vendorCode', vendorCode);
    else nextParams.delete('vendorCode');
    setSearchParams(nextParams, { replace: true });
  };

  const onBusinessChange = (businessId: string) => {
    requestIdRef.current += 1;
    setSelectedBusinessId(businessId);
    try {
      if (businessId) {
        sessionStorage.setItem(SA_VENDOR_ELIGIBILITY_BUSINESS_KEY, businessId);
      } else {
        sessionStorage.removeItem(SA_VENDOR_ELIGIBILITY_BUSINESS_KEY);
      }
    } catch {
      /* ignore */
    }
    const nextParams = new URLSearchParams(searchParams);
    if (businessId) nextParams.set('businessId', businessId);
    else nextParams.delete('businessId');
    setSearchParams(nextParams, { replace: true });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 max-w-4xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-base font-bold text-[#102025]">
            Vendor Eligibility
          </h1>
          <p className="text-xs text-gray-500 mt-1 max-w-2xl leading-relaxed">
            Read-only Step 22V eligibility facts. Catalog membership does not
            authorize every service. Five dimensions stay distinct — never
            collapsed into a single eligible status. This view does not write
            Cash Pickup provider approvals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadEligibility()}
          disabled={loading || !selectedVendorCode}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
          />
          Refresh
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row gap-3 sm:items-end">
        <label className="flex-1 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Vendor
          </span>
          <select
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            value={selectedVendorCode}
            disabled={vendorsLoading}
            onChange={(e) => onVendorChange(e.target.value)}
          >
            <option value="">
              {vendorsLoading ? 'Loading vendors…' : 'Select a vendor…'}
            </option>
            {vendors.map((v) => (
              <option key={v.vendorCode} value={v.vendorCode}>
                {v.vendorName} ({v.vendorCode})
              </option>
            ))}
          </select>
        </label>
        <label className="flex-1 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Business (for approved-provider)
          </span>
          <select
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            value={selectedBusinessId}
            disabled={businessesLoading}
            onChange={(e) => onBusinessChange(e.target.value)}
          >
            <option value="">
              {businessesLoading
                ? 'Loading businesses…'
                : 'No business selected'}
            </option>
            {businesses.map((b) => (
              <option key={b.businessId} value={b.businessId}>
                {b.name} ({b.businessId})
              </option>
            ))}
          </select>
        </label>
      </div>

      {vendorsError ? (
        <div role="alert" className="text-xs text-red-700">
          {vendorsError}
        </div>
      ) : null}
      {businessesError ? (
        <div role="alert" className="text-xs text-red-700">
          {businessesError}
        </div>
      ) : null}

      {!selectedVendorCode ? (
        <div className="p-6 text-center text-xs text-gray-500 border border-dashed border-slate-200 rounded-xl bg-white">
          Select a catalog vendor to load eligibility dimensions.
        </div>
      ) : loading && !eligibility ? (
        <div className="p-8 flex items-center justify-center gap-2 text-xs text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading eligibility…
        </div>
      ) : error ? (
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
            onClick={() => void loadEligibility()}
            className="text-xs font-bold text-[#0D93AA] cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : eligibility ? (
        <div className="space-y-3">
          <p className="text-[11px] text-slate-500">
            Vendor{' '}
            <Link
              to={`/super-admin/configuration/vendors/${encodeURIComponent(eligibility.vendorCode)}`}
              className="font-semibold text-[#0D93AA] underline"
            >
              {eligibility.vendor.vendorName} ({eligibility.vendorCode})
            </Link>{' '}
            · type {adminVendorTypeLabel(eligibility.vendor.vendorType)} ·
            source {eligibility.vendor.catalogSource}
          </p>

          <DimensionCard
            title="platformCatalog"
            subtitle="Membership in the Phase 1 CASH_PICKUP_VENDORS code catalog."
            status={eligibility.platformCatalog.status}
            reason={eligibility.platformCatalog.reason}
            extra={
              <p className="text-[11px] text-slate-500">
                {eligibility.platformCatalog.vendorName} ·{' '}
                {adminVendorTypeLabel(eligibility.platformCatalog.vendorType)}
              </p>
            }
          />

          <DimensionCard
            title="businessApprovedProvider"
            subtitle="Business-scoped Cash Pickup providers list (permissions/cashPickupProviders). Requires an explicit Business selection."
            status={eligibility.businessApprovedProvider.status}
            reason={eligibility.businessApprovedProvider.reason}
            extra={
              <p className="text-[11px] text-slate-500">
                businessId:{' '}
                {eligibility.businessApprovedProvider.businessId || '—'} ·
                approved:{' '}
                {eligibility.businessApprovedProvider.approved === null
                  ? '—'
                  : eligibility.businessApprovedProvider.approved
                    ? 'true'
                    : 'false'}
              </p>
            }
          />

          <DimensionCard
            title="walkInPurchaseOperationalRule"
            subtitle="Transaction-specific Walk-In purchase rule: purchase activity requires an MNO vendor (code rule in resolveWalkInVendor)."
            status={eligibility.walkInPurchaseOperationalRule.status}
            reason={eligibility.walkInPurchaseOperationalRule.reason}
            extra={
              <p className="text-[11px] font-mono text-slate-500">
                source: {eligibility.walkInPurchaseOperationalRule.source}
              </p>
            }
          />

          <DimensionCard
            title="platformServiceMatrix"
            subtitle="Per-service platform eligibility matrix (prototype Management services have no saved platform equivalent)."
            status={eligibility.platformServiceMatrix.status}
            reason={eligibility.platformServiceMatrix.reason}
          />

          <DimensionCard
            title="supportedTransactionUsesCatalog"
            subtitle="Per-vendor supported transaction uses list on CASH_PICKUP_VENDORS."
            status={eligibility.supportedTransactionUsesCatalog.status}
            reason={eligibility.supportedTransactionUsesCatalog.reason}
          />
        </div>
      ) : null}
    </div>
  );
};
