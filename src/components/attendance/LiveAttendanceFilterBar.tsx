import React from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';
import type { AgentWorkShiftStatus } from '../../types/businessOwnerAgentWorkShift';
import {
  AGENT_WORK_SHIFT_STATUS_COMPLETED,
  AGENT_WORK_SHIFT_STATUS_OPEN,
} from '../../types/businessOwnerAgentWorkShift';

export interface LiveAttendanceFilters {
  /** YYYY-MM-DD Lusaka businessDate; empty = no date filter. */
  businessDate: string;
  agentPublicId: string;
  status: AgentWorkShiftStatus | 'ALL';
}

interface LiveAttendanceFilterBarProps {
  filters: LiveAttendanceFilters;
  onFilterChange: (filters: LiveAttendanceFilters) => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

export const LiveAttendanceFilterBar: React.FC<
  LiveAttendanceFilterBarProps
> = ({ filters, onFilterChange, onRefresh, isRefreshing = false }) => {
  const hasAnyFilter =
    Boolean(filters.businessDate) ||
    Boolean(filters.agentPublicId.trim()) ||
    filters.status !== 'ALL';

  return (
    <div className="bg-white px-3 sm:px-4 py-2.5 rounded-xl border border-gray-200 shadow-2xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1 min-w-0">
          <div className="min-w-0">
            <label className="sr-only" htmlFor="live-attendance-business-date">
              Business date
            </label>
            <input
              id="live-attendance-business-date"
              type="date"
              value={filters.businessDate}
              onChange={(e) =>
                onFilterChange({
                  ...filters,
                  businessDate: e.target.value,
                })
              }
              aria-label="Business date"
              className="w-full h-[36px] px-3 text-xs bg-gray-50/70 border border-gray-200 rounded-lg text-gray-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] focus:bg-white transition-all"
            />
          </div>

          <div className="min-w-0">
            <label className="sr-only" htmlFor="live-attendance-agent-id">
              Agent public ID
            </label>
            <input
              id="live-attendance-agent-id"
              type="text"
              value={filters.agentPublicId}
              onChange={(e) =>
                onFilterChange({
                  ...filters,
                  agentPublicId: e.target.value,
                })
              }
              placeholder="Agent ID (TB-AGT-######)"
              aria-label="Agent public ID"
              className="w-full h-[36px] px-3 text-xs bg-gray-50/70 border border-gray-200 rounded-lg text-gray-700 font-medium font-mono focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] focus:bg-white transition-all"
            />
          </div>

          <div className="min-w-0">
            <label className="sr-only" htmlFor="live-attendance-status">
              Attendance status
            </label>
            <select
              id="live-attendance-status"
              value={filters.status}
              onChange={(e) =>
                onFilterChange({
                  ...filters,
                  status: e.target.value as AgentWorkShiftStatus | 'ALL',
                })
              }
              aria-label="Attendance status"
              className="w-full h-[36px] px-3 text-xs bg-gray-50/70 border border-gray-200 rounded-lg text-gray-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] focus:bg-white transition-all cursor-pointer"
            >
              <option value="ALL">All attendance</option>
              <option value={AGENT_WORK_SHIFT_STATUS_OPEN}>
                Attendance open
              </option>
              <option value={AGENT_WORK_SHIFT_STATUS_COMPLETED}>
                Attendance ended
              </option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 lg:ml-auto">
          <button
            type="button"
            onClick={() =>
              onFilterChange({
                businessDate: '',
                agentPublicId: '',
                status: 'ALL',
              })
            }
            disabled={!hasAnyFilter}
            className={`inline-flex items-center justify-center gap-1.5 h-[36px] px-3 text-xs font-semibold rounded-lg border transition-all ${
              hasAnyFilter
                ? 'border-gray-300 text-gray-700 bg-white hover:bg-gray-50 active:bg-gray-100 cursor-pointer shadow-2xs'
                : 'border-gray-200 text-gray-300 bg-gray-50 cursor-not-allowed shadow-none'
            } focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D93AA]`}
            aria-label="Clear filters"
            title="Clear filters"
          >
            <RotateCcw size={13} className="shrink-0" />
            <span>Clear filters</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center justify-center gap-1.5 h-[36px] px-3 text-xs font-semibold rounded-lg border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 active:bg-gray-100 transition-all cursor-pointer shadow-2xs disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D93AA]"
            title="Refresh attendance"
            aria-label="Refresh attendance"
          >
            <RefreshCw
              size={13}
              className={`shrink-0 ${isRefreshing ? 'animate-spin text-[#0D93AA]' : 'text-gray-500'}`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>
    </div>
  );
};
