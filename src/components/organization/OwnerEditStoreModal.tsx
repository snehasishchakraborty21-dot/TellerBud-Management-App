import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw, X } from 'lucide-react';
import {
  buildOwnerStoreUpdateChanges,
  isStaleStoreVersionError,
  isValidStoreVersion,
  mapBusinessStoresError,
  ownerStoreUpdateChangesAreEmpty,
  storeMatchesIntendedUpdate,
} from '../../auth/businessStores';
import { CityDropdown } from './CityDropdown';
import { useAuth } from '../../context/AuthContext';
import { City } from '../../data/mockCityData';
import {
  listPublicOperatingCities,
  reloadBusinessStore,
  updateBusinessStore,
} from '../../services/businessStoresService';
import type {
  BusinessStoreListItem,
  UpdateBusinessStoreChanges,
} from '../../types/businessStores';

interface OwnerEditStoreModalProps {
  storeId: string;
  onClose: () => void;
  onUpdated: (store: BusinessStoreListItem, created: boolean) => void;
}

/**
 * Live Owner Edit Store — updateBusinessStore only.
 * Fields: storeName, cityId, physicalAddress. Never cityName/province.
 * expectedVersion comes from the freshly loaded record only — never invent 0.
 */
export const OwnerEditStoreModal: React.FC<OwnerEditStoreModalProps> = ({
  storeId,
  onClose,
  onUpdated,
}) => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessOwnerId || ''}|${currentUser?.businessId || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const [target, setTarget] = useState<BusinessStoreListItem | null>(null);
  const [storeName, setStoreName] = useState('');
  const [cityId, setCityId] = useState('');
  const [physicalAddress, setPhysicalAddress] = useState('');
  const [expectedVersion, setExpectedVersion] = useState<number | null>(null);
  const [cities, setCities] = useState<City[]>([]);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [citiesError, setCitiesError] = useState<string | null>(null);
  const [staleNotice, setStaleNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [noopNotice, setNoopNotice] = useState<string | null>(null);
  const [versionBlocked, setVersionBlocked] = useState(false);
  const [loadingRecord, setLoadingRecord] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const loadRequestIdRef = useRef(0);
  const cityTriggerRef = useRef<HTMLButtonElement>(null);

  const applyStore = (next: BusinessStoreListItem) => {
    if (!isValidStoreVersion(next.version)) {
      setTarget(null);
      setExpectedVersion(null);
      setVersionBlocked(true);
      setFormError(
        'Store version is missing or invalid. Refresh and try again before editing.'
      );
      return;
    }
    setTarget(next);
    setStoreName(next.storeName);
    setCityId(next.cityId || '');
    setPhysicalAddress(next.physicalAddress || '');
    setExpectedVersion(next.version);
    setVersionBlocked(false);
  };

  const loadCities = async () => {
    const keyAtStart = sessionKeyRef.current;
    setCitiesLoading(true);
    setCitiesError(null);
    try {
      const res = await listPublicOperatingCities();
      if (keyAtStart !== sessionKeyRef.current) return;
      setCities(
        res.cities.map((c) => ({
          cityId: c.cityId,
          cityName: c.cityName,
          province: c.province || '',
          isActive: true,
        }))
      );
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      setCitiesError(mapBusinessStoresError(err).message);
    } finally {
      if (keyAtStart === sessionKeyRef.current) {
        setCitiesLoading(false);
      }
    }
  };

  const reloadRecord = async (opts?: { stale?: boolean }) => {
    const requestId = ++loadRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoadingRecord(true);
    setFormError(null);
    setVersionBlocked(false);
    try {
      const res = await reloadBusinessStore(storeId);
      if (
        requestId !== loadRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      applyStore(res);
      if (opts?.stale) {
        setStaleNotice(
          'Saved store reloaded after a stale-version abort. Review the fields below before retrying.'
        );
      }
    } catch (err) {
      if (
        requestId !== loadRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setTarget(null);
      setExpectedVersion(null);
      const mapped = mapBusinessStoresError(err);
      setFormError(mapped.message);
      if (/version/i.test(mapped.message)) {
        setVersionBlocked(true);
      }
    } finally {
      if (
        requestId === loadRequestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setLoadingRecord(false);
      }
    }
  };

  useEffect(() => {
    setTarget(null);
    setExpectedVersion(null);
    setStaleNotice(null);
    setFormError(null);
    setNoopNotice(null);
    setVersionBlocked(false);
    void reloadRecord();
    void loadCities();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when store/session changes
  }, [storeId, sessionKey]);

  const canSubmit =
    !!target &&
    expectedVersion !== null &&
    !versionBlocked &&
    !submitting &&
    !loadingRecord &&
    storeName.trim() !== '' &&
    cityId.trim() !== '' &&
    physicalAddress.trim() !== '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      submitLockRef.current ||
      !canSubmit ||
      !target ||
      expectedVersion === null
    ) {
      return;
    }
    submitLockRef.current = true;
    setSubmitting(true);
    setFormError(null);
    setStaleNotice(null);
    setNoopNotice(null);
    const keyAtStart = sessionKeyRef.current;
    const versionAtSubmit = expectedVersion;

    const changes = buildOwnerStoreUpdateChanges({
      loaded: target,
      storeName,
      cityId,
      physicalAddress,
    });

    if (ownerStoreUpdateChangesAreEmpty(changes)) {
      setNoopNotice('No changes to save.');
      submitLockRef.current = false;
      setSubmitting(false);
      return;
    }

    const intended: UpdateBusinessStoreChanges = { ...changes };

    try {
      const result = await updateBusinessStore({
        storeId: target.storeId,
        expectedVersion: versionAtSubmit,
        changes,
      });
      if (keyAtStart !== sessionKeyRef.current) return;
      onUpdated(result.store, result.created);
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      const mapped = mapBusinessStoresError(err);
      if (isStaleStoreVersionError(mapped) || mapped.kind === 'aborted') {
        await reloadRecord({ stale: true });
        return;
      }
      if (
        mapped.kind === 'service_unavailable' ||
        /network|unavailable|internal|deadline/i.test(mapped.message)
      ) {
        try {
          const saved = await reloadBusinessStore(storeId);
          if (keyAtStart !== sessionKeyRef.current) return;
          const fieldsMatch = storeMatchesIntendedUpdate({ saved, intended });
          const versionAdvanced = saved.version > versionAtSubmit;
          if (fieldsMatch && versionAdvanced) {
            onUpdated(saved, true);
            return;
          }
          applyStore(saved);
          setFormError(
            'Result unconfirmed after a network issue. Reloaded saved store — review before retrying.'
          );
          return;
        } catch {
          /* fall through */
        }
      }
      setFormError(mapped.message);
    } finally {
      if (keyAtStart === sessionKeyRef.current) {
        submitLockRef.current = false;
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="owner-edit-store-title"
        className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
          <div>
            <h2
              id="owner-edit-store-title"
              className="text-sm font-bold text-gray-900"
            >
              Edit Store
            </h2>
            <p className="text-xs text-gray-500 mt-0.5 font-mono">{storeId}</p>
            {expectedVersion !== null && (
              <p className="text-[11px] text-gray-400 mt-0.5">
                version {expectedVersion}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="text-gray-400 hover:text-gray-700 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-gray-600">
            Update store name, city, and physical address only. Status, codes,
            and assignments are unchanged here. City name and province are
            resolved by the server.
          </p>

          {staleNotice && (
            <div
              role="status"
              className="flex gap-2 p-3 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-900"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{staleNotice}</p>
            </div>
          )}

          {noopNotice && (
            <div
              role="status"
              className="flex gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-700"
            >
              <p>{noopNotice}</p>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="flex flex-col gap-2 p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800"
            >
              <div className="flex gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{formError}</p>
              </div>
              {(versionBlocked || /version|Refresh/i.test(formError)) && (
                <button
                  type="button"
                  onClick={() => void reloadRecord()}
                  disabled={loadingRecord || submitting}
                  className="inline-flex items-center gap-1.5 self-start px-2.5 py-1.5 text-xs font-semibold text-red-900 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loadingRecord ? 'animate-spin' : ''}`}
                  />
                  Refresh
                </button>
              )}
            </div>
          )}

          {loadingRecord && (
            <p className="text-xs text-gray-500 inline-flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading current store…
            </p>
          )}

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              Store name
            </span>
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              disabled={submitting || loadingRecord || versionBlocked}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
              autoComplete="off"
            />
          </label>

          <div className="space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              City
            </span>
            <CityDropdown
              selectedCityId={cityId}
              onSelectCity={(city: City) => setCityId(city.cityId)}
              disabled={submitting || loadingRecord || versionBlocked}
              cities={cities}
              isLoading={citiesLoading}
              loadError={citiesError}
              onRefreshCities={() => void loadCities()}
              triggerRef={cityTriggerRef}
            />
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              Physical address
            </span>
            <textarea
              value={physicalAddress}
              onChange={(e) => setPhysicalAddress(e.target.value)}
              disabled={submitting || loadingRecord || versionBlocked}
              rows={3}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm resize-y"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3 py-2 text-xs font-semibold text-gray-600 rounded-lg hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg hover:bg-[#0B7F93] disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
