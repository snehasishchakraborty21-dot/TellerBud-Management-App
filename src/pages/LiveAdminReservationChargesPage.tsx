import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  adminChargeBusinessLabel,
  adminChargeCaptureLabel,
  adminChargeHoldStateLabel,
  adminChargeOutcomeLabel,
  adminChargeReleaseLabel,
  adminChargeRequestStatusLabel,
  adminChargeStoredAmountLabel,
  formatAdminChargeTimestamp,
  mapAdminChargesError,
} from '../auth/adminCharges';
import { listAdminCharges } from '../services/adminChargesService';
import type {
  AdminChargeListItem,
  AdminChargeRequestStatus,
} from '../types/adminCharges';
import {
  ADMIN_CHARGE_REQUEST_STATUSES,
  DEFAULT_ADMIN_CHARGES_PAGE_SIZE,
} from '../types/adminCharges';

function requestStatusClass(status: AdminChargeRequestStatus): string {
  if (status === 'completed') {
    return 'bg-emerald-50 text-emerald-800 border-emerald-100';
  }
  if (status === 'cancelled' || status === 'expired') {
    return 'bg-slate-50 text-slate-600 border-slate-200';
  }
  return 'bg-amber-50 text-amber-900 border-amber-100';
}

/**
 * Live Super Admin Reservation Charges monitor — listAdminCharges only.
 * Server cursor pagination. No demo fallback, KPI totals, or revenue math.
 */
export const LiveAdminReservationChargesPage: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);

  const [statusFilter, setStatusFilter] = useState<
    AdminChargeRequestStatus | ''
  >('');
  const [charges, setCharges] = useState<AdminChargeListItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(
    async (pageToken?: string | null) => {
      const requestId = ++requestIdRef.current;
      const keyAtStart = sessionKeyRef.current;
      const appending = Boolean(pageToken);
      if (appending) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
        setCharges([]);
        setNextPageToken(null);
      }

      try {
        const page = await listAdminCharges({
          pageSize: DEFAULT_ADMIN_CHARGES_PAGE_SIZE,
          status: statusFilter || null,
          pageToken: pageToken ?? null,
        });
        if (
          requestId !== requestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        setCharges((current) =>
          appending ? [...current, ...page.charges] : page.charges
        );
        setNextPageToken(page.nextPageToken);
        setError(null);
      } catch (err) {
        if (
          requestId !== requestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        setError(mapAdminChargesError(err).message);
      } finally {
        if (
          requestId === requestIdRef.current &&
          keyAtStart === sessionKeyRef.current
        ) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [statusFilter]
  );

  useEffect(() => {
    document.title = 'Reservation Charges | TellerBud';
    void loadPage(null);
  }, [sessionKey, loadPage]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 w-full">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <h1 className="text-base font-bold text-[#102025]">
          Reservation Charges
        </h1>
        <button
          type="button"
          onClick={() => void loadPage(null)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="bg-white border border-gray-100 rounded-xl p-2.5 sm:p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
            Status:
          </span>
          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value as AdminChargeRequestStatus | ''
              )
            }
            className="h-9 px-2.5 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="">All listed statuses</option>
            {ADMIN_CHARGE_REQUEST_STATUSES.map((status) => (
              <option key={status} value={status}>
                {adminChargeRequestStatusLabel(status)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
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
            onClick={() => void loadPage(null)}
            className="text-xs font-bold text-[#0D93AA] cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
        {loading && charges.length === 0 ? (
          <div className="p-8 flex items-center justify-center gap-2 text-xs text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading Reservation Charges…
          </div>
        ) : !loading && !error && charges.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">
            No Reservation Charges.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Charge</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Hold</th>
                  <th className="px-4 py-3 font-semibold">Outcome</th>
                  <th className="px-4 py-3 font-semibold">Reservation Fee</th>
                  <th className="px-4 py-3 font-semibold">Captured</th>
                  <th className="px-4 py-3 font-semibold">Released</th>
                  <th className="px-4 py-3 font-semibold">Business</th>
                  <th className="px-4 py-3 font-semibold">Agreed at</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {charges.map((charge) => (
                  <tr
                    key={charge.chargeId}
                    className="hover:bg-slate-50/80 cursor-pointer"
                    onClick={() =>
                      navigate(
                        `/super-admin/transactions/commissions/${encodeURIComponent(charge.chargeId)}`
                      )
                    }
                  >
                    <td className="px-4 py-3">
                      <Link
                        to={`/super-admin/transactions/commissions/${encodeURIComponent(charge.chargeId)}`}
                        className="font-semibold text-[#0D93AA] hover:underline"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {charge.chargeId}
                      </Link>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {charge.customerId || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold ${requestStatusClass(charge.requestStatus)}`}
                      >
                        {adminChargeRequestStatusLabel(charge.requestStatus)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {adminChargeHoldStateLabel(charge.holdState)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {adminChargeOutcomeLabel(charge.chargeOutcome)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {adminChargeStoredAmountLabel(
                        charge.reservationFeeState,
                        charge.reservationFee
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {adminChargeCaptureLabel(
                        charge.capturedAmountState,
                        charge.capturedAmount
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {adminChargeReleaseLabel(
                        charge.releasedAmountState,
                        charge.releasedAmount
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {adminChargeBusinessLabel(charge)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatAdminChargeTimestamp(charge.agreedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-t border-slate-100 bg-slate-50/50">
          <p className="text-[11px] text-slate-500">
            Loaded {charges.length} charge
            {charges.length === 1 ? '' : 's'}
            {nextPageToken
              ? ' — use Load more for additional pages'
              : charges.length > 0
                ? ' — end of loaded pages'
                : ''}
            . No total count is available from the server.
          </p>
          {nextPageToken ? (
            <button
              type="button"
              onClick={() => void loadPage(nextPageToken)}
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
        Revenue, commissions, payouts, settlements, refunds, KPI totals, Walk-In
        fees, and business-date totals unavailable.
      </p>
    </div>
  );
};
