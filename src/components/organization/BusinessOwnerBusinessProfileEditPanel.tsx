import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  MapPin,
  Phone,
  RefreshCw,
  Save,
} from 'lucide-react';
import {
  LIVE_OWNER_BUSINESS_PROFILE_EDIT_NOTE,
  addressContactSourceLabel,
  buildOwnerProfileChanges,
  formatOwnerProfileField,
  mapBusinessOwnerBusinessProfileError,
  ownerProfileFormFromView,
  validateOwnerProfileDraft,
  type OwnerProfileFormValues,
} from '../../auth/businessOwnerBusinessProfile';
import {
  getBusinessOwnerBusinessProfile,
  updateBusinessOwnerBusinessProfileWithReconcile,
} from '../../services/businessOwnerBusinessProfileService';
import type { BusinessOwnerBusinessProfileView } from '../../types/businessOwnerBusinessProfile';
import {
  OWNER_PROFILE_AREA_MAX_LENGTH,
  OWNER_PROFILE_CITY_MAX_LENGTH,
  OWNER_PROFILE_EDITABLE_FIELDS,
  OWNER_PROFILE_EMAIL_MAX_LENGTH,
  OWNER_PROFILE_PRIMARY_CONTACT_MAX_LENGTH,
  OWNER_PROFILE_PROVINCE_MAX_LENGTH,
  OWNER_PROFILE_STREET_MAX_LENGTH,
  type OwnerProfileEditableField,
} from '../../types/businessOwnerBusinessProfile';
import { formatWithdrawalDate } from '../../utils/formatters';

export interface BusinessOwnerBusinessProfileEditPanelProps {
  sessionKey: string;
  onCancel: () => void;
  onSaved: (profile: BusinessOwnerBusinessProfileView) => void;
}

const EMPTY_FORM: OwnerProfileFormValues = {
  primaryContactPerson: '',
  businessPhone: '',
  businessEmail: '',
  alternativePhone: '',
  streetAddress: '',
  area: '',
  city: '',
  province: '',
};

function formatMaybeDate(value: string | null): string {
  if (!value?.trim()) return 'Unavailable';
  return formatWithdrawalDate(value) || value.trim();
}

export const BusinessOwnerBusinessProfileEditPanel: React.FC<
  BusinessOwnerBusinessProfileEditPanelProps
