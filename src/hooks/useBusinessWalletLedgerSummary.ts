import { useCallback, useEffect, useRef, useState } from 'react';
import { mapAdminBusinessesError } from '../auth/adminBusinesses';
import {
  isSharedBusinessWalletAuthFailure,
  mapSharedBusinessWalletSummaryError,
} from '../auth/sharedBusinessWalletSummary';
import { useAuth } from '../context/AuthContext';
import { getAdminBusinessWalletSummary } from '../services/adminBusinessesService';
import { getSharedBusinessWalletSummaryForRole } from '../services/sharedBusinessWalletSummaryService';
import type { GetAdminBusinessWalletSummaryResponse } from '../types/adminBusinesses';
import type { BusinessWalletLedgerRole } from '../types/businessWalletLedger';
import type { GetSharedBusinessWalletSummaryResponse } from '../types/sharedBusinessWalletSummary';

export type LedgerSummaryStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface LedgerWalletSummaryView {
  walletProvisioningState: 'provisioned' | 'not_provisioned' | 'unavailable';
  wallet: {
    currency: 'ZMW';
    settledBalanceNgwee: number;
    heldBalanceNgwee: number;
    availableBalanceNgwee: number;
  } | null;
  businessStatus: string | null;
}

export interface BusinessWalletLedgerSummaryState {
  status: LedgerSummaryStatus;
  summary: LedgerWalletSummaryView | null;
  error: string | null;
  isRefreshing: boolean;
  refresh: () => void;
}

function toView(
  role: BusinessWalletLedgerRole,
  data: GetAdminBusinessWalletSummaryResponse | GetSharedBusinessWalletSummaryResponse
): LedgerWalletSummaryView {
  if (role === 'super_admin') {
    const admin = data as GetAdminBusinessWalletSummaryResponse;
    return {
      walletProvisioningState: admin.walletProvisioningState,
      wallet: admin.wallet
        ? {
            currency: 'ZMW',
            settledBalanceNgwee: admin.wallet.settledBalanceNgwee,
            heldBalanceNgwee: admin.wallet.heldBalanceNgwee,
            availableBalanceNgwee: admin.wallet.availableBalanceNgwee,
          }
        : null,
      businessStatus: admin.businessStatus,
    };
  }
  const shared = data as GetSharedBusinessWalletSummaryResponse;
  return {
    walletProvisioningState: shared.walletProvisioningState,
    wallet: shared.wallet,
    businessStatus: null,
  };
}

export function useBusinessWalletLedgerSummary(input: {
  role: BusinessWalletLedgerRole | null;
  businessId: string | null;
}): BusinessWalletLedgerSummaryState {
  const { currentUser, logout } = useAuth();
  const sessionKey = [
    currentUser?.authSource || '',
    currentUser?.role || '',
    currentUser?.uid || '',
    currentUser?.businessId || '',
    input.role || '',
    input.businessId || '',
  ].join('|');

  const [status, setStatus] = useState<LedgerSummaryStatus>('idle');
  const [summary, setSummary] = useState<LedgerWalletSummaryView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const requestIdRef = useRef(0);
  const sessionKeyRef = useRef(sessionKey);
  const inFlightRef = useRef(false);
  const pendingRefreshRef = useRef(false);
  const summaryRef = useRef<LedgerWalletSummaryView | null>(null);
  const logoutRef = useRef(logout);
  logoutRef.current = logout;

  const clearSummary = useCallback(() => {
    summaryRef.current = null;
    setSummary(null);
    setError(null);
  }, []);

  const load = useCallback(
    async (opts?: { soft?: boolean }) => {
      if (!input.role || !input.businessId) {
        clearSummary();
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
        clearSummary();
      }

      try {
        const nextRaw =
          input.role === 'super_admin'
            ? await getAdminBusinessWalletSummary(input.businessId)
            : await getSharedBusinessWalletSummaryForRole(
                input.role === 'business_owner'
                  ? 'business_owner'
                  : 'business_admin'
              );
        if (
          requestId !== requestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        if (
          input.role === 'super_admin' &&
          (nextRaw as GetAdminBusinessWalletSummaryResponse).businessId !==
            input.businessId
        ) {
          throw {
            kind: 'permission',
            message: 'Wallet summary did not match the authorised Business.',
          };
        }
        const next = toView(input.role, nextRaw);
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
        const mapped =
          input.role === 'super_admin'
            ? mapAdminBusinessesError(err)
            : mapSharedBusinessWalletSummaryError(err);
        clearSummary();
        setError(mapped.message);
        setStatus('error');
        const authFailure =
          input.role === 'super_admin'
            ? mapped.kind === 'unauthenticated' || mapped.kind === 'permission'
            : isSharedBusinessWalletAuthFailure(
                mapSharedBusinessWalletSummaryError(mapped)
              );
        if (authFailure && logoutRef.current) {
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
    [clearSummary, input.businessId, input.role]
  );

  useEffect(() => {
    sessionKeyRef.current = sessionKey;
    requestIdRef.current += 1;
    inFlightRef.current = false;
    pendingRefreshRef.current = false;
    clearSummary();
    setIsRefreshing(false);
    if (!input.role || !input.businessId) {
      setStatus('idle');
      return;
    }
    setStatus('loading');
    void load();
  }, [sessionKey, input.role, input.businessId, load, clearSummary]);

  const refresh = useCallback(() => {
    if (inFlightRef.current) {
      pendingRefreshRef.current = true;
      return;
    }
    void load({ soft: true });
  }, [load]);

  return { status, summary, error, isRefreshing, refresh };
}
