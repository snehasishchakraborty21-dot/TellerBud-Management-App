import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  Award,
  Banknote,
  Building2,
  CalendarCheck,
  ChevronRight,
  Coins,
  RefreshCw,
  Users,
  Wallet,
} from 'lucide-react';
import {
  LIVE_BA_DASHBOARD_COUNT_SCOPE_NOTES,
  LIVE_BA_DASHBOARD_SCOPE_NOTE,
  dashboardCountDisplayValue,
  mapBusinessAdminDashboardSummaryError,
} from '../../auth/businessAdminDashboardSummary';
import { getBusinessAdminDashboardSummary } from '../../services/businessAdminDashboardSummaryService';
import type {
  BusinessAdminDashboardSummary,
  DashboardCount,
} from '../../types/businessAdminDashboardSummary';

export interface BusinessAdminDashboardSummaryPanelProps {
  sessionKey: string;
  /** Optional header identity from the authenticated session (display only). */
  sessionBusinessName?: string | null;
  sessionBusinessId?: string | null;
  sessionAccountStatus?: string | null;
}

interface SummaryMetricCardProps {
  label: string;
  count: DashboardCount;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  iconBgColor?: string;
  accentColor?: string;
  scopeNote?: string;
  onClick?: () => void;
}

const SummaryMetricCard: React.FC<SummaryMetricCardProps> = ({
  label,
  count,
  icon: Icon,
  iconBgColor = 'bg-cyan-50 text-[#0D93AA]',
  accentColor = 'text-[#0D93AA]',
  scopeNote,
  onClick,
}) => {
  const value = dashboardCountDisplayValue(count);
  const unavailable = count.state === 'unavailable' || value === null;
  const clickable = Boolean(onClick) && !unavailable;

  return (
    <div
      onClick={() => {
        if (clickable) onClick?.();
      }}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={(e) => {
        if (clickable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick?.();
        }
      }}
      className={`bg-white border border-gray-100 rounded-xl p-3.5 sm:p-4 shadow-xs transition-all duration-200 group flex flex-col justify-between min-h-[128px] h-full ${
        clickable
          ? 'hover:border-[#0D93AA]/30 hover:shadow-md cursor-pointer'
          : 'cursor-default'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <span
          className="text-[11px] font-bold text-gray-500 uppercase tracking-wider line-clamp-2 leading-snug"
          title={label}
        >
          {label}
        </span>
        <div className={`p-1.5 sm:p-2 rounded-lg shrink-0 ${iconBgColor}`}>
          <Icon size={16} />
        </div>
      </div>

      <div className="mt-auto pt-1 w-full space-y-1">
        {unavailable ? (
          <>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-gray-50 text-gray-500 border border-gray-200 whitespace-nowrap">
              Unavailable
            </span>
            {count.reason && (
              <p className="text-[11px] text-gray-500 leading-snug">
                {count.reason}
              </p>
            )}
          </>
        ) : (
          <div className="flex items-baseline justify-between gap-1 w-full">
            <span
              className={`font-bold tracking-tight whitespace-nowrap text-xl sm:text-2xl font-mono ${accentColor}`}
            >
              {value}
            </span>
            {clickable && (
              <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#0D93AA] shrink-0 ml-auto" />
            )}
          </div>
        )}
        {scopeNote && (
          <p className="text-[10px] text-gray-400 leading-snug">{scopeNote}</p>
        )}
      </div>
    </div>
  );
};

const PrototypeUnavailableCard: React.FC<{
  label: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  iconBgColor?: string;
  reason: string;
}> = ({ label, icon: Icon, iconBgColor = 'bg-gray-50 text-gray-500', reason }) => (
  <div className="bg-white border border-gray-100 rounded-xl p-3.5 sm:p-4 shadow-xs flex flex-col justify-between min-h-[114px] h-full cursor-default">
    <div className="flex items-start justify-between gap-2 mb-1.5">
      <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider line-clamp-2 leading-snug">
        {label}
      </span>
      <div className={`p-1.5 sm:p-2 rounded-lg shrink-0 ${iconBgColor}`}>
        <Icon size={16} />
      </div>
    </div>
    <div className="mt-auto space-y-1">
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-gray-50 text-gray-500 border border-gray-200">
        Unavailable
      </span>
      <p className="text-[11px] text-gray-500 leading-snug">{reason}</p>
    </div>
  </div>
);

export const BusinessAdminDashboardSummaryPanel: React.FC<
  BusinessAdminDashboardSummaryPanelProps
> = ({
  sessionKey,
  sessionBusinessName,
  sessionBusinessId,
  sessionAccountStatus,
}) => {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<BusinessAdminDashboardSummary | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const requestIdRef = useRef(0);
  const sessionKeyRef = useRef(sessionKey);
  const summaryRef = useRef<BusinessAdminDashboardSummary | null>(null);

  const loadSummary = useCallback(async (opts?: { soft?: boolean }) => {
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    const soft = opts?.soft === true && summaryRef.current !== null;
    setError(null);
    if (soft) setIsRefreshing(true);
    else setLoading(true);
    try {
      const res = await getBusinessAdminDashboardSummary();
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      summaryRef.current = res.summary;
      setSummary(res.summary);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      if (!soft) {
        summaryRef.current = null;
        setSummary(null);
      }
      setError(mapBusinessAdminDashboardSummaryError(err).message);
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
    summaryRef.current = null;
    setSummary(null);
    setError(null);
    setIsRefreshing(false);
    void loadSummary();
  }, [sessionKey, loadSummary]);

  const businessName =
    sessionBusinessName?.trim() ||
    summary?.businessName?.trim() ||
    'Business';
  const businessId =
    sessionBusinessId?.trim() || summary?.businessId?.trim() || '—';
  const accountStatus =
    sessionAccountStatus?.trim() || summary?.accountStatus?.trim() || null;

  if (loading && !summary) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center max-w-7xl mx-auto">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500 font-medium">
          Loading Business Admin dashboard…
        </p>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4 max-w-xl mx-auto">
        <h1 className="text-base font-bold text-[#102025]">
          Dashboard summary unavailable
        </h1>
        <p className="text-xs text-gray-500 leading-relaxed">
          {error ||
            'Dashboard summary could not be loaded for this Business Admin session.'}
        </p>
        <button
          type="button"
          onClick={() => void loadSummary()}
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
    <div className="min-h-full select-none">
      <div className="sticky top-0 z-30 bg-[#FAFAFA] pt-3 sm:pt-3.5 lg:pt-4 pb-2.5 sm:pb-3 px-4 sm:px-6 lg:px-8 border-b border-transparent">
        <div className="max-w-7xl mx-auto">
          <div className="bg-white border border-gray-100 rounded-xl p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center justify-center gap-3.5 sm:gap-4 flex-wrap flex-1">
              <div className="w-12 h-12 rounded-xl border border-gray-200 bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                <div className="w-full h-full rounded-lg bg-cyan-50 border border-[#0D93AA]/15 text-[#0D93AA] flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-[#0D93AA]" aria-hidden="true" />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-base font-bold text-[#102025]">
                    {businessName}
                  </h2>
                  {accountStatus && (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-50 text-[#0D93AA] border border-cyan-200">
                      {accountStatus}
                    </span>
                  )}
                </div>
                <div className="text-xs text-gray-500 font-mono mt-0.5">
                  Business ID: {businessId}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadSummary({ soft: true })}
              disabled={isRefreshing || loading}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#0D93AA]' : ''}`}
              />
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-6 lg:px-8 pt-3 pb-6 sm:pb-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex items-start gap-2.5 p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#0D93AA]" />
          <p>{LIVE_BA_DASHBOARD_SCOPE_NOTE}</p>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              Latest refresh failed ({error}). Showing the last loaded summary
              may be stale.
            </p>
          </div>
        )}

        <section className="space-y-3">
          <h3 className="text-sm font-bold text-[#102025]">Attendance</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            <SummaryMetricCard
              label="Open attendance shifts"
              count={summary.openAttendanceShifts}
              icon={CalendarCheck}
              iconBgColor="bg-emerald-50 text-emerald-600"
              accentColor="text-emerald-700"
              scopeNote={LIVE_BA_DASHBOARD_COUNT_SCOPE_NOTES.openAttendanceShifts}
              onClick={() =>
                navigate('/business-owner/attendance-end-of-day?tab=attendance')
              }
            />
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-bold text-[#102025]">
            Assigned Cash Pickup
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            <SummaryMetricCard
              label="Agent-assigned requests"
              count={summary.assignedCashPickup}
              icon={AlertTriangle}
              iconBgColor="bg-cyan-50 text-[#0D93AA]"
              scopeNote={LIVE_BA_DASHBOARD_COUNT_SCOPE_NOTES.assignedCashPickup}
              onClick={() => navigate('/business-owner/operations/live')}
            />
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-bold text-[#102025]">Owner Cash / Float</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            <SummaryMetricCard
              label="Pending review"
              count={summary.cashFloatPendingReview}
              icon={AlertTriangle}
              iconBgColor="bg-amber-50 text-amber-600"
              accentColor="text-amber-700"
              scopeNote={
                LIVE_BA_DASHBOARD_COUNT_SCOPE_NOTES.cashFloatPendingReview
              }
              onClick={() =>
                navigate('/business-owner/operations/cash-float-requests')
              }
            />
            <SummaryMetricCard
              label="Awaiting Agent receipt"
              count={summary.cashFloatAwaitingAgentReceipt}
              icon={Banknote}
              iconBgColor="bg-blue-50 text-blue-600"
              accentColor="text-blue-700"
              scopeNote={
                LIVE_BA_DASHBOARD_COUNT_SCOPE_NOTES.cashFloatAwaitingAgentReceipt
              }
              onClick={() =>
                navigate('/business-owner/operations/cash-float-requests')
              }
            />
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-bold text-[#102025]">
            Agent-to-Agent Liquidity
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            <SummaryMetricCard
              label="Searching"
              count={summary.peerLiquiditySearching}
              icon={Users}
              scopeNote={
                LIVE_BA_DASHBOARD_COUNT_SCOPE_NOTES.peerLiquiditySearching
              }
              onClick={() =>
                navigate(
                  '/business-owner/operations/agent-to-agent-liquidity'
                )
              }
            />
            <SummaryMetricCard
              label="Matched"
              count={summary.peerLiquidityMatched}
              icon={Users}
              iconBgColor="bg-teal-50 text-teal-600"
              accentColor="text-teal-700"
              scopeNote={LIVE_BA_DASHBOARD_COUNT_SCOPE_NOTES.peerLiquidityMatched}
              onClick={() =>
                navigate(
                  '/business-owner/operations/agent-to-agent-liquidity'
                )
              }
            />
            <SummaryMetricCard
              label="In progress"
              count={summary.peerLiquidityInProgress}
              icon={Users}
              iconBgColor="bg-indigo-50 text-indigo-600"
              accentColor="text-indigo-700"
              scopeNote={
                LIVE_BA_DASHBOARD_COUNT_SCOPE_NOTES.peerLiquidityInProgress
              }
              onClick={() =>
                navigate(
                  '/business-owner/operations/agent-to-agent-liquidity'
                )
              }
            />
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-bold text-[#102025]">Agents</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            <SummaryMetricCard
              label="Registered Agents"
              count={summary.registeredAgentCount}
              icon={Users}
              scopeNote={
                LIVE_BA_DASHBOARD_COUNT_SCOPE_NOTES.registeredAgentCount
              }
              onClick={() => navigate('/business-owner/agents')}
            />
            <PrototypeUnavailableCard
              label="Online Agents"
              icon={Users}
              reason="Online / availability Agent counts are not returned by the BA dashboard summary."
            />
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-bold text-[#102025]">
            Prototype metrics (unavailable)
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            <PrototypeUnavailableCard
              label="Today’s Transactions"
              icon={ArrowLeftRight}
              reason="Not included in getBusinessAdminDashboardSummary."
            />
            <PrototypeUnavailableCard
              label="Active Trading Capital"
              icon={Banknote}
              iconBgColor="bg-teal-50 text-teal-600"
              reason="Trading capital is not available on the live BA dashboard."
            />
            <PrototypeUnavailableCard
              label="Global Wallet Balance"
              icon={Wallet}
              reason="Wallet balances are not available on the live BA dashboard."
            />
            <PrototypeUnavailableCard
              label="Service Charges & Earnings"
              icon={Coins}
              iconBgColor="bg-indigo-50 text-indigo-600"
              reason="Fee and revenue figures are not available on the live BA dashboard."
            />
            <PrototypeUnavailableCard
              label="Commissions Earned"
              icon={Award}
              iconBgColor="bg-amber-50 text-amber-600"
              reason="Commission totals are not available on the live BA dashboard."
            />
            <PrototypeUnavailableCard
              label="Mobile Money settlement"
              icon={ArrowLeftRight}
              reason="Mobile Money settlement is not available on the live BA dashboard."
            />
            <PrototypeUnavailableCard
              label="Financial End-of-Day"
              icon={CalendarCheck}
              iconBgColor="bg-emerald-50 text-emerald-600"
              reason="Financial EOD metrics are not available on the live BA dashboard."
            />
          </div>
        </section>
      </div>
    </div>
  );
};