> = ({ sessionKey, onCancel, onSaved }) => {
  const [profile, setProfile] =
    useState<BusinessOwnerBusinessProfileView | null>(null);
  const [serverSnapshot, setServerSnapshot] =
    useState<BusinessOwnerBusinessProfileView | null>(null);
  const [formData, setFormData] = useState<OwnerProfileFormValues>(EMPTY_FORM);
  const [pristine, setPristine] = useState<OwnerProfileFormValues>(EMPTY_FORM);
  const [expectedRevision, setExpectedRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<OwnerProfileEditableField, string>>
  >({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [staleNotice, setStaleNotice] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const requestIdRef = useRef(0);
  const sessionKeyRef = useRef(sessionKey);
  const savingRef = useRef(false);

  const applyLoadedProfile = useCallback(
    (loaded: BusinessOwnerBusinessProfileView, opts?: { keepDraft?: boolean }) => {
      setProfile(loaded);
      setServerSnapshot(loaded);
      setExpectedRevision(loaded.profileRevision);
      const form = ownerProfileFormFromView(loaded);
      setPristine(form);
      if (!opts?.keepDraft) {
        setFormData(form);
      }
      setUnconfirmed(false);
      setLoadError(null);
    },
    []
  );

  const loadProfile = useCallback(
    async (opts?: { soft?: boolean; keepDraft?: boolean }) => {
      const requestId = ++requestIdRef.current;
      const keyAtStart = sessionKeyRef.current;
      const soft = opts?.soft === true;
      if (soft) setIsRefreshing(true);
      else setLoading(true);
      setLoadError(null);
      try {
        const res = await getBusinessOwnerBusinessProfile();
        if (
          requestId !== requestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        applyLoadedProfile(res.profile, { keepDraft: opts?.keepDraft });
        if (opts?.keepDraft) {
          setStaleNotice(
            'Current saved values refreshed for review. Your draft was kept. Save again when ready.'
          );
        } else {
          setStaleNotice(null);
        }
      } catch (err) {
        if (
          requestId !== requestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        if (!opts?.keepDraft) {
          setProfile(null);
          setServerSnapshot(null);
        }
        setLoadError(mapBusinessOwnerBusinessProfileError(err).message);
      } finally {
        if (
          requestId === requestIdRef.current &&
          keyAtStart === sessionKeyRef.current
        ) {
          setLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [applyLoadedProfile]
  );

  useEffect(() => {
    sessionKeyRef.current = sessionKey;
    requestIdRef.current += 1;
    savingRef.current = false;
    setProfile(null);
    setServerSnapshot(null);
    setFormData(EMPTY_FORM);
    setPristine(EMPTY_FORM);
    setExpectedRevision(0);
    setFieldErrors({});
    setSaveError(null);
    setStaleNotice(null);
    setUnconfirmed(false);
    setIsSaving(false);
    void loadProfile();
  }, [sessionKey, loadProfile]);

  const handleChange = (field: OwnerProfileEditableField, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setSaveError(null);
  };

  const hasChanges = (): boolean => {
    return Object.keys(buildOwnerProfileChanges(pristine, formData)).length > 0;
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!profile || savingRef.current || isSaving || unconfirmed) return;

    const changes = buildOwnerProfileChanges(pristine, formData);
    if (Object.keys(changes).length === 0) {
      setSaveError('No changes to save.');
      return;
    }

    const errors = validateOwnerProfileDraft(formData, { changesOnly: changes });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    savingRef.current = true;
    setIsSaving(true);
    setSaveError(null);
    setStaleNotice(null);
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    const previous = profile;

    try {
      const outcome = await updateBusinessOwnerBusinessProfileWithReconcile(
        {
          expectedRevision,
          changes,
        },
        previous
      );

      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }

      if (outcome.kind === 'updated') {
        onSaved(outcome.profile);
        return;
      }

      if (outcome.kind === 'aborted') {
        if (outcome.latest) {
          setServerSnapshot(outcome.latest);
          setExpectedRevision(outcome.latest.profileRevision);
          setPristine(ownerProfileFormFromView(outcome.latest));
        }
        setStaleNotice(outcome.error.message);
        setSaveError(null);
        return;
      }

      if (outcome.kind === 'unconfirmed') {
        if (outcome.latest) {
          setServerSnapshot(outcome.latest);
          setExpectedRevision(outcome.latest.profileRevision);
          setPristine(ownerProfileFormFromView(outcome.latest));
        }
        setUnconfirmed(true);
        setSaveError(outcome.error.message);
        return;
      }

      setSaveError(outcome.error.message);
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        savingRef.current = false;
        setIsSaving(false);
      }
    }
  };

  if (loading && !profile) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500 font-medium">
          Loading Business Profile for edit…
        </p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4 max-w-xl">
        <h1 className="text-base font-bold text-[#102025]">
          Business Profile edit unavailable
        </h1>
        <p className="text-xs text-gray-500 leading-relaxed">
          {loadError ||
            'Business Profile could not be loaded for editing in this Business Owner session.'}
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void loadProfile()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Business Profile
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-4xl pb-16">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex items-start gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="p-2 -ml-2 rounded-xl text-gray-500 hover:bg-gray-100 cursor-pointer"
            aria-label="Back to Business Profile"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-base font-bold text-[#102025]">
              Edit Business Profile
            </h1>
            <p className="font-mono text-xs text-[#0D93AA] mt-0.5">
              {profile.businessId}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {LIVE_OWNER_BUSINESS_PROFILE_EDIT_NOTE}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              Expected revision {expectedRevision}
              {profile.profileUpdatedAt
                ? ` · last updated ${formatMaybeDate(profile.profileUpdatedAt)}`
                : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <button
            type="button"
            onClick={() =>
              void loadProfile({ soft: true, keepDraft: true })
            }
            disabled={isRefreshing || isSaving}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#0D93AA]' : ''}`}
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isSaving || unconfirmed || !hasChanges()}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg bg-[#0D93AA] text-white hover:bg-[#0B8296] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Saving…
              </span>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                Save
              </>
            )}
          </button>
        </div>
      </div>

      {staleNotice && (
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p>{staleNotice}</p>
            <p className="text-amber-800">
              Review current saved values below. Your draft was not overwritten.
            </p>
          </div>
        </div>
      )}

      {saveError && (
        <div className="flex items-start gap-2.5 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{saveError}</p>
        </div>
      )}

      {unconfirmed && (
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Save is locked until you Refresh and review current saved values to
            avoid a blind duplicate write.
          </p>
        </div>
      )}

      {serverSnapshot && (staleNotice || unconfirmed) && (
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2">
          <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Current saved values (for review)
          </h2>
          <p className="text-[11px] text-slate-500">
            {addressContactSourceLabel(serverSnapshot.addressContactSource)} ·
            revision {serverSnapshot.profileRevision}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-800">
            {OWNER_PROFILE_EDITABLE_FIELDS.map((field) => (
              <p key={field}>
                <span className="text-slate-400 font-semibold">{field}: </span>
                {formatOwnerProfileField(serverSnapshot[field])}
              </p>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h2 className="text-sm font-bold text-gray-900">Read-only identity</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <p>
            <span className="text-gray-400 font-semibold">Name: </span>
            {profile.businessName}
          </p>
          <p>
            <span className="text-gray-400 font-semibold">Status: </span>
            {profile.accountStatus}
          </p>
          <p>
            <span className="text-gray-400 font-semibold">Registration: </span>
            {formatOwnerProfileField(profile.registrationNumber)}
          </p>
          <p>
            <span className="text-gray-400 font-semibold">Logo: </span>
            {formatOwnerProfileField(profile.logoInitials)}
          </p>
          <p>
            <span className="text-gray-400 font-semibold">Currency: </span>
            {formatOwnerProfileField(profile.operatingCurrency)}
          </p>
          <p>
            <span className="text-gray-400 font-semibold">Timezone: </span>
            {formatOwnerProfileField(profile.timeZone)}
          </p>
          <p>
            <span className="text-gray-400 font-semibold">Agents (staff): </span>
            {formatOwnerProfileField(profile.registeredAgentCount)}
          </p>
          <p>
            <span className="text-gray-400 font-semibold">Owner: </span>
            {formatOwnerProfileField(profile.ownerName)}
          </p>
        </div>
      </div>

      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-6"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-gray-100">
              <Phone className="w-4 h-4 text-[#0D93AA]" />
              <h2 className="text-sm font-bold text-gray-900">Contact</h2>
            </div>

            <Field
              id="owner-edit-primaryContactPerson"
              label="Primary contact person"
              value={formData.primaryContactPerson}
              error={fieldErrors.primaryContactPerson}
              maxLength={OWNER_PROFILE_PRIMARY_CONTACT_MAX_LENGTH}
              onChange={(v) => handleChange('primaryContactPerson', v)}
              hint="Leave blank to clear."
            />
            <Field
              id="owner-edit-businessPhone"
              label="Business phone"
              value={formData.businessPhone}
              error={fieldErrors.businessPhone}
              onChange={(v) => handleChange('businessPhone', v)}
              mono
              hint="+260 followed by nine digits. Leave blank to clear."
            />
            <Field
              id="owner-edit-businessEmail"
              label="Business email"
              value={formData.businessEmail}
              error={fieldErrors.businessEmail}
              maxLength={OWNER_PROFILE_EMAIL_MAX_LENGTH}
              onChange={(v) => handleChange('businessEmail', v)}
              hint="Leave blank to clear."
            />
            <Field
              id="owner-edit-alternativePhone"
              label="Alternate phone"
              value={formData.alternativePhone}
              error={fieldErrors.alternativePhone}
              onChange={(v) => handleChange('alternativePhone', v)}
              mono
              hint="Optional. Leave blank to clear."
            />
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-gray-100">
              <MapPin className="w-4 h-4 text-[#0D93AA]" />
              <h2 className="text-sm font-bold text-gray-900">Address</h2>
            </div>
            <Field
              id="owner-edit-streetAddress"
              label="Street address"
              value={formData.streetAddress}
              error={fieldErrors.streetAddress}
              maxLength={OWNER_PROFILE_STREET_MAX_LENGTH}
              onChange={(v) => handleChange('streetAddress', v)}
              hint="Leave blank to clear."
            />
            <Field
              id="owner-edit-area"
              label="Area"
              value={formData.area}
              error={fieldErrors.area}
              maxLength={OWNER_PROFILE_AREA_MAX_LENGTH}
              onChange={(v) => handleChange('area', v)}
            />
            <Field
              id="owner-edit-city"
              label="City"
              value={formData.city}
              error={fieldErrors.city}
              maxLength={OWNER_PROFILE_CITY_MAX_LENGTH}
              onChange={(v) => handleChange('city', v)}
            />
            <Field
              id="owner-edit-province"
              label="Province"
              value={formData.province}
              error={fieldErrors.province}
              maxLength={OWNER_PROFILE_PROVINCE_MAX_LENGTH}
              onChange={(v) => handleChange('province', v)}
            />
            <p className="text-[11px] text-gray-400">
              Country, currency, timezone, logo, and Owner identity are not
              editable here.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
};

function Field({
  id,
  label,
  value,
  error,
  onChange,
  maxLength,
  mono,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  maxLength?: number;
  mono?: boolean;
  hint?: string;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-gray-700 mb-1.5"
      >
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border ${
          mono ? 'font-mono ' : ''
        }${
          error
            ? 'border-rose-300 bg-rose-50/20'
            : 'border-gray-200 focus:ring-[#0D93AA] focus:border-[#0D93AA]'
        } focus:outline-none focus:ring-1 text-[#102025]`}
      />
      {hint && <p className="text-[11px] text-gray-400 mt-1">{hint}</p>}
      {error && (
        <p className="text-xs text-rose-600 mt-1.5 flex items-center gap-1 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
};
