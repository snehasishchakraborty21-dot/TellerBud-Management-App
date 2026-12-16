import React from 'react';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import {
  LIVE_BA_AGENTS_EFFECTIVE_NOTE,
  LIVE_BA_AGENTS_OPEN_SHIFT_NOTE,
  LIVE_BA_AGENTS_SCOPE_LABEL,
  baAgentAccountStatusLabel,
  baAgentAvailabilityPreferenceLabel,
  baAgentEffectiveAvailabilityLabel,
  formatBaAgentCurrentPlacement,
  formatBaAgentOpenShiftPlacement,
} from '../../auth/businessAdminAgents';
import { LIVE_PORTAL_MOCK_AGENT_HISTORY_BLOCKED_MESSAGE } from '../../auth/liveFinancialSession';
import type { BusinessAdminAgentView } from '../../types/businessAdminAgents';
import { formatWithdrawalDate } from '../../utils/formatters';

interface BusinessAdminAgentDetailPanelProps {
  agent: BusinessAdminAgentView | null;
  loading?: boolean;
  error?: string | null;
  onBack: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
      <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
        {label}
      </span>
      <div className="text-xs font-semibold text-gray-900">{children}</div>
    </div>
  );
}

export const BusinessAdminAgentDetailPanel: React.FC<
  BusinessAdminAgentDetailPanelProps
> = ({
  agent,
  loading = false,
  error = null,
  onBack,
  onRefresh,
  isRefreshing = false,
}) => {
  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500 font-medium">
          Loading Agent details…
        </p>
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Agents
        </button>
        <div className="text-center space-y-2 py-6">
          <h3 className="text-sm font-bold text-gray-900">Agent unavailable</h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {error ||
              'This Agent was not found for your Business, is outside your Business Admin roster scope, or cannot be shown from the allowlisted BA read.'}
          </p>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Agents
        </button>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        )}
      </div>

      <div className="flex items-start gap-2.5 p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#0D93AA]" />
        <p>
          {LIVE_BA_AGENTS_SCOPE_LABEL}. Read-only roster — create, assign,
          provision, reset passcode, deactivate, delete, and availability-write
          controls are not available here.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Latest refresh failed ({error}). Showing the last loaded Agent may
            be stale.
          </p>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div>
            <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Agent
            </div>
            <div className="text-sm font-bold text-gray-900">
              {agent.displayName}
            </div>
            <div className="font-mono text-xs text-[#0D93AA]">
              {agent.publicAgentId}
            </div>
          </div>
          <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-cyan-50 text-[#0D93AA] border-cyan-200">
            {baAgentAccountStatusLabel(agent.accountStatus)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Auth provisioned">
            {agent.authProvisioned ? 'Yes' : 'No — unprovisioned'}
          </Fact>
          <Fact label="Created">
            {agent.createdAt ? formatWithdrawalDate(agent.createdAt) : '—'}
          </Fact>
          <Fact label="Current store/booth (verified placement)">
            {formatBaAgentCurrentPlacement(agent)}
          </Fact>
          <Fact label="Availability preference">
            {baAgentAvailabilityPreferenceLabel(agent.availabilityPreference)}
          </Fact>
          <Fact label="Effective availability">
            {baAgentEffectiveAvailabilityLabel(agent.effectiveAvailable)}
          </Fact>
          <Fact label="Preference updated">
            {agent.availabilityUpdatedAt
              ? formatWithdrawalDate(agent.availabilityUpdatedAt)
              : '—'}
          </Fact>
        </div>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          {LIVE_BA_AGENTS_EFFECTIVE_NOTE}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900">
          Open shift (attendance)
        </h3>
        <p className="text-xs text-gray-600 leading-relaxed">
          {LIVE_BA_AGENTS_OPEN_SHIFT_NOTE}
        </p>
        {agent.openShift ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Fact label="Shift id">{agent.openShift.shiftId}</Fact>
            <Fact label="Business date">{agent.openShift.businessDate}</Fact>
            <Fact label="Started at">
              {formatWithdrawalDate(agent.openShift.startedAt)}
            </Fact>
            <Fact label="Booth snapshot at shift start">
              {formatBaAgentOpenShiftPlacement(agent.openShift)}
            </Fact>
          </div>
        ) : (
          <p className="text-xs text-gray-500">
            No validated open shift pointer. This does not invent presence,
            login, active Pickup, or historical shifts.
          </p>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900">
          Operational history unavailable
        </h3>
        <p className="text-xs text-gray-600 leading-relaxed">
          {LIVE_PORTAL_MOCK_AGENT_HISTORY_BLOCKED_MESSAGE}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <Fact label="Cash / float positions">
            Unavailable — no live wallet contract
          </Fact>
          <Fact label="Walk-In / Cash Pickup activity">
            Unavailable — not on roster get
          </Fact>
          <Fact label="Liquidity / fees / earnings">
            Unavailable — no Agent-history contract
          </Fact>
          <Fact label="Last active / active requests">
            Unavailable — not inferred from placement
          </Fact>
        </div>
      </div>
    </div>
  );
};
