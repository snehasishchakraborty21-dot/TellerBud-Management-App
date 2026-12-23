import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isBusinessWalletLedgerAuthFailure,
  isInvalidLedgerPageTokenError,
  mapBusinessWalletLedgerError,
} from '../auth/businessWalletLedger';
import { useAuth } from '../context/AuthContext';
import { listBusinessWalletLedgerForRole } from '../services/businessWalletLedgerService';
import type {
  BusinessWalletLedgerEntry,
  BusinessWalletLedgerRole,
  ListBusinessWalletLedgerResponse,
} from '../types/businessWalletLedger';
import { DEFAULT_BUSINESS_WALLET_LEDGER_PAGE_SIZE } from '../types/businessWalletLedger';

export type LedgerUiStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface AppliedLedgerDateFilters {
  fromDate: string | null;
  toDate: string | null;
}

export interface BusinessWalletLedgerState {
  status: LedgerUiStatus;
  page: ListBusinessWalletLedgerResponse | null;
  entries: BusinessWalletLedgerEntry[];
  error: string | null;
  isRefreshing: boolean;
  isLoadingMore: boolean;
  loadMoreError: string | null;
  hasMore: boolean;
  appliedFilters: AppliedLedgerDateFilters;
  refresh: () => void;
  applyFilters: (filters: AppliedLedgerDateFilters) => void;
  resetFilters: () => void;
  loadMore: () => void;
  retryLoadMore: () => void;
}

function mergeEntries(
  current: BusinessWalletLedgerEntry[],
  incoming: BusinessWalletLedgerEntry[]
): BusinessWalletLedgerEntry[] {
  const seen = new Set(current.map((entry) => entry.entryId));
  const next = [...current];
  for (const entry of incoming) {
    if (seen.has(entry.entryId)) continue;
    seen.add(entry.entryId);
    next.push(entry);
  }
  return next;
}

