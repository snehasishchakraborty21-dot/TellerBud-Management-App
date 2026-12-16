import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  canonicalOperatingProvince,
  filterOperatingCities,
  isValidOperatingCityId,
  mapOperatingCitiesError,
  normalizeOperatingCityId,
} from '../auth/operatingCities';
import {
  activateOperatingCityWithReconcile,
  createOperatingCityWithReconcile,
  deactivateOperatingCityWithReconcile,
  listOperatingCities,
  updateOperatingCityWithReconcile,
} from '../services/operatingCitiesAdminService';
import type {
  AdminOperatingCity,
  OperatingCitiesError,
  OperatingCityFilters,
  OperatingCityMutationOutcome,
} from '../types/operatingCities';
import { CANONICAL_OPERATING_PROVINCES } from '../types/operatingCities';

const DEFAULT_FILTERS: OperatingCityFilters = {
  search: '',
  status: 'all',
  province: '',
};

type CityFormMode = 'create' | 'edit';

interface CityFormState {
  cityId: string;
  cityName: string;
  province: string;
  isActive: boolean;
}

const EMPTY_FORM: CityFormState = {
  cityId: '',
  cityName: '',
  province: '',
  isActive: true,
};

function upsertCityInOrder(
  cities: AdminOperatingCity[],
  city: AdminOperatingCity
): AdminOperatingCity[] {
  const without = cities.filter((c) => c.cityId !== city.cityId);
  return [...without, city].sort((a, b) => {
    const ao = a.displayOrder;
    const bo = b.displayOrder;
    if (ao !== null && bo !== null && ao !== bo) return ao - bo;
    if (ao !== null && bo === null) return -1;
    if (ao === null && bo !== null) return 1;
    return a.cityName.localeCompare(b.cityName, undefined, {
      sensitivity: 'base',
    });
  });
}

function mutationErrorMessage(error: OperatingCitiesError): string {
  if (error.kind === 'already_exists') {
    return `Conflict: ${error.message}`;
  }
  if (error.kind === 'ambiguous') {
    return `${error.message} The city list was reread and the change was not repeated.`;
  }
  return error.message;
}

function successLabel(
  action: 'created' | 'updated' | 'activated' | 'deactivated',
  city: AdminOperatingCity,
  outcome: Extract<OperatingCityMutationOutcome, { ok: true }>
): string {
  if (action === 'created' && outcome.idempotent) {
    return `${city.cityName} (${city.cityId}) already exists with the same details. No additional city was written.`;
  }
  if (action === 'updated' && outcome.idempotent) {
    return `${city.cityName} (${city.cityId}) already had these details.`;
  }
  if (action === 'activated' && outcome.idempotent) {
    return `${city.cityName} (${city.cityId}) was already active.`;
  }
  if (action === 'deactivated' && outcome.idempotent) {
    return `${city.cityName} (${city.cityId}) was already inactive. Historical location records are preserved.`;
  }
  const confirmed = outcome.reconciled
    ? ' Confirmed by rereading the city list.'
    : '';
  if (action === 'created') {
    return `Created ${city.cityName} (${city.cityId}).${confirmed}`;
  }
  if (action === 'updated') {
    return `Updated ${city.cityName}.${confirmed}`;
  }
  if (action === 'activated') {
    return `Activated ${city.cityName}.${confirmed}`;
  }
  return `Deactivated ${city.cityName}. It will no longer appear in the website picker. Historical location records are preserved.${confirmed}`;
}

