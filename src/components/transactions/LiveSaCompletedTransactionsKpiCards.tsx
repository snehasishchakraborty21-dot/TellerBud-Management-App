import React from 'react';
import { CheckCircle2, Clock, Receipt, Wallet, XCircle } from 'lucide-react';

/** Neutral stand-in when a prototype KPI has no live aggregate contract. */
export const LIVE_SA_COMPLETED_KPI_UNAVAILABLE = '—';

const KPI_CARDS = [
  {
    key: 'total',
    label: 'Total Transactions',
    value: LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
    icon: Receipt,
    iconWrapClass:
      'w-10 h-10 rounded-lg bg-[#0D93AA]/10 flex items-center justify-center text-[#0D93AA] shrink-0',
    valueClass:
      'text-xl sm:text-2xl font-bold text-slate-900 mt-1 whitespace-nowrap',
    cardClass:
      'bg-white border border-gray-200/90 rounded-xl p-4 sm:p-5 shadow-2xs flex items-center justify-between',
  },
  {
    key: 'completed',
    label: 'Completed',
    value: LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
    icon: CheckCircle2,
    iconWrapClass:
      'w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0 border border-emerald-100',
    valueClass:
      'text-xl sm:text-2xl font-bold text-slate-900 mt-1 whitespace-nowrap',
    cardClass:
      'bg-white border border-gray-200/90 rounded-xl p-4 sm:p-5 shadow-2xs flex items-center justify-between',
  },
  {
    key: 'pending',
    label: 'Pending or Processing',
    value: LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
    icon: Clock,
    iconWrapClass:
      'w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 shrink-0 border border-blue-100',
    valueClass:
      'text-xl sm:text-2xl font-bold text-slate-900 mt-1 whitespace-nowrap',
    cardClass:
      'bg-white border border-gray-200/90 rounded-xl p-4 sm:p-5 shadow-2xs flex items-center justify-between',
  },
  {
    key: 'failed',
    label: 'Failed or Cancelled',
    value: LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
    icon: XCircle,
    iconWrapClass:
      'w-10 h-10 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600 shrink-0 border border-rose-100',
    valueClass:
      'text-xl sm:text-2xl font-bold text-slate-900 mt-1 whitespace-nowrap',
    cardClass:
      'bg-white border border-gray-200/90 rounded-xl p-4 sm:p-5 shadow-2xs flex items-center justify-between',
  },
  {
    key: 'value',
    label: 'Total Transaction Value',
    value: LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
    icon: Wallet,
    iconWrapClass:
      'w-10 h-10 rounded-lg bg-[#0D93AA]/10 flex items-center justify-center text-[#0D93AA] shrink-0',
    valueClass:
      'text-base sm:text-lg xl:text-xl font-bold text-slate-900 mt-1 whitespace-nowrap',
    cardClass:
      'col-span-2 sm:col-span-1 bg-white border border-gray-200/90 rounded-xl p-4 sm:p-5 shadow-2xs flex items-center justify-between',
  },
] as const;

/**
 * Prototype All Transactions KPI boxes for live Super Admin.
 * Completed-source list callables return a cursor page only — they do not
 * expose totals, status counts, or a summed value. Page length is not a total.
 */
export const LiveSaCompletedTransactionsKpiCards: React.FC = () => {
  return (
    <div className="shrink-0" data-testid="live-sa-completed-kpi-cards">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_1fr_1.25fr] gap-3 sm:gap-4">
        {KPI_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              className={card.cardClass}
              title="Unavailable"
              aria-label={`${card.label}: ${card.value}`}
            >
              <div className="min-w-0 flex-1 pr-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block whitespace-nowrap">
                  {card.label}
                </span>
                <div
                  className={card.valueClass}
                  data-testid={`live-sa-kpi-${card.key}`}
                >
                  {card.value}
                </div>
              </div>
              <div className={card.iconWrapClass}>
                <Icon size={20} className="stroke-[2.2]" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