export function useBusinessWalletLedger(input: {
  role: BusinessWalletLedgerRole | null;
  businessId: string | null;
}): BusinessWalletLedgerState {
  const { currentUser, logout } = useAuth();
  const sessionKey = [
    currentUser?.authSource || '',
    currentUser?.role || '',
    currentUser?.uid || '',
    currentUser?.businessId || '',
    input.role || '',
    input.businessId || '',
  ].join('|');

  const [status, setStatus] = useState<LedgerUiStatus>('idle');
  const [page, setPage] = useState<ListBusinessWalletLedgerResponse | null>(
    null
  );
  const [entries, setEntries] = useState<BusinessWalletLedgerEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [appliedFilters, setAppliedFilters] = useState<AppliedLedgerDateFilters>(
    {
      fromDate: null,
      toDate: null,
    }
  );

  const requestIdRef = useRef(0);
  const sessionKeyRef = useRef(sessionKey);
  const inFlightRef = useRef(false);
  const pendingRefreshRef = useRef(false);
  const pageRef = useRef<ListBusinessWalletLedgerResponse | null>(null);
  const entriesRef = useRef<BusinessWalletLedgerEntry[]>([]);
  const filtersRef = useRef<AppliedLedgerDateFilters>({
    fromDate: null,
    toDate: null,
  });
  const loadMoreInFlightRef = useRef(false);
  const logoutRef = useRef(logout);
  logoutRef.current = logout;

  const clearLedger = useCallback(() => {
    pageRef.current = null;
    entriesRef.current = [];
    setPage(null);
    setEntries([]);
    setError(null);
    setLoadMoreError(null);
  }, []);

  const loadFirstPage = useCallback(
    async (opts?: { soft?: boolean }) => {
      if (!input.role || !input.businessId) {
        clearLedger();
        setStatus('idle');
        setIsRefreshing(false);
        setIsLoadingMore(false);
        return;
      }
      if (inFlightRef.current) {
        pendingRefreshRef.current = true;
        return;
      }

      const requestId = ++requestIdRef.current;
      const keyAtStart = sessionKeyRef.current;
      const soft = opts?.soft === true && pageRef.current !== null;
      inFlightRef.current = true;
      loadMoreInFlightRef.current = false;
      setError(null);
      setLoadMoreError(null);
      if (soft) {
        setIsRefreshing(true);
      } else {
        setStatus('loading');
        clearLedger();
      }

      try {
        const next = await listBusinessWalletLedgerForRole(
          input.role,
          input.businessId,
          {
            fromDate: filtersRef.current.fromDate,
            toDate: filtersRef.current.toDate,
            pageSize: DEFAULT_BUSINESS_WALLET_LEDGER_PAGE_SIZE,
          }
        );
        if (
          requestId !== requestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        pageRef.current = next;
        entriesRef.current = next.entries;
        setPage(next);
        setEntries(next.entries);
        setStatus('ready');
      } catch (err) {
        if (
          requestId !== requestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        const mapped = mapBusinessWalletLedgerError(err);
        clearLedger();
        setError(mapped.message);
        setStatus('error');
        if (isBusinessWalletLedgerAuthFailure(mapped) && logoutRef.current) {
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
            void loadFirstPage({ soft: true });
          }
        }
      }
    },
    [clearLedger, input.businessId, input.role]
  );

  useEffect(() => {
    sessionKeyRef.current = sessionKey;
    requestIdRef.current += 1;
    inFlightRef.current = false;
    pendingRefreshRef.current = false;
    loadMoreInFlightRef.current = false;
    filtersRef.current = { fromDate: null, toDate: null };
    setAppliedFilters({ fromDate: null, toDate: null });
    clearLedger();
    setIsRefreshing(false);
    setIsLoadingMore(false);
    if (!input.role || !input.businessId) {
      setStatus('idle');
      return;
    }
    setStatus('loading');
    void loadFirstPage();
  }, [sessionKey, input.role, input.businessId, loadFirstPage, clearLedger]);

  const refresh = useCallback(() => {
    if (inFlightRef.current || loadMoreInFlightRef.current) {
      pendingRefreshRef.current = true;
      return;
    }
    void loadFirstPage({ soft: true });
  }, [loadFirstPage]);

  const applyFilters = useCallback(
    (filters: AppliedLedgerDateFilters) => {
      filtersRef.current = {
        fromDate: filters.fromDate,
        toDate: filters.toDate,
      };
      setAppliedFilters(filtersRef.current);
      requestIdRef.current += 1;
      inFlightRef.current = false;
      pendingRefreshRef.current = false;
      loadMoreInFlightRef.current = false;
      void loadFirstPage();
    },
    [loadFirstPage]
  );

  const resetFilters = useCallback(() => {
    applyFilters({ fromDate: null, toDate: null });
  }, [applyFilters]);

  const loadMore = useCallback(async () => {
    if (
      !input.role ||
      !input.businessId ||
      !pageRef.current?.nextPageToken ||
      inFlightRef.current ||
      loadMoreInFlightRef.current
    ) {
      return;
    }
    const requestId = requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    const token = pageRef.current.nextPageToken;
    loadMoreInFlightRef.current = true;
    setIsLoadingMore(true);
    setLoadMoreError(null);
    try {
      const next = await listBusinessWalletLedgerForRole(
        input.role,
        input.businessId,
        {
          fromDate: filtersRef.current.fromDate,
          toDate: filtersRef.current.toDate,
          pageSize: DEFAULT_BUSINESS_WALLET_LEDGER_PAGE_SIZE,
          pageToken: token,
        }
      );
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      const merged = mergeEntries(entriesRef.current, next.entries);
      const mergedPage = { ...next, entries: merged };
      pageRef.current = mergedPage;
      entriesRef.current = merged;
      setPage(mergedPage);
      setEntries(merged);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      const mapped = mapBusinessWalletLedgerError(err);
      if (isBusinessWalletLedgerAuthFailure(mapped) && logoutRef.current) {
        clearLedger();
        setStatus('error');
        setError(mapped.message);
        void logoutRef.current();
        return;
      }
      if (isInvalidLedgerPageTokenError(mapped)) {
        setLoadMoreError('Transaction history unavailable');
        return;
      }
      setLoadMoreError(mapped.message);
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        loadMoreInFlightRef.current = false;
        setIsLoadingMore(false);
        if (pendingRefreshRef.current && !inFlightRef.current) {
          pendingRefreshRef.current = false;
          void loadFirstPage({ soft: true });
        }
      }
    }
  }, [clearLedger, input.businessId, input.role, loadFirstPage]);

  const retryLoadMore = useCallback(() => {
    void loadMore();
  }, [loadMore]);

  return {
    status,
    page,
    entries,
    error,
    isRefreshing,
    isLoadingMore,
    loadMoreError,
    hasMore: Boolean(page?.nextPageToken),
    appliedFilters,
    refresh,
    applyFilters,
    resetFilters,
    loadMore: () => {
      void loadMore();
    },
    retryLoadMore,
  };
}
