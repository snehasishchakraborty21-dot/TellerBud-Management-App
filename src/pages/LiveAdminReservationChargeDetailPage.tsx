import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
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
  formatAdminChargeZmw,
  mapAdminChargesError,
} from '../auth/adminCharges';
import { getAdminCharge } from '../services/adminChargesService';
import type { AdminChargeDetail } from '../types/adminCharges';

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className="text-xs text-slate-800 break-all">{value}</p>
    </div>
  );
}

/**
 * Live Super Admin Reservation Charge detail — getAdminCharge by chargeId.
 * Never substitutes a list row or mock charge.
 */
export const LiveAdminReservationChargeDetailPage: React.FC = () => {
  const { recordId } = useParams<{ recordId: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);

  const [charge, setCharge] = useState<AdminChargeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    const chargeId = (recordId || '').trim();
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoading(true);
    setError(null);
    setNotFound(false);
    setCharge(null);

    if (!chargeId) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    try {
      const result = await getAdminCharge(chargeId);
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      if (result.charge.chargeId !== chargeId) {
        setNotFound(true);
        return;
      }
      setCharge(result.charge);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      const mapped = mapAdminChargesError(err);
      if (mapped.kind === 'not_found') {
        setNotFound(true);
        setError(null);
      } else {
        setError(mapped.message);
      }
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setLoading(false);
      }
    }
  }, [recordId]);

  useEffect(() => {
    document.title = 'Reservation Charge | TellerBud';
    void load();
  }, [sessionKey, recordId, load]);

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center gap-2 text-xs text-gray-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading Reservation Charge…
      </div>
    );
  }

  if (notFound || (!charge && !error)) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 w-full">
        <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-3 shadow-sm">
          <h1 className="text-base font-bold text-[#102025]">
            Charge unavailable
          </h1>
          {recordId ? (
            <p className="text-[11px] font-mono text-slate-400 break-all">
              chargeId: {recordId}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                navigate('/super-admin/transactions/commissions')
              }
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 w-full">
        <div
          role="alert"
          className="bg-white border border-red-100 rounded-2xl p-6 space-y-3 shadow-sm"
        >
          <div className="flex items-start gap-2 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                navigate('/super-admin/transactions/commissions')
              }
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!charge) return null;

  return (
    <div className="space-y-5 w-full px-4 sm:px-6 py-6 pb-16">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/super-admin/transactions/commissions')}
            className="mt-1 p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
            aria-label="Back to Reservation Charges"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-[#102025]">
              Reservation Charge
            </h1>
            <p className="text-[11px] font-mono text-slate-400 truncate">
              {charge.chargeId}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <section className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900">Stored amounts</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Fact
            label="Reservation Fee"
            value={adminChargeStoredAmountLabel(
              charge.reservationFeeState,
              charge.reservationFee
            )}
          />
          <Fact
            label="Captured amount"
            value={adminChargeCaptureLabel(
              charge.capturedAmountState,
              charge.capturedAmount
            )}
          />
          <Fact
            label="Released amount"
            value={adminChargeReleaseLabel(
              charge.releasedAmountState,
              charge.releasedAmount
            )}
          />
        </div>
      </section>

      <section className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900">Request facts</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Fact
            label="Request status"
            value={adminChargeRequestStatusLabel(charge.requestStatus)}
          />
          <Fact
            label="Hold state"
            value={adminChargeHoldStateLabel(charge.holdState)}
          />
          <Fact
            label="Charge outcome"
            value={adminChargeOutcomeLabel(charge.chargeOutcome)}
          />
          <Fact label="Customer id" value={charge.customerId || '—'} />
          <Fact
            label="Assigned business"
            value={adminChargeBusinessLabel(charge)}
          />
          <Fact
            label="Transaction type"
            value={charge.transactionType || '—'}
          />
          <Fact
            label="Agreed at"
            value={formatAdminChargeTimestamp(charge.agreedAt)}
          />
          <Fact
            label="Captured at"
            value={formatAdminChargeTimestamp(charge.capturedAt)}
          />
          <Fact
            label="Released at"
            value={formatAdminChargeTimestamp(charge.releasedAt)}
          />
        </div>
        {charge.chargeOutcomeNote ? (
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {charge.chargeOutcomeNote}
          </p>
        ) : null}
      </section>

      <section className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900">Saved fee breakdown</h2>
        {charge.feeBreakdownState === 'stored' && charge.feeBreakdown ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Fact
              label="Percentage component"
              value={formatAdminChargeZmw(charge.feeBreakdown.percentageComponent)}
            />
            <Fact
              label="Time component"
              value={formatAdminChargeZmw(charge.feeBreakdown.timeComponent)}
            />
            <Fact
              label="Flat component"
              value={formatAdminChargeZmw(charge.feeBreakdown.flatComponent)}
            />
            <Fact
              label="Total Reservation Fee"
              value={formatAdminChargeZmw(charge.feeBreakdown.totalReservationFee)}
            />
          </div>
        ) : (
          <p className="text-xs text-slate-600">Fee breakdown missing.</p>
        )}
        <Fact
          label="Agent visible share"
          value={adminChargeStoredAmountLabel(
            charge.agentVisibleShareState,
            charge.agentVisibleShare
          )}
        />
        <p className="text-[11px] text-slate-500 leading-relaxed">
          {charge.agentVisibleShareNote ||
            'agentVisibleShare is a display-only snapshot, not paid earnings.'}
        </p>
      </section>

      {charge.principalAmountState === 'stored' && charge.principalAmount ? (
        <section className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-2">
          <Fact
            label="Cash Pickup principal"
            value={formatAdminChargeZmw(charge.principalAmount)}
          />
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {charge.principalAmountNote}
          </p>
        </section>
      ) : null}

      <p className="text-[11px] text-slate-500">
        Revenue, commissions, payouts, settlements, refunds, KPI totals, and
        business date unavailable.
      </p>
    </div>
  );
};
