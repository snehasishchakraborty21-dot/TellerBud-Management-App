import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import {
  LIVE_OWNER_BUSINESS_PROFILE_AGENT_COUNT_NOTE,
  LIVE_OWNER_BUSINESS_PROFILE_READ_ONLY_NOTE,
  LIVE_OWNER_BUSINESS_PROFILE_SCOPE_LABEL,
  addressContactSourceLabel,
  formatOwnerProfileField,
  mapBusinessOwnerBusinessProfileError,
  ownerContactSourceLabel,
} from '../../auth/businessOwnerBusinessProfile';
import { getBusinessOwnerBusinessProfile } from '../../services/businessOwnerBusinessProfileService';
import type { BusinessOwnerBusinessProfileView } from '../../types/businessOwnerBusinessProfile';
import { LiveBusinessProfileReadOnlyView } from './LiveBusinessProfileReadOnlyView';

export interface BusinessOwnerBusinessProfilePanelProps {
  /**
   * Session identity key (e.g. uid + businessId + role). Changing it clears
   * profile state so a previous session’s response cannot appear after switch.
   */
  sessionKey: string;
}

export const BusinessOwnerBusinessProfilePanel: React.FC<
  BusinessOwnerBusinessProfilePanelProps
> = ({ sessionKey }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [profile, setProfile] =
    useState<BusinessOwnerBusinessProfileView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const sessionKeyRef = useRef(sessionKey);
  const profileRef = useRef<BusinessOwnerBusinessProfileView | null>(null);

  const loadProfile = useCallback(async (opts?: { soft?: boolean }) => {
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    const soft = opts?.soft === true && profileRef.current !== null;
    setError(null);
    if (soft) {
      setIsRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const res = await getBusinessOwnerBusinessProfile();
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      profileRef.current = res.profile;
      setProfile(res.profile);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      if (!soft) {
        profileRef.current = null;
        setProfile(null);
      }
      setError(mapBusinessOwnerBusinessProfileError(err).message);
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    sessionKeyRef.current = sessionKey;
    requestIdRef.current += 1;
    profileRef.current = null;
    setProfile(null);
    setError(null);
    setIsRefreshing(false);
    setSuccessMessage(null);
    void loadProfile();
  }, [sessionKey, loadProfile]);

  useEffect(() => {
    const state = location.state as {
      successMessage?: string;
      savedProfile?: BusinessOwnerBusinessProfileView;
    } | null;
    if (!state?.successMessage && !state?.savedProfile) return;

    // Invalidate any in-flight get so it cannot overwrite the confirmed save.
    requestIdRef.current += 1;
    if (state.savedProfile) {
      profileRef.current = state.savedProfile;
      setProfile(state.savedProfile);
      setLoading(false);
      setIsRefreshing(false);
      setError(null);
    }
    if (state.successMessage) {
      setSuccessMessage(state.successMessage);
    }
    window.history.replaceState({}, document.title);
  }, [location.state]);

  const editPath = location.pathname.includes('/people/business-profile')
    ? '/business-owner/people/business-profile/edit'
    : '/business-owner/business-profile/edit';

  if (loading && !profile) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center w-full">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500 font-medium">
          Loading Business Profile…
        </p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4 w-full">
        <h1 className="text-base font-bold text-[#102025]">
          Business Profile unavailable
        </h1>
        <p className="text-xs text-gray-500 leading-relaxed">
          {error ||
            'Business Profile could not be loaded for this Business Owner session.'}
        </p>
        <button
          type="button"
          onClick={() => {
            void loadProfile();
          }}
          disabled={isRefreshing || loading}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isRefreshing || loading ? 'animate-spin' : ''}`}
          />
          Retry
        </button>
      </div>
    );
  }

  return (
    <LiveBusinessProfileReadOnlyView
      profile={profile}
      scopeLabel={LIVE_OWNER_BUSINESS_PROFILE_SCOPE_LABEL}
      readOnlyNote={LIVE_OWNER_BUSINESS_PROFILE_READ_ONLY_NOTE}
      agentCountNote={LIVE_OWNER_BUSINESS_PROFILE_AGENT_COUNT_NOTE}
      ownerContactSourceLabel={ownerContactSourceLabel(
        profile.ownerContactSource
      )}
      addressContactSourceLabel={addressContactSourceLabel(
        profile.addressContactSource
      )}
      formatField={formatOwnerProfileField}
      refreshError={error}
      isRefreshing={isRefreshing}
      loading={loading}
      showAlternativePhone
      successMessage={successMessage}
      onDismissSuccess={() => setSuccessMessage(null)}
      onEdit={() => navigate(editPath)}
      onRefresh={() => {
        void loadProfile({ soft: true });
      }}
    />
  );
};
