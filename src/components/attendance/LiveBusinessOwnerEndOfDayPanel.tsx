import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw, RotateCcw, Users } from 'lucide-react';
import {
  LIVE_OWNER_EOD_CASH_UNAVAILABLE_NOTICE,
  agentDisplayInitials,
  formatOwnerWorkShiftAttendanceTime,
  formatOwnerWorkShiftClockTime,
  formatOwnerWorkShiftStoreBoothSnapshot,
  mapBusinessOwnerAgentWorkShiftError,
} from '../../auth/businessOwnerAgentWorkShift';
import { subscribeEndOfDayDeclarationsChanged } from '../../auth/endOfDayDeclaration';
import { LiveDeclarationStateCell } from './LiveEndOfDayDeclarationList';
import { listBusinessOwnerAgentWorkShiftsPage } from '../../services/businessOwnerAgentWorkShiftService';
import type { AgentWorkShiftStatus, BusinessOwnerAgentWorkShiftView } from '../../types/businessOwnerAgentWorkShift';
import {
  AGENT_PUBLIC_ID_PATTERN,
  AGENT_WORK_SHIFT_STATUS_COMPLETED,
  AGENT_WORK_SHIFT_STATUS_OPEN,
  DEFAULT_OWNER_WORK_SHIFT_PAGE_SIZE,
  OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN,
} from '../../types/businessOwnerAgentWorkShift';
import { LiveAttendanceStatusBadge } from './LiveAttendanceTable';

export interface LiveOwnerEndOfDayFilters {
  businessDate: string;
  agentPublicId: string;
  status: AgentWorkShiftStatus | 'ALL';
}

