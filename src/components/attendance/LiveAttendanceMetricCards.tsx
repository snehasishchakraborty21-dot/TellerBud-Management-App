import React from 'react';
import { CalendarCheck, CheckCircle2, LogOut } from 'lucide-react';
import type { LiveAttendanceShiftMetrics } from '../../types/businessOwnerAgentWorkShift';

interface LiveAttendanceMetricCardsProps {
  metrics: LiveAttendanceShiftMetrics;
  /** True when metrics were walked to completion for the active filters. */
  countsComplete: boolean;
  isLoading?: boolean;
}

export const LiveAttendanceMetricCards: React.FC<
  LiveAttendanceMetricCardsProps
> = ({ metrics, countsComplete, isLoading = false }) => {
  const suffix = countsComplete ? '' : '+';
  const cards = [
    {
      id: 'total',
      label: 'Shifts',
      value: isLoading ? '—' : `${metrics.totalShifts}${suffix}`,
      icon: CalendarCheck,
      iconBg: 'bg-cyan-50 text-[#0D93AA]',
      accentColor: 'text-gray-900',
    },
    {
      id: 'open',
      label: 'Attendance open',
      value: isLoading ? '—' : `${metrics.attendanceOpen}${suffix}`,
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 text-emerald-600',
      accentColor: 'text-emerald-700',
    },
    {
      id: 'ended',
      label: 'Attendance ended',
      value: isLoading ? '—' : `${metrics.attendanceEnded}${suffix}`,
      icon: LogOut,
      iconBg: 'bg-blue-50 text-blue-600',
      accentColor: 'text-blue-700',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-3.5">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.id}
            className="bg-white rounded-xl border border-gray-200/90 px-3.5 sm:px-4 py-2.5 shadow-2xs h-[64px] flex items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${card.iconBg}`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-xs sm:text-[12.5px] font-semibold text-gray-700 whitespace-nowrap">
                {card.label}
              </span>
            </div>
            <span
              className={`text-xl sm:text-2xl font-bold font-mono tracking-tight shrink-0 ${card.accentColor}`}
            >
              {card.value}
            </span>
          </div>
        );
      })}
    </div>
  );
};
