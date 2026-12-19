import React from 'react';
import { AlertCircle, Edit3, RefreshCw } from 'lucide-react';
import { formatWithdrawalDate } from '../../utils/formatters';

/** Shared display shape for BA and Owner live Business Profile panels. */
export interface LiveBusinessProfileDisplay {
  businessId: string;
  businessName: string;
  accountStatus: string;
  businessType: string | null;
  registrationNumber: string | null;
  tradingName: string | null;
  legalBusinessName: string | null;
  dateRegistered: string | null;
  accountCreationDate: string | null;
  primaryContactPerson: string | null;
  businessPhone: string | null;
  businessEmail: string | null;
  alternativePhone?: string | null;
  streetAddress: string | null;
  area: string | null;
  city: string | null;
  province: string | null;
  country: string | null;
  operatingCurrency: string | null;
  timeZone: string | null;
  logoUrl: string | null;
  logoInitials: string | null;
  operatingCities: string[];
  cityLocations: Record<string, string>;
  registeredAgentCount: number | null;
  ownerPublicId: string | null;
  ownerName: string | null;
  ownerPhone: string | null;
  ownerEmail: string | null;
  ownerContactSource: string;
  addressContactSource?: string;
  onboardingSnapshotNote: string | null;
  updatedAt: string | null;
  profileRevision?: number;
  profileUpdatedAt?: string | null;
}

export interface LiveBusinessProfileReadOnlyViewProps {
  profile: LiveBusinessProfileDisplay;
  scopeLabel: string;
  readOnlyNote: string;
  agentCountNote: string;
  ownerContactSourceLabel: string;
  addressContactSourceLabel?: string | null;
  formatField: (value: string | number | null | undefined) => string;
  refreshError: string | null;
  isRefreshing: boolean;
  loading: boolean;
  onRefresh: () => void;
  /** When true, show Alternate phone row (Owner profile). */
  showAlternativePhone?: boolean;
  /** Owner edit entry point — omit for BA / read-only. */
  onEdit?: () => void;
  successMessage?: string | null;
  onDismissSuccess?: () => void;
}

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

function formatMaybeDate(value: string | null | undefined): string {
  if (!value?.trim()) return 'Unavailable';
  return formatWithdrawalDate(value) || value.trim();
}

export const LiveBusinessProfileReadOnlyView: React.FC<
  LiveBusinessProfileReadOnlyViewProps