function isCalendarDate(value: string): boolean {
  if (!OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

export const LiveBusinessOwnerEndOfDayPanel: React.FC<{
  businessDate: string;
  onView: (shift: BusinessOwnerAgentWorkShiftView) => void;
  onViewDeclaration?: (shift: BusinessOwnerAgentWorkShiftView) => void;
}> = ({ businessDate, onView, onViewDeclaration }) => {
  const [filters, setFilters] = useState<LiveOwnerEndOfDayFilters>({
    businessDate,
    agentPublicId: '',
    status: 'ALL',
  });
  const [shifts, setShifts] = useState<BusinessOwnerAgentWorkShiftView[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([null]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_OWNER_WORK_SHIFT_PAGE_SIZE);
  const requestIdRef = useRef(0);
  const pageIndexRef = useRef(0);
  const pageTokenStackRef = useRef<Array<string | null>>([null]);

  useEffect(() => {
    setFilters((prev) =>
      prev.businessDate === businessDate ? prev : { ...prev, businessDate }
    );
  }, [businessDate]);

  const loadPage = useCallback(
    async (opts: {
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
    }) => {
      const requestId = ++requestIdRef.current;
      setIsLoading(true);
      setLoadError(null);
      setShifts([]);

      const date = filters.businessDate.trim();
      const agent = filters.agentPublicId.trim();
      if (!isCalendarDate(date)) {
        if (requestId !== requestIdRef.current) return;
        setNextPageToken(null);
        setPageIndex(0);
        setPageTokenStack([null]);
        setLoadError('businessDate must be a valid Africa/Lusaka YYYY-MM-DD date.');
        setIsLoading(false);
        return;
      }
      if (agent && !AGENT_PUBLIC_ID_PATTERN.test(agent)) {
        if (requestId !== requestIdRef.current) return;
        setNextPageToken(null);
        setPageIndex(0);
        setPageTokenStack([null]);
        setLoadError('agentPublicId must be a TB-AGT-###### id.');
        setIsLoading(false);
        return;
      }

      try {
        const page = await listBusinessOwnerAgentWorkShiftsPage({
          businessDate: date,
          agentPublicId: agent || null,
          status: filters.status === 'ALL' ? null : filters.status,
          pageSize,
          pageToken: opts.pageToken,
        });
        if (requestId !== requestIdRef.current) return;
        setShifts(page.shifts);
        setNextPageToken(page.nextPageToken);
        setPageIndex(opts.pageIndex);
        pageIndexRef.current = opts.pageIndex;
        if (opts.replaceStack) {
          const stack = [opts.pageToken];
          setPageTokenStack(stack);
          pageTokenStackRef.current = stack;
        }
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        setShifts([]);
        setNextPageToken(null);
        setLoadError(mapBusinessOwnerAgentWorkShiftError(err).message);
      } finally {
        if (requestId === requestIdRef.current) setIsLoading(false);
      }
    },
    [filters, pageSize]
  );

  useEffect(() => {
    void loadPage({ pageToken: null, pageIndex: 0, replaceStack: true });
  }, [loadPage]);

  useEffect(() => {
    return subscribeEndOfDayDeclarationsChanged(() => {
      void loadPage({
        pageToken: pageTokenStackRef.current[pageIndexRef.current] ?? null,
        pageIndex: pageIndexRef.current,
      });
    });
  }, [loadPage]);

  const retry = () => {
    void loadPage({
      pageToken: pageTokenStack[pageIndex] ?? null,
      pageIndex,
    });
  };

  const hasOptionalFilter =
    Boolean(filters.agentPublicId.trim()) || filters.status !== 'ALL';

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="shrink-0 px-3 sm:px-4 pt-3 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-[#102025]">Agent attendance shifts</h2>
          <p className="text-xs text-gray-600 mt-1">
            {LIVE_OWNER_EOD_CASH_UNAVAILABLE_NOTICE}
          </p>
        </div>

        {loadError && (
          <div
            role="alert"
            className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Could not load agent attendance shifts</p>
              <p className="mt-0.5">{loadError}</p>
            </div>
            <button
              type="button"
              onClick={retry}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        <div className="bg-white px-3 sm:px-4 py-2.5 rounded-xl border border-gray-200">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1 min-w-0">
              <input
                type="date"
                value={filters.businessDate}
                aria-label="Business date"
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    businessDate: event.target.value,
                  }))
                }
                className="w-full h-[36px] px-3 text-xs bg-gray-50/70 border border-gray-200 rounded-lg"
              />
              <input
                type="text"
                value={filters.agentPublicId}
                aria-label="Agent public ID"
                placeholder="Agent ID (TB-AGT-######)"
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    agentPublicId: event.target.value,
                  }))
                }
                className="w-full h-[36px] px-3 text-xs bg-gray-50/70 border border-gray-200 rounded-lg font-mono"
              />
              <select
                value={filters.status}
                aria-label="Attendance status"
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    status: event.target.value as AgentWorkShiftStatus | 'ALL',
                  }))
                }
                className="w-full h-[36px] px-3 text-xs bg-gray-50/70 border border-gray-200 rounded-lg"
              >
                <option value="ALL">All attendance</option>
                <option value={AGENT_WORK_SHIFT_STATUS_OPEN}>Attendance open</option>
                <option value={AGENT_WORK_SHIFT_STATUS_COMPLETED}>
                  Attendance ended
                </option>
              </select>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                aria-label="Clear filters"
                disabled={!hasOptionalFilter && filters.businessDate === businessDate}
                onClick={() =>
                  setFilters({
                    businessDate,
                    agentPublicId: '',
                    status: 'ALL',
                  })
                }
                className="inline-flex items-center gap-1.5 h-[36px] px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white disabled:opacity-40"
              >
                <RotateCcw size={13} />
                Clear
              </button>
              <button
                type="button"
                aria-label="Refresh agent attendance shifts"
                onClick={retry}
                className="inline-flex items-center gap-1.5 h-[36px] px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white"
              >
                <RefreshCw size={13} />
                Refresh
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 bg-[#F9FAFB] text-[11px] font-bold text-gray-500 uppercase tracking-wider">
            <tr className="border-b border-gray-200 h-[44px]">
              <th className="py-2 px-3.5">Agent</th>
              <th className="py-2 px-3.5">Agent ID</th>
              <th className="py-2 px-3.5">Shift</th>
              <th className="py-2 px-3.5">Business date</th>
              <th className="py-2 px-3.5">Start</th>
              <th className="py-2 px-3.5">End</th>
              <th className="py-2 px-3.5">Duration</th>
              <th className="py-2 px-3.5">Location</th>
              <th className="py-2 px-3.5">Status</th>
              <th className="py-2 px-3.5">Declaration</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {isLoading ? (
              <tr>
                <td colSpan={10} className="py-16 text-center text-gray-500">
                  Loading agent attendance shifts...
                </td>
              </tr>
            ) : loadError ? (
              <tr>
                <td colSpan={10} className="py-10 text-center text-xs text-gray-500">
                  Agent attendance shifts were not loaded.
                </td>
              </tr>
            ) : shifts.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-16 text-center">
                  <Users className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                  <h3 className="text-sm font-semibold text-gray-800">
                    No agent attendance shifts
                  </h3>
                </td>
              </tr>
            ) : (
              shifts.map((shift) => (
                <tr
                  key={shift.shiftId}
                  className="hover:bg-cyan-50/20 cursor-pointer"
                  onClick={() => onView(shift)}
                >
                  <td className="py-3 px-3.5">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-full bg-cyan-100 text-[#0D93AA] font-bold text-[10px] flex items-center justify-center">
                        {agentDisplayInitials(shift.agentDisplayName, shift.publicAgentId)}
                      </span>
                      <span className="font-semibold text-gray-900">
                        {shift.agentDisplayName?.trim() || shift.publicAgentId}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-3.5 font-mono text-gray-600">
                    {shift.publicAgentId}
                  </td>
                  <td className="py-3 px-3.5 font-mono text-gray-600">{shift.shiftId}</td>
                  <td className="py-3 px-3.5 font-mono text-gray-700">
                    {shift.businessDate}
                  </td>
                  <td className="py-3 px-3.5 font-mono">
                    {formatOwnerWorkShiftClockTime(shift.startedAt)}
                  </td>
                  <td className="py-3 px-3.5 font-mono">
                    {shift.endedAt ? formatOwnerWorkShiftClockTime(shift.endedAt) : '—'}
                  </td>
                  <td className="py-3 px-3.5">
                    {formatOwnerWorkShiftAttendanceTime(shift.durationMs, shift.status)}
                  </td>
                  <td className="py-3 px-3.5 text-gray-700">
                    {formatOwnerWorkShiftStoreBoothSnapshot(shift)}
                  </td>
                  <td className="py-3 px-3.5">
                    <LiveAttendanceStatusBadge status={shift.status} />
                  </td>
                  <td className="py-3 px-3.5">
                    <LiveDeclarationStateCell
                      presence={shift.declarationPresence}
                      onView={
                        onViewDeclaration
                          ? () => onViewDeclaration(shift)
                          : undefined
                      }
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {(shifts.length > 0 || nextPageToken || pageIndex > 0) && (
        <div className="shrink-0 border-t border-gray-200 bg-white px-3 sm:px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
          <div className="flex items-center gap-4">
            <span>
              Showing <strong className="text-gray-800">{shifts.length}</strong> on this page
              {nextPageToken ? ' (more available)' : ''}
            </span>
            <label className="flex items-center gap-1.5">
              <span className="text-gray-400">Rows:</span>
              <select
                aria-label="End-of-day rows per page"
                value={pageSize}
                onChange={(event) => setPageSize(Number(event.target.value))}
                className="px-2 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </label>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (pageIndex <= 0) return;
                const prevIndex = pageIndex - 1;
                void loadPage({
                  pageToken: pageTokenStack[prevIndex] ?? null,
                  pageIndex: prevIndex,
                });
              }}
              disabled={pageIndex <= 0 || isLoading}
              className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg disabled:opacity-40 inline-flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <span className="px-2 font-semibold text-gray-700">Page {pageIndex + 1}</span>
            <button
              type="button"
              onClick={() => {
                if (!nextPageToken) return;
                const nextIndex = pageIndex + 1;
                setPageTokenStack((prev) => {
                  const next = prev.slice(0, pageIndex + 1);
                  next.push(nextPageToken);
                  pageTokenStackRef.current = next;
                  return next;
                });
                void loadPage({ pageToken: nextPageToken, pageIndex: nextIndex });
              }}
              disabled={!nextPageToken || isLoading}
              className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg disabled:opacity-40 inline-flex items-center gap-1"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
