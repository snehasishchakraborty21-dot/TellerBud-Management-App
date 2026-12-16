import React from 'react';
import { Eye, Users } from 'lucide-react';
import {
  agentDisplayInitials,
  formatOwnerWorkShiftAttendanceTime,
  formatOwnerWorkShiftClockTime,
  formatOwnerWorkShiftStoreBoothSnapshot,
  ownerWorkShiftStatusLabel,
} from '../../auth/businessOwnerAgentWorkShift';
import type { BusinessOwnerAgentWorkShiftView } from '../../types/businessOwnerAgentWorkShift';
import { AGENT_WORK_SHIFT_STATUS_OPEN } from '../../types/businessOwnerAgentWorkShift';

export const LiveAttendanceStatusBadge: React.FC<{
  status: BusinessOwnerAgentWorkShiftView['status'];
}> = ({ status }) => {
  if (status === AGENT_WORK_SHIFT_STATUS_OPEN) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        {ownerWorkShiftStatusLabel(status)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-700 border border-gray-200">
      <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
      {ownerWorkShiftStatusLabel(status)}
    </span>
  );
};

interface LiveAttendanceTableProps {
  shifts: BusinessOwnerAgentWorkShiftView[];
  onView: (shift: BusinessOwnerAgentWorkShiftView) => void;
  isLoading?: boolean;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  emptyMessage?: string;
}

export const LiveAttendanceTable: React.FC<LiveAttendanceTableProps> = ({
  shifts,
  onView,
  isLoading = false,
  containerRef,
  emptyMessage = 'No Agent attendance shifts found for these filters.',
}) => {
  return (
    <div
      ref={containerRef}
      className="attendance-table-body flex-1 min-h-0 overflow-y-auto overflow-x-hidden focus:outline-none [scrollbar-gutter:stable]"
      tabIndex={0}
    >
      <table className="w-full text-left border-collapse table-fixed">
        <colgroup>
          <col className="w-[16%]" />
          <col className="w-[12%]" />
          <col className="w-[11%]" />
          <col className="w-[10%]" />
          <col className="w-[10%]" />
          <col className="w-[12%]" />
          <col className="w-[14%]" />
          <col className="w-[8%]" />
          <col className="w-[7%] min-w-[92px]" style={{ minWidth: 92 }} />
        </colgroup>
        <thead className="sticky top-0 z-20 bg-[#F9FAFB] shadow-[0_1px_0_0_#E5E7EB]">
          <tr className="border-b border-gray-200 text-[11px] font-bold text-gray-500 uppercase tracking-wider h-[44px]">
            <th className="py-2 px-3.5 text-left bg-[#F9FAFB] align-middle whitespace-nowrap">
              Agent
            </th>
            <th className="py-2 px-3.5 text-left bg-[#F9FAFB] align-middle whitespace-nowrap">
              Agent ID
            </th>
            <th className="py-2 px-3.5 text-left bg-[#F9FAFB] align-middle whitespace-nowrap">
              Business date
            </th>
            <th className="py-2 px-3.5 text-left bg-[#F9FAFB] align-middle whitespace-nowrap">
              Start
            </th>
            <th className="py-2 px-3.5 text-left bg-[#F9FAFB] align-middle whitespace-nowrap">
              End
            </th>
            <th className="py-1 px-3.5 text-left bg-[#F9FAFB] align-middle leading-tight">
              <div>Attendance</div>
              <div>time</div>
            </th>
            <th className="py-2 px-3.5 text-left bg-[#F9FAFB] align-middle whitespace-nowrap">
              Store / booth
            </th>
            <th className="py-2 px-3.5 text-left bg-[#F9FAFB] align-middle whitespace-nowrap">
              Status
            </th>
            <th className="py-2 pl-3.5 pr-4 text-left bg-[#F9FAFB] min-w-[92px] align-middle whitespace-nowrap">
              Action
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 text-xs bg-white">
          {isLoading ? (
            <tr>
              <td colSpan={9} className="py-16 text-center">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
                <p className="mt-3 text-xs text-gray-500 font-medium">
                  Loading attendance shifts...
                </p>
              </td>
            </tr>
          ) : shifts.length === 0 ? (
            <tr>
              <td colSpan={9} className="py-16 text-center">
                <Users className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <h4 className="text-sm font-semibold text-gray-800">
                  No attendance shifts found
                </h4>
                <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                  {emptyMessage}
                </p>
              </td>
            </tr>
          ) : (
            shifts.map((shift) => {
              const name =
                shift.agentDisplayName?.trim() || shift.publicAgentId;
              return (
                <tr
                  key={shift.shiftId}
                  className="hover:bg-cyan-50/20 transition-colors group cursor-pointer"
                  onClick={() => onView(shift)}
                >
                  <td className="py-3 px-3.5 text-left">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-cyan-100 text-[#0D93AA] font-bold text-xs flex items-center justify-center shrink-0 border border-cyan-200">
                        {agentDisplayInitials(
                          shift.agentDisplayName,
                          shift.publicAgentId
                        )}
                      </div>
                      <span className="font-semibold text-gray-900 group-hover:text-[#0D93AA] transition-colors truncate">
                        {name}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-3.5 text-left font-mono text-gray-600 truncate">
                    {shift.publicAgentId}
                  </td>
                  <td className="py-3 px-3.5 text-left font-mono text-gray-700 truncate">
                    {shift.businessDate}
                  </td>
                  <td className="py-3 px-3.5 text-left text-gray-700 font-mono">
                    {formatOwnerWorkShiftClockTime(shift.startedAt)}
                  </td>
                  <td className="py-3 px-3.5 text-left text-gray-700 font-mono">
                    {shift.endedAt
                      ? formatOwnerWorkShiftClockTime(shift.endedAt)
                      : '—'}
                  </td>
                  <td className="py-3 px-3.5 text-left text-gray-700 font-medium truncate">
                    {formatOwnerWorkShiftAttendanceTime(
                      shift.durationMs,
                      shift.status
                    )}
                  </td>
                  <td className="py-3 px-3.5 text-left text-gray-600 truncate">
                    {formatOwnerWorkShiftStoreBoothSnapshot(shift)}
                  </td>
                  <td className="py-3 px-3.5 text-left">
                    <LiveAttendanceStatusBadge status={shift.status} />
                  </td>
                  <td
                    className="py-3 pl-3.5 pr-4 text-left min-w-[92px]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onView(shift)}
                      className="inline-flex items-center justify-center gap-1.5 min-w-[64px] px-2.5 py-1.5 text-xs font-semibold text-[#0D93AA] hover:text-[#0b8296] hover:bg-cyan-50 border border-transparent hover:border-[#0D93AA]/30 rounded-lg transition-colors cursor-pointer"
                      aria-label={`View details for ${name}`}
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>View</span>
                    </button>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};
