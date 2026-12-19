import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminReservationFeeStatusLabel,
  adminServiceModeOutcomeLabel,
  adminServiceModeSchedulingLabel,
  mapAdminServiceModesError,
} from '../../auth/adminServiceModes';
import { listAdminServiceModesPage } from '../../services/adminServiceModesService';
import type { AdminServiceModeListItem } from '../../types/adminServiceModes';
import { DEFAULT_ADMIN_SERVICE_MODES_PAGE_SIZE } from '../../types/adminServiceModes';

/**
 * Live Super Admin Service Modes directory — listAdminServiceModes only.
 * Server nextPageToken cursor; PHASE1_SERVICE_MODES catalog.
 * No Active/Inactive toggles, edits, exports, or mock fee schedules.
 */
export const LiveAdminServiceModesDirectory: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);

  const [modes, setModes] = useState<AdminServiceModeListItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFirstPage = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoading(true);
    setError(null);
    setNextPageToken(null);
    try {
      const page = await listAdminServiceModesPage({
        pageSize: DEFAULT_ADMIN_SERVICE_MODES_PAGE_SIZE,
      });
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setModes(page.serviceModes);
      setNextPageToken(page.nextPageToken);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setModes([]);
      setNextPageToken(null);
      setError(mapAdminServiceModesError(err).message);
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setLoading(false);
      }
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextPageToken || loadingMore || loading) return;
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await listAdminServiceModesPage({
        pageSize: DEFAULT_ADMIN_SERVICE_MODES_PAGE_SIZE,
        pageToken: nextPageToken,
      });
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setModes((prev) => {
        const seen = new Set(prev.map((m) => m.serviceCode));
        const merged = [...prev];
        for (const row of page.serviceModes) {
          if (!seen.has(row.serviceCode)) {
            seen.add(row.serviceCode);
            merged.push(row);
          }
        }
        return merged;
      });
      setNextPageToken(page.nextPageToken);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setError(mapAdminServiceModesError(err).message);
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setLoadingMore(false);
      }
    }
  }, [nextPageToken, loadingMore, loading]);

  useEffect(() => {
    document.title = 'Service Modes | TellerBud';
    setModes([]);
    void loadFirstPage();
  }, [sessionKey, loadFirstPage]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 w-full">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <h1 className="text-base font-bold text-[#102025]">Service Modes</h1>
        <button
          type="button"
          onClick={() => void loadFirstPage()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
          />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800"
        >
          <div className="flex items-start gap-2 flex-1">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadFirstPage()}
            className="text-xs font-bold text-[#0D93AA] cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <div className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
        {loading && modes.length === 0 ? (
          <div className="p-8 flex items-center justify-center gap-2 text-xs text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading Service Modes…
          </div>
        ) : !loading && !error && modes.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">
            No Service Modes are available on this catalog page.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Outcome</th>
                  <th className="px-4 py-3 font-semibold">Scheduling</th>
                  <th className="px-4 py-3 font-semibold">Reservation fee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {modes.map((row) => (
                  <tr
                    key={row.serviceCode}
                    className="hover:bg-slate-50/80 cursor-pointer"
                    onClick={() =>
                      navigate(
                        `/super-admin/configuration/service-modes/${encodeURIComponent(row.serviceCode)}`
                      )
                    }
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-800">
                      {row.serviceCode}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.displayName}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {adminServiceModeOutcomeLabel(row.outcomeKind)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {adminServiceModeSchedulingLabel(row.scheduling)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {adminReservationFeeStatusLabel(row.reservationFee.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-t border-slate-100 bg-slate-50/50">
          <p className="text-[11px] text-slate-500">
            Loaded {modes.length} service mode
            {modes.length === 1 ? '' : 's'}
            {nextPageToken
              ? ' — use Load more for additional pages'
              : modes.length > 0
                ? ' — end of loaded pages'
                : ''}
            . No total catalog count is available from the server.
          </p>
          {nextPageToken ? (
            <button
              type="button"
              onClick={() => void loadMore()}
              disabled={loadingMore || loading}
              className="inline-flex items-center gap-1.5 h-8 px-3 text-[11px] font-semibold text-white bg-[#0D93AA] rounded-lg hover:bg-[#0b8296] disabled:opacity-50 cursor-pointer"
            >
              {loadingMore ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : null}
              Load more
            </button>
          ) : null}
        </div>
      </div>

      <p className="text-[11px] text-slate-500">
        Outcomes are request completion, recorded Agent assertions, or liquidity
        receipts — not provider settlement or wallet transfer.
      </p>
    </div>
  );
};