> = ({
  profile,
  scopeLabel,
  readOnlyNote,
  agentCountNote,
  ownerContactSourceLabel,
  addressContactSourceLabel,
  formatField,
  refreshError,
  isRefreshing,
  loading,
  onRefresh,
  showAlternativePhone = false,
  onEdit,
  successMessage,
  onDismissSuccess,
}) => {
  const cityEntries = Object.entries(profile.cityLocations);
  const showRevision =
    typeof profile.profileRevision === 'number' ||
    profile.profileUpdatedAt !== undefined;

  return (
    <div className="space-y-4 w-full">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="text-base font-bold text-[#102025]">
            {profile.businessName}
          </h1>
          <p className="font-mono text-xs text-[#0D93AA] mt-0.5">
            {profile.businessId}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {scopeLabel} {readOnlyNote}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-cyan-50 text-[#0D93AA] border-cyan-200">
            {profile.accountStatus}
          </span>
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg bg-[#0D93AA] text-white hover:bg-[#0B8296] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing || loading}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#0D93AA]' : ''}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {successMessage && (
        <div
          role="status"
          className="flex items-start justify-between gap-2.5 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800"
        >
          <p>{successMessage}</p>
          {onDismissSuccess && (
            <button
              type="button"
              onClick={onDismissSuccess}
              className="text-emerald-700 font-semibold cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {refreshError && (
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Latest refresh failed ({refreshError}). Showing the last loaded
            profile may be stale.
          </p>
        </div>
      )}

      {profile.onboardingSnapshotNote && (
        <div className="flex items-start gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-slate-500" />
          <p>{profile.onboardingSnapshotNote}</p>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-4">
        <h2 className="text-sm font-bold text-gray-900">Business identity</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Fact label="Account status">{profile.accountStatus}</Fact>
          <Fact label="Business type">
            {formatField(profile.businessType)}
          </Fact>
          <Fact label="Registration number">
            {formatField(profile.registrationNumber)}
          </Fact>
          <Fact label="Trading name">{formatField(profile.tradingName)}</Fact>
          <Fact label="Legal business name">
            {formatField(profile.legalBusinessName)}
          </Fact>
          <Fact label="Date registered">
            {formatMaybeDate(profile.dateRegistered)}
          </Fact>
          <Fact label="Account creation date">
            {formatMaybeDate(profile.accountCreationDate)}
          </Fact>
          <Fact label="Updated">{formatMaybeDate(profile.updatedAt)}</Fact>
          {showRevision && (
            <>
              <Fact label="Profile revision">
                {typeof profile.profileRevision === 'number'
                  ? String(profile.profileRevision)
                  : 'Unavailable'}
              </Fact>
              <Fact label="Profile updated">
                {formatMaybeDate(profile.profileUpdatedAt ?? null)}
              </Fact>
            </>
          )}
          <Fact label="Logo URL">{formatField(profile.logoUrl)}</Fact>
          <Fact label="Logo initials">
            {formatField(profile.logoInitials)}
          </Fact>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-4">
        <div>
          <h2 className="text-sm font-bold text-gray-900">Contact &amp; address</h2>
          {addressContactSourceLabel && (
            <p className="text-[11px] text-gray-400 mt-0.5">
              {addressContactSourceLabel}
            </p>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Fact label="Primary contact">
            {formatField(profile.primaryContactPerson)}
          </Fact>
          <Fact label="Business phone">
            {formatField(profile.businessPhone)}
          </Fact>
          <Fact label="Business email">
            {formatField(profile.businessEmail)}
          </Fact>
          {showAlternativePhone && (
            <Fact label="Alternate phone">
              {formatField(profile.alternativePhone ?? null)}
            </Fact>
          )}
          <Fact label="Street address">
            {formatField(profile.streetAddress)}
          </Fact>
          <Fact label="Area">{formatField(profile.area)}</Fact>
          <Fact label="City">{formatField(profile.city)}</Fact>
          <Fact label="Province">{formatField(profile.province)}</Fact>
          <Fact label="Country">{formatField(profile.country)}</Fact>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-4">
        <h2 className="text-sm font-bold text-gray-900">
          Operating cities &amp; locations
        </h2>
        {profile.operatingCities.length === 0 ? (
          <p className="text-xs text-gray-500">Unavailable</p>
        ) : (
          <ul className="text-xs text-gray-800 space-y-1.5 list-disc pl-4">
            {profile.operatingCities.map((city) => (
              <li key={city}>
                <span className="font-semibold">{city}</span>
                {profile.cityLocations[city] ? (
                  <span className="text-gray-500">
                    {' '}
                    — {profile.cityLocations[city]}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {cityEntries.length > 0 &&
          cityEntries.some(
            ([city]) => !profile.operatingCities.includes(city)
          ) && (
            <div className="pt-2 border-t border-gray-100 space-y-1">
              <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                Additional saved locations
              </p>
              {cityEntries
                .filter(([city]) => !profile.operatingCities.includes(city))
                .map(([city, loc]) => (
                  <p key={city} className="text-xs text-gray-800">
                    <span className="font-semibold">{city}</span>
                    <span className="text-gray-500"> — {loc}</span>
                  </p>
                ))}
            </div>
          )}
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-4">
        <h2 className="text-sm font-bold text-gray-900">Operations</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Fact label="Operating currency">
            {formatField(profile.operatingCurrency)}
          </Fact>
          <Fact label="Time zone">{formatField(profile.timeZone)}</Fact>
          <Fact label="Registered Agents (staff count)">
            {formatField(profile.registeredAgentCount)}
          </Fact>
        </div>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          {agentCountNote}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-4">
        <div>
          <h2 className="text-sm font-bold text-gray-900">Owner</h2>
          <p className="text-[11px] text-gray-400 mt-0.5">
            {ownerContactSourceLabel}
          </p>
        </div>
        {profile.ownerContactSource === 'unavailable' &&
        !profile.ownerPublicId &&
        !profile.ownerName &&
        !profile.ownerPhone &&
        !profile.ownerEmail ? (
          <p className="text-xs text-gray-500">Unavailable</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Fact label="Owner public ID">
              {formatField(profile.ownerPublicId)}
            </Fact>
            <Fact label="Owner name">{formatField(profile.ownerName)}</Fact>
            <Fact label="Owner phone">{formatField(profile.ownerPhone)}</Fact>
            <Fact label="Owner email">{formatField(profile.ownerEmail)}</Fact>
          </div>
        )}
      </div>
    </div>
  );
};
