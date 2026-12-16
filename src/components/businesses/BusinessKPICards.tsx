import React from 'react';
import { BusinessSummary, BusinessQuickFilter } from '../../types/business';

interface BusinessKPICardsProps {
  summary: BusinessSummary;
  activeFilter: BusinessQuickFilter;
  statusFilter: string;
  onSelectFilter: (filter: BusinessQuickFilter) => void;
  /** When set, KPI values cover only currently loaded directory rows. */
  loadedScopeLabel?: string | null;
  /** Disable agent / online / top-up quick filters that the live API cannot support. */
  liveDirectory?: boolean;
}

export const BusinessKPICards: React.FC<BusinessKPICardsProps> = ({
  summary,
  activeFilter,
  statusFilter,
  onSelectFilter,
  loadedScopeLabel = null,
  liveDirectory = false,
}) => {
  // Determine if each card is actively filtering
  const isTotalActive = activeFilter === 'ALL' && statusFilter === 'ALL';
  const isActiveActive = activeFilter === 'ACTIVE' || (activeFilter === 'ALL' && statusFilter === 'Active');
  const isAgentsActive = activeFilter === 'AGENTS';
  const isOnlineActive = activeFilter === 'ONLINE';
  const isPendingTopUpsActive = activeFilter === 'PENDING_TOPUPS';

  const cards: Array<{
    id: BusinessQuickFilter;
    label: string;
    value: number;
    valueColor: string;
    activeBorder: string;
    isActive: boolean;
  }> = [
    {
      id: 'ALL',
      label: 'TOTAL BUSINESSES',
      value: summary.totalBusinesses,
      valueColor: 'text-[#0D93AA]',
      activeBorder: 'border-[#0D93AA] ring-2 ring-[#0D93AA]/20 bg-[#0D93AA]/5',
      isActive: isTotalActive,
    },
    {
      id: 'ACTIVE',
      label: 'ACTIVE BUSINESSES',
      value: summary.activeBusinesses,
      valueColor: 'text-emerald-700',
      activeBorder: 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/20',
      isActive: isActiveActive,
    },
    {
      id: 'AGENTS',
      label: 'ASSOCIATED AGENTS',
      value: summary.associatedAgents,
      valueColor: 'text-blue-700',
      activeBorder: 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/20',
      isActive: isAgentsActive,
    },
    {
      id: 'ONLINE',
      label: 'AGENTS ONLINE',
      value: summary.agentsOnline,
      valueColor: 'text-cyan-700',
      activeBorder: 'border-cyan-500 ring-2 ring-cyan-500/20 bg-cyan-50/20',
      isActive: isOnlineActive,
    },
    {
      id: 'PENDING_TOPUPS',
      label: 'PENDING WALLET TOP-UPS',
      value: summary.pendingTopUps,
      valueColor: 'text-amber-700',
      activeBorder: 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/20',
      isActive: isPendingTopUpsActive,
    },
  ];

  const liveUnsupported: BusinessQuickFilter[] = [
    'AGENTS',
    'ONLINE',
    'PENDING_TOPUPS',
  ];

  return (
    <div className="space-y-2 w-full">
      {loadedScopeLabel ? (
        <p className="text-[11px] text-slate-600">
          Summary covers <span className="font-semibold">{loadedScopeLabel}</span>
          {liveDirectory ? ' (agent / wallet metrics unavailable from list API)' : ''}.
        </p>
      ) : null}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3 w-full">
        {cards.map((card) => {
          const disabled =
            liveDirectory && liveUnsupported.includes(card.id);
          return (
            <button
              key={card.id}
              type="button"
              id={`kpi-${card.id.toLowerCase().replace(/_/g, '-')}`}
              onClick={() => {
                if (disabled) return;
                onSelectFilter(card.id);
              }}
              disabled={disabled}
              className={`flex items-center justify-between gap-2 px-3.5 sm:px-4 py-2 rounded-xl border transition-all text-left focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 select-none h-[52px] sm:h-[54px] ${
                disabled
                  ? 'bg-gray-50 border-gray-200/80 opacity-60 cursor-not-allowed'
                  : card.isActive
                    ? `${card.activeBorder} shadow-sm cursor-pointer`
                    : 'bg-white border-gray-200/80 shadow-2xs hover:border-gray-300 hover:bg-gray-50/60 cursor-pointer'
              }`}
              aria-pressed={card.isActive}
              title={
                disabled
                  ? `${card.label}: unavailable on live directory API`
                  : `${card.label}: ${card.value.toLocaleString()}`
              }
            >
              <span
                className={`text-[10.5px] sm:text-[11px] font-bold tracking-wider uppercase truncate ${
                  card.isActive && !disabled ? 'text-[#102025]' : 'text-gray-600'
                }`}
              >
                {card.label}
              </span>
              <span
                className={`text-[18px] sm:text-[19px] font-bold font-mono tracking-tight leading-none shrink-0 ${
                  disabled ? 'text-gray-400' : card.valueColor
                }`}
              >
                {disabled ? '—' : card.value.toLocaleString()}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
