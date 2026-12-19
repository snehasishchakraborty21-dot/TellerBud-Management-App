import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminReservationFeeStatusLabel,
  adminServiceModeOutcomeLabel,
  adminServiceModeSchedulingLabel,
  mapAdminServiceModesError,
} from '../../auth/adminServiceModes';
import { getAdminServiceMode } from '../../services/adminServiceModesService';
import type { AdminServiceModeDetails } from '../../types/adminServiceModes';

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className="text-xs text-slate-800 break-words whitespace-pre-wrap">
        {value}
      </p>
    </div>
  );
}

function FeeTone({
  status,
}: {
  status: AdminServiceModeDetails['reservationFeeDetails']['status'];
}) {
  const tone =
    status === 'configured'
      ? 'bg-teal-50 text-teal-800 border-teal-200'
      : status === 'unavailable'
        ? 'bg-amber-50 text-amber-900 border-amber-200'
        : 'bg-slate-100 text-slate-600 border-slate-200';
  return (
    <span
      className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${tone}`}
    >
      {adminReservationFeeStatusLabel(status)}
    </span>
  );
}

/**
 * Live Super Admin Service Mode detail — getAdminServiceMode only.
 * Never substitutes a list row or mock mode. No fee edit actions.
 */
export const LiveAdminServiceModeDetail: React.FC = () => {
  const { serviceId } = useParams<{ serviceId: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);

  const serviceCode = decodeURIComponent((serviceId || '').trim());

  const [mode, setMode] = useState<AdminServiceModeDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoading(true);
    setError(null);
    setNotFound(false);
    setMode(null);

    if (!serviceCode) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    try {
      const result = await getAdminServiceMode(serviceCode);
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      if (result.serviceMode.serviceCode !== serviceCode) {
        setNotFound(true);
        return;
      }
      setMode(result.serviceMode);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      const mapped = mapAdminServiceModesError(err);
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
  }, [serviceCode]);

  useEffect(() => {
    document.title = 'Service Mode Details | TellerBud';
    void load();
  }, [sessionKey, serviceCode, load]);

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 w-full flex items-center justify-center gap-2 text-xs text-gray-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading service mode…
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 w-full">
        <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-3 shadow-sm">
          <h1 className="text-base font-bold text-[#102025]">
            Service mode not found
          </h1>
          {serviceCode ? (
            <p className="text-[11px] font-mono text-slate-400 break-all">
              serviceCode: {serviceCode}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => navigate('/super-admin/configuration/service-modes')}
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

  if (error || !mode) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 w-full">
        <div
          role="alert"
          className="bg-white border border-red-100 rounded-2xl p-6 space-y-3 shadow-sm"
        >
          <div className="flex items-start gap-2 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{error || 'Unable to load service mode.'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('/super-admin/configuration/service-modes')}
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

  const fee = mode.reservationFeeDetails;
  const types =
    mode.requestOrTransactionTypes.status === 'defined' &&
    mode.requestOrTransactionTypes.values
      ? mode.requestOrTransactionTypes.values.join(', ')
      : mode.requestOrTransactionTypes.reason || 'Unavailable';

  return (
    <div className="space-y-5 w-full px-4 sm:px-6 py-6 pb-16">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/super-admin/configuration/service-modes')}
            className="mt-1 p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
            aria-label="Back to Service Modes"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-[#102025]">
              {mode.displayName}
            </h1>
            <p className="text-[11px] font-mono text-slate-400 truncate">
              {mode.serviceCode}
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
        <h2 className="text-sm font-bold text-slate-900">Mode facts</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Fact label="Service code" value={mode.serviceCode} />
          <Fact label="Catalog source" value={mode.catalogSource} />
          <Fact
            label="Definition source"
            value={mode.modeDefinitionSource}
          />
          <Fact
            label="Scheduling"
            value={adminServiceModeSchedulingLabel(mode.scheduling)}
          />
          <Fact
            label="Initiator roles"
            value={mode.initiatorRoles.join(', ')}
          />
          <Fact
            label="Request / transaction types"
            value={types}
          />
        </div>
      </section>

      <section className="bg-white border border-gray-100 rounded-2xl p-5 space-y-2 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900">Outcome</h2>
        <p className="text-xs font-semibold text-slate-800">
          {adminServiceModeOutcomeLabel(mode.outcomeKind)}
        </p>
        <p className="text-[11px] text-slate-600 leading-relaxed">
          {mode.outcomeNotes}
        </p>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          Not provider settlement or a wallet transfer.
        </p>
      </section>

      <section className="bg-white border border-gray-100 rounded-2xl p-5 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            Reservation fee details
          </h2>
          <FeeTone status={fee.status} />
        </div>
        <Fact label="Config source" value={fee.source} />
        {fee.reason ? (
          <p className="text-[11px] text-slate-600 leading-relaxed">
            {fee.reason}
          </p>
        ) : null}

        {fee.status === 'configured' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Fact label="Currency" value={fee.currency || '—'} />
            <Fact
              label="Percentage rate"
              value={`${fee.percentageRatePercent}%`}
            />
            <Fact
              label="Time rate / minute"
              value={`ZMW ${fee.timeRatePerMinuteZmw}`}
            />
            <Fact
              label="Flat component"
              value={`ZMW ${fee.flatComponentZmw}`}
            />
            <Fact
              label="Agent visible share"
              value={`${fee.agentVisibleSharePercent}%`}
            />
          </div>
        ) : fee.status === 'unavailable' ? (
          <p className="text-[11px] font-semibold text-amber-800">
            Unavailable — no invented zero rates are shown.
          </p>
        ) : (
          <p className="text-[11px] text-slate-600">
            Not applicable for this mode.
          </p>
        )}

        {fee.formulaSummary ? (
          <Fact label="Formula summary" value={fee.formulaSummary} />
        ) : null}
        {fee.walletHoldRule ? (
          <Fact label="Wallet hold rule" value={fee.walletHoldRule} />
        ) : null}
      </section>

      <section className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4 shadow-sm">
        <Fact label="Durable identifiers" value={mode.durableIdentifiers} />
        <Fact
          label="Primary modules"
          value={mode.primaryModules.join('\n')}
        />
      </section>
    </div>
  );
};
