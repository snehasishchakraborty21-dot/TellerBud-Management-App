import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  LIVE_BA_BUSINESS_PROFILE_AGENT_COUNT_NOTE,
  LIVE_BA_BUSINESS_PROFILE_READ_ONLY_NOTE,
  LIVE_BA_BUSINESS_PROFILE_SCOPE_LABEL,
  baOwnerContactSourceLabel,
  formatBaProfileField,
  mapBusinessAdminBusinessProfileError,
} from '../../auth/businessAdminBusinessProfile';
import { getBusinessAdminBusinessProfile } from '../../services/businessAdminBusinessProfileService';
import type { BusinessAdminBusinessProfileView } from '../../types/businessAdminBusinessProfile';
import { LiveBusinessProfileReadOnlyView } from './LiveBusinessProfileReadOnlyView';

export interface BusinessAdminBusinessProfilePanelProps {
  /**
   * Session identity key (e.g. uid + businessId + role). Changing it clears
   * profile state so a previous session’s response cannot appear after switch.
   */
  sessionKey: string;
}

export const BusinessAdminBusinessProfilePanel: React.FC<
  BusinessAdminBusinessProfilePanelProps
> = ({ sessionKey }) => {
  const [profile, setProfile] =
    useState<BusinessAdminBusinessProfileView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const requestIdRef = useRef(0);
  const sessionKeyRef = useRef(sessionKey);
  const profileRef = useRef<BusinessAdminBusinessProfileView | null>(null);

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
      const res = await getBusinessAdminBusinessProfile();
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
      setError(mapBusinessAdminBusinessProfileError(err).message);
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
    void loadProfile();
  }, [sessionKey, loadProfile]);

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
            'Business Profile could not be loaded for this Business Admin session.'}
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
      scopeLabel={LIVE_BA_BUSINESS_PROFILE_SCOPE_LABEL}
      readOnlyNote={LIVE_BA_BUSINESS_PROFILE_READ_ONLY_NOTE}
      agentCountNote={LIVE_BA_BUSINESS_PROFILE_AGENT_COUNT_NOTE}
      ownerContactSourceLabel={baOwnerContactSourceLabel(
        profile.ownerContactSource
      )}
      formatField={formatBaProfileField}
      refreshError={error}
      isRefreshing={isRefreshing}
      loading={loading}
      onRefresh={() => {
        void loadProfile({ soft: true });
      }}
    />
  );
};
