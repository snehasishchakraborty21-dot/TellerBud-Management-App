import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Landmark,
  RotateCcw,
  Save,
  Smartphone,
} from 'lucide-react';
import {
  mapBusinessCashPickupProviderApprovalsError,
  providerSelectionKey,
  providersEqual,
} from '../../auth/businessCashPickupProviderApprovals';
import {
  getBusinessCashPickupProviderApprovals,
  setBusinessCashPickupProviderApprovals,
} from '../../services/businessCashPickupProviderApprovalsService';
import type { CashPickupVendor } from '../../types/businessCashPickupProviderApprovals';
import {
  BUSINESS_ID_PATTERN,
  CASH_PICKUP_CATALOG_VENDORS,
  CASH_PICKUP_PROVIDER_APPROVALS_INITIAL_REVISION,
} from '../../types/businessCashPickupProviderApprovals';

interface CashPickupProviderApprovalsPanelProps {
  businessId: string;
}

export const CashPickupProviderApprovalsPanel: React.FC<
  CashPickupProviderApprovalsPanelProps
> = ({ businessId }) => {
  const canonicalBusinessId = businessId.trim();
  const isCanonicalId = BUSINESS_ID_PATTERN.test(canonicalBusinessId);

  const [savedProviders, setSavedProviders] = useState<CashPickupVendor[]>([]);
  const [selectedProviders, setSelectedProviders] = useState<
    CashPickupVendor[]
  >([]);
  const [revision, setRevision] = useState(
    CASH_PICKUP_PROVIDER_APPROVALS_INITIAL_REVISION
  );
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [staleNotice, setStaleNotice] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const applyLoaded = useCallback(
    (providers: CashPickupVendor[], nextRevision: number, at: string | null) => {
      setSavedProviders(providers);
      setSelectedProviders(providers);
      setRevision(nextRevision);
      setUpdatedAt(at);
    },
    []
  );

  const loadApprovals = useCallback(async () => {
    if (!isCanonicalId) return;
    setIsLoading(true);
    setLoadError(null);
    setSaveError(null);
    try {
      const response = await getBusinessCashPickupProviderApprovals(
        canonicalBusinessId
      );
      applyLoaded(response.providers, response.revision, response.updatedAt);
    } catch (err) {
      setLoadError(
        mapBusinessCashPickupProviderApprovalsError(err).message
      );
    } finally {
      setIsLoading(false);
    }
  }, [applyLoaded, canonicalBusinessId, isCanonicalId]);

  useEffect(() => {
    void loadApprovals();
  }, [loadApprovals]);

  const isDirty = useMemo(
    () => !providersEqual(selectedProviders, savedProviders),
    [selectedProviders, savedProviders]
  );

  const selectedKeys = useMemo(
    () => new Set(selectedProviders.map(providerSelectionKey)),
    [selectedProviders]
  );

  const toggleVendor = (vendor: CashPickupVendor) => {
    if (isSaving) return;
    setSuccessMessage(null);
    setSaveError(null);
    setStaleNotice(null);
    const key = providerSelectionKey(vendor);
    setSelectedProviders((prev) => {
      if (prev.some((p) => providerSelectionKey(p) === key)) {
        return prev.filter((p) => providerSelectionKey(p) !== key);
      }
      return [...prev, { ...vendor }].sort((a, b) =>
        a.vendorCode.localeCompare(b.vendorCode)
      );
    });
  };

  const handleSave = async () => {
    if (!isCanonicalId || isSaving) return;
    setIsSaving(true);
    setSaveError(null);
    setStaleNotice(null);
    setSuccessMessage(null);
    try {
      const response = await setBusinessCashPickupProviderApprovals({
        businessId: canonicalBusinessId,
        providers: selectedProviders,
        expectedRevision: revision,
      });
      applyLoaded(response.providers, response.revision, response.updatedAt);
      setSuccessMessage(
        response.providers.length === 0
          ? 'All Cash Pickup provider approvals removed.'
          : `Saved ${response.providers.length} approved Cash Pickup provider${
              response.providers.length === 1 ? '' : 's'
            }.`
      );
    } catch (err) {
      const mapped = mapBusinessCashPickupProviderApprovalsError(err);
      if (mapped.kind === 'aborted') {
        try {
          const latest = await getBusinessCashPickupProviderApprovals(
            canonicalBusinessId
          );
          applyLoaded(latest.providers, latest.revision, latest.updatedAt);
          setStaleNotice(
            'Another admin updated this list first. Review the reloaded approvals below, then save again if needed.'
          );
        } catch (reloadErr) {
          setSaveError(
            `${mapped.message} (${
              mapBusinessCashPickupProviderApprovalsError(reloadErr).message
            })`
          );
        }
      } else {
        setSaveError(mapped.message);
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (!isCanonicalId) {
    return null;
  }

  const mnoVendors = CASH_PICKUP_CATALOG_VENDORS.filter(
    (v) => v.vendorType === 'mno'
  );
  const bankVendors = CASH_PICKUP_CATALOG_VENDORS.filter(
    (v) => v.vendorType === 'bank'
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="font-bold text-slate-900 text-sm">
            Cash Pickup Provider Approvals
          </h3>
          <p className="text-slate-500 text-xs mt-0.5">
            Explicit Super Admin approvals for{' '}
            <span className="font-mono font-semibold text-slate-700">
              {canonicalBusinessId}
            </span>
            . Website onboarding preferences do not grant eligibility.
          </p>
        </div>
        <div className="text-[11px] text-slate-500 text-right space-y-0.5">
          <div>
            Revision{' '}
            <span className="font-mono font-bold text-slate-800">
              {revision}
            </span>
          </div>
          {updatedAt && (
            <div className="text-slate-400">
              Updated {new Date(updatedAt).toLocaleString('en-GB')}
            </div>
          )}
        </div>
      </div>

      {isLoading && (
        <p className="text-sm text-slate-500 py-6 text-center">
          Loading approved Cash Pickup providers…
        </p>
      )}

      {!isLoading && loadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 space-y-2">
          <p className="text-sm font-semibold text-rose-900">
            Could not load provider approvals
          </p>
          <p className="text-xs text-rose-800">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadApprovals()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold cursor-pointer"
          >
            <RotateCcw size={12} />
            Retry
          </button>
        </div>
      )}

      {!isLoading && !loadError && (
        <>
          {staleNotice && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-950">
              <AlertTriangle
                size={14}
                className="text-amber-600 shrink-0 mt-0.5"
              />
              <p className="font-medium">{staleNotice}</p>
            </div>
          )}

          {saveError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-900">
              <AlertTriangle
                size={14}
                className="text-rose-600 shrink-0 mt-0.5"
              />
              <p className="font-medium">{saveError}</p>
            </div>
          )}

          {successMessage && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900">
              <CheckCircle2
                size={14}
                className="text-emerald-600 shrink-0 mt-0.5"
              />
              <p className="font-medium">{successMessage}</p>
            </div>
          )}

          {savedProviders.length === 0 && selectedProviders.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No Cash Pickup providers approved yet
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Select Phase 1 MNO and Bank providers below, then save.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <fieldset className="space-y-2">
              <legend className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Smartphone size={13} className="text-[#0D93AA]" />
                MNO
              </legend>
              <div className="space-y-1.5">
                {mnoVendors.map((vendor) => {
                  const key = providerSelectionKey(vendor);
                  const checked = selectedKeys.has(key);
                  return (
                    <label
                      key={vendor.vendorCode}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#0D93AA] bg-[#0D93AA]/5 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      } ${isSaving ? 'opacity-60 pointer-events-none' : ''}`}
                    >
                      <input
                        type="checkbox"
                        className="rounded border-slate-300 text-[#0D93AA] focus:ring-[#0D93AA]"
                        checked={checked}
                        disabled={isSaving}
                        onChange={() => toggleVendor(vendor)}
                      />
                      <span className="font-semibold">{vendor.vendorName}</span>
                      <span className="font-mono text-[10.5px] text-slate-500 ml-auto">
                        {vendor.vendorCode}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Landmark size={13} className="text-[#0D93AA]" />
                Bank
              </legend>
              <div className="space-y-1.5">
                {bankVendors.map((vendor) => {
                  const key = providerSelectionKey(vendor);
                  const checked = selectedKeys.has(key);
                  return (
                    <label
                      key={vendor.vendorCode}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#0D93AA] bg-[#0D93AA]/5 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      } ${isSaving ? 'opacity-60 pointer-events-none' : ''}`}
                    >
                      <input
                        type="checkbox"
                        className="rounded border-slate-300 text-[#0D93AA] focus:ring-[#0D93AA]"
                        checked={checked}
                        disabled={isSaving}
                        onChange={() => toggleVendor(vendor)}
                      />
                      <span className="font-semibold">{vendor.vendorName}</span>
                      <span className="font-mono text-[10.5px] text-slate-500 ml-auto">
                        {vendor.vendorCode}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <p className="text-[11px] text-slate-500 max-w-xl">
              Saving an empty selection removes all provider approvals for this
              Business. Dispatch matches request vendors only against this
              saved list.
            </p>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={isSaving || !isDirty}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D93AA] hover:bg-[#0b8296] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save size={13} />
              {isSaving
                ? 'Saving…'
                : selectedProviders.length === 0
                ? 'Save (clear all)'
                : 'Save approvals'}
            </button>
          </div>
        </>
      )}
    </div>
  );
};
