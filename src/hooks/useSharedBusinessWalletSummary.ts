import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isSharedBusinessWalletAuthFailure,
  mapSharedBusinessWalletSummaryError,
} from '../auth/sharedBusinessWalletSummary';
import {
  isLiveFirebaseBusinessAdminSession,
  isLiveFirebaseBusinessOwnerSession,
} from '../auth/liveOwnerSession';
import { useAuth } from '../context/AuthContext';
import { getSharedBusinessWalletSummaryForRole } from '../services/sharedBusinessWalletSummaryService';
import type {
  GetSharedBusinessWalletSummaryResponse,
  SharedBusinessWalletSummaryRole,
} from '../types/sharedBusinessWalletSummary';

export type SharedBusinessWalletUiStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'error';

export interface SharedBusinessWalletSummaryState {
  status: SharedBusinessWalletUiStatus;
  summary: GetSharedBusinessWalletSummaryResponse | null;
  error: string | null;
  isRefreshing: boolean;
  refresh: () => void;
}

function liveWalletRole(
  user: ReturnType<typeof useAuth>['currentUser']
): SharedBusinessWalletSummaryRole | null {
  if (isLiveFirebaseBusinessOwnerSession(user)) return 'business_owner';
  if (isLiveFirebaseBusinessAdminSession(user)) return 'business_admin';
  return null;
}

export function useSharedBusinessWalletSummary(): SharedBusinessWalletSummaryState {
  const { currentUser, logout } = useAuth();
  const role = liveWalletRole(currentUser);
  const sessionKey = [
    currentUser?.authSource || '',
    currentUser?.role || '',
    currentUser?.uid || '',
    currentUser?.businessId || '',
  ].join('|');

  const [status, setStatus] = useState<SharedBusinessWalletUiStatus>(
    role ? 'loading' : 'idle'
  );
  const [summary, setSummary] =
    useState<GetSharedBusinessWalletSummaryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const requestIdRef = useRef(0);
  const sessionKeyRef = useRef(sessionKey);
  const inFlightRef = useRef(false);
  const pendingRefreshRef = useRef(false);
  const summaryRef = useRef<GetSharedBusinessWalletSummaryResponse | null>(null);
  const logoutRef = useRef(logout);
  logoutRef.current = logout;

  const clearWallet = useCallback(() => {
    summaryRef.current = null;
    setSummary(null);
    setError(null);
  }, []);

  const load = useCallback(
    async (opts?: { soft?: boolean }) => {
      if (!role) {
        clearWallet();
        setStatus('idle');
        setIsRefreshing(false);
        return;
      }
      if (inFlightRef.current) {
        pendingRefreshRef.current = true;
        return;
      }

      const requestId = ++requestIdRef.current;
      const keyAtStart = sessionKeyRef.current;
      const soft = opts?.soft === true && summaryRef.current !== null;
      inFlightRef.current = true;
      setError(null);
      if (soft) {
        setIsRefreshing(true);
      } else {
        setStatus('loading');
        clearWallet();
      }

      try {
        const next = await getSharedBusinessWalletSummaryForRole(role);
        if (
          requestId !== requestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        summaryRef.current = next;
        setSummary(next);
        setStatus('ready');
      } catch (err) {
        if (
          requestId !== requestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        const mapped = mapSharedBusinessWalletSummaryError(err);
        clearWallet();
        setError(mapped.message);
        setStatus('error');
        if (isSharedBusinessWalletAuthFailure(mapped) && logoutRef.current) {
          void logoutRef.current();
        }
      } finally {
        if (
          requestId === requestIdRef.current &&
          keyAtStart === sessionKeyRef.current
        ) {
          inFlightRef.current = false;
          setIsRefreshing(false);
          if (pendingRefreshRef.current) {
            pendingRefreshRef.current = false;
            void load({ soft: true });
          }
        }
      }
    },
    [clearWallet, role]
  );

  useEffect(() => {
    sessionKeyRef.current = sessionKey;
    requestIdRef.current += 1;
    inFlightRef.current = false;
    pendingRefreshRef.current = false;
    clearWallet();
    setIsRefreshing(false);
    if (!role) {
      setStatus('idle');
      return;
    }
    setStatus('loading');
    void load();
  }, [sessionKey, role, load, clearWallet]);

  const refresh = useCallback(() => {
    if (inFlightRef.current) {
      pendingRefreshRef.current = true;
      return;
    }
    void load({ soft: true });
  }, [load]);

  return {
    status,
    summary,
    error,
    isRefreshing,
    refresh,
  };
}
