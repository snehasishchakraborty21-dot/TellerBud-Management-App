import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  cashPickupFeeShareSemanticLabel,
  formatConfiguredRate,
  mapAdminRevenueSplitError,
} from '../../auth/adminRevenueSplit';
import { getAdminRevenueSplitSettings } from '../../services/adminRevenueSplitService';
import type {
  AdminRevenueSplitSettings,
  AdminRevenueSplitUnavailableDimension,
} from '../../types/adminRevenueSplit';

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

function UnavailableSection({
  title,
  dimension,
}: {
  title: string;
  dimension: AdminRevenueSplitUnavailableDimension;
}) {
  return (
    <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-bold text-amber-950">{title}</h2>
        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border bg-amber-100 text-amber-900 border-amber-300">
          Unavailable
        </span>
      </div>
      <p className="text-xs text-amber-950/90 leading-relaxed">
        {dimension.reason}
      </p>
    </section>
  );
}

/**
 * Live Super Admin Cash Pickup fee configuration — getAdminRevenueSplitSettings only.
 * Read-only. Not a TellerBud/Business Owner revenue split or payout proof.
 */
export const LiveAdminCashPickupFeeConfiguration: React.FC = () => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);

  const [settings, setSettings] = useState<AdminRevenueSplitSettings | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoading(true);
    setError(null);

    try {
      const result = await getAdminRevenueSplitSettings();
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setSettings(result.revenueSplit);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setSettings(null);
      setError(mapAdminRevenueSplitError(err).message);
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    document.title = 'Cash Pickup Fee Configuration | TellerBud';
    void load();
  }, [load, sessionKey]);

  const feeConfigured =
    settings?.configStatus === 'configured' &&
    settings.cashPickupFeeShare.status === 'configured';

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 max-w-4xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-base font-bold text-[#102025]">
            Cash Pickup Reservation Fee Configuration
          </h1>
          <p className="text-xs text-gray-500 mt-1 max-w-2xl leading-relaxed">
            Saved Cash Pickup reservation fee facts from{' '}
            <span className="font-semibold text-slate-700">
              config/reservationFees
            </span>
            . This is fee configuration only — not a TellerBud / Business Owner
            revenue split, Agent payout instruction, or proof that fee share was
            settled to any wallet.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800">
          <div className="flex items-start gap-2 flex-1">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center justify-center h-8 px-3 text-xs font-semibold text-red-900 bg-white border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : null}

      {loading && !settings ? (
        <div className="p-8 flex items-center justify-center gap-2 text-xs text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading Cash Pickup fee configuration…
        </div>
      ) : null}

      {settings && !error ? (
        <div className="space-y-4">
          {feeConfigured ? (
            <section className="bg-white border border-gray-100 rounded-xl shadow-sm p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Configured rates
                </h2>
                <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border bg-teal-50 text-teal-800 border-teal-200">
                  Configured
                </span>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <Fact label="Config source" value={settings.configSource} />
                <Fact
                  label="Applicable service"
                  value={settings.applicableService || 'Unavailable'}
                />
                <Fact
                  label="Currency"
                  value={settings.currency || 'Unavailable'}
                />
                <Fact
                  label="Agent visible share"
                  value={formatConfiguredRate(
                    settings.cashPickupFeeShare.agentVisibleSharePercent,
                    '%'
                  )}
                />
                <Fact
                  label="Percentage rate"
                  value={formatConfiguredRate(
                    settings.cashPickupFeeShare.feeRateContext
                      .percentageRatePercent,
                    '%'
                  )}
                />
                <Fact
                  label="Time rate (per minute ZMW)"
                  value={formatConfiguredRate(
                    settings.cashPickupFeeShare.feeRateContext
                      .timeRatePerMinuteZmw
                  )}
                />
                <Fact
                  label="Flat component (ZMW)"
                  value={formatConfiguredRate(
                    settings.cashPickupFeeShare.feeRateContext.flatComponentZmw
                  )}
                />
                <Fact
                  label="Fee share semantic"
                  value={cashPickupFeeShareSemanticLabel(
                    settings.cashPickupFeeShare.semantic
                  )}
                />
              </div>
              {settings.cashPickupFeeShare.formulaSummary ? (
                <Fact
                  label="Formula summary"
                  value={settings.cashPickupFeeShare.formulaSummary}
                />
              ) : null}
              <Fact
                label="Notes"
                value={settings.cashPickupFeeShare.notes}
              />
            </section>
          ) : (
            <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-amber-950">
                  Cash Pickup fee rates
                </h2>
                <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border bg-amber-100 text-amber-900 border-amber-300">
                  Unavailable
                </span>
              </div>
              <p className="text-xs text-amber-950/90 leading-relaxed">
                {settings.cashPickupFeeShare.reason ||
                  settings.configReason ||
                  'Reservation fee configuration could not be loaded. Rates are not shown as zero.'}
              </p>
              <p className="text-[11px] text-amber-900/80">
                Missing configuration displays Unavailable — never invented 0%
                or ZMW 0.
              </p>
            </section>
          )}

          <UnavailableSection
            title="Platform / Business Owner revenue split"
            dimension={settings.platformBusinessOwnerSplit}
          />
          <UnavailableSection
            title="Version history"
            dimension={settings.versionHistory}
          />
          <UnavailableSection
            title="Scheduled changes"
            dimension={settings.scheduledChanges}
          />
          <UnavailableSection
            title="Ledger payout settlement"
            dimension={settings.ledgerPayoutSettlement}
          />
          <UnavailableSection
            title="Business wallet fee credit"
            dimension={settings.businessWalletFeeCredit}
          />
        </div>
      ) : null}
    </div>
  );
};
