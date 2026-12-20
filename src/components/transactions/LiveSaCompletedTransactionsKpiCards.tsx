import React from 'react';
import { CheckCircle2, Clock, Receipt, Wallet, XCircle } from 'lucide-react';
import { areLiveAdminAllTransactionsBusinessKpiStatusCardsDisplayed } from '../../config/liveAdminAllTransactionsBusinessKpis';

/** Neutral stand-in when a prototype KPI has no live aggregate contract. */
export const LIVE_SA_COMPLETED_KPI_UNAVAILABLE = '—';
export const LIVE_SA_COMPLETED_KPI_NOT_APPLICABLE_TITLE = 'Not applicable';
export const LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE = 'Unavailable';

const CARD_SHELL = {
  iconWrapClass:
    'w-10 h-10 rounded-lg bg-[#0D93AA]/10 flex items-center justify-center text-[#0D93AA] shrink-0',
  valueClass:
    'text-xl sm:text-2xl font-bold text-slate-900 mt-1 whitespace-nowrap',
  cardClass:
    'bg-white border border-gray-200/90 rounded-xl p-4 sm:p-5 shadow-2xs flex items-center justify-between',
};

export const LiveSaCompletedTransactionsKpiCards: React.FC<{
  sourceCountDisplay?: string;
  sourceAmountDisplay?: string;
  completedLabel?: string;
  amountLabel?: string;
  totalDisplay?: string;
  pendingDisplay?: string;
  failedDisplay?: string;
  totalTitle?: string;
  pendingTitle?: string;
  failedTitle?: string;
  amountTitle?: string;
}> = ({
  sourceCountDisplay = LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
  sourceAmountDisplay = LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
  completedLabel = 'Completed',
  amountLabel = 'OTC principal: stored reservationAmountNgwee',
  totalDisplay = LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
  pendingDisplay = LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
  failedDisplay = LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
  totalTitle,
  pendingTitle,
  failedTitle,
  amountTitle,
}) => {
  const showStatusCards =
    areLiveAdminAllTransactionsBusinessKpiStatusCardsDisplayed();
  const cards = [
    {
      key: 'total',
      label: 'Total Transactions',
      value: showStatusCards
        ? totalDisplay
        : LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
      title: showStatusCards
        ? totalTitle
        : LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE,
      icon: Receipt,
      iconWrapClass: CARD_SHELL.iconWrapClass,
      valueClass: CARD_SHELL.valueClass,
      cardClass: CARD_SHELL.cardClass,
    },
    {
      key: 'completed',
      label: completedLabel,
      value: sourceCountDisplay,
      title:
        sourceCountDisplay === LIVE_SA_COMPLETED_KPI_UNAVAILABLE
          ? LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE
          : undefined,
      icon: CheckCircle2,
      iconWrapClass:
        'w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0 border border-emerald-100',
      valueClass: CARD_SHELL.valueClass,
      cardClass: CARD_SHELL.cardClass,
    },
    {
      key: 'pending',
      label: 'Pending or Processing',
      value: showStatusCards
        ? pendingDisplay
        : LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
      title: showStatusCards
        ? pendingTitle
        : LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE,
      icon: Clock,
      iconWrapClass:
        'w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 shrink-0 border border-blue-100',
      valueClass: CARD_SHELL.valueClass,
      cardClass: CARD_SHELL.cardClass,
    },
    {
      key: 'failed',
      label: 'Failed or Cancelled',
      value: showStatusCards
        ? failedDisplay
        : LIVE_SA_COMPLETED_KPI_UNAVAILABLE,
      title: showStatusCards
        ? failedTitle
        : LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE,
      icon: XCircle,
      iconWrapClass:
        'w-10 h-10 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600 shrink-0 border border-rose-100',
      valueClass: CARD_SHELL.valueClass,
      cardClass: CARD_SHELL.cardClass,
    },
    {
      key: 'value',
      label: amountLabel,
      value: sourceAmountDisplay,
      title:
        amountTitle ??
        (sourceAmountDisplay === LIVE_SA_COMPLETED_KPI_UNAVAILABLE
          ? LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE
          : undefined),
      icon: Wallet,
      iconWrapClass: CARD_SHELL.iconWrapClass,
      valueClass:
        'text-base sm:text-lg xl:text-xl font-bold text-slate-900 mt-1 whitespace-nowrap',
      cardClass:
        'col-span-2 sm:col-span-1 bg-white border border-gray-200/90 rounded-xl p-4 sm:p-5 shadow-2xs flex items-center justify-between',
    },
  ];

  return (
    <div className="shrink-0" data-testid="live-sa-completed-kpi-cards">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_1fr_1.25fr] gap-3 sm:gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          const unavailable = card.value === LIVE_SA_COMPLETED_KPI_UNAVAILABLE;
          const title =
            card.title ??
            (unavailable ? LIVE_SA_COMPLETED_KPI_UNAVAILABLE_TITLE : undefined);
          const accessibleValue =
            title === LIVE_SA_COMPLETED_KPI_NOT_APPLICABLE_TITLE
              ? LIVE_SA_COMPLETED_KPI_NOT_APPLICABLE_TITLE
              : card.value;
          return (
            <div
              key={card.key}
              className={card.cardClass}
              title={title}
              aria-label={`${card.label}: ${accessibleValue}`}
            >
              <div className="min-w-0 flex-1 pr-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block leading-snug">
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