export const ProvincesCitiesPage: React.FC = () => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const loadRequestIdRef = useRef(0);
  const saveInFlightRef = useRef(false);
  const statusInFlightRef = useRef(false);

  const [cities, setCities] = useState<AdminOperatingCity[]>([]);
  const [filters, setFilters] = useState<OperatingCityFilters>(DEFAULT_FILTERS);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [formMode, setFormMode] = useState<CityFormMode | null>(null);
  const [form, setForm] = useState<CityFormState>(EMPTY_FORM);
  const [editingCity, setEditingCity] = useState<AdminOperatingCity | null>(
    null
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deactivateTarget, setDeactivateTarget] =
    useState<AdminOperatingCity | null>(null);
  const [activateTarget, setActivateTarget] =
    useState<AdminOperatingCity | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusBusyCityId, setStatusBusyCityId] = useState<string | null>(null);

  const [refreshFailedAfterWrite, setRefreshFailedAfterWrite] = useState(false);
  const [refreshFailureKind, setRefreshFailureKind] = useState<
    'saved' | 'unconfirmed' | null
  >(null);
  const [isRetryRefreshing, setIsRetryRefreshing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 4000);
  };

  const loadCities = useCallback(async (quiet = false) => {
    const requestId = ++loadRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    const isCurrent = () =>
      requestId === loadRequestIdRef.current &&
      keyAtStart === sessionKeyRef.current;
    if (!quiet) {
      setIsLoading(true);
      setLoadError(null);
    }
    try {
      const { cities: next } = await listOperatingCities();
      if (!isCurrent()) return false;
      setCities(next);
      setLoadError(null);
      setRefreshFailedAfterWrite(false);
      setRefreshFailureKind(null);
      return true;
    } catch (err) {
      const mapped = mapOperatingCitiesError(err);
      if (!quiet && isCurrent()) {
        setLoadError(mapped.message);
      }
      return false;
    } finally {
      if (!quiet && isCurrent()) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    setFormMode(null);
    setEditingCity(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDeactivateTarget(null);
    setActivateTarget(null);
    setStatusError(null);
    setCities([]);
    setFilters(DEFAULT_FILTERS);
    setRefreshFailedAfterWrite(false);
    setRefreshFailureKind(null);
    setIsRefreshing(false);
    saveInFlightRef.current = false;
    statusInFlightRef.current = false;
    setIsSaving(false);
    setStatusBusyCityId(null);
    void loadCities();
  }, [loadCities, sessionKey]);

  const filteredCities = useMemo(
    () => filterOperatingCities(cities, filters),
    [cities, filters]
  );

  const provinceOptions = useMemo(() => {
    const set = new Set<string>();
    for (const city of cities) {
      if (city.province) set.add(city.province);
    }
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: 'base' })
    );
  }, [cities]);

  const summary = useMemo(() => {
    const active = cities.filter((c) => c.isActive).length;
    return {
      total: cities.length,
      active,
      inactive: cities.length - active,
    };
  }, [cities]);

  const openCreate = () => {
    setFormMode('create');
    setEditingCity(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  };

  const openEdit = (city: AdminOperatingCity) => {
    setFormMode('edit');
    setEditingCity(city);
    setForm({
      cityId: city.cityId,
      cityName: city.cityName,
      province: canonicalOperatingProvince(city.province || '') || '',
      isActive: city.isActive,
    });
    setFormError(null);
  };

  const closeForm = () => {
    if (isSaving || saveInFlightRef.current) return;
    setFormMode(null);
    setEditingCity(null);
    setFormError(null);
  };

  const applyWriteSuccess = async (
    city: AdminOperatingCity,
    label: string,
    keyAtStart: string
  ) => {
    if (keyAtStart !== sessionKeyRef.current) return;
    setCities((prev) => upsertCityInOrder(prev, city));
    showToast(label);
    setFormMode(null);
    setEditingCity(null);
    setDeactivateTarget(null);
    setActivateTarget(null);
    const refreshed = await loadCities(true);
    if (keyAtStart !== sessionKeyRef.current) return;
    if (!refreshed) {
      setRefreshFailedAfterWrite(true);
      setRefreshFailureKind('saved');
      showToast(
        'Change saved, but refreshing the list failed. Retry refresh without repeating the write.'
      );
    }
  };

  const applyUnconfirmedOutcome = async (
    outcome: Extract<OperatingCityMutationOutcome, { ok: false }>,
    keyAtStart: string,
    setError: (message: string) => void
  ) => {
    if (keyAtStart !== sessionKeyRef.current) return;
    setError(mutationErrorMessage(outcome.error));
    if (outcome.needsRefresh || outcome.error.needsRefresh) {
      const refreshed = await loadCities(true);
      if (keyAtStart !== sessionKeyRef.current) return;
      if (!refreshed) {
        setRefreshFailedAfterWrite(true);
        setRefreshFailureKind('unconfirmed');
      }
    }
  };

  const handleSaveForm = async () => {
    if (saveInFlightRef.current || isSaving || !formMode) return;
    setFormError(null);

    const cityName = form.cityName.trim();
    const province = canonicalOperatingProvince(form.province);
    if (!cityName) {
      setFormError('City name is required.');
      return;
    }
    if (!province) {
      setFormError('Select a canonical Zambia province.');
      return;
    }

    const keyAtStart = sessionKeyRef.current;
    const loadedBefore = cities;

    if (formMode === 'create') {
      const cityId = normalizeOperatingCityId(form.cityId);
      if (!isValidOperatingCityId(cityId)) {
        setFormError(
          'City ID must match CITY-XXXX (2–12 uppercase letters or digits).'
        );
        return;
      }
      saveInFlightRef.current = true;
      setIsSaving(true);
      try {
        const outcome = await createOperatingCityWithReconcile(
          {
            cityId,
            cityName,
            province,
            isActive: form.isActive,
          },
          loadedBefore
        );
        if (keyAtStart !== sessionKeyRef.current) return;
        if (!outcome.ok) {
          await applyUnconfirmedOutcome(
            outcome as Extract<OperatingCityMutationOutcome, { ok: false }>,
            keyAtStart,
            setFormError
          );
          return;
        }
        await applyWriteSuccess(
          outcome.city,
          successLabel('created', outcome.city, outcome),
          keyAtStart
        );
      } catch (err) {
        if (keyAtStart !== sessionKeyRef.current) return;
        setFormError(mapOperatingCitiesError(err, { mutation: true }).message);
      } finally {
        saveInFlightRef.current = false;
        if (keyAtStart === sessionKeyRef.current) setIsSaving(false);
      }
      return;
    }

    if (!editingCity) return;
    saveInFlightRef.current = true;
    setIsSaving(true);
    try {
      const outcome = await updateOperatingCityWithReconcile(
        {
          cityId: editingCity.cityId,
          cityName,
          province,
        },
        editingCity
      );
      if (keyAtStart !== sessionKeyRef.current) return;
      if (!outcome.ok) {
        await applyUnconfirmedOutcome(
          outcome as Extract<OperatingCityMutationOutcome, { ok: false }>,
          keyAtStart,
          setFormError
        );
        return;
      }
      await applyWriteSuccess(
        outcome.city,
        successLabel('updated', outcome.city, outcome),
        keyAtStart
      );
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      setFormError(mapOperatingCitiesError(err, { mutation: true }).message);
    } finally {
      saveInFlightRef.current = false;
      if (keyAtStart === sessionKeyRef.current) setIsSaving(false);
    }
  };

  const handleConfirmActivate = async () => {
    if (!activateTarget || statusInFlightRef.current || isSaving) return;
    const keyAtStart = sessionKeyRef.current;
    const target = activateTarget;
    setStatusError(null);
    statusInFlightRef.current = true;
    setStatusBusyCityId(target.cityId);
    try {
      const outcome = await activateOperatingCityWithReconcile(
        target.cityId,
        target
      );
      if (keyAtStart !== sessionKeyRef.current) return;
      if (!outcome.ok) {
        await applyUnconfirmedOutcome(
          outcome as Extract<OperatingCityMutationOutcome, { ok: false }>,
          keyAtStart,
          setStatusError
        );
        return;
      }
      await applyWriteSuccess(
        outcome.city,
        successLabel('activated', outcome.city, outcome),
        keyAtStart
      );
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      setStatusError(mapOperatingCitiesError(err, { mutation: true }).message);
    } finally {
      statusInFlightRef.current = false;
      if (keyAtStart === sessionKeyRef.current) setStatusBusyCityId(null);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget || statusInFlightRef.current || isSaving) return;
    const keyAtStart = sessionKeyRef.current;
    const target = deactivateTarget;
    setStatusError(null);
    statusInFlightRef.current = true;
    setStatusBusyCityId(target.cityId);
    try {
      const outcome = await deactivateOperatingCityWithReconcile(
        target.cityId,
        target
      );
      if (keyAtStart !== sessionKeyRef.current) return;
      if (!outcome.ok) {
        await applyUnconfirmedOutcome(
          outcome as Extract<OperatingCityMutationOutcome, { ok: false }>,
          keyAtStart,
          setStatusError
        );
        return;
      }
      await applyWriteSuccess(
        outcome.city,
        successLabel('deactivated', outcome.city, outcome),
        keyAtStart
      );
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      setStatusError(mapOperatingCitiesError(err, { mutation: true }).message);
    } finally {
      statusInFlightRef.current = false;
      if (keyAtStart === sessionKeyRef.current) setStatusBusyCityId(null);
    }
  };

  const handleRefresh = async () => {
    if (isRefreshing || isLoading || isSaving || statusBusyCityId) return;
    setIsRefreshing(true);
    await loadCities(true);
    setIsRefreshing(false);
  };

  const handleRetryRefresh = async () => {
    if (isRetryRefreshing) return;
    setIsRetryRefreshing(true);
    const ok = await loadCities(true);
    if (ok) {
      showToast('Operating cities list refreshed.');
    } else {
      showToast('Refresh failed. Try again without repeating the write.');
    }
    setIsRetryRefreshing(false);
  };

  const editProvinceIsLegacy =
    formMode === 'edit' &&
    Boolean(editingCity?.province) &&
    !canonicalOperatingProvince(editingCity?.province || '');

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Provinces &amp; Cities</h1>
          <p className="text-xs text-slate-500 mt-1 max-w-xl">
            Configure Zambia operating cities for website Business Onboarding and
            organization location pickers. Active cities appear in the public
            picker; inactive cities remain here for Super Admin review.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={isLoading || isRefreshing || isSaving || Boolean(statusBusyCityId)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <RotateCcw size={14} />
            {isRefreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={openCreate}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D93AA] hover:bg-[#0b8296] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
          >
            <Plus size={14} />
            Add City
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] text-slate-500 font-medium">
            Loaded cities
          </div>
          <div
            className="text-2xl font-bold text-slate-900 mt-1"
            data-testid="summary-loaded-total"
          >
            {isLoading ? (
              <span aria-label="Loading loaded city count">—</span>
            ) : (
              summary.total
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] text-slate-500 font-medium">
            Active in loaded cities
          </div>
          <div
            className="text-2xl font-bold text-teal-700 mt-1"
            data-testid="summary-loaded-active"
          >
            {isLoading ? (
              <span aria-label="Loading active city count">—</span>
            ) : (
              summary.active
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] text-slate-500 font-medium">
            Inactive in loaded cities
          </div>
          <div
            className="text-2xl font-bold text-slate-600 mt-1"
            data-testid="summary-loaded-inactive"
          >
            {isLoading ? (
              <span aria-label="Loading inactive city count">—</span>
            ) : (
              summary.inactive
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 flex flex-col sm:flex-row gap-2.5 sm:items-center">
        <div className="relative flex-1">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={filters.search}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, search: e.target.value }))
            }
            placeholder="Search city, province, or ID…"
            aria-label="Search loaded cities"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30"
          />
        </div>
        <select
          value={filters.status}
          aria-label="Filter loaded cities by status"
          onChange={(e) =>
            setFilters((prev) => ({
              ...prev,
              status: e.target.value as OperatingCityFilters['status'],
            }))
          }
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <select
          value={filters.province}
          aria-label="Filter loaded cities by province"
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, province: e.target.value }))
          }
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white min-w-[10rem]"
        >
          <option value="">All provinces</option>
          {provinceOptions.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setFilters(DEFAULT_FILTERS)}
          className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
        >
          Clear
        </button>
      </div>

      {!isLoading && !loadError && cities.length > 0 && (
        <p className="text-[11px] text-slate-500">
          Showing {filteredCities.length} of {cities.length} loaded cities.
          Search, status, and province filters apply only to this loaded set.
          This screen shows the full loaded list and does not page it separately.
        </p>
      )}

      {refreshFailedAfterWrite && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-amber-900">
            {refreshFailureKind === 'unconfirmed'
              ? 'The change could not be confirmed, and rereading the city list failed.'
              : 'Last change was saved, but the live list refresh failed.'}
          </p>
          <button
            type="button"
            onClick={() => void handleRetryRefresh()}
            disabled={isRetryRefreshing}
            className="inline-flex items-center gap-1 text-xs font-bold text-amber-900 underline cursor-pointer disabled:opacity-50"
          >
            <RotateCcw size={12} />
            {isRetryRefreshing ? 'Refreshing…' : 'Retry refresh'}
          </button>
        </div>
      )}

      {statusError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          {statusError}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center space-y-3">
            <div className="inline-block animate-spin w-6 h-6 border-2 border-[#0D93AA] border-t-transparent rounded-full" />
            <p className="text-xs text-slate-500">Loading operating cities…</p>
          </div>
        ) : loadError ? (
          <div className="py-12 px-4 text-center space-y-3">
            <p className="text-sm font-semibold text-rose-800">
              Could not load operating cities
            </p>
            <p className="text-xs text-rose-700 max-w-md mx-auto">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadCities()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold cursor-pointer"
            >
              <RotateCcw size={13} />
              Retry
            </button>
          </div>
        ) : cities.length === 0 ? (
          <div className="py-14 px-4 text-center space-y-2">
            <MapPin size={32} className="mx-auto text-slate-300" />
            <div className="font-semibold text-slate-800 text-sm">
              No operating cities configured yet
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              The operating cities master collection is empty. No cities were
              added automatically. Add a city only when you intend to store it.
              Until then, public city pickers stay empty.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D93AA] text-white text-xs font-bold cursor-pointer"
            >
              <Plus size={14} />
              Add first city
            </button>
          </div>
        ) : filteredCities.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No loaded cities match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                <tr>
                  <th className="px-4 py-3">City ID</th>
                  <th className="px-4 py-3">City</th>
                  <th className="px-4 py-3">Province</th>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCities.map((city) => {
                  const busy = statusBusyCityId === city.cityId;
                  return (
                    <tr key={city.cityId} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-800">
                        {city.cityId}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {city.cityName}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {city.province || '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-500">
                        {city.displayOrder ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            city.isActive
                              ? 'bg-teal-50 text-teal-800 border-teal-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {city.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(city)}
                            disabled={Boolean(statusBusyCityId) || isSaving}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-white font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <Pencil size={12} />
                            Edit
                          </button>
                          {city.isActive ? (
                            <button
                              type="button"
                              onClick={() => {
                                setStatusError(null);
                                setDeactivateTarget(city);
                              }}
                              disabled={busy || Boolean(statusBusyCityId)}
                              className="px-2 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Deactivate
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setStatusError(null);
                                setActivateTarget(city);
                              }}
                              disabled={busy || Boolean(statusBusyCityId)}
                              className="px-2 py-1.5 rounded-lg border border-teal-200 bg-teal-50 text-teal-800 font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {busy ? 'Saving…' : 'Activate'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit modal */}
      {formMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={formMode === 'create' ? 'Add City' : 'Edit City'}
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="relative bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {formMode === 'create' ? 'Add City' : 'Edit City'}
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {formMode === 'create'
                    ? 'City ID is fixed after creation (CITY-XXXX).'
                    : `City ID ${editingCity?.cityId} cannot be changed. Status stays ${
                        editingCity?.isActive ? 'Active' : 'Inactive'
                      } until you use Activate or Deactivate.`}
                </p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                disabled={isSaving}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="operating-city-id"
                  className="text-[11px] font-semibold text-slate-600 block mb-1"
                >
                  City ID
                </label>
                <input
                  id="operating-city-id"
                  value={form.cityId}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      cityId: e.target.value.toUpperCase(),
                    }))
                  }
                  disabled={formMode === 'edit' || isSaving}
                  readOnly={formMode === 'edit'}
                  placeholder="CITY-LUS"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono disabled:bg-slate-50"
                />
              </div>
              <div>
                <label
                  htmlFor="operating-city-name"
                  className="text-[11px] font-semibold text-slate-600 block mb-1"
                >
                  City name
                </label>
                <input
                  id="operating-city-name"
                  value={form.cityName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, cityName: e.target.value }))
                  }
                  disabled={isSaving}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label
                  htmlFor="operating-city-province"
                  className="text-[11px] font-semibold text-slate-600 block mb-1"
                >
                  Province
                </label>
                <select
                  id="operating-city-province"
                  value={form.province}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, province: e.target.value }))
                  }
                  disabled={isSaving}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="">Select a province</option>
                  {CANONICAL_OPERATING_PROVINCES.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                {editProvinceIsLegacy && (
                  <p className="text-[11px] text-amber-800 mt-1">
                    Stored province {editingCity?.province} is not a canonical
                    Zambia province. Select one of the accepted names before
                    saving.
                  </p>
                )}
              </div>
              {formMode === 'create' && (
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        isActive: e.target.checked,
                      }))
                    }
                    disabled={isSaving}
                    className="rounded border-slate-300"
                  />
                  Active on website picker
                </label>
              )}
              {formMode === 'edit' && (
                <p className="text-[11px] text-slate-500">
                  {editingCity?.displayOrder == null
                    ? 'An unset display order remains unset when editing.'
                    : `Display order ${editingCity.displayOrder} is kept unless a later change supplies a new order.`}
                </p>
              )}
            </div>

            {formError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
                {formError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeForm}
                disabled={isSaving}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSaveForm()}
                disabled={isSaving}
                className="px-3.5 py-2 text-xs font-bold text-white bg-[#0D93AA] hover:bg-[#0b8296] rounded-lg cursor-pointer disabled:opacity-50"
              >
                {isSaving
                  ? 'Saving…'
                  : formMode === 'create'
                    ? 'Create city'
                    : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Activate confirmation */}
      {activateTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Activate city"
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="relative bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Activate city
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {activateTarget.cityName} ({activateTarget.cityId})
              </p>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Activating <strong>{activateTarget.cityName}</strong> makes it
              available in the website city picker. Another active city cannot
              already use this name.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (statusBusyCityId) return;
                  setActivateTarget(null);
                }}
                disabled={Boolean(statusBusyCityId)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmActivate()}
                disabled={Boolean(statusBusyCityId)}
                className="px-3.5 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {statusBusyCityId === activateTarget.cityId
                  ? 'Activating…'
                  : 'Confirm activate'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deactivate confirmation */}
      {deactivateTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Deactivate city"
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="relative bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Deactivate city
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {deactivateTarget.cityName} ({deactivateTarget.cityId})
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Deactivating <strong>{deactivateTarget.cityName}</strong> will
              remove it from the website Business Onboarding city picker. New
              public submissions will not be able to select this city. Existing
              historical records are preserved.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (statusBusyCityId) return;
                  setDeactivateTarget(null);
                }}
                disabled={Boolean(statusBusyCityId)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeactivate()}
                disabled={Boolean(statusBusyCityId)}
                className="px-3.5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {statusBusyCityId === deactivateTarget.cityId
                  ? 'Deactivating…'
                  : 'Confirm deactivate'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[60] max-w-sm rounded-xl border border-slate-200 bg-white shadow-lg px-4 py-3 flex items-start gap-2">
          <CheckCircle2 size={16} className="text-teal-600 shrink-0 mt-0.5" />
          <p className="text-xs text-slate-800">{toastMessage}</p>
        </div>
      )}
    </div>
  );
};
